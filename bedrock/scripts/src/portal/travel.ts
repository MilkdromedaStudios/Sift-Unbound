// Going through a Sift portal (SiftPortalBlock + SiftTravel.java):
// - players wait the nether-portal delay inside it (4 s in survival, at once in creative) with the confusion wobble;
//   other entities go at once and then rest 300 ticks;
// - the other dimension's portal within 64 blocks of the same x/z is used, else a 2x3 portal is built on the nearest dry
//   land (dressed as the Singer's Portal in the Sift, with the Singer and two echo golems);
// - the destination chunks are loaded (and, in the Sift, generated) while the traveller waits in the portal;
// - portal blocks shimmer and hum, and collapse when their frame is broken.
import { BlockPermutation, Dimension, Entity, EntityComponentTypes, GameMode, Player, system, Vector3, world } from "@minecraft/server";
import { award } from "../journal";
import { ensureDecorated, siftTerrain } from "../world/gen";
import { SEA_LEVEL } from "../world/terrain";
import { above, below, blockAt, every, guard, isReplaceable, isSift, isSiftGround, overworld, randInt, setBlock, sift, sound, stateVal, typeAt, valid } from "../util";
import { Axis, buildSmallPortal, Entry, FRAME, forgetPortal, findPortal, isIntact, knownPortals, PORTAL, rightOf, Shape } from "./portal";

const PLAYER_DELAY = 80; // gamerule playersNetherPortalDefaultDelay
const CREATIVE_DELAY = 1;
const ENTITY_COOLDOWN = 300;

// ------------------------------------------------------------------ collapse
/** Breaks portal blocks whose frame is gone, spreading through the portal like Java's shape updates. */
export function collapseFrom(d: Dimension, start: Vector3) {
	const todo = [start];
	const seen = new Set<string>();
	while (todo.length && seen.size < 600) {
		const p = todo.pop()!;
		const k = `${p.x},${p.y},${p.z}`;
		if (seen.has(k)) continue;
		seen.add(k);
		const b = blockAt(d, p);
		if (b?.typeId !== PORTAL) continue;
		const axis = stateVal(b.permutation, "sift_unbound:axis") as Axis;
		if (isIntact(d, p, axis)) continue;
		b.setType("minecraft:air");
		forgetPortal(d, p);
		const r = rightOf(axis);
		todo.push(above(p), below(p), { x: p.x + r.x, y: p.y, z: p.z + r.z }, { x: p.x - r.x, y: p.y, z: p.z - r.z });
	}
}
/** Neighbours of a broken block that may be portal. */
export function collapseAround(d: Dimension, p: Vector3) {
	for (const n of [above(p), below(p), { x: p.x + 1, y: p.y, z: p.z }, { x: p.x - 1, y: p.y, z: p.z }, { x: p.x, y: p.y, z: p.z + 1 }, { x: p.x, y: p.y, z: p.z - 1 }]) {
		if (typeAt(d, n) === PORTAL) collapseFrom(d, n);
	}
}

// ------------------------------------------------------------------ destinations
interface Destination { d: Dimension; at: Vector3; axis: Axis; area: string }
let areaSeq = 0;
async function loadArea(d: Dimension, at: Vector3, chunks: number): Promise<string> {
	const id = `sift_unbound:travel_${++areaSeq}_${system.currentTick}`;
	const r = chunks * 16;
	await world.tickingAreaManager.createTickingArea(id, { dimension: d, from: { x: at.x - r, y: 0, z: at.z - r }, to: { x: at.x + r, y: 0, z: at.z + r } });
	return id;
}
export function dropArea(id: string, delay = 300) {
	system.runTimeout(() => {
		try {
			world.tickingAreaManager.removeTickingArea(id);
		} catch {
			/* gone */
		}
	}, delay);
}

const solid = (t: string | undefined) => !!t && !isReplaceable(t) && !t.includes("water") && !t.includes("lava") && !t.includes("leaves") && t !== PORTAL;

