// The mob framework: every Sift mob gets a "brain" (its Java goals and aiStep the JSON behaviours can't express), a
// target the script can see, animation timers for the client properties, and Java's armour damage reduction.
import { Dimension, Entity, EntityComponentTypes, EntityDamageCause, GameMode, Player, system, Vector3, world } from "@minecraft/server";
import { dist2, guard, valid } from "../util";

export interface Brain<S = Record<string, unknown>> {
	/** fresh state for a newly seen mob */
	init(e: Entity): S;
	/** every tick */
	tick?(e: Entity, s: S & MobState, t: number): void;
	/** the mob was hurt (after the damage) */
	hurt?(e: Entity, s: S & MobState, attacker: Entity | undefined, cause: string, damage: number): void;
	/** the mob landed a melee hit */
	hit?(e: Entity, s: S & MobState, victim: Entity): void;
	/** before the mob is hurt: may change or cancel the damage (read-only world) */
	beforeHurt?(e: Entity, s: S & MobState, ev: { cancel: boolean; damage: number; cause: string; attacker?: Entity }): void;
	/** first time the mob appears in the world (spawned or born) */
	spawned?(e: Entity, s: S & MobState, cause: string): void;
	died?(e: Entity, s: S & MobState, killer: Entity | undefined): void;
	/** a player used an item on the mob; return true to cancel the vanilla interaction. Runs in a before-event, where
	 * the world can't change: do the work in system.run. */
	interact?(e: Entity, s: S & MobState, p: Player, item: string | undefined): boolean;
	/** how far it looks for a target (0 = it doesn't hunt) */
	follow?: number;
	/** also hunts sifters */
	huntsSifters?: boolean;
	armor?: number;
}
export interface MobState {
	target?: Entity;
	lastHurtBy?: Entity;
	lastHurtAt: number;
	anims: Map<string, { t: number; max: number }>;
	born: number;
}

const brains = new Map<string, Brain<any>>();
const mobs = new Map<string, { e: Entity; s: MobState & Record<string, unknown>; b: Brain<any> }>();

export function brain<S>(typeId: string, b: Brain<S>) {
	brains.set(typeId, b);
}
/** Runs a mob's interaction as if the player had used `item` on it (the event hook and /scriptevent debugging). */
export function interactAs(e: Entity, p: Player, item: string | undefined): boolean {
	const m = mobs.get(e.id);
	if (!m?.b.interact) return false;
	return m.b.interact(m.e, m.s, p, item);
}
export function stateOf<S>(e: Entity): (S & MobState) | undefined {
	return mobs.get(e.id)?.s as (S & MobState) | undefined;
}
export function tracked(typeId?: string): Entity[] {
	const out: Entity[] = [];
	for (const m of mobs.values()) if (!typeId || m.e.typeId === typeId) out.push(m.e);
	return out;
}

function track(e: Entity): boolean {
	if (mobs.has(e.id)) return false;
	const b = brains.get(e.typeId);
	if (!b) return false;
	const s = Object.assign(b.init(e) as object, { lastHurtAt: -1000, anims: new Map(), born: system.currentTick }) as MobState & Record<string, unknown>;
	mobs.set(e.id, { e, s, b });
	return true;
}

// ------------------------------------------------------------------ animation properties
/** Starts a timed animation: the float property falls from 1 to 0 over `ticks` (Java's xxxAnim counters). */
export function anim(e: Entity, prop: string, ticks: number) {
	const m = mobs.get(e.id);
	if (!m) return;
	m.s.anims.set(prop, { t: ticks, max: ticks });
	setProp(e, prop, 1);
}
/** Holds a float property at a value (for states the script tracks itself). */
export function setProp(e: Entity, prop: string, v: number | boolean) {
	try {
		const full = prop.includes(":") ? prop : `sift_unbound:${prop}`;
		if (e.getProperty(full) !== v) e.setProperty(full, v);
	} catch {
		/* removed */
	}
}
function tickAnims(e: Entity, s: MobState) {
	for (const [prop, a] of s.anims) {
		a.t--;
		if (a.t <= 0) {
			s.anims.delete(prop);
			setProp(e, prop, 0);
		} else if (a.t % 2 === 0) setProp(e, prop, Math.round((a.t / a.max) * 100) / 100);
	}
}

