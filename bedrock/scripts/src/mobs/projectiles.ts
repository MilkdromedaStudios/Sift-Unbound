// The four projectiles (entity/projectile/*.java), flown by the script on top of the JSON projectile component:
// - Sentinel Quill: homes in on its target for 10 ticks, lives 100, crit sparks, never hurts sifters;
// - Soul Bolt: slow, homes after tick 6, bursts after 90 ticks or on impact into a soulsick cloud, never hurts sculkers;
// - Pollen Glob: arcs, sticks where it lands and bursts 3 s after the throw (or on hitting someone) into slowing goo;
// - Monarch Feather: hangs in the air for a while, then darts at the nearest player; never hurts sculkers.
import { Dimension, Entity, EntityComponentTypes, Player, system, Vector3, world } from "@minecraft/server";
import { addCloud, dust, dustBurst, drip } from "../fx";
import { applySoulsick } from "../soulsick";
import { guard, len, norm, particle, sound, valid } from "../util";
import { eye, hurt, isSculker, isSifter, nearby } from "./core";

export const QUILL = "sift_unbound:sentinel_quill";
export const BOLT = "sift_unbound:soul_bolt";
export const GLOB = "sift_unbound:pollen_glob";
export const FEATHER = "sift_unbound:monarch_feather";

interface Flight {
	e: Entity;
	kind: string;
	age: number;
	owner?: Entity;
	target?: Entity;
	/** feathers: ticks to hang before darting */
	delay?: number;
	stuck?: boolean;
	burst?: boolean;
}
const flights = new Map<string, Flight>();
/** Ids of projectiles the script launched (so the spawn hook doesn't take them for a mob's own shot). */
export const scripted = new Set<string>();

function setVelocity(e: Entity, v: Vector3) {
	try {
		e.clearVelocity();
		e.applyImpulse(v);
	} catch {
		try {
			e.getComponent(EntityComponentTypes.Projectile)?.shoot(v);
		} catch {
			/* gone */
		}
	}
}
function velocity(e: Entity): Vector3 {
	try {
		return e.getVelocity();
	} catch {
		return { x: 0, y: 0, z: 0 };
	}
}
/** Java's shoot(x, y, z, speed, inaccuracy): direction plus gaussian spread x 0.0075 x inaccuracy. */
export function aimed(dir: Vector3, speed: number, inaccuracy: number): Vector3 {
	const n = norm(dir);
	const g = () => {
		let u = 0, v = 0;
		while (u === 0) u = Math.random();
		while (v === 0) v = Math.random();
		return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
	};
	const s = 0.0075 * inaccuracy;
	const d = { x: n.x + g() * s, y: n.y + g() * s, z: n.z + g() * s };
	return { x: d.x * speed, y: d.y * speed, z: d.z * speed };
}

/** Launches a scripted projectile from a point. */
export function launchProjectile(d: Dimension, kind: string, from: Vector3, v: Vector3, owner?: Entity, extra: Partial<Flight> = {}): Entity | undefined {
	let e: Entity;
	try {
		e = d.spawnEntity(kind, from);
	} catch {
		return undefined;
	}
	scripted.add(e.id);
	const proj = e.getComponent(EntityComponentTypes.Projectile);
	try {
		if (proj && owner) proj.owner = owner;
		if (proj) proj.shoot(v);
		else setVelocity(e, v);
	} catch {
		setVelocity(e, v);
	}
	flights.set(e.id, { e, kind, age: 0, owner, ...extra });
	return e;
}

// ------------------------------------------------------------------ bursts
function globBurst(d: Dimension, at: Vector3, owner: Entity | undefined) {
	sound(d, "random.pop", at, 1, 0.7);
	sound(d, "mob.slime.small", at, 1, 1.3);
	dustBurst(d, at, 0xe8c83a, 20, 0.6, 0.4, 0.6);
	for (const e of nearby(d, at, 1.8, (e) => !isSifter(e))) hurt(e, 2, owner);
	addCloud({
		d, at: { x: at.x, y: at.y, z: at.z }, radius: 2.2, shrink: 0.01, life: 100, hex: 0xe8c83a, every: 20, owner: owner?.id,
		apply: (e) => {
			if (isSifter(e)) return;
			e.addEffect("slowness", 40, { amplifier: 1 });
		},
	});
}
function boltBurst(d: Dimension, at: Vector3, owner: Entity | undefined) {
	sound(d, "mob.allay.idle", at, 0.5, 0.6);
	sound(d, "particle.soul_escape", at, 1.5, 0.8);
	for (let i = 0; i < 16; i++) particle(d, "minecraft:sculk_soul_particle", { x: at.x + (Math.random() - 0.5) * 1.2, y: at.y + Math.random() * 0.6, z: at.z + (Math.random() - 0.5) * 1.2 });
	addCloud({
		d, at: { x: at.x, y: at.y, z: at.z }, radius: 2.0, shrink: 0.008, life: 120, hex: 0x4fcdd5, particle: "minecraft:sculk_soul_particle", every: 20, owner: owner?.id,
		apply: (e) => {
			if (!isSculker(e)) applySoulsick(e, 60, 0);
		},
	});
}
function finish(f: Flight) {
	if (f.burst) return;
	f.burst = true;
	flights.delete(f.e.id);
	let at: Vector3 | undefined;
	let d: Dimension | undefined;
	try {
		at = f.e.location;
		d = f.e.dimension;
	} catch {
		/* already gone */
	}
	if (at && d) {
		if (f.kind === GLOB) globBurst(d, at, f.owner);
		if (f.kind === BOLT) boltBurst(d, at, f.owner);
	}
	try {
		f.e.remove();
	} catch {
		/* gone */
	}
}

