// The sculkers: the Stalker (SculkProwler), the Scavenger and the Monarch with its Echo.
import { Entity, system, Vector3 } from "@minecraft/server";
import { dustBurst } from "../fx";
import { applySoulsick } from "../soulsick";
import { empowerIfEndure } from "../tides";
import { burst, guard, norm, particle, sound } from "../util";
import { alive, anim, brain, canSee, eye, healBy, hurt, launch, MobState, nearby, onGround, push, setProp, stateOf, targetOf, tracked } from "./core";
import { aimed, BOLT, FEATHER, launchProjectile } from "./projectiles";

const d2 = (a: Vector3, b: Vector3) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2;
function hold(e: Entity, ticks: number) {
	try {
		e.addEffect("slowness", ticks, { amplifier: 255, showParticles: false });
	} catch {
		/* gone */
	}
}
function unhold(e: Entity) {
	try {
		e.removeEffect("slowness");
	} catch {
		/* gone */
	}
}

// ------------------------------------------------------------------ Stalker: soulsick claws, a follow-up slash, lunges
interface Prowler { lungeCd: number; trail: number; slashAt: number; slashVictim?: Entity }
brain<Prowler>("sift_unbound:sculk_prowler", {
	follow: 24, armor: 2, huntsSifters: true,
	init: () => ({ lungeCd: 0, trail: 0, slashAt: -1 }),
	spawned: (e) => empowerIfEndure(e),
	hit(e, s, victim) {
		applySoulsick(victim, 80, 0);
		if (s.slashAt < 0) {
			s.slashAt = system.currentTick + 6;
			s.slashVictim = victim;
		}
	},
	tick(e, s, t) {
		if (s.slashAt >= 0 && t >= s.slashAt) {
			const v = s.slashVictim;
			s.slashAt = -1;
			s.slashVictim = undefined;
			// the follow-up slash, if still in reach
			if (alive(v) && d2(v.location, e.location) < 2.6 * 2.6) {
				hurt(v, 5, e);
				applySoulsick(v, 80, 0);
			}
		}
		if (s.trail > 0) {
			s.trail--;
			particle(e.dimension, "minecraft:sculk_soul_particle", { x: e.location.x, y: e.location.y + 0.4, z: e.location.z });
		}
		if (s.lungeCd > 0) {
			s.lungeCd--;
			return;
		}
		const target = targetOf(e);
		if (!target || !onGround(e) || Math.random() >= 0.1) return;
		const dist = Math.sqrt(d2(target.location, e.location));
		if (dist < 4 || dist > 10 || !canSee(e, target)) return;
		const to = norm({ x: target.location.x - e.location.x, y: 0, z: target.location.z - e.location.z });
		const sp = Math.min(1.6, dist * 0.22);
		launch(e, { x: to.x * sp, y: 0.45, z: to.z * sp });
		sound(e.dimension, "sift_unbound.entity.sculk_prowler.ambient", e.location, 1, 0.7);
		s.trail = 12;
		s.lungeCd = 80;
	},
});

// ------------------------------------------------------------------ Scavenger: casts homing soul bolts; dashes away from close foes
interface Scavenger { cast: number; hand: number; dashCd: number; after: number; flame: number }
brain<Scavenger>("sift_unbound:scavenger", {
	follow: 28, armor: 2, huntsSifters: true,
	init: () => ({ cast: 0, hand: 1, dashCd: 0, after: 0, flame: 0 }),
	spawned: (e) => empowerIfEndure(e),
	tick(e, s) {
		const target = targetOf(e);
		if (s.flame > 0) {
			s.flame--;
			for (const side of [-1, 1]) {
				const r = (e.getRotation().y * Math.PI) / 180;
				particle(e.dimension, "minecraft:blue_flame_particle", { x: e.location.x + Math.cos(r) * 0.55 * side, y: e.location.y + 1.25, z: e.location.z + Math.sin(r) * 0.55 * side });
			}
		}
		if (s.cast > 0) {
			s.cast--;
			if ((s.cast === 8 || s.cast === 0) && target) shootBolt(e, s, target);
			if (s.cast === 0) setProp(e, "attack", 0);
		}
		if (s.after > 0) {
			s.after--;
			dustBurst(e.dimension, { x: e.location.x, y: e.location.y + 1.1, z: e.location.z }, 0xf2c64b, 3, 0.3, 0.6, 0.3);
		}
		if (s.dashCd > 0) s.dashCd--;
		else if (target && onGround(e) && d2(target.location, e.location) < 4.5 * 4.5) {
			const away = norm({ x: e.location.x - target.location.x, y: 0, z: e.location.z - target.location.z });
			launch(e, { x: away.x * 1.3, y: 0.35, z: away.z * 1.3 });
			anim(e, "special", 10);
			sound(e.dimension, "sift_unbound.entity.scavenger.dash", e.location, 1, 1);
			s.after = 10;
			s.dashCd = 70;
		}
	},
});
function shootBolt(e: Entity, s: Scavenger, target: Entity) {
	s.hand = -s.hand;
	const r = ((e.getRotation().y + 90) * Math.PI) / 180;
	const side = { x: -Math.sin(r) * s.hand, z: Math.cos(r) * s.hand };
	const from = { x: e.location.x + side.x * 0.6, y: e.location.y + 2.2 * 0.65, z: e.location.z + side.z * 0.6 };
	const to = eye(target);
	const aim = { x: to.x + side.x * 4 - from.x, y: to.y + 2 - from.y, z: to.z + side.z * 4 - from.z };
	launchProjectile(e.dimension, BOLT, from, aimed(aim, 0.45, 4), e, { target });
}
export function scavengerShoot(e: Entity) {
	const s = stateOf<Scavenger>(e);
	if (!s || s.cast > 0 || !targetOf(e)) return;
	s.cast = 16;
	s.flame = 20;
	setProp(e, "attack", 1);
	sound(e.dimension, "sift_unbound.entity.scavenger.cast", e.location, 1, 1);
}