/** First air block above the ground at x/z (SiftTravel.surfaceY, ignoring leaves). */
function surfaceY(d: Dimension, x: number, z: number): number | undefined {
	let top: number | undefined;
	try {
		top = d.getTopmostBlock({ x, z })?.location.y;
	} catch {
		return undefined;
	}
	if (top === undefined) return undefined;
	let y = top;
	while (y > d.heightRange.min) {
		const t = typeAt(d, { x, y, z });
		if (t === undefined) return undefined;
		if (!isReplaceable(t) && !t.includes("leaves") && !t.includes("log")) break;
		y--;
	}
	return Math.max(d.heightRange.min + 6, Math.min(y + 1, d.heightRange.max - 8));
}
/** Solid, dry ground near `approx`, rings every 4 blocks out to 48 (SiftTravel.findDryLand). */
function findDryLand(d: Dimension, approx: Vector3): Vector3 | undefined {
	for (let r = 0; r <= 48; r += 4) {
		for (let dx = -r; dx <= r; dx += 4) {
			for (let dz = -r; dz <= r; dz += 4) {
				if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
				const x = approx.x + dx, z = approx.z + dz;
				const y = surfaceY(d, x, z);
				if (y === undefined) continue;
				const g = typeAt(d, { x, y: y - 1, z });
				const a = typeAt(d, { x, y, z });
				if (solid(g) && !a?.includes("water") && !a?.includes("lava") && a !== "sift_unbound:soul_water") return { x, y, z };
			}
		}
	}
	return undefined;
}
/** In the Sift the terrain is known before it is built: pick dry land from the height function. */
function siftDryColumn(approx: Vector3): Vector3 {
	const t = siftTerrain();
	for (let r = 0; r <= 48; r += 4) {
		for (let dx = -r; dx <= r; dx += 4) {
			for (let dz = -r; dz <= r; dz += 4) {
				if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
				const h = t.heightAt(approx.x + dx, approx.z + dz);
				if (h >= SEA_LEVEL) return { x: approx.x + dx, y: h + 1, z: approx.z + dz };
			}
		}
	}
	return { x: approx.x, y: Math.max(SEA_LEVEL + 1, t.heightAt(approx.x, approx.z) + 1), z: approx.z };
}

const pending = new Map<string, Promise<Destination | undefined>>();
/** Finds or builds the far portal; resolves once it stands, with its chunks held loaded. */
function prepare(from: Dimension, entity: Entity, entryAxis: Axis): Promise<Destination | undefined> {
	const to = isSift(from) ? overworld() : sift();
	const l = entity.location;
	const approx = { x: Math.floor(l.x), y: Math.floor(l.y), z: Math.floor(l.z) };
	const k = `${to.id}:${approx.x >> 3},${approx.z >> 3}`;
	let p = pending.get(k);
	if (!p) {
		p = locate(to, approx, entryAxis, entity instanceof Player).finally(() => system.runTimeout(() => pending.delete(k), 20));
		pending.set(k, p);
	}
	return p;
}
async function locate(to: Dimension, approx: Vector3, entryAxis: Axis, mayBuild: boolean): Promise<Destination | undefined> {
	// an existing portal
	for (let tries = 0; tries < 4; tries++) {
		const found = findPortal(to, approx, 64);
		if (!found) break;
		const area = await loadArea(to, found.pos, 1);
		if (isSift(to)) await ensureDecorated(to, (found.pos.x >> 4) - 1, (found.pos.z >> 4) - 1, (found.pos.x >> 4) + 1, (found.pos.z >> 4) + 1, -2);
		if (typeAt(to, found.pos) === PORTAL) {
			let p = found.pos;
			while (typeAt(to, below(p)) === PORTAL) p = below(p);
			const axis = (stateVal(blockAt(to, p)?.permutation, "sift_unbound:axis") as Axis | undefined) ?? found.axis;
			return { d: to, at: p, axis, area };
		}
		forgetPortal(to, found.pos);
		dropArea(area, 1);
	}
	if (!mayBuild) return undefined;
	// build one
	let base: Vector3 | undefined;
	let area: string;
	if (isSift(to)) {
		const col = siftDryColumn(approx);
		area = await loadArea(to, col, 2);
		await ensureDecorated(to, (col.x >> 4) - 1, (col.z >> 4) - 1, (col.x >> 4) + 1, (col.z >> 4) + 1, -2);
		base = findDryLand(to, col) ?? { x: col.x, y: surfaceY(to, col.x, col.z) ?? col.y, z: col.z };
	} else {
		area = await loadArea(to, approx, 3);
		base = findDryLand(to, approx);
		if (!base) base = { x: approx.x, y: surfaceY(to, approx.x, approx.z) ?? Math.max(approx.y, 64), z: approx.z };
	}
	const shape = buildSmallPortal(to, base, entryAxis, isSift(to) ? "sift_unbound:polished_soulshale" : "minecraft:polished_deepslate");
	if (isSift(to)) decorateSingersPortal(to, shape);
	return { d: to, at: shape.bottomLeft, axis: entryAxis, area };
}

