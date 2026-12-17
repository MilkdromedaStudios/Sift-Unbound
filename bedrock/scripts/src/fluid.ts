// Ichor (SoulWaterFluid.java), run by the script since add-ons can't define fluids:
// - flows like Java's FlowingFluid with drop-off 2, slope search 2 and a 20-tick delay, never forms new sources and
//   only replaces other fluids from above;
// - the block's level state: 0 = source (Java amount 8), flowing amount a = level 8 - a; `falling` = a full column;
// - entities in it are extinguished; anything not from the Sift becomes Soulsick (and the burn sounds the first time);
// - it is thick: you sink slowly, swim up by jumping, and landing in it breaks a fall;
// - souls and bubbles rise from its surface, and it gurgles.
import { Block, BlockVolume, ButtonState, Dimension, Entity, EntityComponentTypes, InputButton, Player, system, Vector3, world } from "@minecraft/server";
import { dust } from "./fx";
import { applySoulsick, isImmune, soulsickLeft } from "./soulsick";
import { every, guard, isReplaceable, perm, sound, stateVal, valid } from "./util";

const ICHOR = "sift_unbound:soul_water";
const DELAY = 20, DROP_OFF = 2, SLOPE = 2;

interface Fluid { amount: number; source: boolean; falling: boolean }
function fluidOf(b: Block | undefined): Fluid | undefined {
	if (!b || b.typeId !== ICHOR) return undefined;
	const level = (stateVal(b.permutation, "sift_unbound:level") as number) ?? 0;
	const falling = !!stateVal(b.permutation, "sift_unbound:falling");
	if (level === 0 && !falling) return { amount: 8, source: true, falling: false };
	return { amount: falling ? 8 : 8 - level, source: false, falling };
}
const flowing = (amount: number, falling: boolean) =>
	perm(ICHOR, { "sift_unbound:level": falling ? 0 : Math.max(1, Math.min(7, 8 - amount)), "sift_unbound:falling": falling });

const H = [{ x: 1, z: 0 }, { x: -1, z: 0 }, { x: 0, z: 1 }, { x: 0, z: -1 }];
const get = (d: Dimension, p: Vector3) => {
	try {
		return d.getBlock(p);
	} catch {
		return undefined;
	}
};
/** Blocks ichor may flow into (air, plants; they break). */
const passable = (b: Block | undefined) => !!b && b.typeId !== ICHOR && isReplaceable(b.typeId) && !b.typeId.includes("water") && !b.typeId.includes("lava");

// ------------------------------------------------------------------ scheduled updates
interface Pending { d: Dimension; p: Vector3; at: number }
const queue = new Map<string, Pending>();
function schedule(d: Dimension, p: Vector3, delay = DELAY) {
	const k = `${d.id}|${p.x},${p.y},${p.z}`;
	if (!queue.has(k)) queue.set(k, { d, p: { x: p.x, y: p.y, z: p.z }, at: system.currentTick + delay });
}
/** Call after ichor appears or vanishes, or a block next to some changes. */
export function ichorChanged(d: Dimension, p: Vector3) {
	schedule(d, p);
	schedule(d, { x: p.x, y: p.y + 1, z: p.z });
	schedule(d, { x: p.x, y: p.y - 1, z: p.z });
	for (const h of H) schedule(d, { x: p.x + h.x, y: p.y, z: p.z + h.z });
}

function newAmount(d: Dimension, p: Vector3): Fluid | undefined {
	const above = fluidOf(get(d, { x: p.x, y: p.y + 1, z: p.z }));
	if (above) return { amount: 8, source: false, falling: true };
	let best = 0;
	for (const h of H) {
		const f = fluidOf(get(d, { x: p.x + h.x, y: p.y, z: p.z + h.z }));
		if (!f) continue;
		// a flowing neighbour only feeds this one if it stands on something (Java: fluid on a hole flows down only)
		if (!f.source) {
			const under = get(d, { x: p.x + h.x, y: p.y - 1, z: p.z + h.z });
			if (passable(under) || fluidOf(under)?.source === false) continue;
		}
		best = Math.max(best, f.amount);
	}
	const a = best - DROP_OFF;
	return a > 0 ? { amount: a, source: false, falling: false } : undefined;
}

function holeAt(d: Dimension, p: Vector3) {
	const b = get(d, { x: p.x, y: p.y - 1, z: p.z });
	return passable(b) || (fluidOf(b) !== undefined);
}
/** Distance (in steps, up to SLOPE) to the nearest drop from `p` going away from `from`. */
function slopeDistance(d: Dimension, p: Vector3, depth: number, from: { x: number; z: number }): number {
	let best = 1000;
	for (const h of H) {
		if (h.x === -from.x && h.z === -from.z) continue;
		const n = { x: p.x + h.x, y: p.y, z: p.z + h.z };
		const b = get(d, n);
		if (!passable(b) && fluidOf(b)?.source !== false) continue;
		if (holeAt(d, n)) return depth;
		if (depth < SLOPE) best = Math.min(best, slopeDistance(d, n, depth + 1, h));
	}
	return best;
}

