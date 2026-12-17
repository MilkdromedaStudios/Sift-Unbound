// Shared helpers: identifiers, vectors, random numbers, safe block access and small conveniences.
import {
	Block, BlockPermutation, Dimension, Entity, EntityComponentTypes, GameMode, ItemStack, Player, RawMessage, system, Vector3, world,
} from "@minecraft/server";

export const NS = "sift_unbound";
export const id = (name: string) => (name.includes(":") ? name : `${NS}:${name}`);
export const SIFT_ID = "sift_unbound:the_sift";
export const OVERWORLD_ID = "minecraft:overworld";

export const sift = () => world.getDimension(SIFT_ID);
export const overworld = () => world.getDimension("overworld");
export const isSift = (d: Dimension | undefined) => d?.id === SIFT_ID;

// ------------------------------------------------------------------ vectors
export const vec = (x: number, y: number, z: number): Vector3 => ({ x, y, z });
export const add = (a: Vector3, b: Vector3): Vector3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
export const sub = (a: Vector3, b: Vector3): Vector3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
export const scale = (a: Vector3, s: number): Vector3 => ({ x: a.x * s, y: a.y * s, z: a.z * s });
export const len = (a: Vector3) => Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z);
export const dist2 = (a: Vector3, b: Vector3) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2;
export const hdist2 = (a: Vector3, b: Vector3) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
export const norm = (a: Vector3): Vector3 => {
	const l = len(a);
	return l < 1e-9 ? { x: 0, y: 0, z: 0 } : scale(a, 1 / l);
};
export const flat = (a: Vector3): Vector3 => ({ x: a.x, y: 0, z: a.z });
export const lerp = (a: Vector3, b: Vector3, t: number): Vector3 => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t });
export const floorV = (a: Vector3): Vector3 => ({ x: Math.floor(a.x), y: Math.floor(a.y), z: Math.floor(a.z) });
export const centre = (p: Vector3): Vector3 => ({ x: p.x + 0.5, y: p.y + 0.5, z: p.z + 0.5 });
export const bottomCentre = (p: Vector3): Vector3 => ({ x: p.x + 0.5, y: p.y, z: p.z + 0.5 });
export const above = (p: Vector3, n = 1): Vector3 => ({ x: p.x, y: p.y + n, z: p.z });
export const below = (p: Vector3, n = 1): Vector3 => ({ x: p.x, y: p.y - n, z: p.z });
export const key = (p: Vector3) => `${p.x},${p.y},${p.z}`;
export const unkey = (k: string): Vector3 => {
	const [x, y, z] = k.split(",").map(Number);
	return { x, y, z };
};
export const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
/** Rotates a horizontal vector by an angle in radians (as Java's Vec3.yRot). */
export const yRot = (a: Vector3, rad: number): Vector3 => {
	const c = Math.cos(rad), s = Math.sin(rad);
	return { x: a.x * c + a.z * s, y: a.y, z: a.z * c - a.x * s };
};

// ------------------------------------------------------------------ horizontal directions (clockwise from north)
export interface Dir { name: "north" | "east" | "south" | "west"; x: number; z: number }
export const NORTH: Dir = { name: "north", x: 0, z: -1 };
export const EAST: Dir = { name: "east", x: 1, z: 0 };
export const SOUTH: Dir = { name: "south", x: 0, z: 1 };
export const WEST: Dir = { name: "west", x: -1, z: 0 };
export const HORIZONTAL: Dir[] = [NORTH, EAST, SOUTH, WEST];
export const clockwise = (d: Dir) => HORIZONTAL[(HORIZONTAL.indexOf(d) + 1) % 4];
export const opposite = (d: Dir) => HORIZONTAL[(HORIZONTAL.indexOf(d) + 2) % 4];
export const rel = (p: Vector3, d: Dir, n = 1): Vector3 => ({ x: p.x + d.x * n, y: p.y, z: p.z + d.z * n });
export const SIX: Vector3[] = [vec(0, 1, 0), vec(0, -1, 0), vec(1, 0, 0), vec(-1, 0, 0), vec(0, 0, 1), vec(0, 0, -1)];
/** Yaw (degrees) an entity faces when it looks along this direction. */
export const yawOf = (d: Dir) => ({ north: 180, east: -90, south: 0, west: 90 })[d.name];