// ------------------------------------------------------------------ the Singer's Portal (SingersPortal.java)
function surfaceNear(d: Dimension, p: Vector3): Vector3 | undefined {
	for (let dy = 6; dy >= -6; dy--) {
		const q = { x: p.x, y: p.y + dy, z: p.z };
		const t = typeAt(d, q);
		if ((t === "minecraft:air") && solid(typeAt(d, below(q)))) return q;
	}
	return undefined;
}
export function decorateSingersPortal(d: Dimension, s: Shape) {
	const right = rightOf(s.axis);
	const front = { x: -right.z, z: right.x }; // right turned clockwise
	const c = { x: s.bottomLeft.x + right.x * Math.floor(s.width / 2), y: s.bottomLeft.y, z: s.bottomLeft.z + right.z * Math.floor(s.width / 2) };
	for (let dx = -6; dx <= 6; dx++) {
		for (let dz = -6; dz <= 6; dz++) {
			const d2 = dx * dx + dz * dz;
			if (d2 < 9 || d2 > 36 || randInt(3) === 0) continue;
			const top = surfaceNear(d, { x: c.x + dx, y: c.y, z: c.z + dz });
			if (!top) continue;
			const ground = blockAt(d, below(top));
			if (isSiftGround(ground) && ground?.typeId !== "sift_unbound:polished_soulshale") {
				setBlock(d, below(top), "sift_unbound:sift_sculk");
				if (randInt(3) === 0 && typeAt(d, top) === "minecraft:air" && typeAt(d, above(top)) === "minecraft:air") {
					try {
						d.setBlockPermutation(top, BlockPermutationOf("tall_sift_grass", 0));
						d.setBlockPermutation(above(top), BlockPermutationOf("tall_sift_grass", 1));
					} catch {
						/* unloaded */
					}
				} else if (randInt(3) === 0 && typeAt(d, top) === "minecraft:air") setBlock(d, top, "sift_unbound:teal_sprouts");
			}
		}
	}
	// the Singer stands 4 blocks in front, facing the portal; on a shore it takes the first dry spot further round
	let singerAt: Vector3 | undefined;
	let facing = front;
	for (const dir of [front, { x: -front.x, z: -front.z }]) {
		for (const dist of [4, 3, 5, 2, 6]) {
			singerAt = surfaceNear(d, { x: c.x + dir.x * dist, y: c.y, z: c.z + dir.z * dist });
			if (singerAt) break;
		}
		if (singerAt) {
			facing = dir;
			break;
		}
	}
	if (!singerAt) return;
	const frontYaw = Math.atan2(-facing.x, facing.z) * (180 / Math.PI);
	try {
		const singer = d.spawnEntity("sift_unbound:singer", { x: singerAt.x + 0.5, y: singerAt.y, z: singerAt.z + 0.5 });
		singer.setRotation({ x: 0, y: frontYaw + 180 });
	} catch (e) {
		console.warn(`[sift] singer: ${e}`);
	}
	for (const side of [-3, 3]) {
		const p = surfaceNear(d, { x: c.x + facing.x * 3 + right.x * side, y: c.y, z: c.z + facing.z * 3 + right.z * side })
			?? surfaceNear(d, { x: c.x + facing.x * 2 + right.x * side, y: c.y, z: c.z + facing.z * 2 + right.z * side });
		if (!p) continue;
		try {
			const g = d.spawnEntity("sift_unbound:echo_golem", { x: p.x + 0.5, y: p.y, z: p.z + 0.5 });
			g.setRotation({ x: 0, y: Math.random() * 360 });
		} catch {
			/* unloaded */
		}
	}
}
function BlockPermutationOf(name: string, part: number) {
	return BlockPermutation.resolve(`sift_unbound:${name}`, { "minecraft:multi_block_part": part });
}

