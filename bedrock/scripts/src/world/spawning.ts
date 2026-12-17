// Natural spawning in the Sift. Bedrock's spawn rules can't see the Sift's biomes (the dimension is a script-built void
// world), so the script runs the spawn cycle itself from the Java biome tables (worldgen/biome/*.json
// natural_mob_spawns), the sculker nest's spawn overrides and each mob's checkSpawnRules:
// - monsters: sifters on Sift ground at any light; sculkers on Sift ground with raw light < 4, or on any solid block
//   at the dimension's 0-7 monster light with no block light (caves); never in peaceful;
// - creatures: on Sift ground; nuzzles want light > 6; blubs also spawn in ichor; a few groups when a chunk is made;
// - soul wisps: in the air or over ichor.
import { Difficulty, Dimension, Player, system, Vector3, world } from "@minecraft/server";
import { guard, randInt, Rng, sift } from "../util";
import { biomeAt, genHooks } from "./gen";
import { nestAt } from "./nest";
import { BIOME_IDS, SEA_LEVEL } from "./terrain";
import { ichorChanged } from "../fluid";

type Cat = "monster" | "creature" | "ambient";
interface Entry { type: string; min: number; max: number; weight: number }
const E = (type: string, min: number, max: number, weight: number): Entry => ({ type: `sift_unbound:${type}`, min, max, weight });

const TABLES: Record<string, Record<Cat, Entry[]>> = {
	husklands: {
		creature: [E("blub", 1, 3, 6)],
		monster: [E("sculk_prowler", 1, 3, 120), E("scavenger", 1, 2, 60), E("seedling", 1, 2, 10)],
		ambient: [E("soul_wisp", 1, 3, 10)],
	},
	lullaby_hills: {
		creature: [E("blub", 2, 4, 10), E("nuzzle", 2, 4, 8), E("echo_golem", 1, 1, 2)],
		monster: [E("sculk_prowler", 1, 2, 100), E("seedling", 2, 4, 30), E("nester", 1, 2, 15), E("pollinator", 1, 2, 15), E("sentinel", 1, 2, 20), E("sprout", 1, 1, 10), E("harmonizer", 1, 1, 1)],
		ambient: [E("soul_wisp", 1, 3, 10)],
	},
	pallid_grove: {
		creature: [E("blub", 2, 5, 12)],
		monster: [E("sculk_prowler", 1, 2, 100), E("seedling", 2, 3, 20), E("sentinel", 1, 2, 15), E("sprout", 1, 1, 8)],
		ambient: [E("soul_wisp", 1, 3, 16)],
	},
	sift_meadows: {
		creature: [E("blub", 2, 4, 10), E("nuzzle", 2, 4, 8), E("slabber", 1, 2, 5), E("echo_golem", 1, 1, 2)],
		monster: [E("sculk_prowler", 1, 2, 100), E("seedling", 2, 4, 40), E("nester", 1, 2, 25), E("pollinator", 1, 2, 20), E("sentinel", 1, 2, 25), E("sprout", 1, 1, 12), E("harmonizer", 1, 1, 1)],
		ambient: [E("soul_wisp", 1, 3, 10)],
	},
	sifter_canyons: {
		creature: [E("blub", 2, 4, 10), E("nuzzle", 2, 4, 8)],
		monster: [E("seedling", 2, 4, 45), E("nester", 1, 3, 30), E("pollinator", 1, 2, 20), E("sentinel", 1, 2, 30), E("sprout", 1, 1, 15), E("harmonizer", 1, 1, 2)],
		ambient: [E("soul_wisp", 1, 3, 10)],
	},
	soul_wetlands: {
		creature: [E("blub", 3, 6, 14), E("slabber", 1, 2, 5)],
		monster: [E("sculk_prowler", 1, 1, 60), E("pollinator", 1, 2, 20), E("sprout", 1, 1, 8)],
		ambient: [E("soul_wisp", 2, 4, 30)],
	},
};
/** structure/sculker_nest.json spawn_overrides */
const NEST_MONSTERS = [E("sculk_prowler", 1, 2, 10), E("scavenger", 1, 1, 6)];