// ------------------------------------------------------------------ targets
export function alive(e: Entity | undefined): e is Entity {
	if (!valid(e)) return false;
	try {
		const h = e.getComponent(EntityComponentTypes.Health);
		return !h || h.currentValue > 0;
	} catch {
		return false;
	}
}
export function targetable(e: Entity) {
	if (e instanceof Player) {
		const m = e.getGameMode();
		return m === GameMode.Survival || m === GameMode.Adventure;
	}
	return true;
}
export function isSifter(e: Entity) {
	try {
		return !!e.getComponent(EntityComponentTypes.TypeFamily)?.hasTypeFamily("sifter");
	} catch {
		return false;
	}
}
export function isSculker(e: Entity) {
	try {
		return !!e.getComponent(EntityComponentTypes.TypeFamily)?.hasTypeFamily("sculker");
	} catch {
		return false;
	}
}
/** Is there a clear line between two entities' eyes? */
export function canSee(a: Entity, b: Entity): boolean {
	try {
		const from = a.getHeadLocation(), to = b.getHeadLocation();
		const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
		const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
		if (dist < 0.01) return true;
		const hit = a.dimension.getBlockFromRay(from, { x: dx / dist, y: dy / dist, z: dz / dist }, { maxDistance: dist, includeLiquidBlocks: false, includePassableBlocks: false });
		return !hit;
	} catch {
		return false;
	}
}
/** The mob's current target as far as the script knows: who hurt it last, else the nearest visible prey. */
export function targetOf(e: Entity): Entity | undefined {
	const m = mobs.get(e.id);
	if (!m) return undefined;
	const s = m.s, b = m.b, range = b.follow ?? 0;
	if (!range) return undefined;
	const t = s.target;
	if (alive(t) && t.dimension.id === e.dimension.id && targetable(t) && dist2(t.location, e.location) <= range * range) return t;
	s.target = undefined;
	return undefined;
}
function acquire(e: Entity, s: MobState, b: Brain) {
	const range = b.follow ?? 0;
	if (!range) return;
	if (alive(s.target) && targetable(s.target) && s.target.dimension.id === e.dimension.id && dist2(s.target.location, e.location) <= range * range) return;
	s.target = undefined;
	let best: Entity | undefined, bestD = Infinity;
	try {
		for (const p of e.dimension.getPlayers({ location: e.location, maxDistance: range })) {
			if (!targetable(p)) continue;
			const d2 = dist2(p.location, e.location);
			if (d2 < bestD && canSee(e, p)) {
				best = p;
				bestD = d2;
			}
		}
		if (b.huntsSifters) {
			for (const o of e.dimension.getEntities({ location: e.location, maxDistance: range, families: ["sifter"] })) {
				const d2 = dist2(o.location, e.location);
				if (d2 < bestD && canSee(e, o)) {
					best = o;
					bestD = d2;
				}
			}
		}
	} catch {
		/* unloaded */
	}
	s.target = best;
}

// ------------------------------------------------------------------ helpers for brains
export function hurt(victim: Entity, amount: number, by?: Entity, cause: EntityDamageCause = EntityDamageCause.entityAttack) {
	try {
		return victim.applyDamage(amount, by ? { cause, damagingEntity: by } : { cause });
	} catch {
		return false;
	}
}
/** Knocks an entity away from a point (Java's push / setDeltaMovement on hit). */
export function push(victim: Entity, from: Vector3, horizontal: number, vertical: number) {
	const dx = victim.location.x - from.x, dz = victim.location.z - from.z;
	const l = Math.sqrt(dx * dx + dz * dz) || 1;
	try {
		victim.applyKnockback({ x: (dx / l) * horizontal, z: (dz / l) * horizontal }, vertical);
	} catch {
		/* immovable */
	}
}
/** Sets a mob's motion (players are knocked back instead, since impulses don't apply to them). */
export function launch(e: Entity, v: Vector3) {
	try {
		if (e instanceof Player) e.applyKnockback({ x: v.x, z: v.z }, v.y);
		else {
			e.clearVelocity();
			e.applyImpulse(v);
		}
	} catch {
		/* no physics */
	}
}
export function onGround(e: Entity) {
	try {
		return e.isOnGround;
	} catch {
		return false;
	}
}
export function eye(e: Entity) {
	try {
		return e.getHeadLocation();
	} catch {
		return e.location;
	}
}
export function healBy(e: Entity, amount: number) {
	const h = e.getComponent(EntityComponentTypes.Health);
	if (h) h.setCurrentValue(Math.min(h.effectiveMax, h.currentValue + amount));
}
export function nearby(d: Dimension, at: Vector3, r: number, filter?: (e: Entity) => boolean): Entity[] {
	try {
		return d.getEntities({ location: at, maxDistance: r, excludeTypes: ["minecraft:item", "minecraft:xp_orb"] })
			.filter((e) => !!e.getComponent(EntityComponentTypes.Health) && (!filter || filter(e)));
	} catch {
		return [];
	}
}

