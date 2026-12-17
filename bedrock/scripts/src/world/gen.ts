// Generation of the Sift dimension. Bedrock registers it with a void generator, so the script builds it: chunks near
// players get terrain, then (once their eight neighbours have terrain too, as features spill over chunk edges) their
// features, a first population of creatures and any sculker nest that starts in them.
//
// Markers at the bottom of each chunk record progress, so it survives restarts: the bedrock floor's corner block
// (x0, -64, z0) is written last by the terrain pass, and a barrier at (x0+15, -64, z0+15) marks a decorated chunk.
import { Dimension, system, Vector3, world } from "@minecraft/server";
import { hash, isSift, perm, Rng, sift } from "../util";
import {
	darkSculkDisk, huskRock, humblerHusk, lake, monolith, pallidTree, patch, sculkFormation, sifterNest, spring, W,
} from "./features";
import { buildNest, knownNests, NestInfo, nestBounds, nestChunkFor, planNest, rememberNest } from "./nest";
import { Biome, MIN_Y, SiftTerrain } from "./terrain";

let terrain: SiftTerrain | undefined;
export function siftTerrain(): SiftTerrain {
	if (!terrain) {
		let seed = 0;
		for (const ch of world.seed) seed = (Math.imul(seed, 31) + ch.charCodeAt(0)) | 0;
		terrain = new SiftTerrain(hash(seed, 0x51f7));
	}
	return terrain;
}
export const biomeAt = (p: Vector3) => siftTerrain().biomeAt(p.x, p.z);

/** Hooks other systems register: springs need flowing, and new chunks get their first creatures. */
export const genHooks = {
	spring: (_d: Dimension, _p: Vector3) => {},
	populate: (_d: Dimension, _cx: number, _cz: number, _r: Rng) => {},
};

const ck = (cx: number, cz: number) => `${cx},${cz}`;
const terrainDone = new Set<string>();
const decorDone = new Set<string>();

function corner(d: Dimension, x: number, z: number): string | undefined {
	try {
		return d.getBlock({ x, y: MIN_Y, z })?.typeId;
	} catch {
		return undefined;
	}
}
/** true / false, or undefined while the chunk isn't loaded. */
export function hasTerrain(d: Dimension, cx: number, cz: number): boolean | undefined {
	if (terrainDone.has(ck(cx, cz))) return true;
	const t = corner(d, cx * 16, cz * 16);
	if (t === undefined) return undefined;
	if (t === "minecraft:bedrock") terrainDone.add(ck(cx, cz));
	return t === "minecraft:bedrock";
}
function isDecorated(d: Dimension, cx: number, cz: number): boolean | undefined {
	if (decorDone.has(ck(cx, cz))) return true;
	const t = corner(d, cx * 16 + 15, cz * 16 + 15);
	if (t === undefined) return undefined;
	if (t === "minecraft:barrier") decorDone.add(ck(cx, cz));
	return t === "minecraft:barrier";
}

// ------------------------------------------------------------------ the work queue
interface Job { kind: "terrain" | "decor"; cx: number; cz: number; prio: number; waiters?: (() => void)[] }
const queue = new Map<string, Job>();
let running = false;

function enqueue(kind: Job["kind"], cx: number, cz: number, prio: number, waiter?: () => void) {
	const k = kind + ck(cx, cz);
	const j = queue.get(k);
	if (j) {
		j.prio = Math.min(j.prio, prio);
		if (waiter) (j.waiters ??= []).push(waiter);
		return;
	}
	queue.set(k, { kind, cx, cz, prio, waiters: waiter ? [waiter] : undefined });
	if (!running) {
		running = true;
		system.runJob(worker());
	}
}

function* worker(): Generator<void, void, void> {
	const t = siftTerrain();
	while (queue.size) {
		let best: Job | undefined;
		for (const j of queue.values()) if (!best || j.prio < best.prio || (j.prio === best.prio && j.kind === "terrain" && best.kind === "decor")) best = j;
		const job = best!;
		queue.delete(job.kind + ck(job.cx, job.cz));
		const d = sift();
		try {
			if (job.kind === "terrain") {
				if (hasTerrain(d, job.cx, job.cz) === false) {
					yield* t.generate(d, job.cx, job.cz);
					terrainDone.add(ck(job.cx, job.cz));
				}
			} else if (isDecorated(d, job.cx, job.cz) === false && neighboursReady(d, job.cx, job.cz)) {
				yield* decorate(d, job.cx, job.cz);
			}
		} catch (e) {
			// a chunk that unloads part way through is simply redone (its marker is written last) when it loads again
			if (!/Unloaded|unloaded/.test(String(e))) console.warn(`[sift] generating chunk ${job.cx},${job.cz}: ${e}`);
		}
		for (const w of job.waiters ?? []) w();
		yield;
	}
	running = false;
}