function spreadTo(d: Dimension, p: Vector3, f: Fluid) {
	const b = get(d, p);
	if (!b) return;
	const cur = fluidOf(b);
	if (cur && (cur.source || (cur.amount >= f.amount && cur.falling === f.falling))) return;
	if (!cur && !passable(b)) return;
	if (!cur && !b.isAir) {
		try {
			d.runCommand(`setblock ${p.x} ${p.y} ${p.z} air destroy`);
		} catch {
			/* nothing there */
		}
	}
	b.setPermutation(flowing(f.amount, f.falling));
	schedule(d, p);
}

function update(d: Dimension, p: Vector3) {
	const b = get(d, p);
	if (!b) return;
	let f = fluidOf(b);
	if (!f) return;
	if (!f.source) {
		const want = newAmount(d, p);
		if (!want) {
			b.setType("minecraft:air");
			ichorChanged(d, p);
			return;
		}
		if (want.amount !== f.amount || want.falling !== f.falling) {
			b.setPermutation(flowing(want.amount, want.falling));
			ichorChanged(d, p);
			f = want;
		}
	}
	// down first
	const below = { x: p.x, y: p.y - 1, z: p.z };
	const bb = get(d, below);
	const bf = fluidOf(bb);
	if (passable(bb) || (bf && !bf.source)) {
		spreadTo(d, below, { amount: 8, source: false, falling: true });
		let sources = 0;
		for (const h of H) if (fluidOf(get(d, { x: p.x + h.x, y: p.y, z: p.z + h.z }))?.source) sources++;
		if (sources < 3) return;
	} else if (!f.source && bf) {
		return; // flowing ichor over more ichor only sinks into it
	}
	// then sideways, preferring the way down a slope
	const amount = (f.falling ? 8 : f.amount) - DROP_OFF;
	if (amount <= 0) return;
	const dirs: { h: { x: number; z: number }; cost: number }[] = [];
	for (const h of H) {
		const n = { x: p.x + h.x, y: p.y, z: p.z + h.z };
		const nb = get(d, n);
		const nf = fluidOf(nb);
		if (!passable(nb) && !(nf && !nf.source)) continue;
		const cost = holeAt(d, n) ? 0 : slopeDistance(d, n, 1, h);
		dirs.push({ h, cost });
	}
	if (!dirs.length) return;
	const min = Math.min(...dirs.map((x) => x.cost));
	for (const { h, cost } of dirs) if (cost === min) spreadTo(d, { x: p.x + h.x, y: p.y, z: p.z + h.z }, { amount, source: false, falling: false });
}

// ------------------------------------------------------------------ entities in ichor
const touching = new Set<string>();
function inIchor(e: Entity): boolean {
	const l = e.location;
	try {
		const d = e.dimension;
		return d.getBlock({ x: Math.floor(l.x), y: Math.floor(l.y), z: Math.floor(l.z) })?.typeId === ICHOR
			|| d.getBlock({ x: Math.floor(l.x), y: Math.floor(l.y + 0.9), z: Math.floor(l.z) })?.typeId === ICHOR;
	} catch {
		return false;
	}
}
function entityInside(e: Entity) {
	try {
		e.extinguishFire(false);
	} catch {
		/* not burnable */
	}
	if (isImmune(e) || !e.getComponent(EntityComponentTypes.Health)) return;
	if (e instanceof Player && (e.getGameMode() === "Creative" || e.getGameMode() === "Spectator")) return;
	const left = soulsickLeft(e);
	if (left < 40) {
		if (left === 0 && !touching.has(e.id)) sound(e.dimension, "sift_unbound.block.soul_water.burn", e.location, 0.8, 1);
		applySoulsick(e, 100, 0);
	}
}

// ------------------------------------------------------------------ ambience
interface Surface { at: number; list: Vector3[] }
const surfaces = new Map<string, Surface>();
function surfaceNear(p: Player): Vector3[] {
	let s = surfaces.get(p.id);
	const t = system.currentTick;
	if (!s || t - s.at > 40) {
		const l = p.location, list: Vector3[] = [];
		try {
			const vol = p.dimension.getBlocks(new BlockVolume({ x: l.x - 12, y: l.y - 8, z: l.z - 12 }, { x: l.x + 12, y: l.y + 6, z: l.z + 12 }), { includeTypes: [ICHOR] }, true);
			for (const q of vol.getBlockLocationIterator()) {
				if (list.length >= 500) break;
				list.push({ x: q.x, y: q.y, z: q.z });
			}
		} catch {
			/* unloaded */
		}
		s = { at: t, list };
		surfaces.set(p.id, s);
	}
	return s.list;
}

