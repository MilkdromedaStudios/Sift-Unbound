// The Sift's features, ported from the mod's Java features and the vanilla features its configured features use.
import { Block, BlockPermutation, Dimension, Vector3 } from "@minecraft/server";
import {
	above, below, clockwise, Dir, HORIZONTAL, isAir, isLiquid, isReplaceable, opposite, perm, rel, Rng,
} from "../util";

export type Axis = "x" | "y" | "z";
const FACE: Record<Axis, string> = { x: "east", y: "up", z: "south" };
export const pillar = (type: string, axis: Axis) => perm(type, { "minecraft:block_face": FACE[axis] });
export const bottomSlab = (type: string) => perm(type, { "minecraft:vertical_half": "bottom", "sift_unbound:double": false });
export const leaves = (persistent = false) => perm("pallid_leaves", { "sift_unbound:persistent": persistent });
export const axisOf = (d: Dir): Axis => (d.x !== 0 ? "x" : "z");

/** Blocks no feature may overwrite (vanilla's features_cannot_replace, plus the portal). */
const PROTECTED = new Set([
	"minecraft:bedrock", "minecraft:reinforced_deepslate", "minecraft:chest", "minecraft:mob_spawner", "minecraft:end_portal_frame",
	"sift_unbound:sift_portal", "minecraft:barrier",
]);

const SIFT_GROUND = new Set([
	"sift_unbound:sift_grass_block", "sift_unbound:sift_soil", "sift_unbound:sift_sculk", "sift_unbound:dark_sift_sculk", "sift_unbound:sift_sand",
]);

/** Block access for features: reads and writes that quietly fail outside loaded chunks. */
export class W {
	constructor(readonly d: Dimension) {}
	block(p: Vector3): Block | undefined {
		try {
			return this.d.getBlock(p);
		} catch {
			return undefined;
		}
	}
	type(p: Vector3): string | undefined {
		return this.block(p)?.typeId;
	}
	set(p: Vector3, s: BlockPermutation | string): boolean {
		const b = this.block(p);
		if (!b || PROTECTED.has(b.typeId)) return false;
		try {
			b.setPermutation(typeof s === "string" ? perm(s) : s);
			return true;
		} catch {
			return false;
		}
	}
	/** Air or a replaceable plant, and no fluid: what Java features call "replaceable". */
	open(p: Vector3) {
		const t = this.type(p);
		return t !== undefined && isReplaceable(t);
	}
	ground(p: Vector3) {
		const t = this.type(p);
		return t !== undefined && SIFT_GROUND.has(t);
	}
	solid(p: Vector3) {
		const t = this.type(p);
		return t !== undefined && !isReplaceable(t) && !isLiquid(t) && !t.endsWith("leaves");
	}
	/** The first open block above solid, dry ground in this column, within 6 blocks of p's height (Java's surface()). */
	surface(p: Vector3): Vector3 | null {
		for (let dy = 6; dy >= -6; dy--) {
			const q = { x: p.x, y: p.y + dy, z: p.z };
			if (this.open(q) && this.solid(below(q))) return q;
		}
		return null;
	}
	/** WORLD_SURFACE_WG: just above the highest non-air block (fluids count). */
	surfaceWG(x: number, z: number): Vector3 | null {
		try {
			const top = this.d.getTopmostBlock({ x, z });
			return top ? { x, y: top.location.y + 1, z } : null;
		} catch {
			return null;
		}
	}
	/** OCEAN_FLOOR: just above the highest solid block. */
	oceanFloor(x: number, z: number): Vector3 | null {
		const s = this.surfaceWG(x, z);
		if (!s) return null;
		let p = below(s);
		for (let i = 0; i < 64 && !this.solid(p); i++) p = below(p);
		return above(p);
	}
	/** Puts a block only into air, plants or Sift ground (as the mod's features' put()). */
	put(p: Vector3, s: BlockPermutation | string, alsoSoulshale = false) {
		const t = this.type(p);
		if (t === undefined) return;
		if (isReplaceable(t) || SIFT_GROUND.has(t) || (alsoSoulshale && t === "sift_unbound:soulshale")) this.set(p, s);
	}
}