function neighboursReady(d: Dimension, cx: number, cz: number) {
	for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) if (hasTerrain(d, cx + dx, cz + dz) !== true) return false;
	return true;
}

// ------------------------------------------------------------------ decoration
type Place = (w: W, r: Rng, x0: number, z0: number, d: Dimension) => void;
const inSquare = (r: Rng, x0: number, z0: number) => ({ x: x0 + r.int(16), z: z0 + r.int(16) });
const rarity = (n: number, f: Place): Place => (w, r, x0, z0, d) => {
	if (r.int(n) === 0) f(w, r, x0, z0, d);
};
const count = (n: number | ((r: Rng) => number), f: Place): Place => (w, r, x0, z0, d) => {
	const c = typeof n === "number" ? n : n(r);
	for (let i = 0; i < c; i++) f(w, r, x0, z0, d);
};
const atSurface = (fn: (w: W, r: Rng, p: Vector3) => void, biomeFeature: string): Place => (w, r, x0, z0) => {
	const { x, z } = inSquare(r, x0, z0);
	const p = w.surfaceWG(x, z);
	if (p && hasFeature(siftTerrain().biomeAt(x, z), biomeFeature)) fn(w, r, p);
};
const tree = (tall: boolean, name: string): Place => (w, r, x0, z0) => {
	const { x, z } = inSquare(r, x0, z0);
	const top = w.surfaceWG(x, z);
	if (!top || !hasFeature(siftTerrain().biomeAt(x, z), name)) return;
	const t = w.type({ x, y: top.y - 1, z });
	if (t === "sift_unbound:soul_water" || t === "minecraft:water") return; // surface_water_depth_filter: 0
	const p = w.oceanFloor(x, z);
	if (p) pallidTree(w, r, p, tall);
};
const patchOf = (type: string, name: string): Place => atSurface((w, r, p) => patch(w, r, p, type), name);

const FEATURES: Record<string, Place> = {
	soul_water_lake_rare: rarity(14, atSurface((w, r, p) => lake(w, r, p), "soul_water_lake_rare")),
	soul_water_lake_common: rarity(3, atSurface((w, r, p) => lake(w, r, p), "soul_water_lake_common")),
	soulshale_monoliths: rarity(9, atSurface((w, r, p) => monolith(w, r, p, 0.3, 6, 11), "soulshale_monoliths")),
	soulshale_monoliths_rare: rarity(24, atSurface((w, r, p) => monolith(w, r, p, 0.3, 6, 11), "soulshale_monoliths_rare")),
	sifter_nests: rarity(2, atSurface((w, r, p) => sifterNest(w, r, p), "sifter_nests")),
	sifter_nests_rare: rarity(14, atSurface((w, r, p) => sifterNest(w, r, p), "sifter_nests_rare")),
	sculk_formations: rarity(5, atSurface((w, r, p) => sculkFormation(w, r, p), "sculk_formations")),
	sculk_formations_rare: rarity(16, atSurface((w, r, p) => sculkFormation(w, r, p), "sculk_formations_rare")),
	humbler_husks: rarity(7, atSurface((w, r, p) => humblerHusk(w, r, p), "humbler_husks")),
	dark_sculk_disks: count(2, atSurface((w, r, p) => darkSculkDisk(w, r, p), "dark_sculk_disks")),
	soul_water_springs: count(12, (w, r, x0, z0, d) => {
		const { x, z } = inSquare(r, x0, z0);
		const p = { x, y: r.range(MIN_Y + 8, 160), z };
		if (hasFeature(siftTerrain().biomeAt(x, z), "soul_water_springs") && spring(w, p)) genHooks.spring(d, p);
	}),
	pallid_trees_sparse: rarity(3, tree(false, "pallid_trees_sparse")),
	pallid_trees_dense: count((r) => (r.int(4) < 3 ? 4 : 6), tree(false, "pallid_trees_dense")),
	tall_pallid_trees: count((r) => (r.int(4) < 3 ? 1 : 2), tree(true, "tall_pallid_trees")),
	patch_tall_sift_grass: count(3, patchOf("tall_sift_grass", "patch_tall_sift_grass")),
	patch_short_sift_grass: count(6, patchOf("short_sift_grass", "patch_short_sift_grass")),
	patch_teal_sprouts: count(2, patchOf("teal_sprouts", "patch_teal_sprouts")),
	patch_lullaby_bloom: rarity(3, patchOf("lullaby_bloom", "patch_lullaby_bloom")),
	husk_rocks: count(2, (w, r, x0, z0) => {
		const { x, z } = inSquare(r, x0, z0);
		const p = w.surfaceWG(x, z);
		if (p && hasFeature(siftTerrain().biomeAt(x, z), "husk_rocks")) huskRock(w, r, p);
	}),
};

