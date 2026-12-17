// Sculker nests (SculkerNest.java): a dim sculk cavern 26 blocks under the surface, with ichor pools, spires, a chest on an
// obsidian plinth and the Monarch, reached by a tunnel climbing to a soulshale doorway. Placed by random spread (spacing
// 30 chunks, separation 12, salt 7341823) under the Sift Meadows, Husklands and Lullaby Hills.
import { Dimension, Vector3 } from "@minecraft/server";
import { clockwise, Dir, hash, HORIZONTAL, loadJson, opposite, perm, rel, Rng, saveJson } from "../util";
import { W } from "./features";
import { Biome, SiftTerrain } from "./terrain";

export const RX = 15, RY = 8, DEPTH = 26;
const SPACING = 30, SEPARATION = 12, SALT = 7341823;
const NEST_BIOMES = new Set([Biome.MEADOWS, Biome.HUSKLANDS, Biome.HILLS]);

export interface NestInfo { x: number; y: number; z: number; door: number; exitY: number; built: boolean }

/** The nest start chunk of the 30x30-chunk region holding chunk (cx, cz), if that region has one. */
export function nestChunkFor(t: SiftTerrain, cx: number, cz: number): { cx: number; cz: number } {
	const rx = Math.floor(cx / SPACING), rz = Math.floor(cz / SPACING);
	const r = new Rng(hash(t.seed, rx, rz, SALT));
	return { cx: rx * SPACING + r.int(SPACING - SEPARATION), cz: rz * SPACING + r.int(SPACING - SEPARATION) };
}

/** Where the nest in this start chunk goes, or null when the biome or depth rule it out (Java's findGenerationPoint). */
export function planNest(t: SiftTerrain, cx: number, cz: number): NestInfo | null {
	const x = cx * 16 + 8, z = cz * 16 + 8;
	if (!NEST_BIOMES.has(t.biomeAt(x, z))) return null;
	const surface = t.heightAt(x, z) + 1;
	const cy = surface - DEPTH;
	if (cy - RY < -64 + 8) return null;
	const r = new Rng(hash(t.seed, cx, cz, SALT, 1));
	const door = r.int(4);
	const run = DEPTH + 4;
	const dir = HORIZONTAL[door];
	const exit = rel({ x, y: cy, z }, dir, RX + run);
	const exitSurface = t.heightAt(exit.x, exit.z) + 1;
	return { x, y: cy, z, door, exitY: Math.max(cy + 4, exitSurface), built: false };
}

/** The chunk range a nest touches (for loading it and generating its terrain first). */
export function nestBounds(n: NestInfo) {
	const dir = HORIZONTAL[n.door];
	const reach = RX + (n.exitY - n.y) + 4;
	const far = rel(n, dir, reach);
	const minX = Math.min(n.x - RX - 2, far.x - 3), maxX = Math.max(n.x + RX + 2, far.x + 3);
	const minZ = Math.min(n.z - RX - 2, far.z - 3), maxZ = Math.max(n.z + RX + 2, far.z + 3);
	return { minX, maxX, minZ, maxZ, minY: n.y - RY - 2, maxY: n.exitY + 6 };
}

const NESTS_PROP = "sift_unbound:nests";
export function knownNests(): NestInfo[] {
	return loadJson<NestInfo[]>(NESTS_PROP, []);
}
export function rememberNest(n: NestInfo) {
	const all = knownNests().filter((o) => !(o.x === n.x && o.z === n.z));
	all.push(n);
	saveJson(NESTS_PROP, all.slice(-200));
}
/** Whether a point is inside a built nest's cavern or tunnel (for the "Into the Ravines" advancement and nest spawns). */
export function nestAt(p: Vector3): NestInfo | undefined {
	for (const n of knownNests()) {
		const b = nestBounds(n);
		if (p.x >= b.minX && p.x <= b.maxX && p.z >= b.minZ && p.z <= b.maxZ && p.y >= b.minY && p.y <= b.maxY) {
			const dx = p.x - n.x, dz = p.z - n.z, dy = p.y - n.y;
			if (dx * dx + dz * dz <= (RX + 2) ** 2 && Math.abs(dy) <= RY + 2) return n;
			const dir = HORIZONTAL[n.door];
			const along = (p.x - n.x) * dir.x + (p.z - n.z) * dir.z;
			const across = Math.abs((p.x - n.x) * dir.z - (p.z - n.z) * dir.x);
			if (along > RX - 4 && across <= 3) return n;
		}
	}
	return undefined;
}

function cellHash(p: Vector3) {
	return ((((p.x * 73856093) ^ (p.y * 19349663) ^ (p.z * 83492791)) % 1000) + 1000) % 1000;
}