const dirOf = (r: Rng) => HORIZONTAL[r.int(4)];
const uniform = (r: Rng, lo: number, hi: number) => r.range(lo, hi);
const off = (p: Vector3, x: number, y: number, z: number): Vector3 => ({ x: p.x + x, y: p.y + y, z: p.z + z });

// ------------------------------------------------------------------ soul water lake (vanilla LakeFeature)
export function lake(w: W, r: Rng, at: Vector3, min = -64): boolean {
	let o = off(at, -8, 0, -8);
	while (o.y > min + 5 && isAir(w.type(o))) o = below(o);
	if (o.y <= min + 4) return false;
	o = below(o, 4);
	const grid = new Uint8Array(16 * 16 * 8);
	const spots = r.int(4) + 4;
	for (let i = 0; i < spots; i++) {
		const sx = r.next() * 6 + 3, sy = r.next() * 4 + 2, sz = r.next() * 6 + 3;
		const cx = r.next() * (16 - sx - 2) + 1 + sx / 2, cy = r.next() * (8 - sy - 4) + 2 + sy / 2, cz = r.next() * (16 - sz - 2) + 1 + sz / 2;
		for (let x = 1; x < 15; x++) for (let z = 1; z < 15; z++) for (let y = 1; y < 7; y++) {
			const dx = (x - cx) / (sx / 2), dy = (y - cy) / (sy / 2), dz = (z - cz) / (sz / 2);
			if (dx * dx + dy * dy + dz * dz < 1) grid[(x * 16 + z) * 8 + y] = 1;
		}
	}
	const inGrid = (x: number, y: number, z: number) => x >= 0 && x < 16 && z >= 0 && z < 16 && y >= 0 && y < 8 && grid[(x * 16 + z) * 8 + y] === 1;
	const edge = (x: number, y: number, z: number) =>
		!inGrid(x, y, z) && (inGrid(x + 1, y, z) || inGrid(x - 1, y, z) || inGrid(x, y + 1, z) || inGrid(x, y - 1, z) || inGrid(x, y, z + 1) || inGrid(x, y, z - 1));
	for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) for (let y = 0; y < 8; y++) {
		if (!edge(x, y, z)) continue;
		const t = w.type(off(o, x, y, z));
		if (t === undefined || PROTECTED.has(t)) return false;
		if (y >= 4 && isLiquid(t)) return false;
		if (y < 4 && !w.solid(off(o, x, y, z)) && t !== "sift_unbound:soul_water") return false;
	}
	const ichor = perm("soul_water");
	const air = perm("minecraft:air");
	for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) for (let y = 0; y < 8; y++) {
		if (inGrid(x, y, z)) w.set(off(o, x, y, z), y >= 4 ? air : ichor);
	}
	const barrier = perm("soulshale");
	for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) for (let y = 0; y < 8; y++) {
		if (edge(x, y, z) && (y < 4 || r.int(2) !== 0)) {
			const p = off(o, x, y, z);
			if (w.solid(p) && w.type(p) !== "sift_unbound:soul_water") w.set(p, barrier);
		}
	}
	return true;
}

// ------------------------------------------------------------------ soulshale monolith (SoulshaleMonolithFeature)
function weathered(r: Rng): BlockPermutation {
	const roll = r.int(40);
	if (roll === 0) return perm("soul_shard_ore");
	return roll < 6 ? perm("cobbled_soulshale") : roll < 10 ? perm("soulshale") : perm("soulshale_bricks");
}