/** Each biome's features in generation-step order, as in its Java biome file. */
const BIOME_FEATURES: Record<Biome, string[]> = {
	[Biome.HUSKLANDS]: ["soul_water_lake_rare", "soulshale_monoliths_rare", "sculk_formations", "humbler_husks", "dark_sculk_disks",
		"soul_water_springs", "husk_rocks", "patch_teal_sprouts"],
	[Biome.HILLS]: ["soul_water_lake_rare", "soulshale_monoliths", "soul_water_springs", "patch_short_sift_grass", "patch_teal_sprouts",
		"patch_lullaby_bloom"],
	[Biome.GROVE]: ["soul_water_lake_rare", "soulshale_monoliths_rare", "sculk_formations_rare", "soul_water_springs", "pallid_trees_dense",
		"tall_pallid_trees", "patch_short_sift_grass", "patch_teal_sprouts", "patch_lullaby_bloom"],
	[Biome.MEADOWS]: ["soul_water_lake_rare", "soulshale_monoliths", "sifter_nests_rare", "soul_water_springs", "pallid_trees_sparse",
		"patch_tall_sift_grass", "patch_short_sift_grass", "patch_teal_sprouts", "patch_lullaby_bloom"],
	[Biome.CANYONS]: ["soul_water_lake_rare", "sifter_nests", "soul_water_springs", "pallid_trees_sparse", "patch_tall_sift_grass",
		"patch_short_sift_grass", "patch_teal_sprouts", "patch_lullaby_bloom"],
	[Biome.WETLANDS]: ["soul_water_lake_common", "sculk_formations_rare", "soul_water_springs", "pallid_trees_sparse", "patch_short_sift_grass",
		"patch_teal_sprouts"],
};
const STEP_ORDER = [
	"soul_water_lake_rare", "soul_water_lake_common", "soulshale_monoliths", "soulshale_monoliths_rare", "sifter_nests", "sifter_nests_rare",
	"sculk_formations", "sculk_formations_rare", "humbler_husks", "dark_sculk_disks", "soul_water_springs", "pallid_trees_sparse",
	"pallid_trees_dense", "tall_pallid_trees", "patch_tall_sift_grass", "husk_rocks", "patch_short_sift_grass", "patch_teal_sprouts",
	"patch_lullaby_bloom",
];
const hasFeature = (b: Biome, f: string) => BIOME_FEATURES[b].includes(f);

function* decorate(d: Dimension, cx: number, cz: number): Generator<void, void, void> {
	const t = siftTerrain();
	const x0 = cx * 16, z0 = cz * 16;
	d.setBlockPermutation({ x: x0 + 15, y: MIN_Y, z: z0 + 15 }, perm("minecraft:barrier"));
	decorDone.add(ck(cx, cz));
	const present = new Set<Biome>();
	for (const [x, z] of [[0, 0], [15, 0], [0, 15], [15, 15], [8, 8]]) present.add(t.biomeAt(x0 + x, z0 + z));
	const w = new W(d);
	for (const name of STEP_ORDER) {
		if (![...present].some((b) => hasFeature(b, name))) continue;
		const r = new Rng(hash(t.seed, cx, cz, STEP_ORDER.indexOf(name), 0xdec0));
		FEATURES[name](w, r, x0, z0, d);
		yield;
	}
	genHooks.populate(d, cx, cz, new Rng(hash(t.seed, cx, cz, 0x5ba1)));
	// a sculker nest starting in this chunk
	const start = nestChunkFor(t, cx, cz);
	if (start.cx === cx && start.cz === cz) {
		const plan = planNest(t, cx, cz);
		if (plan && !knownNests().some((n) => n.x === plan.x && n.z === plan.z)) {
			rememberNest(plan);
			startNest(d, plan);
		}
	}
}