export function initFluid() {
	// flow
	every(1, "ichor.flow", () => {
		const t = system.currentTick;
		let n = 0;
		for (const [k, q] of queue) {
			if (q.at > t) continue;
			queue.delete(k);
			update(q.d, q.p);
			if (++n > 300) break;
		}
	});
	// neighbours changing
	const nearIchor = (d: Dimension, p: Vector3) => {
		for (const o of [{ x: 0, y: 1, z: 0 }, { x: 0, y: -1, z: 0 }, ...H.map((h) => ({ x: h.x, y: 0, z: h.z }))]) {
			if (get(d, { x: p.x + o.x, y: p.y + o.y, z: p.z + o.z })?.typeId === ICHOR) return true;
		}
		return false;
	};
	world.afterEvents.playerBreakBlock.subscribe(guard("ichor.break", (ev) => {
		if (nearIchor(ev.dimension, ev.block.location)) ichorChanged(ev.dimension, ev.block.location);
	}));
	world.afterEvents.playerPlaceBlock.subscribe(guard("ichor.place", (ev) => {
		if (nearIchor(ev.dimension, ev.block.location)) ichorChanged(ev.dimension, ev.block.location);
	}));
	world.afterEvents.blockExplode.subscribe(guard("ichor.explode", (ev) => {
		if (nearIchor(ev.dimension, ev.block.location)) ichorChanged(ev.dimension, ev.block.location);
	}));

	// entities: effects and thickness
	every(5, "ichor.entities", () => {
		const seen = new Set<string>();
		for (const p of world.getAllPlayers()) {
			let near: Entity[] = [];
			try {
				near = p.dimension.getEntities({ location: p.location, maxDistance: 48, excludeTypes: ["minecraft:item", "minecraft:xp_orb"] });
			} catch {
				continue;
			}
			for (const e of near) {
				if (seen.has(e.id) || !valid(e)) continue;
				seen.add(e.id);
				if (!inIchor(e)) {
					touching.delete(e.id);
					continue;
				}
				entityInside(e);
				touching.add(e.id);
				// Sift creatures float at the surface like Java mobs with a FloatGoal
				if (!(e instanceof Player) && e.typeId.startsWith("sift_unbound:") && e.getComponent(EntityComponentTypes.Health)) {
					const head = e.location.y + 0.5;
					if (get(e.dimension, { x: Math.floor(e.location.x), y: Math.floor(head), z: Math.floor(e.location.z) })?.typeId === ICHOR) {
						try {
							e.applyImpulse({ x: 0, y: 0.12, z: 0 });
						} catch {
							/* no physics */
						}
					}
				}
			}
		}
	});
	every(2, "ichor.swim", () => {
		for (const p of world.getAllPlayers()) {
			if (!inIchor(p)) continue;
			try {
				const v = p.getVelocity();
				const jumping = p.inputInfo.getButtonState(InputButton.Jump) === ButtonState.Pressed;
				if (jumping) p.applyKnockback({ x: v.x * 0.6, z: v.z * 0.6 }, 0.18);
				else if (v.y < -0.12) p.addEffect("slow_falling", 4, { showParticles: false });
				p.addEffect("slowness", 6, { amplifier: 1, showParticles: false });
			} catch {
				/* left */
			}
		}
	});
	// a fall into ichor doesn't hurt
	world.beforeEvents.entityHurt.subscribe((ev) => {
		if (ev.damageSource.cause !== "fall") return;
		const e = ev.hurtEntity, l = e.location;
		try {
			if (e.dimension.getBlock({ x: Math.floor(l.x), y: Math.floor(l.y), z: Math.floor(l.z) })?.typeId === ICHOR) ev.cancel = true;
		} catch {
			/* unloaded */
		}
	});

	// souls, bubbles and gurgles
	every(2, "ichor.ambience", () => {
		for (const p of world.getAllPlayers()) {
			const list = surfaceNear(p);
			if (!list.length) continue;
			const d = p.dimension;
			const tries = Math.min(list.length, 24);
			for (let i = 0; i < tries; i++) {
				const q = list[Math.floor(Math.random() * list.length)];
				const scale = list.length / tries; // stands in for the blocks not sampled
				if (Math.random() < (2 / 48) * scale * 0.05) sound(d, "sift_unbound.block.soul_water.ambient", { x: q.x + 0.5, y: q.y + 0.5, z: q.z + 0.5 }, 0.4 + Math.random() * 0.25, 0.8 + Math.random() * 0.4);
				const b = get(d, q);
				if (!fluidOf(b)?.source || !get(d, { x: q.x, y: q.y + 1, z: q.z })?.isAir) continue;
				if (Math.random() < (2 / 14) * Math.min(scale, 3) * 0.3) {
					try {
						p.spawnParticle(Math.random() < 0.25 ? "minecraft:soul_particle" : "minecraft:sculk_soul_particle", { x: q.x + Math.random(), y: q.y + 0.9, z: q.z + Math.random() });
					} catch {
						/* outside */
					}
				}
				if (Math.random() < (2 / 9) * Math.min(scale, 3) * 0.3) dust(d, { x: q.x + Math.random(), y: q.y + 0.88, z: q.z + Math.random() }, 0x9ff3e8, true);
			}
		}
	});
	world.afterEvents.playerLeave.subscribe(guard("ichor.leave", (ev) => surfaces.delete(ev.playerId)));
}