export function monolith(w: W, r: Rng, origin: Vector3, toppledChance: number, hLo: number, hHi: number): boolean {
	if (!w.ground(below(origin)) || isLiquid(w.type(origin))) return false;
	const front = dirOf(r);
	const right = clockwise(front);
	const h = uniform(r, hLo, hHi);
	const toppled = r.next() < toppledChance;
	const at = (base: Vector3, rr: number, d: number, y = 0) => above(rel(rel(base, right, rr), front, d), y);
	for (let rr = -2; rr <= 2; rr++) {
		for (let d = -2; d <= 1; d++) {
			const p = at(origin, rr, d);
			const corner = Math.abs(rr) === 2 && (d === -2 || d === 1);
			w.put(p, corner ? bottomSlab("polished_soulshale_slab") : perm("polished_soulshale"), true);
			let q = below(p);
			for (let i = 0; i < 6 && w.open(q); i++) {
				w.set(q, "soulshale_bricks");
				q = below(q);
			}
		}
	}
	const standing = toppled ? 1 + r.int(2) : h;
	for (let y = 1; y <= standing; y++) {
		for (let rr = -1; rr <= 1; rr++) {
			for (let d = -1; d <= 0; d++) {
				if (!toppled && y === h && rr !== 0) continue;
				w.put(at(origin, rr, d, y), !toppled && y === h - 1 && rr !== 0 ? bottomSlab("soulshale_brick_slab") : weathered(r), true);
			}
		}
	}
	if (!toppled) {
		const reliefY = Math.max(2, Math.floor(h / 2) + 1);
		for (let d = -1; d <= 0; d++) w.set(at(origin, 0, d, reliefY), "chiseled_soulshale");
	} else {
		const length = h - standing;
		const gap = 1 + r.int(2);
		const breakAt = Math.floor(length / 2) + r.int(2);
		for (let i = 0; i < length; i++) {
			const along = 2 + gap + i + (i >= breakAt ? 1 : 0);
			for (let rr = -1; rr <= 1; rr++) {
				const p = w.surface(at(origin, rr, along));
				if (!p) continue;
				w.put(p, weathered(r), true);
				const relief = rr === 0 && i === Math.floor(length / 2);
				w.put(above(p), relief ? perm("chiseled_soulshale") : weathered(r), true);
			}
		}
	}
	for (let i = 0; i < 10; i++) {
		const p = w.surface(off(origin, r.int(9) - 4, 0, r.int(9) - 4));
		if (!p) continue;
		if (r.int(3) === 0) {
			if (w.ground(below(p))) w.set(below(p), "sift_sculk");
		} else if (isAir(w.type(p))) {
			w.set(p, r.bool() ? perm("cobbled_soulshale") : bottomSlab("cobbled_soulshale_slab"));
		}
	}
	return true;
}

// ------------------------------------------------------------------ sculk formation (SculkFormationFeature)
export function sculkFormation(w: W, r: Rng, origin: Vector3, radius = 5): boolean {
	if (!w.ground(below(origin)) || isLiquid(w.type(origin))) return false;
	for (let dx = -radius; dx <= radius; dx++) {
		for (let dz = -radius; dz <= radius; dz++) {
			const d = Math.sqrt(dx * dx + dz * dz) / radius + (r.next() - 0.5) * 0.35;
			if (d > 1) continue;
			const top = w.surface(off(origin, dx, 0, dz));
			if (!top || !w.ground(below(top))) continue;
			w.set(below(top), d < 0.45 ? "dark_sift_sculk" : "sift_sculk");
			if (d < 0.3) w.set(top, "sift_sculk");
		}
	}
	const count = uniform(r, 2, 5);
	const tallest = uniform(r, 6, 13);
	for (let k = 0; k < count; k++) {
		const angle = r.next() * Math.PI * 2;
		const offset = k === 0 ? 0 : 1.5 + r.next() * radius * 0.5;
		const base = w.surface(off(origin, Math.floor(Math.cos(angle) * offset), 0, Math.floor(Math.sin(angle) * offset)));
		if (base) spire(w, r, base, k === 0 ? tallest : Math.max(3, Math.floor((tallest * (4 + r.int(5))) / 10)));
	}
	return true;
}

