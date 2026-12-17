// Warden Portals (WardenPortal.java): a rectangle of reinforced deepslate, at least 2 wide and 3 tall inside and at most 23,
// standing upright along either horizontal axis. Lighting it fills the inside with Sift Portal blocks; a portal block
// whose frame or neighbours go missing collapses.
import { Dimension, Vector3 } from "@minecraft/server";
import { above, below, blockAt, isReplaceable, loadJson, perm, saveJson, typeAt } from "../util";

export const MIN_WIDTH = 2, MIN_HEIGHT = 3, MAX_SIZE = 23;
export const FRAME = "minecraft:reinforced_deepslate";
export const PORTAL = "sift_unbound:sift_portal";

export type Axis = "x" | "z";
export interface Shape { bottomLeft: Vector3; axis: Axis; width: number; height: number }

const right = (axis: Axis) => (axis === "x" ? { x: 1, z: 0 } : { x: 0, z: 1 });
const step = (p: Vector3, axis: Axis, n: number): Vector3 => {
	const r = right(axis);
	return { x: p.x + r.x * n, y: p.y, z: p.z + r.z * n };
};

export const rightOf = right;
export const stepAlong = step;
export const isFrame = (t: string | undefined) => t === FRAME;

/** Blocks that can't be cleared: unbreakable ones, containers and other block entities. */
const KEEP = new Set([
	"minecraft:bedrock", "minecraft:barrier", "minecraft:end_portal_frame", "minecraft:chest", "minecraft:trapped_chest", "minecraft:barrel",
	"minecraft:furnace", "minecraft:blast_furnace", "minecraft:smoker", "minecraft:hopper", "minecraft:dispenser", "minecraft:dropper",
	"minecraft:mob_spawner", "minecraft:trial_spawner", "minecraft:vault", "minecraft:command_block", "minecraft:chain_command_block",
	"minecraft:repeating_command_block", "minecraft:structure_block", "minecraft:jigsaw", "minecraft:beacon", "minecraft:lectern",
	"minecraft:enchanting_table", "minecraft:brewing_stand", "minecraft:jukebox", "minecraft:sculk_shrieker", "minecraft:sculk_sensor",
	"minecraft:calibrated_sculk_sensor", "minecraft:sculk_catalyst", "minecraft:crafter", "minecraft:decorated_pot", "minecraft:noteblock",
	"minecraft:portal", "minecraft:end_portal", "minecraft:end_gateway", "minecraft:light_block",
]);
function clearable(t: string | undefined) {
	if (t === undefined) return false;
	if (isReplaceable(t) || t === PORTAL) return true;
	return !isFrame(t) && !KEEP.has(t) && !t.includes("shulker_box") && !t.includes("sign") && !t.includes("bed") && !t.includes("banner");
}

/** Finds a frame around `start` or one of its neighbours along either axis. */
export function find(d: Dimension, start: Vector3): Shape | undefined {
	for (const axis of ["x", "z"] as Axis[]) {
		for (const c of [start, above(start), below(start), step(start, axis, 1), step(start, axis, -1)]) {
			if (isFrame(typeAt(d, c))) continue;
			const s = findFrom(d, c, axis);
			if (s) return s;
		}
	}
	return undefined;
}

function findFrom(d: Dimension, inside: Vector3, axis: Axis): Shape | undefined {
	const t = (p: Vector3) => typeAt(d, p);
	let p = inside;
	let steps = 0;
	while (!isFrame(t(below(p)))) {
		if (++steps > MAX_SIZE || !clearable(t(below(p)))) return undefined;
		p = below(p);
	}
	steps = 0;
	while (!isFrame(t(step(p, axis, -1)))) {
		if (++steps > MAX_SIZE || !clearable(t(step(p, axis, -1)))) return undefined;
		p = step(p, axis, -1);
	}
	const bottomLeft = p;
	let width = 0;
	let q = bottomLeft;
	while (!isFrame(t(q))) {
		if (++width > MAX_SIZE || !isFrame(t(below(q)))) return undefined;
		q = step(q, axis, 1);
	}
	let height = 0;
	q = bottomLeft;
	while (!isFrame(t(q))) {
		if (++height > MAX_SIZE || !isFrame(t(step(q, axis, -1)))) return undefined;
		q = above(q);
	}
	if (width < MIN_WIDTH || height < MIN_HEIGHT) return undefined;
	for (let x = 0; x < width; x++) if (!isFrame(t(above(step(bottomLeft, axis, x), height)))) return undefined;
	for (let y = 0; y < height; y++) if (!isFrame(t(above(step(bottomLeft, axis, width), y)))) return undefined;
	const shape: Shape = { bottomLeft, axis, width, height };
	for (const ip of interior(shape)) if (!clearable(t(ip))) return undefined;
	return shape;
}

export function* interior(s: Shape): Generator<Vector3> {
	for (let x = 0; x < s.width; x++) for (let y = 0; y < s.height; y++) yield above(step(s.bottomLeft, s.axis, x), y);
}