// ------------------------------------------------------------------ random numbers
/** A small seeded generator (mulberry32), for repeatable world generation. */
export class Rng {
	private s: number;
	constructor(seed: number) {
		this.s = seed >>> 0;
	}
	next(): number {
		let t = (this.s = (this.s + 0x6d2b79f5) >>> 0);
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	}
	int(n: number) {
		return Math.floor(this.next() * n);
	}
	range(lo: number, hi: number) {
		return lo + this.int(hi - lo + 1);
	}
	bool() {
		return this.next() < 0.5;
	}
	pick<T>(a: T[]): T {
		return a[this.int(a.length)];
	}
}
export const rand = Math.random;
export const randInt = (n: number) => Math.floor(Math.random() * n);
export const randRange = (lo: number, hi: number) => lo + randInt(hi - lo + 1);
/** Hash of integers into 32 bits, used to seed per-chunk generators. */
export function hash(...n: number[]) {
	let h = 0x811c9dc5;
	for (const v of n) {
		h = Math.imul(h ^ (v | 0), 0x01000193);
		h ^= h >>> 13;
		h = Math.imul(h, 0x5bd1e995);
		h ^= h >>> 15;
	}
	return h >>> 0;
}

// ------------------------------------------------------------------ blocks
export function blockAt(d: Dimension, p: Vector3): Block | undefined {
	try {
		return d.getBlock(p);
	} catch {
		return undefined;
	}
}
export function typeAt(d: Dimension, p: Vector3): string | undefined {
	return blockAt(d, p)?.typeId;
}
const permCache = new Map<string, BlockPermutation>();
export function perm(type: string, states?: Record<string, string | number | boolean>): BlockPermutation {
	const k = states ? type + JSON.stringify(states) : type;
	let p = permCache.get(k);
	if (!p) {
		p = BlockPermutation.resolve(id(type), states);
		permCache.set(k, p);
	}
	return p;
}
export function setBlock(d: Dimension, p: Vector3, type: string | BlockPermutation): boolean {
	try {
		const b = d.getBlock(p);
		if (!b) return false;
		if (typeof type === "string") b.setPermutation(perm(type));
		else b.setPermutation(type);
		return true;
	} catch {
		return false;
	}
}
export const isAir = (t: string | undefined) => t === "minecraft:air" || t === "minecraft:cave_air" || t === "minecraft:void_air";
/** Plants, grass, snow layers and other blocks anything may replace. */
const REPLACEABLE = new Set([
	"minecraft:short_grass", "minecraft:tall_grass", "minecraft:fern", "minecraft:large_fern", "minecraft:snow_layer", "minecraft:deadbush",
	"minecraft:vine", "minecraft:glow_lichen", "minecraft:sculk_vein", "minecraft:fire", "minecraft:soul_fire", "minecraft:seagrass",
	"minecraft:short_dry_grass", "minecraft:tall_dry_grass", "minecraft:bush", "minecraft:leaf_litter",
	"sift_unbound:short_sift_grass", "sift_unbound:tall_sift_grass", "sift_unbound:teal_sprouts",
]);
export function isReplaceable(t: string | undefined) {
	return t === undefined || isAir(t) || REPLACEABLE.has(t);
}
export const isLiquid = (t: string | undefined) =>
	t === "minecraft:water" || t === "minecraft:flowing_water" || t === "minecraft:lava" || t === "minecraft:flowing_lava" || t === "sift_unbound:soul_water";
export const isIchor = (t: string | undefined) => t === "sift_unbound:soul_water";

/** Blocks the Sift's own features may grow over: soil, sand, sculk, grass, soulshale. */
export function isSiftGround(b: Block | undefined) {
	try {
		return !!b && b.hasTag("sift_unbound:sift_ground");
	} catch {
		return false;
	}
}