function nearestPlayer(d: Dimension, at: Vector3, r: number): Player | undefined {
	try {
		return d.getPlayers({ location: at, maxDistance: r, closest: 1, excludeGameModes: ["Creative" as never, "Spectator" as never] })[0];
	} catch {
		return undefined;
	}
}

function fly(f: Flight) {
	const e = f.e;
	if (!valid(e)) {
		flights.delete(f.e.id);
		return;
	}
	f.age++;
	const d = e.dimension, l = e.location;
	switch (f.kind) {
		case QUILL: {
			if (f.age > 100) return finish(f);
			if (f.age <= 10 && valid(f.target)) {
				const v = velocity(e), sp = Math.max(0.6, len(v));
				const want = norm({ x: eye(f.target).x - l.x, y: eye(f.target).y - 0.2 - l.y, z: eye(f.target).z - l.z });
				const cur = norm(v);
				setVelocity(e, { x: (cur.x + (want.x - cur.x) * 0.3) * sp, y: (cur.y + (want.y - cur.y) * 0.3) * sp, z: (cur.z + (want.z - cur.z) * 0.3) * sp });
			}
			if (f.age % 2 === 0) particle(d, "minecraft:critical_hit_emitter", l);
			break;
		}
		case BOLT: {
			if (f.age > 90) return finish(f);
			if (f.age > 6 && valid(f.target)) {
				const v = velocity(e), sp = Math.max(0.3, len(v));
				const tl = f.target.location;
				const want = norm({ x: tl.x - l.x, y: tl.y + 0.9 - l.y, z: tl.z - l.z });
				const cur = norm(v);
				setVelocity(e, { x: (cur.x + (want.x - cur.x) * 0.12) * sp, y: (cur.y + (want.y - cur.y) * 0.12) * sp, z: (cur.z + (want.z - cur.z) * 0.12) * sp });
			}
			particle(d, f.age % 3 === 0 ? "minecraft:soul_particle" : "minecraft:blue_flame_particle", l);
			break;
		}
		case GLOB: {
			if (f.age >= 60) return finish(f);
			if (f.age % 4 === 0) drip(d, { x: l.x, y: l.y - 0.1, z: l.z }, 0xe8c83a);
			break;
		}
		case FEATHER: {
			if (f.age > 400) return finish(f);
			if (f.delay !== undefined && f.delay > 0) {
				f.delay--;
				setVelocity(e, { x: 0, y: 0, z: 0 });
				if (f.age % 5 === 0) particle(d, "minecraft:sculk_soul_particle", { x: l.x, y: l.y + 0.2, z: l.z });
				if (f.delay === 0) {
					const p = nearestPlayer(d, l, 32);
					if (!p) return finish(f);
					const to = eye(p);
					setVelocity(e, aimed({ x: to.x - l.x, y: to.y - l.y, z: to.z - l.z }, 1.1, 0));
					sound(d, "mob.phantom.swoop", l, 0.6, 1.4);
				}
			} else dust(d, l, 0x2a6f78);
			break;
		}
	}
}

export function initProjectiles() {
	system.runInterval(() => {
		for (const f of [...flights.values()]) {
			try {
				fly(f);
			} catch (err) {
				console.warn(`[sift] projectile: ${err}`);
			}
		}
	}, 1);
	// hits
	world.afterEvents.projectileHitEntity.subscribe(guard("proj.hitEntity", (ev) => {
		const f = flights.get(ev.projectile.id);
		if (!f) return;
		if (f.kind === GLOB || f.kind === BOLT) finish(f);
		else flights.delete(f.e.id);
	}));
	world.afterEvents.projectileHitBlock.subscribe(guard("proj.hitBlock", (ev) => {
		const f = flights.get(ev.projectile.id);
		if (!f) return;
		if (f.kind === BOLT) finish(f);
		else if (f.kind === GLOB) f.stuck = true; // waits out its fuse where it landed
		else if (f.kind === QUILL || f.kind === FEATHER) flights.delete(f.e.id);
	}));
	// who each projectile spares
	world.beforeEvents.entityHurt.subscribe((ev) => {
		const pr = ev.damageSource.damagingProjectile;
		if (!pr) return;
		const t = pr.typeId, victim = ev.hurtEntity;
		if (t === QUILL && isSifter(victim)) ev.cancel = true;
		else if ((t === BOLT || t === FEATHER) && isSculker(victim)) ev.cancel = true;
		else if (t === GLOB && isSifter(victim) && ev.damageSource.damagingEntity && isSifter(ev.damageSource.damagingEntity)) ev.cancel = true;
	});
	// a player's thrown pollen glob
	world.afterEvents.entitySpawn.subscribe(guard("proj.spawn", (ev) => {
		const e = ev.entity;
		if (e.typeId !== GLOB || scripted.has(e.id) || flights.has(e.id)) return;
		let owner: Entity | undefined;
		try {
			owner = e.getComponent(EntityComponentTypes.Projectile)?.owner;
		} catch {
			/* none */
		}
		if (owner instanceof Player) flights.set(e.id, { e, kind: GLOB, age: 0, owner });
	}));
	system.runInterval(() => {
		if (scripted.size > 500) scripted.clear();
	}, 1200);
}