export function fill(d: Dimension, s: Shape) {
	const portal = perm(PORTAL, { "sift_unbound:axis": s.axis });
	for (const p of interior(s)) {
		const b = blockAt(d, p);
		if (!b) continue;
		// whatever was inside breaks as if mined (but fluids and plants just vanish)
		if (!isReplaceable(b.typeId) && b.typeId !== PORTAL) {
			try {
				d.runCommand(`setblock ${p.x} ${p.y} ${p.z} air destroy`);
			} catch {
				/* fall through to setPermutation */
			}
		}
		b.setPermutation(portal);
	}
	registerPortal(d, s);
}

export function tryLight(d: Dimension, start: Vector3): Shape | undefined {
	const s = find(d, start);
	if (s) fill(d, s);
	return s;
}

/** A portal block stays only while the blocks above, below and to its sides (in its plane) are portal or frame. */
export function isIntact(d: Dimension, p: Vector3, axis: Axis): boolean {
	for (const n of [above(p), below(p), step(p, axis, 1), step(p, axis, -1)]) {
		const t = typeAt(d, n);
		if (t === undefined) return true; // unloaded: leave it be
		if (t !== PORTAL && !isFrame(t)) return false;
	}
	return true;
}

/** A 2x3 portal in a 4x5 frame on a 4x3 platform, in a cleared 4x5x3 space (for arrivals with no portal near). */
export function buildSmallPortal(d: Dimension, base: Vector3, axis: Axis, platform: string): Shape {
	const fwd = axis === "x" ? { x: 0, z: 1 } : { x: -1, z: 0 };
	const at = (a: number, f: number, y: number) => {
		const p = step(base, axis, a);
		return { x: p.x + fwd.x * f, y: p.y + y, z: p.z + fwd.z * f };
	};
	const set = (p: Vector3, type: string) => {
		try {
			d.setBlockPermutation(p, perm(type));
		} catch {
			/* unloaded */
		}
	};
	for (let a = -1; a <= 2; a++) {
		for (let f = -1; f <= 1; f++) {
			const floor = at(a, f, -1);
			const ft = typeAt(d, floor);
			if (ft === undefined || isReplaceable(ft) || ft.includes("water") || ft.includes("lava") || ft.includes("leaves")) set(floor, platform);
			for (let y = 0; y < 4; y++) if (f !== 0 || a < 0 || a > 1 || y > 2) set(at(a, f, y), "minecraft:air");
		}
	}
	for (let a = -1; a <= 2; a++) {
		set(at(a, 0, -1), FRAME);
		set(at(a, 0, 3), FRAME);
	}
	for (let y = 0; y < 3; y++) {
		set(at(-1, 0, y), FRAME);
		set(at(2, 0, y), FRAME);
	}
	const s: Shape = { bottomLeft: base, axis, width: 2, height: 3 };
	fill(d, s);
	return s;
}

export function shapeCentre(s: Shape): Vector3 {
	const p = step(s.bottomLeft, s.axis, Math.floor(s.width / 2));
	return above(p, Math.floor(s.height / 2));
}

// ------------------------------------------------------------------ the portal registry (Java uses a point of interest)
export interface Entry { x: number; y: number; z: number; a: Axis; w?: number; h?: number }
const prop = (d: Dimension) => `sift_unbound:portals:${d.id}`;
const cache = new Map<string, Entry[]>();
function entries(d: Dimension): Entry[] {
	let e = cache.get(d.id);
	if (!e) {
		e = loadJson<Entry[]>(prop(d), []);
		cache.set(d.id, e);
	}
	return e;
}
function save(d: Dimension) {
	const e = entries(d);
	if (e.length > 600) e.splice(0, e.length - 600);
	saveJson(prop(d), e);
}
export function registerPortal(d: Dimension, s: Shape) {
	const e = entries(d);
	const p = s.bottomLeft;
	if (!e.some((o) => o.x === p.x && o.y === p.y && o.z === p.z)) {
		e.push({ x: p.x, y: p.y, z: p.z, a: s.axis, w: s.width, h: s.height });
		save(d);
	}
}
/** Nearest registered portal still standing within a square of the given radius (cheapest first, lower first on ties). */
export function findPortal(d: Dimension, near: Vector3, radius = 64): { pos: Vector3; axis: Axis } | undefined {
	const e = entries(d);
	let best: Entry | undefined, bestD = Infinity;
	let changed = false;
	for (let i = e.length - 1; i >= 0; i--) {
		const o = e[i];
		if (Math.abs(o.x - near.x) > radius || Math.abs(o.z - near.z) > radius) continue;
		const t = typeAt(d, o);
		if (t !== undefined && t !== PORTAL) {
			e.splice(i, 1);
			changed = true;
			continue;
		}
		const dd = (o.x - near.x) ** 2 + (o.y - near.y) ** 2 + (o.z - near.z) ** 2;
		if (dd < bestD || (dd === bestD && best && o.y < best.y)) {
			best = o;
			bestD = dd;
		}
	}
	if (changed) save(d);
	return best && { pos: { x: best.x, y: best.y, z: best.z }, axis: best.a };
}
export function knownPortals(d: Dimension): readonly Entry[] {
	return entries(d);
}
export function forgetPortal(d: Dimension, p: Vector3) {
	const e = entries(d);
	const i = e.findIndex((o) => o.x === p.x && o.y === p.y && o.z === p.z);
	if (i >= 0) {
		e.splice(i, 1);
		save(d);
	}
}