// ------------------------------------------------------------------ entities
export function valid(e: Entity | undefined): e is Entity {
	try {
		return !!e && e.isValid;
	} catch {
		return false;
	}
}
export function health(e: Entity) {
	return e.getComponent(EntityComponentTypes.Health);
}
export function isSurvival(p: Player) {
	const m = p.getGameMode();
	return m === GameMode.Survival || m === GameMode.Adventure;
}
export function familyOf(e: Entity) {
	return e.getComponent(EntityComponentTypes.TypeFamily);
}
export function hasFamily(e: Entity, f: string) {
	try {
		return !!familyOf(e)?.hasTypeFamily(f);
	} catch {
		return false;
	}
}
export function heldItem(p: Player): ItemStack | undefined {
	return p.getComponent(EntityComponentTypes.Inventory)?.container?.getItem(p.selectedSlotIndex);
}
export function setHeldItem(p: Player, item: ItemStack | undefined) {
	p.getComponent(EntityComponentTypes.Inventory)?.container?.setItem(p.selectedSlotIndex, item);
}
/** Gives an item to a player, dropping it at their feet when the inventory is full. */
export function give(p: Player, item: ItemStack) {
	const left = p.getComponent(EntityComponentTypes.Inventory)?.container?.addItem(item);
	if (left) p.dimension.spawnItem(left, p.location);
}
/** Uses up one of the held stack (not in creative). */
export function consumeHeld(p: Player, n = 1) {
	if (p.getGameMode() === GameMode.Creative) return;
	const it = heldItem(p);
	if (!it) return;
	if (it.amount > n) {
		it.amount -= n;
		setHeldItem(p, it);
	} else setHeldItem(p, undefined);
}
/** Damages the held tool by one, honouring Unbreaking; breaks it when worn out. */
export function wearHeld(p: Player, n = 1) {
	if (p.getGameMode() === GameMode.Creative) return;
	const it = heldItem(p);
	const dur = it?.getComponent("minecraft:durability");
	if (!it || !dur) return;
	const unbreaking = it.getComponent("minecraft:enchantable")?.getEnchantment("unbreaking")?.level ?? 0;
	for (let i = 0; i < n; i++) {
		if (unbreaking > 0 && Math.random() > 1 / (unbreaking + 1)) continue;
		dur.damage += 1;
	}
	if (dur.damage >= dur.maxDurability) {
		setHeldItem(p, undefined);
		p.playSound("random.break");
	} else setHeldItem(p, it);
}

// ------------------------------------------------------------------ text and sound
export const tr = (key: string, ...w: (string | RawMessage)[]): RawMessage =>
	w.length ? { translate: key, with: { rawtext: w.map((x) => (typeof x === "string" ? { text: x } : x)) } } : { translate: key };
export function overlay(p: Player, msg: RawMessage) {
	try {
		p.onScreenDisplay.setActionBar(msg);
	} catch {
		/* the player left */
	}
}
export function sound(d: Dimension, name: string, at: Vector3, volume = 1, pitch = 1) {
	try {
		d.playSound(name, at, { volume, pitch });
	} catch {
		/* unloaded */
	}
}
export function particle(d: Dimension, name: string, at: Vector3) {
	try {
		d.spawnParticle(name, at);
	} catch {
		/* unloaded */
	}
}
/** Like Java's sendParticles: count particles spread over a box around a point. */
export function burst(d: Dimension, name: string, at: Vector3, count: number, sx: number, sy: number, sz: number) {
	for (let i = 0; i < count; i++) {
		particle(d, name, { x: at.x + (Math.random() * 2 - 1) * sx, y: at.y + (Math.random() * 2 - 1) * sy, z: at.z + (Math.random() * 2 - 1) * sz });
	}
}
export function playersNear(d: Dimension, at: Vector3, r: number): Player[] {
	try {
		return d.getPlayers({ location: at, maxDistance: r });
	} catch {
		return [];
	}
}

// ------------------------------------------------------------------ scheduling
/** Runs a callback, logging instead of propagating errors (one failing system must not stop the others). */
export function guard<A extends unknown[]>(name: string, fn: (...a: A) => void): (...a: A) => void {
	return (...a: A) => {
		try {
			fn(...a);
		} catch (e) {
			console.warn(`[sift] ${name}: ${e}${e instanceof Error && e.stack ? "\n" + e.stack : ""}`);
		}
	};
}
export function every(ticks: number, name: string, fn: () => void) {
	return system.runInterval(guard(name, fn), ticks);
}
export const later = (ticks: number, fn: () => void) => system.runTimeout(guard("later", fn), ticks);
export const now = () => system.currentTick;

/** World-wide JSON stored in a dynamic property. */
export function loadJson<T>(prop: string, fallback: T): T {
	try {
		const s = world.getDynamicProperty(prop);
		return typeof s === "string" ? (JSON.parse(s) as T) : fallback;
	} catch {
		return fallback;
	}
}
export function saveJson(prop: string, value: unknown) {
	world.setDynamicProperty(prop, JSON.stringify(value));
}

/** Reads a custom block state (the typings only know vanilla state names). */
export function stateVal(p: BlockPermutation | undefined, name: string): string | number | boolean | undefined {
	return (p as unknown as { getState(n: string): string | number | boolean | undefined } | undefined)?.getState(name);
}