function spire(w: W, r: Rng, base: Vector3, h: number) {
	const lean = r.next() * Math.PI * 2;
	const bend = Math.min(7, h * (0.35 + r.next() * 0.35));
	const r0 = 1.2 + h / 8;
	for (let y = -2; y < h; y++) {
		const t = Math.max(0, y) / h;
		const cx = base.x + 0.5 + Math.cos(lean) * bend * t * t;
		const cz = base.z + 0.5 + Math.sin(lean) * bend * t * t;
		const rad = r0 * (1 - t * 0.9) * (1 - t * 0.25) + 0.3;
		for (let bx = Math.floor(cx - rad); bx <= Math.floor(cx + rad); bx++) {
			for (let bz = Math.floor(cz - rad); bz <= Math.floor(cz + rad); bz++) {
				const dist = Math.sqrt((bx + 0.5 - cx) ** 2 + (bz + 0.5 - cz) ** 2);
				if (dist > rad) continue;
				const p = { x: bx, y: base.y + y, z: bz };
				if (w.open(p) || w.ground(p)) {
					const core = dist < rad - 1.3 || t > 0.78;
					w.set(p, core ? "dark_sift_sculk" : "sift_sculk");
				}
			}
		}
	}
}

// ------------------------------------------------------------------ sifter nest (SifterNestFeature)
export function sifterNest(w: W, r: Rng, origin: Vector3): boolean {
	if (!w.ground(below(origin)) || isLiquid(w.type(origin))) return false;
	const rad = 3 + r.int(2);
	for (let dx = -rad; dx <= rad; dx++) {
		for (let dz = -rad; dz <= rad; dz++) {
			const d = Math.sqrt(dx * dx + dz * dz);
			if (d > rad + 0.4) continue;
			const floor = w.surface(off(origin, dx, 0, dz));
			if (!floor) continue;
			if (d > rad - 1) {
				const axis: Axis = Math.abs(dx) > Math.abs(dz) ? "z" : "x";
				w.set(floor, pillar("pallid_wood", axis));
				if (r.int(3) !== 0) w.set(above(floor), pillar("stripped_pallid_wood", axis === "x" ? "z" : "x"));
			} else {
				w.set(below(floor), leaves(true));
				if (r.int(6) === 0) w.set(floor, "lullaby_bloom");
			}
		}
	}
	return true;
}

// ------------------------------------------------------------------ humbler husk (HumblerHuskFeature)
const shell = (axis: Axis) => pillar("husk_shell", axis);

export function humblerHusk(w: W, r: Rng, origin: Vector3, size = 16): boolean {
	if (!w.ground(below(origin)) || isLiquid(w.type(origin))) return false;
	const dir = dirOf(r);
	switch (r.int(3)) {
		case 0:
			huskRibs(w, r, below(origin), dir, size);
			break;
		case 1:
			huskCarapace(w, below(origin, 2), size);
			break;
		default:
			huskSkull(w, r, origin, dir);
	}
	return true;
}

function huskRibs(w: W, r: Rng, base: Vector3, dir: Dir, size: number) {
	const side = clockwise(dir);
	const length = Math.min(size, 12);
	for (let i = 0; i <= length; i++) {
		const t = i / length;
		const radius = 2.5 + 3.0 * Math.sin(t * Math.PI);
		const along = rel(base, dir, i - Math.floor(length / 2));
		w.put(above(along, Math.floor(radius * 1.15)), shell(axisOf(dir)));
		if (i % 3 !== 1 || r.int(6) === 0) continue;
		for (let s = -1; s <= 1; s += 2) {
			for (let a = 0.15; a < Math.PI / 2; a += 0.12) {
				if (r.int(14) === 0) break;
				const across = Math.floor(Math.cos(a) * radius * s + 0.5);
				const up = Math.floor(Math.sin(a) * radius * 1.15);
				w.put(above(rel(along, side, across), up), shell(a > 1.0 ? axisOf(side) : "y"));
			}
		}
	}
	let x = 0, z = 0, heading = 0;
	const turn = (r.next() - 0.5) * 0.25;
	const tailStart = rel(base, opposite(dir), Math.floor(length / 2) + 1);
	for (let i = 0; i < Math.min(Math.floor(size / 2), 8); i++) {
		heading += turn;
		x += Math.sin(heading);
		z += Math.cos(heading);
		const p = w.surface(above(rel(rel(tailStart, opposite(dir), Math.floor(z)), side, Math.floor(x))));
		if (p && i % 2 === 0) {
			w.put(p, shell(axisOf(dir)));
			if (i < size / 4) w.put(above(p), shell("y"));
		}
	}
}