// Java's per-player caps (70 / 10 / 15 for the 17x17 chunks around a player), scaled to the smaller area searched here
const CAP: Record<Cat, number> = { monster: 30, creature: 10, ambient: 8 };
const CAP_RANGE = 72;
/** spawn positions tried per player each cycle (many miss: open sea, walls, light) */
const ATTEMPTS: Record<Cat, number> = { monster: 4, creature: 3, ambient: 2 };
const SIFT_GROUND = new Set(["sift_unbound:sift_grass_block", "sift_unbound:sift_soil", "sift_unbound:sift_sculk", "sift_unbound:dark_sift_sculk", "sift_unbound:sift_sand"]);
const ICHOR = "sift_unbound:soul_water";
const SCULKERS = new Set(["sift_unbound:sculk_prowler", "sift_unbound:scavenger"]);
const FAMILY: Record<Cat, string> = { monster: "monster", creature: "animal", ambient: "ambient" };

function pick(list: Entry[], r: () => number): Entry | undefined {
	let total = 0;
	for (const e of list) total += e.weight;
	let n = Math.floor(r() * total);
	for (const e of list) if ((n -= e.weight) < 0) return e;
	return undefined;
}
function countAround(d: Dimension, at: Vector3, cat: Cat): number {
	try {
		let n = d.getEntities({ location: at, maxDistance: CAP_RANGE, families: [FAMILY[cat]] }).length;
		if (cat === "creature") n += d.getEntities({ location: at, maxDistance: CAP_RANGE, type: "sift_unbound:echo_golem" }).length;
		return n;
	} catch {
		return 99;
	}
}

function typeAt(d: Dimension, p: Vector3): string | undefined {
	try {
		return d.getBlock(p)?.typeId;
	} catch {
		return undefined;
	}
}
const open = (t: string | undefined) => t === "minecraft:air" || t?.startsWith("sift_unbound:short_") || t === "sift_unbound:tall_sift_grass" || t === "sift_unbound:teal_sprouts";

/** Java's spawn rules for one mob at one position (feet block `p`). */
function canSpawn(d: Dimension, type: string, p: Vector3, cat: Cat): boolean {
	const feet = typeAt(d, p), head = typeAt(d, { x: p.x, y: p.y + 1, z: p.z }), floor = typeAt(d, { x: p.x, y: p.y - 1, z: p.z });
	if (cat === "ambient") return feet === "minecraft:air" || floor === ICHOR; // SoulWisp.checkWispSpawnRules
	if (type === "sift_unbound:blub" && (feet === ICHOR || (floor === ICHOR && feet === "minecraft:air"))) return true;
	if (!open(feet) || !(open(head) || head === undefined)) return false;
	if (!floor || open(floor) || floor === ICHOR || floor.includes("leaves") || floor === "minecraft:bedrock" || floor === "minecraft:barrier") return false;
	const siftGround = SIFT_GROUND.has(floor);
	if (!siftGround && !SCULKERS.has(type)) return false;
	let light = 15, sky = 15;
	try {
		light = d.getLightLevel(p);
		sky = d.getSkyLightLevel(p);
	} catch {
		/* unloaded */
	}
	if (type === "sift_unbound:nuzzle") return light > 6;
	if (SCULKERS.has(type)) {
		// Monster.checkMonsterSpawnRules (no block light, raw light <= 0..7) || Sift ground in the dark
		const blockLight = Math.max(0, light - sky);
		return (siftGround && light < 4) || (blockLight === 0 && light <= randInt(8));
	}
	return true;
}

function spawnGroup(d: Dimension, entry: Entry, at: Vector3, cat: Cat, r: () => number): number {
	const n = entry.min + Math.floor(r() * (entry.max - entry.min + 1));
	let made = 0;
	for (let i = 0; i < n * 3 && made < n; i++) {
		const p = i === 0 ? at : { x: at.x + Math.floor(r() * 7) - 3, y: at.y, z: at.z + Math.floor(r() * 7) - 3 };
		const q = settle(d, p, cat);
		if (!q || !canSpawn(d, entry.type, q, cat)) continue;
		try {
			const e = d.spawnEntity(entry.type, { x: q.x + 0.5, y: q.y + (cat === "ambient" ? 1.5 : 0), z: q.z + 0.5 }, { initialRotation: r() * 360 });
			if (cat === "creature") e.addTag("sift_unbound:natural");
			made++;
		} catch {
			/* no room */
		}
	}
	return made;
}
/** Finds standing room near p: drops through air to the ground, or climbs out of the ground by a few blocks. */
function settle(d: Dimension, p: Vector3, cat: Cat): Vector3 | undefined {
	let y = p.y;
	for (let i = 0; i < 6; i++) {
		const t = typeAt(d, { x: p.x, y, z: p.z });
		if (t === undefined) return undefined;
		if (!open(t) && t !== ICHOR) y++;
		else break;
	}
	for (let i = 0; i < 12; i++) {
		const below = typeAt(d, { x: p.x, y: y - 1, z: p.z });
		if (below === undefined) return undefined;
		if (open(below) && cat !== "ambient") y--;
		else break;
	}
	return { x: p.x, y, z: p.z };
}