// ------------------------------------------------------------------ travelling
function axisAt(d: Dimension, p: Vector3): Axis {
	return (stateVal(blockAt(d, p)?.permutation, "sift_unbound:axis") as Axis | undefined) ?? "x";
}
async function travel(e: Entity, from: Dimension, entry: Vector3): Promise<boolean> {
	const entryAxis = axisAt(from, entry);
	const dest = await prepare(from, e, entryAxis);
	if (!dest || !valid(e)) return false;
	// stand in the middle of the portal's bottom row
	const r = rightOf(dest.axis);
	const at = { x: dest.at.x + 0.5 + r.x * 0.5, y: dest.at.y, z: dest.at.z + 0.5 + r.z * 0.5 };
	const rot = e.getRotation();
	try {
		e.teleport(at, { dimension: dest.d, rotation: { x: rot.x, y: rot.y + (dest.axis === entryAxis ? 0 : 90) }, keepVelocity: false });
	} catch (err) {
		console.warn(`[sift] travel: ${err}`);
		return false;
	}
	dropArea(dest.area);
	system.runTimeout(() => sound(dest.d, "sift_unbound.block.sift_portal.travel", at, 0.7, 1), 1);
	if (e instanceof Player && isSift(dest.d)) award(e, "enter_sift");
	return true;
}

interface PlayerPortal { ticks: number; busy: boolean; mustLeave: boolean }
const playerState = new Map<string, PlayerPortal>();
const entityCooldown = new Map<string, number>();

function portalUnder(e: Entity): Vector3 | undefined {
	const d = e.dimension, l = e.location;
	const feet = { x: Math.floor(l.x), y: Math.floor(l.y), z: Math.floor(l.z) };
	if (typeAt(d, feet) === PORTAL) return feet;
	const head = above(feet);
	if (e instanceof Player && typeAt(d, head) === PORTAL) return head;
	return undefined;
}

function tickPlayers() {
	for (const p of world.getAllPlayers()) {
		let s = playerState.get(p.id);
		const entry = portalUnder(p);
		if (!entry) {
			if (s) {
				s.ticks = 0;
				s.mustLeave = false;
			}
			continue;
		}
		if (!s) {
			s = { ticks: 0, busy: false, mustLeave: false };
			playerState.set(p.id, s);
		}
		if (s.mustLeave || s.busy) continue;
		const mode = p.getGameMode();
		if (mode === GameMode.Spectator) continue;
		s.ticks++;
		if (s.ticks === 1) {
			award(p, "light_portal");
			// start loading the far side straight away, so it's ready when the wait is over
			void prepare(p.dimension, p, axisAt(p.dimension, entry));
		}
		if (s.ticks % 20 === 1) {
			try {
				p.addEffect("nausea", 100, { amplifier: 0, showParticles: false });
			} catch {
				/* gone */
			}
		}
		const delay = mode === GameMode.Creative ? CREATIVE_DELAY : PLAYER_DELAY;
		if (s.ticks >= delay) {
			s.busy = true;
			const st = s;
			void travel(p, p.dimension, entry).then((ok) => {
				st.busy = false;
				st.ticks = 0;
				st.mustLeave = ok || st.mustLeave;
				if (ok) {
					try {
						p.removeEffect("nausea");
					} catch {
						/* gone */
					}
				}
			});
		}
	}
}