function huskCarapace(w: W, c: Vector3, size: number) {
	const rad = Math.max(5, Math.min(Math.floor(size / 2), 11));
	for (let dx = -rad; dx <= rad; dx++) {
		for (let dz = -rad; dz <= rad; dz++) {
			for (let dy = 0; dy <= rad; dy++) {
				const d = Math.sqrt(dx * dx + dz * dz + dy * dy * 1.4);
				if (d > rad || d < rad - 1.2) continue;
				const hole = Math.sin(dx * 0.9 + dz * 0.4) + Math.cos(dz * 0.8 - dy * 0.7) > 1.25;
				if (!hole) w.put(off(c, dx, dy, dz), shell(dy > rad * 0.6 ? "y" : Math.abs(dx) > Math.abs(dz) ? "z" : "x"));
			}
		}
	}
	for (let dx = -rad + 2; dx <= rad - 2; dx++) {
		w.put(off(c, dx, Math.floor(Math.sqrt(Math.max(0, rad * rad - dx * dx) / 1.4)) + 1, 0), shell("x"));
	}
}

function huskSkull(w: W, r: Rng, base: Vector3, dir: Dir) {
	const side = clockwise(dir);
	const wd = 4, h = 6, l = 5;
	for (let a = -wd; a <= wd; a++) {
		for (let y = -1; y < h; y++) {
			for (let f = -l; f <= l; f++) {
				const wall = Math.abs(a) === wd || y === -1 || y === h - 1 || Math.abs(f) === l;
				if (!wall) continue;
				const eye = f === l && y >= 2 && y <= 3 && (a === -2 || a === -1 || a === 1 || a === 2);
				const broken = r.int(9) === 0 && y > 0;
				if (!eye && !broken) w.put(above(rel(rel(base, side, a), dir, f), y), shell("y"));
			}
		}
	}
	for (let a = -wd + 1; a <= wd - 1; a++) {
		for (let f = l + 1; f <= l + 4; f++) w.put(below(rel(rel(base, side, a), dir, f)), shell(axisOf(dir)));
		if (a % 2 === 0) w.put(rel(rel(base, side, a), dir, l + 4), shell("y"));
	}
}

// ------------------------------------------------------------------ small vanilla features
/** minecraft:disk of dark sift sculk over sand, soil and grass. */
export function darkSculkDisk(w: W, r: Rng, origin: Vector3) {
	const rad = uniform(r, 2, 5);
	for (let dx = -rad; dx <= rad; dx++) {
		for (let dz = -rad; dz <= rad; dz++) {
			if (dx * dx + dz * dz > rad * rad) continue;
			for (let dy = 1; dy >= -1; dy--) {
				const p = off(origin, dx, dy, dz);
				const t = w.type(p);
				if (t === "sift_unbound:sift_sand" || t === "sift_unbound:sift_soil" || t === "sift_unbound:sift_grass_block") w.set(p, "dark_sift_sculk");
			}
		}
	}
}