/** A spawn position 24-64 blocks from the player: the surface, or for monsters often a cave below it. */
function spawnSpot(d: Dimension, p: Player, cat: Cat): Vector3 | undefined {
	// Java spawns anywhere in the loaded chunks 24-128 blocks out; Bedrock only keeps a few chunks around a player ticking
	const a = Math.random() * Math.PI * 2, r = 24 + Math.random() * 28;
	const x = Math.floor(p.location.x + Math.cos(a) * r), z = Math.floor(p.location.z + Math.sin(a) * r);
	let top: number | undefined;
	try {
		if (!d.isChunkLoaded({ x, y: 0, z })) return undefined;
		top = d.getTopmostBlock({ x, z })?.location.y;
	} catch {
		return undefined;
	}
	if (top === undefined) return undefined;
	if (cat === "monster" && Math.random() < 0.5) {
		// Java picks a random height up to the surface: caves and the nest get their share
		const y = -60 + Math.floor(Math.random() * (top + 60));
		const q = settle(d, { x, y, z }, cat);
		if (q && q.y < top) return q;
	}
	if (cat === "ambient") return { x, y: Math.max(top, SEA_LEVEL - 1) + 1 + Math.floor(Math.random() * 6), z };
	// the topmost block may be grass or a sprout: stand on the ground beneath it
	return settle(d, { x, y: top + 1, z }, cat);
}

function tableFor(at: Vector3) {
	return TABLES[BIOME_IDS[biomeAt(at)]];
}
function cycle(cat: Cat) {
	const d = sift();
	const players = d.getPlayers();
	if (!players.length) return;
	if (!world.gameRules.doMobSpawning) return;
	if (cat === "monster" && world.getDifficulty() === Difficulty.Peaceful) return;
	for (const p of players) for (let attempt = 0; attempt < ATTEMPTS[cat]; attempt++) {
		if (countAround(d, p.location, cat) >= CAP[cat]) break;
		const at = spawnSpot(d, p, cat);
		if (!at) continue;
		// no spawning right next to any player (Java: 24 blocks)
		if (players.some((o) => (o.location.x - at.x) ** 2 + (o.location.z - at.z) ** 2 < 24 * 24)) continue;
		const nest = cat === "monster" ? nestAt(at) : undefined;
		const list = nest ? NEST_MONSTERS : tableFor(at)?.[cat];
		if (!list) continue;
		const entry = pick(list, Math.random);
		if (entry) spawnGroup(d, entry, at, cat, Math.random);
	}
}

/** WorldGenRegion.spawnOriginalMobs: a chunk's first creatures (creature_spawn_probability 0.1 by default). */
function populate(d: Dimension, cx: number, cz: number, r: Rng) {
	const rnd = () => r.next();
	if (rnd() >= 0.1) return;
	const x = cx * 16 + Math.floor(rnd() * 16), z = cz * 16 + Math.floor(rnd() * 16);
	let top: number | undefined;
	try {
		top = d.getTopmostBlock({ x, z })?.location.y;
	} catch {
		return;
	}
	if (top === undefined) return;
	const at = { x, y: top + 1, z };
	const entry = pick(tableFor(at)?.creature ?? [], rnd);
	if (entry) spawnGroup(d, entry, at, "creature", rnd);
}

export function initSpawning() {
	genHooks.populate = (d, cx, cz, r) => {
		try {
			populate(d, cx, cz, r);
		} catch (err) {
			console.warn(`[sift] populate: ${err}`);
		}
	};
	genHooks.spring = (d, p) => ichorChanged(d, p);
	// monsters every second, creatures every 20 s (Java: every 400 ticks), wisps every 4 s
	system.runInterval(guard("spawn.monster", () => cycle("monster")), 20);
	system.runInterval(guard("spawn.creature", () => cycle("creature")), 400);
	system.runInterval(guard("spawn.ambient", () => cycle("ambient")), 80);
}