// ------------------------------------------------------------------ armour (Java CombatRules)
const ARMOR_CAUSES = new Set(["entityAttack", "projectile", "entityExplosion", "blockExplosion", "fire", "fireTick", "lava", "contact", "anvil", "fallingBlock", "thorns", "stalactite", "stalagmite", "maceSmash", "ramAttack", "piston", "flyIntoWall"]);
function armourReduce(damage: number, armor: number) {
	const g = Math.min(20, Math.max(armor * 0.2, armor - damage / 2));
	return damage * (1 - g / 25);
}

export function initMobs() {
	for (const id of ["overworld", "nether", "the_end", "sift_unbound:the_sift"]) {
		try {
			for (const e of world.getDimension(id).getEntities()) track(e);
		} catch {
			/* no such dimension */
		}
	}
	world.afterEvents.entitySpawn.subscribe(guard("mobs.spawn", (ev) => {
		const e = ev.entity;
		if (!valid(e)) return;
		if (track(e)) {
			const m = mobs.get(e.id)!;
			m.b.spawned?.(e, m.s, ev.cause);
		}
	}));
	world.afterEvents.entityLoad.subscribe(guard("mobs.load", (ev) => track(ev.entity)));
	world.beforeEvents.entityRemove.subscribe((ev) => {
		mobs.delete(ev.removedEntity.id);
	});
	world.afterEvents.entityDie.subscribe(guard("mobs.die", (ev) => {
		const m = mobs.get(ev.deadEntity.id);
		if (!m) return;
		mobs.delete(ev.deadEntity.id);
		m.b.died?.(m.e, m.s, ev.damageSource.damagingEntity);
	}));
	world.beforeEvents.entityHurt.subscribe((ev) => {
		const m = mobs.get(ev.hurtEntity.id);
		if (!m) return;
		const cause = ev.damageSource.cause;
		if (m.b.armor && ARMOR_CAUSES.has(cause)) ev.damage = armourReduce(ev.damage, m.b.armor);
		if (m.b.beforeHurt) {
			const box = { cancel: false, damage: ev.damage, cause, attacker: ev.damageSource.damagingEntity };
			m.b.beforeHurt(m.e, m.s, box);
			ev.cancel = box.cancel;
			ev.damage = box.damage;
		}
	});
	world.afterEvents.entityHurt.subscribe(guard("mobs.hurt", (ev) => {
		const src = ev.damageSource;
		let attacker = src.damagingEntity;
		if (!attacker && src.damagingProjectile) {
			try {
				attacker = src.damagingProjectile.getComponent(EntityComponentTypes.Projectile)?.owner;
			} catch {
				/* gone */
			}
		}
		const m = mobs.get(ev.hurtEntity.id);
		if (m) {
			m.s.lastHurtAt = system.currentTick;
			if (attacker && attacker.id !== m.e.id) {
				m.s.lastHurtBy = attacker;
				if (m.b.follow && targetable(attacker)) m.s.target = attacker;
			}
			m.b.hurt?.(m.e, m.s, attacker, src.cause, ev.damage);
		}
		// melee hits landed by a Sift mob
		if (src.cause === "entityAttack" && src.damagingEntity) {
			const am = mobs.get(src.damagingEntity.id);
			if (am?.b.hit) am.b.hit(am.e, am.s, ev.hurtEntity);
		}
	}));
	world.beforeEvents.playerInteractWithEntity.subscribe((ev) => {
		const m = mobs.get(ev.target.id);
		if (!m?.b.interact) return;
		try {
			if (m.b.interact(m.e, m.s, ev.player, ev.itemStack?.typeId)) ev.cancel = true;
		} catch (err) {
			console.warn(`[sift] ${m.e.typeId} interact: ${err}`);
		}
	});
	system.runInterval(() => {
		const t = system.currentTick;
		for (const [k, m] of mobs) {
			if (!valid(m.e)) {
				mobs.delete(k);
				continue;
			}
			try {
				if (m.s.anims.size) tickAnims(m.e, m.s);
				if (m.b.follow && (t + m.s.born) % 20 === 0) acquire(m.e, m.s, m.b);
				m.b.tick?.(m.e, m.s, t);
			} catch (err) {
				// a mob at the edge of the loaded area may touch an unloaded chunk: it carries on next tick
				if (!/Unloaded/.test(String(err))) console.warn(`[sift] ${m.e.typeId}: ${err}`);
			}
		}
	}, 1);
}