/** minecraft:block_blob of husk shell on Sift ground. */
export function huskRock(w: W, r: Rng, origin: Vector3, min = -64) {
	let o = origin;
	while (o.y > min + 3) {
		if (!isAir(w.type(below(o))) && w.ground(below(o))) break;
		o = below(o);
	}
	if (o.y <= min + 3) return;
	for (let i = 0; i < 3; i++) {
		const xr = r.int(2), yr = r.int(2), zr = r.int(2);
		const rr = (xr + yr + zr) * 0.333 + 0.5;
		for (let x = -xr; x <= xr; x++) for (let y = -yr; y <= yr; y++) for (let z = -zr; z <= zr; z++) {
			if (x * x + y * y + z * z <= rr * rr) w.set(off(o, x, y, z), shell("y"));
		}
		o = off(o, -1 + r.int(2), -r.int(2), -1 + r.int(2));
	}
}

/** minecraft:spring_feature: an ichor spring in a wall (four solid sides counting the floor, one open). */
export function spring(w: W, at: Vector3): Vector3 | null {
	const valid = (t: string | undefined) => t === "sift_unbound:soulshale" || t === "sift_unbound:sift_soil" || t === "sift_unbound:sift_sculk";
	if (!valid(w.type(above(at))) || !valid(w.type(below(at)))) return null;
	const t = w.type(at);
	if (!isAir(t) && !valid(t)) return null;
	let rocks = 0, holes = 0;
	for (const p of [...HORIZONTAL.map((d) => rel(at, d)), below(at)]) {
		const tp = w.type(p);
		if (valid(tp)) rocks++;
		if (isAir(tp)) holes++;
	}
	if (rocks !== 4 || holes !== 1) return null;
	w.set(at, perm("soul_water", { "sift_unbound:level": 0, "sift_unbound:falling": true }));
	return at;
}

export function plant(w: W, p: Vector3, type: string): boolean {
	if (!isAir(w.type(p)) || !w.ground(below(p))) return false;
	if (type === "tall_sift_grass") return tallGrass(w, p);
	return w.set(p, type);
}

export function tallGrass(w: W, p: Vector3): boolean {
	if (!isAir(w.type(above(p)))) return false;
	w.set(p, perm("tall_sift_grass", { "minecraft:multi_block_part": 0 }));
	w.set(above(p), perm("tall_sift_grass", { "minecraft:multi_block_part": 1 }));
	return true;
}

/** minecraft:random_patch: 24 tries spread over +-7 blocks (triangular) and +-3 vertically. */
export function patch(w: W, r: Rng, origin: Vector3, type: string) {
	for (let i = 0; i < 24; i++) {
		const p = off(origin, r.int(8) - r.int(8), r.int(4) - r.int(4), r.int(8) - r.int(8));
		plant(w, p, type);
	}
}

// ------------------------------------------------------------------ pallid trees (straight and cherry trunk placers, cherry foliage)
export interface TreeShape { radius: number; height: number; cornerHole: number; hanging: number; hangingExt: number; wideHole: number }
export const PALLID: TreeShape = { radius: 3, height: 4, cornerHole: 0.3, hanging: 0.45, hangingExt: 0.55, wideHole: 0.2 };
export const TALL_PALLID: TreeShape = { radius: 4, height: 5, cornerHole: 0.25, hanging: 0.5, hangingExt: 0.6, wideHole: 0.25 };

const canGrowThrough = (t: string | undefined) => t !== undefined && (isReplaceable(t) || t === "sift_unbound:pallid_leaves" || t === "sift_unbound:pallid_sapling");