/** Loads the nest's chunks, gives them terrain, then builds it. */
async function placeNest(d: Dimension, plan: NestInfo) {
	const b = nestBounds(plan);
	const area = `sift_unbound:nest_${plan.x}_${plan.z}`;
	try {
		await world.tickingAreaManager.createTickingArea(area, { dimension: d, from: { x: b.minX, y: 0, z: b.minZ }, to: { x: b.maxX, y: 0, z: b.maxZ } });
		await ensureTerrain(d, b.minX >> 4, b.minZ >> 4, b.maxX >> 4, b.maxZ >> 4, 0);
		await new Promise<void>((res, rej) => {
			system.runJob((function* () {
				try {
					yield* buildNest(d, plan);
					res();
				} catch (e) {
					rej(e);
				}
			})());
		});
	} catch (e) {
		console.warn(`[sift] sculker nest at ${plan.x},${plan.z}: ${e}`);
	} finally {
		try {
			world.tickingAreaManager.removeTickingArea(area);
		} catch {
			/* already gone */
		}
	}
}

/** Resolves once every chunk in the range has terrain (they must be loaded). */
export function ensureTerrain(d: Dimension, cx0: number, cz0: number, cx1: number, cz1: number, prio: number): Promise<void> {
	const pending: Promise<void>[] = [];
	for (let cx = cx0; cx <= cx1; cx++) {
		for (let cz = cz0; cz <= cz1; cz++) {
			if (hasTerrain(d, cx, cz) !== true) pending.push(new Promise((res) => enqueue("terrain", cx, cz, prio, res)));
		}
	}
	return Promise.all(pending).then(() => undefined);
}
/** Resolves once every chunk in the range has terrain and features (the ring around it gets terrain too). */
export async function ensureDecorated(d: Dimension, cx0: number, cz0: number, cx1: number, cz1: number, prio: number): Promise<void> {
	await ensureTerrain(d, cx0 - 1, cz0 - 1, cx1 + 1, cz1 + 1, prio);
	const pending: Promise<void>[] = [];
	for (let cx = cx0; cx <= cx1; cx++) {
		for (let cz = cz0; cz <= cz1; cz++) {
			if (isDecorated(d, cx, cz) !== true) pending.push(new Promise((res) => enqueue("decor", cx, cz, prio, res)));
		}
	}
	await Promise.all(pending);
}

// ------------------------------------------------------------------ the scan around players
const RADIUS = 6;
let tick = 0;
export function initGeneration() {
	system.runInterval(() => {
		tick++;
		let d: Dimension;
		try {
			d = sift();
		} catch {
			return;
		}
		for (const p of world.getAllPlayers()) {
			if (!isSift(p.dimension)) continue;
			const pcx = Math.floor(p.location.x / 16), pcz = Math.floor(p.location.z / 16);
			for (let r = 0; r <= RADIUS; r++) {
				for (let dx = -r; dx <= r; dx++) {
					for (let dz = -r; dz <= r; dz++) {
						if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
						const cx = pcx + dx, cz = pcz + dz;
						const has = hasTerrain(d, cx, cz);
						if (has === false) enqueue("terrain", cx, cz, r);
						else if (has && r < RADIUS && isDecorated(d, cx, cz) === false && neighboursReady(d, cx, cz)) enqueue("decor", cx, cz, r + 0.5);
					}
				}
			}
		}
		// finish nests whose building was interrupted (a restart while their chunks loaded)
		if (tick % 30 === 0) {
			for (const n of knownNests()) {
				if (n.built) continue;
				const near = world.getAllPlayers().some((p) => isSift(p.dimension) && Math.abs(p.location.x - n.x) < 128 && Math.abs(p.location.z - n.z) < 128);
				if (near) startNest(d, n);
			}
		}
	}, 10);
}
const building = new Set<string>();
function startNest(d: Dimension, n: NestInfo) {
	const k = `${n.x},${n.z}`;
	if (building.has(k)) return;
	building.add(k);
	void placeNest(d, n).finally(() => building.delete(k));
}