/** Mobs, items and projectiles in portals near players travel at once, then rest 300 ticks. */
function tickEntities() {
	const t = system.currentTick;
	for (const d of [overworld(), sift()]) {
		const players = d.getPlayers();
		if (!players.length) continue;
		for (const pe of knownPortals(d)) {
			if (!players.some((p) => Math.abs(p.location.x - pe.x) < 96 && Math.abs(p.location.z - pe.z) < 96)) continue;
			const c = portalCentre(pe);
			let near: Entity[];
			try {
				near = d.getEntities({ location: c, maxDistance: Math.max(pe.w ?? 2, pe.h ?? 3) / 2 + 1.5 });
			} catch {
				continue;
			}
			for (const e of near) {
				if (e instanceof Player || !valid(e)) continue;
				const until = entityCooldown.get(e.id);
				if (until !== undefined && until > t) continue;
				const entry = portalUnder(e);
				if (!entry) continue;
				if (e.getComponent(EntityComponentTypes.Rideable)?.getRiders().length) continue;
				entityCooldown.set(e.id, t + ENTITY_COOLDOWN);
				void travel(e, d, entry).then((ok) => {
					if (ok) entityCooldown.set(e.id, system.currentTick + ENTITY_COOLDOWN);
				});
			}
		}
	}
	if (entityCooldown.size > 2000) for (const [k, v] of entityCooldown) if (v < t) entityCooldown.delete(k);
}
function portalCentre(pe: Entry): Vector3 {
	const r = rightOf(pe.a);
	const w = pe.w ?? 2, h = pe.h ?? 3;
	return { x: pe.x + 0.5 + (r.x * w) / 2 - r.x * 0.5, y: pe.y + h / 2, z: pe.z + 0.5 + (r.z * w) / 2 - r.z * 0.5 };
}

/** SiftPortalBlock.animateTick: 2 particles a block a tick (capped per portal) and a hum now and then. */
function shimmer() {
	for (const d of [overworld(), sift()]) {
		const players = d.getPlayers();
		if (!players.length) continue;
		for (const pe of knownPortals(d)) {
			if (!players.some((p) => Math.abs(p.location.x - pe.x) < 48 && Math.abs(p.location.z - pe.z) < 48 && Math.abs(p.location.y - pe.y) < 48)) continue;
			const w = pe.w ?? 2, h = pe.h ?? 3;
			const r = rightOf(pe.a);
			const n = Math.min(w * h * 2, 16);
			for (let i = 0; i < n; i++) {
				const a = Math.random() * w, y = Math.random() * h;
				const at = { x: pe.x + r.x * a + (r.x ? 0 : Math.random()), y: pe.y + y, z: pe.z + r.z * a + (r.z ? 0 : Math.random()) };
				try {
					d.spawnParticle(randInt(3) === 0 ? "minecraft:sculk_soul_particle" : "minecraft:blue_flame_particle", at);
				} catch {
					/* unloaded */
				}
			}
			if (Math.random() < (w * h) / 120 / 2) {
				const at = { x: pe.x + r.x * Math.random() * w + 0.5, y: pe.y + Math.random() * h, z: pe.z + r.z * Math.random() * w + 0.5 };
				sound(d, "sift_unbound.block.sift_portal.ambient", at, 0.4, 0.85 + Math.random() * 0.3);
			}
		}
	}
}

export function initTravel() {
	every(1, "portal.players", tickPlayers);
	every(5, "portal.entities", tickEntities);
	every(2, "portal.shimmer", shimmer);
	world.afterEvents.playerLeave.subscribe(guard("portal.leave", (ev) => playerState.delete(ev.playerId)));
	world.afterEvents.playerBreakBlock.subscribe(guard("portal.break", (ev) => {
		if (ev.brokenBlockPermutation.type.id === FRAME || ev.brokenBlockPermutation.type.id === PORTAL) collapseAround(ev.dimension, ev.block.location);
	}));
	world.afterEvents.blockExplode.subscribe(guard("portal.explode", (ev) => {
		if (ev.explodedBlockPermutation.type.id === FRAME || ev.explodedBlockPermutation.type.id === PORTAL) collapseAround(ev.dimension, ev.block.location);
	}));
}

/** The portal block's own check (minecraft:tick every second). */
export function portalTick(d: Dimension, p: Vector3) {
	collapseFrom(d, p);
}