export function pallidTree(w: W, r: Rng, base: Vector3, tall: boolean): boolean {
	const ground = w.type(below(base));
	if (!ground || !(w.ground(below(base)) || ground === "minecraft:dirt" || ground === "minecraft:grass_block")) return false;
	const height = tall ? 9 + r.int(3) + r.int(2) : 7 + r.int(4) + r.int(3);
	for (let y = 0; y <= height + 1; y++) {
		const rad = y < 1 ? 0 : y >= height - 1 ? 2 : 1; // two-layer feature size: room above the trunk
		for (let dx = -rad; dx <= rad; dx++) for (let dz = -rad; dz <= rad; dz++) {
			if (!canGrowThrough(w.type(off(base, dx, y, dz)))) return false;
		}
	}
	const log = pillar("pallid_log", "y");
	w.set(below(base), "sift_soil");
	const attachments: Vector3[] = [];
	if (!tall) {
		for (let y = 0; y < height; y++) if (canGrowThrough(w.type(above(base, y)))) w.set(above(base, y), log);
		attachments.push(above(base, height));
	} else {
		const branches = r.int(3) < 2 ? 1 : 2;
		const first = dirOf(r);
		const trunkTop = branches === 2 ? height - 1 : height;
		for (let y = 0; y < trunkTop; y++) if (canGrowThrough(w.type(above(base, y)))) w.set(above(base, y), log);
		attachments.push(above(base, trunkTop));
		for (let b = 0; b < branches; b++) {
			const dir = b === 0 ? first : opposite(first);
			const startY = height + uniform(r, -4, -3);
			const endY = height + uniform(r, -1, 0);
			const lengthH = uniform(r, 2, 3);
			let p = above(base, startY);
			for (let i = 1; i <= lengthH; i++) {
				p = rel(p, dir);
				if (p.y < base.y + endY) p = above(p);
				if (canGrowThrough(w.type(p))) w.set(p, pillar("pallid_log", axisOf(dir)));
			}
			while (p.y < base.y + endY) {
				p = above(p);
				if (canGrowThrough(w.type(p))) w.set(p, log);
			}
			attachments.push(above(p));
		}
	}
	const shape = tall ? TALL_PALLID : PALLID;
	for (const a of attachments) cherryFoliage(w, r, a, shape);
	return true;
}

function cherryFoliage(w: W, r: Rng, pos: Vector3, s: TreeShape) {
	const rr = s.radius - 1;
	const leaf = leaves(false);
	const placed = new Set<string>();
	const tryLeaf = (p: Vector3) => {
		if (canGrowThrough(w.type(p)) && w.type(p) !== "sift_unbound:pallid_leaves") {
			w.set(p, leaf);
			placed.add(`${p.x},${p.y},${p.z}`);
		} else if (w.type(p) === "sift_unbound:pallid_leaves") placed.add(`${p.x},${p.y},${p.z}`);
	};
	const skip = (dx: number, y: number, dz: number, range: number) => {
		const ax = Math.abs(dx), az = Math.abs(dz);
		if (y === -1) return (ax === range || az === range) && r.next() < s.wideHole;
		const corner = ax === range && az === range;
		if (range > 2) return corner || (ax + az > range * 2 - 2 && r.next() < s.cornerHole);
		return corner && r.next() < s.cornerHole;
	};
	const row = (range: number, y: number) => {
		if (range < 0) return;
		for (let dx = -range; dx <= range; dx++) for (let dz = -range; dz <= range; dz++) {
			if (!skip(dx, y, dz, range)) tryLeaf(off(pos, dx, y, dz));
		}
	};
	const hangingRow = (range: number, y: number) => {
		row(range, y);
		for (let dx = -range; dx <= range; dx++) for (let dz = -range; dz <= range; dz++) {
			if (Math.abs(dx) !== range && Math.abs(dz) !== range) continue;
			const p = off(pos, dx, y, dz);
			if (!placed.has(`${p.x},${p.y},${p.z}`) || r.next() >= s.hanging) continue;
			const b1 = below(p);
			tryLeaf(b1);
			if (r.next() < s.hangingExt) tryLeaf(below(b1));
		}
	};
	row(rr - 2, s.height - 3);
	row(rr - 1, s.height - 4);
	for (let y = s.height - 5; y >= 0; y--) row(rr, y);
	hangingRow(rr, -1);
	hangingRow(rr - 1, -2);
}