// ------------------------------------------------------------------ the Monarch
interface Monarch {
	action: 0 | 1 | 2 | 3 | 4; ticks: number;
	stompCd: number; summonCd: number; dashCd: number; hoverCd: number;
	summons: Entity[]; path: Vector3[]; echo?: Entity; echoCd: number; echoId?: string;
}
const STOMP = 1, SUMMON = 2, DASH = 3, HOVER = 4;
const spares = (v: Entity) => /^sift_unbound:(monarch|monarch_echo|sculk_prowler|scavenger)$/.test(v.typeId);
function hurtAround(e: Entity, r: number, dmg: number) {
	for (const v of nearby(e.dimension, e.location, r + 1.2, (v) => v.id !== e.id && !spares(v))) {
		if (hurt(v, dmg, e)) push(v, e.location, 0.8, 0.3);
	}
}
function feather(e: Entity, at: Vector3) {
	launchProjectile(e.dimension, FEATHER, at, { x: 0, y: 0, z: 0 }, e, { delay: 100 });
}
function monarchBrain(isEcho: boolean) {
	return {
		follow: 40, armor: isEcho ? 4 : 10, huntsSifters: true,
		init: (): Monarch => ({ action: 0, ticks: 0, stompCd: 40, summonCd: 60, dashCd: 100, hoverCd: 200, summons: [], path: [], echoCd: 0 }),
		spawned: (e: Entity) => empowerIfEndure(e),
		hit(e: Entity) {
			healBy(e, 6);
			burst(e.dimension, "minecraft:sculk_soul_particle", { x: e.location.x, y: e.location.y + 3.6 * 0.7, z: e.location.z }, 6, 0.4, 0.4, 0.4);
		},
		died(e: Entity, s: Monarch & MobState) {
			if (!isEcho && alive(s.echo)) s.echo.remove(); // the echo fades with its monarch
		},
		tick(e: Entity, s: Monarch & MobState) {
			s.summons = s.summons.filter(alive);
			const target = targetOf(e);
			if (!isEcho) tendEcho(e, s, target);
			const pitch = isEcho ? 1.3 : 1;
			const begin = (a: Monarch["action"], animProp: string, animTicks: number, snd?: string) => {
				s.action = a;
				s.ticks = 0;
				anim(e, animProp, animTicks);
				if (snd) sound(e.dimension, snd, e.location, 2, pitch);
			};
			const end = (cd: number) => {
				if (s.action === STOMP) s.stompCd = cd;
				else if (s.action === SUMMON) s.summonCd = cd;
				else if (s.action === DASH) s.dashCd = cd;
				else s.hoverCd = cd;
				s.action = 0;
				unhold(e);
			};
			if (s.action !== 0) {
				s.ticks++;
				const at = e.location;
				switch (s.action) {
					case STOMP:
						hold(e, 2);
						if (s.ticks === 8) {
							hurtAround(e, 2.5, 7);
							burst(e.dimension, "minecraft:critical_hit_emitter", { x: at.x, y: at.y + 1, z: at.z }, 6, 1.5, 0.2, 1.5);
						} else if (s.ticks >= 16) end(50);
						break;
					case SUMMON:
						hold(e, 2);
						if (s.ticks === 15) {
							for (let i = 0; i < 4; i++) {
								const a = (i * Math.PI) / 2 + Math.random() * 0.5;
								try {
									const m = e.dimension.spawnEntity(i < 2 ? "sift_unbound:sculk_prowler" : "sift_unbound:scavenger", { x: at.x + Math.cos(a) * 4, y: at.y, z: at.z + Math.sin(a) * 4 });
									m.setRotation({ x: 0, y: Math.random() * 360 });
									const ms = stateOf(m);
									if (ms && target) ms.target = target;
									burst(e.dimension, "minecraft:sculk_soul_particle", { x: m.location.x, y: m.location.y + 1, z: m.location.z }, 20, 0.4, 0.6, 0.4);
									s.summons.push(m);
								} catch {
									/* no room */
								}
							}
						} else if (s.ticks >= 30) end(400);
						break;
					case DASH:
						if (s.ticks < 10) {
							hold(e, 2);
							if (s.ticks === 1) s.path = [];
							if (target) {
								const dx = target.location.x - at.x, dz = target.location.z - at.z;
								e.setRotation({ x: 0, y: (Math.atan2(-dx, dz) * 180) / Math.PI });
							}
						} else if (s.ticks === 10 && target) {
							unhold(e);
							const to = norm({ x: target.location.x - at.x, y: 0, z: target.location.z - at.z });
							launch(e, { x: to.x * 1.7, y: 0.15, z: to.z * 1.7 });
						} else if (s.ticks < 20) {
							hurtAround(e, 0.6, 8);
							if (s.ticks % 2 === 0) s.path.push({ x: at.x, y: at.y + 1.4, z: at.z });
							burst(e.dimension, "minecraft:sculk_soul_particle", { x: at.x, y: at.y + 1, z: at.z }, 3, 0.3, 0.5, 0.3);
						} else {
							for (const p of s.path) feather(e, p);
							s.path = [];
							end(140);
						}
						break;
					default: // HOVER
						if (s.ticks <= 30) {
							e.setRotation({ x: 0, y: e.getRotation().y + 40 });
							if (target) {
								const to = norm({ x: target.location.x - at.x, y: 0, z: target.location.z - at.z });
								try {
									const v = e.getVelocity();
									e.clearVelocity();
									e.applyImpulse({ x: to.x * 0.35, y: v.y, z: to.z * 0.35 });
								} catch {
									/* gone */
								}
							}
							if (s.ticks % 5 === 0) hurtAround(e, 1, 5);
							burst(e.dimension, "minecraft:sculk_soul_particle", { x: at.x, y: at.y + 1.5, z: at.z }, 2, 0.8, 0.3, 0.8);
							if (s.ticks % 15 === 0) anim(e, "extra", 16);
						} else {
							for (let i = 0; i < 8; i++) {
								const a = (i * Math.PI) / 4;
								feather(e, { x: at.x + Math.cos(a) * 3, y: at.y + 1.6, z: at.z + Math.sin(a) * 3 });
							}
							end(220);
						}
				}
				return;
			}
			s.stompCd--;
			s.summonCd--;
			s.dashCd--;
			s.hoverCd--;
			if (!target) return;
			const dd = d2(target.location, e.location);
			if (!isEcho && s.summonCd <= 0 && s.summons.length === 0) begin(SUMMON, "special", 30, "sift_unbound.entity.monarch.roar");
			else if (s.stompCd <= 0 && dd < 3.5 * 3.5) begin(STOMP, "extra", 16);
			else if (s.dashCd <= 0 && dd > 25 && dd < 256 && canSee(e, target)) begin(DASH, "attack", 20, "sift_unbound.entity.monarch.dash");
			else if (s.hoverCd <= 0 && dd < 100) begin(HOVER, "extra", 16, "sift_unbound.entity.monarch.dash");
		},
	};
}
function tendEcho(e: Entity, s: Monarch & MobState, target: Entity | undefined) {
	if (alive(s.echo)) return;
	if (s.echo || s.echoId) {
		// killed: another forms a little later
		s.echo = undefined;
		s.echoId = undefined;
		s.echoCd = 300;
	}
	if (s.echoCd > 0) {
		s.echoCd--;
		return;
	}
	const h = e.getComponent("minecraft:health");
	if (!target || !h || h.currentValue > h.effectiveMax * 0.75) return;
	try {
		const c = e.dimension.spawnEntity("sift_unbound:monarch_echo", { x: e.location.x + 2, y: e.location.y, z: e.location.z + 2 });
		c.setRotation({ x: 0, y: e.getRotation().y });
		const cs = stateOf(c);
		if (cs) cs.target = target;
		burst(e.dimension, "minecraft:sculk_soul_particle", { x: c.location.x, y: c.location.y + 1.5, z: c.location.z }, 40, 0.5, 1, 0.5);
		sound(e.dimension, "sift_unbound.entity.monarch.echo", c.location, 2, 1);
		s.echo = c;
		s.echoId = c.id;
	} catch {
		/* no room */
	}
}
brain("sift_unbound:monarch", monarchBrain(false));
brain("sift_unbound:monarch_echo", monarchBrain(true));

/** Orphaned echoes (their monarch unloaded or died while they were away) fade. */
export function initSculkers() {
	system.runInterval(guard("echo.orphans", () => {
		const monarchs = tracked("sift_unbound:monarch");
		for (const c of tracked("sift_unbound:monarch_echo")) {
			const owned = monarchs.some((m) => (stateOf<Monarch>(m)?.echoId) === c.id);
			if (!owned && !monarchs.some((m) => d2(m.location, c.location) < 48 * 48)) c.remove();
		}
	}), 200);
}