/** Builds the whole nest; every chunk it touches must be loaded and already have terrain. */
export function* buildNest(d: Dimension, n: NestInfo): Generator<void, void, void> {
	const w = new W(d);
	const c = { x: n.x, y: n.y, z: n.z };
	const door: Dir = HORIZONTAL[n.door];
	const air = perm("minecraft:air"), sculk = perm("sift_sculk"), dark = perm("dark_sift_sculk");
	for (let dx = -RX - 2; dx <= RX + 2; dx++) {
		for (let dz = -RX - 2; dz <= RX + 2; dz++) {
			for (let dy = -RY - 2; dy <= RY + 2; dy++) {
				const p = { x: c.x + dx, y: c.y + dy, z: c.z + dz };
				const wobble = Math.sin(dx * 0.7) * 0.06 + Math.cos(dz * 0.6) * 0.06;
				const e = (dx * dx + dz * dz) / (RX * RX) + (dy > 0 ? (dy * dy) / (RY * RY) : (dy * dy) / 9) + wobble;
				if (dy >= -3 && e < 1) w.set(p, air);
				else if (e < 1.35 || (dy < -3 && dy >= -5 && dx * dx + dz * dz < RX * RX)) w.set(p, cellHash(p) % 5 === 0 ? dark : dy <= -3 ? dark : sculk);
			}
			if ((dz & 3) === 0) yield;
		}
	}
	const layout = new Rng(hash(n.x, n.y, n.z, 99));
	for (let i = 0; i < 4; i++) {
		const pool = { x: c.x + layout.int(17) - 8, y: c.y - 4, z: c.z + layout.int(17) - 8 };
		for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
			const p = { x: pool.x + dx, y: pool.y, z: pool.z + dz };
			if (dx * dx + dz * dz <= 4 && (p.x - c.x) ** 2 + (p.z - c.z) ** 2 > 16) w.set(p, "soul_water");
		}
	}
	for (let i = 0; i < 7; i++) {
		const a = layout.next() * Math.PI * 2;
		const r = 6 + layout.next() * 7;
		const base = { x: c.x + Math.floor(Math.cos(a) * r), y: c.y - 3, z: c.z + Math.floor(Math.sin(a) * r) };
		const h = 3 + layout.int(6);
		for (let y = 0; y < h; y++) w.set({ x: base.x, y: base.y + y, z: base.z }, y > h - 3 ? dark : sculk);
	}
	for (let i = 0; i < 24; i++) {
		const p = { x: c.x + layout.int(2 * RX + 1) - RX, y: c.y + layout.int(RY + 4) - 3, z: c.z + layout.int(2 * RX + 1) - RX };
		if (w.type(p) === "sift_unbound:sift_sculk") w.set(p, "soul_shard_ore");
	}
	// the chest on its obsidian plinth, across from the door
	const plinth = rel({ x: c.x, y: c.y - 3, z: c.z }, opposite(door), RX - 4);
	for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) w.set({ x: plinth.x + dx, y: plinth.y, z: plinth.z + dz }, "minecraft:obsidian");
	const chestAt = { x: plinth.x, y: plinth.y + 1, z: plinth.z };
	w.set(chestAt, perm("minecraft:chest", { "minecraft:cardinal_direction": door.name }));
	try {
		d.runCommand(`loot insert ${chestAt.x} ${chestAt.y} ${chestAt.z} loot "sift_unbound/chests/sculker_nest"`);
	} catch (e) {
		console.warn(`[sift] nest chest loot: ${e}`);
	}
	// the tunnel up to the doorway
	const side = clockwise(door);
	const steps = n.exitY - (c.y - 3);
	for (let i = 0; i <= steps + 2; i++) {
		const floor = rel({ x: c.x, y: c.y - 3 + Math.min(i, steps), z: c.z }, door, RX - 3 + i);
		for (let s = -2; s <= 2; s++) {
			for (let y = -1; y <= 5; y++) {
				const p = rel({ x: floor.x, y: floor.y + y, z: floor.z }, side, s);
				const inside = Math.abs(s) <= 1 && y >= 0 && y <= 3;
				if (inside) w.set(p, air);
				else if (!(w.type(p) === "minecraft:air") || y === -1) w.set(p, sculk);
			}
		}
		yield;
	}
	const top = rel({ x: c.x, y: n.exitY, z: c.z }, door, RX - 3 + steps + 1);
	for (let s = -2; s <= 2; s++) {
		for (let y = 0; y <= 4; y++) {
			if (Math.abs(s) === 2 || y === 4) w.set(rel({ x: top.x, y: top.y + y, z: top.z }, side, s), y === 4 && s === 0 ? "chiseled_soulshale" : "polished_soulshale");
		}
	}
	// the Monarch, once
	try {
		const yaw = { north: 180, east: -90, south: 0, west: 90 }[door.name];
		const monarch = d.spawnEntity("sift_unbound:monarch", { x: c.x + 0.5, y: c.y - 3, z: c.z + 0.5 });
		monarch.setRotation({ x: 0, y: yaw });
	} catch (e) {
		console.warn(`[sift] nest monarch: ${e}`);
	}
	n.built = true;
	rememberNest(n);
}
