// The sifters (entity/sifter/*.java): plant-like natives that fight as a band.
// AbstractSifter: hurting one brings its band within 12 blocks down on the attacker; killing a sprout or harmonizer
// enrages every sifter within 16 for good (+30% speed, +50% damage and health).
import { Entity, Player, system, world } from "@minecraft/server";
import { beam, dust, dustBurst, ring } from "../fx";
import { award } from "../journal";
import { empowerIfEndure } from "../tides";
import { burst, guard, norm, particle, sound, valid, yRot } from "../util";
import {
	alive, anim, brain, canSee, eye, healBy, hurt, isSifter, launch, MobState, nearby, onGround, push, setProp, stateOf, targetOf,
} from "./core";
import { aimed, GLOB, launchProjectile, QUILL } from "./projectiles";

const RAGE = 0xb45cff;
export const SIFTER_TYPES = ["seedling", "nester", "pollinator", "sentinel", "sprout", "harmonizer"].map((n) => `sift_unbound:${n}`);

// ------------------------------------------------------------------ shared
const PROVOKED = "sift_unbound:provoked";
/** Marks a player the whole band hunts for a while (the JSON targets provoked players without needing to see them). */
function provoke(culprit: Entity | undefined) {
	if (!(culprit instanceof Player)) return;
	try {
		culprit.addTag(PROVOKED);
	} catch {
		return;
	}
	const until = system.currentTick + 200;
	provokedUntil.set(culprit.id, until);
}
const provokedUntil = new Map<string, number>();

export function enrage(e: Entity, culprit?: Entity) {
	if (!alive(e)) return;
	try {
		if (e.getProperty("sift_unbound:enraged")) return;
		const h = e.getComponent("minecraft:health");
		const ratio = h ? h.currentValue / h.effectiveMax : 1;
		e.triggerEvent("sift_unbound:enrage");
		system.runTimeout(() => {
			try {
				const h2 = e.getComponent("minecraft:health");
				if (h2) h2.setCurrentValue(Math.max(1, h2.effectiveMax * ratio));
			} catch {
				/* gone */
			}
		}, 2);
		sound(e.dimension, "sift_unbound.entity.sifter.enrage", e.location, 1.2, 0.8 + Math.random() * 0.3);
		dustBurst(e.dimension, { x: e.location.x, y: e.location.y + 1, z: e.location.z }, RAGE, 16, 0.4, 0.6, 0.4);
		if (culprit) {
			const s = stateOf(e);
			if (s && alive(culprit)) s.target = culprit;
			provoke(culprit);
		}
	} catch {
		/* gone */
	}
}
function enrageAround(e: Entity, killer: Entity | undefined) {
	let any = false;
	for (const o of nearby(e.dimension, e.location, 16, (o) => o.id !== e.id && isSifter(o))) {
		if (!o.getProperty("sift_unbound:enraged")) any = true;
		enrage(o, killer);
	}
	if (any) {
		sound(e.dimension, "sift_unbound.entity.sifter.enrage", e.location, 2, 0.6);
		if (killer instanceof Player) award(killer, "sprout_enrage");
	}
}
/** AbstractSifter.hurt: allies without a target turn on the attacker. */
function alertBand(e: Entity, attacker: Entity | undefined) {
	if (!attacker || isSifter(attacker)) return;
	for (const o of nearby(e.dimension, e.location, 12, (o) => o.id !== e.id && isSifter(o))) {
		const s = stateOf(o);
		if (s && !targetOf(o)) s.target = attacker;
	}
	provoke(attacker);
}
/** Movement freeze for wind-ups (Java stops the navigation). */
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
const base = {
	spawned(e: Entity) {
		empowerIfEndure(e);
	},
	hurt(e: Entity, _s: MobState, attacker: Entity | undefined) {
		alertBand(e, attacker);
	},
};

// ------------------------------------------------------------------ Seedling: catches arrows, bites
brain("sift_unbound:seedling", {
	...base, follow: 20,
	init: () => ({}),
	beforeHurt(e, _s, ev) {
		if (ev.cause !== "projectile" || Math.random() >= 0.2) return;
		ev.cancel = true;
		system.run(guard("seedling.catch", () => {
			for (const a of e.dimension.getEntities({ location: e.location, maxDistance: 2.5, type: "minecraft:arrow" })) a.remove();
			sound(e.dimension, "random.eat", e.location, 1, 1.4);
			healBy(e, 2);
			anim(e, "attack", 8);
		}));
	},
	hit(e) {
		anim(e, "attack", 8);
	},
});

// ------------------------------------------------------------------ Nester: dodges, bites
brain("sift_unbound:nester", {
	...base, follow: 24,
	init: () => ({}),
	beforeHurt(e, _s, ev) {
		if (ev.cause !== "entityAttack" || !ev.attacker || Math.random() >= 0.25) return;
		let grounded = false;
		try {
			grounded = e.isOnGround;
		} catch {
			return;
		}
		if (!grounded) return;
		ev.cancel = true;
		const from = ev.attacker.location;
		system.run(guard("nester.dodge", () => {
			const away = norm({ x: e.location.x - from.x, y: 0, z: e.location.z - from.z });
			const side = Math.random() < 0.5 ? 1 : -1;
			launch(e, { x: -away.z * side * 0.7 + away.x * 0.2, y: 0.3, z: away.x * side * 0.7 + away.z * 0.2 });
			sound(e.dimension, "sift_unbound.entity.sifter.dodge", e.location, 1, 1);
		}));
	},
	hit(e) {
		anim(e, "attack", 10);
	},
});

// ------------------------------------------------------------------ Sentinel: shakes, then a fan of three homing quills
interface Sentinel { shake: number; rest: number }
brain<Sentinel>("sift_unbound:sentinel", {
	...base, follow: 28,
	init: () => ({ shake: 0, rest: 0 }),
	tick(e, s) {
		if (s.rest > 0) s.rest--;
		if (s.shake <= 0) return;
		s.shake--;
		if (s.shake > 0) return;
		setProp(e, "special", 0);
		const target = targetOf(e);
		if (!target) return;
		const from = { x: e.location.x, y: eye(e).y - 0.1, z: e.location.z };
		const to = eye(target);
		const dir = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z };
		for (const yr of [-0.35, 0, 0.35]) {
			const d = yRot(dir, yr);
			launchProjectile(e.dimension, QUILL, from, aimed({ x: d.x, y: d.y + 0.15 * Math.sqrt(d.x * d.x + d.z * d.z), z: d.z }, 0.9, 2), e, { target });
		}
		sound(e.dimension, "sift_unbound.entity.sentinel.quills", e.location, 1, 1);
		s.rest = 50;
	},
});
export function sentinelShoot(e: Entity) {
	const s = stateOf<Sentinel>(e);
	if (!s || s.shake > 0 || s.rest > 0 || !targetOf(e)) return;
	s.shake = 16;
	setProp(e, "special", 1);
	sound(e.dimension, "sift_unbound.entity.sentinel.shake", e.location, 1, 1);
	hold(e, 16);
}

// ------------------------------------------------------------------ Pollinator: puffs up and spits a glob; tongue lash up close
interface Pollinator { puff: number; tongue: number }
brain<Pollinator>("sift_unbound:pollinator", {
	...base, follow: 24,
	init: () => ({ puff: 0, tongue: 0 }),
	tick(e, s) {
		if (s.tongue > 0) s.tongue--;
		const target = targetOf(e);
		if (s.puff > 0) {
			s.puff--;
			if (s.puff === 0) {
				setProp(e, "special", 0);
				if (target) {
					const from = { x: e.location.x, y: e.location.y + 0.6, z: e.location.z };
					const to = target.location;
					const dx = to.x - from.x, dz = to.z - from.z;
					const dy = to.y + 0.5 - from.y + Math.sqrt(dx * dx + dz * dz) * 0.2;
					launchProjectile(e.dimension, GLOB, from, aimed({ x: dx, y: dy, z: dz }, 0.85, 5), e);
					sound(e.dimension, "mob.llama.spit", e.location, 1, 0.7);
				}
			}
			return;
		}
		// TongueGoal
		if (s.tongue === 0 && target && (e.location.x - target.location.x) ** 2 + (e.location.y - target.location.y) ** 2 + (e.location.z - target.location.z) ** 2 < 3.2 * 3.2 && canSee(e, target)) {
			hurt(target, 3, e);
			push(target, e.location, 0.6, 0.2);
			sound(e.dimension, "mob.frog.tongue", e.location, 1, 0.8);
			anim(e, "attack", 8);
			s.tongue = 30;
		}
	},
});
export function pollinatorShoot(e: Entity) {
	const s = stateOf<Pollinator>(e);
	if (!s || s.puff > 0 || !targetOf(e)) return;
	s.puff = 14;
	setProp(e, "special", 1);
	sound(e.dimension, "sift_unbound.entity.pollinator.puff", e.location, 1, 1);
}

// ------------------------------------------------------------------ Sprout: life link to an ally; enrages the band when it dies
interface Sprout { cooldown: number; phase: 0 | 1 | 2; ticks: number; ally?: Entity; startedAt: number }
function pickAlly(e: Entity): Entity | undefined {
	const cands = nearby(e.dimension, e.location, 10, (o) => o.id !== e.id && isSifter(o) && o.typeId !== "sift_unbound:sprout" && canSee(e, o));
	const d2 = (o: Entity) => (o.location.x - e.location.x) ** 2 + (o.location.y - e.location.y) ** 2 + (o.location.z - e.location.z) ** 2;
	cands.sort((a, b) => {
		const pa = a.typeId === "sift_unbound:pollinator" ? 0 : 1, pb = b.typeId === "sift_unbound:pollinator" ? 0 : 1;
		return pa - pb || d2(a) - d2(b);
	});
	return cands[0];
}
function endLink(e: Entity, s: Sprout) {
	s.phase = 0;
	s.ally = undefined;
	s.cooldown = 100 + Math.floor(Math.random() * 60);
	setProp(e, "special", 0);
	setProp(e, "extra", 0);
	setProp(e, "flag", false);
}
brain<Sprout>("sift_unbound:sprout", {
	...base, follow: 24,
	init: () => ({ cooldown: 40, phase: 0, ticks: 0, startedAt: 0 }),
	tick(e, s, t) {
		if (s.phase === 0) {
			if (s.cooldown > 0) {
				s.cooldown--;
				return;
			}
			if (t % 10 !== 0 || !targetOf(e)) return;
			const ally = pickAlly(e);
			if (!ally) return;
			s.ally = ally;
			s.phase = 1;
			s.ticks = 0;
			s.startedAt = t;
			setProp(e, "special", 1);
			setProp(e, "flag", true);
			return;
		}
		const ally = s.ally;
		const st = stateOf(e)!;
		if (!alive(ally) || st.lastHurtAt > s.startedAt || (ally.location.x - e.location.x) ** 2 + (ally.location.z - e.location.z) ** 2 > 14 * 14) {
			endLink(e, s);
			return;
		}
		s.ticks++;
		const top = { x: e.location.x, y: e.location.y + 1.4, z: e.location.z };
		if (s.phase === 1) {
			if (s.ticks % 3 === 0) particle(e.dimension, "minecraft:glow_particle", { x: top.x + (Math.random() - 0.5), y: top.y + Math.random() * 0.5, z: top.z + (Math.random() - 0.5) });
			if (s.ticks >= 30) {
				s.phase = 2;
				s.ticks = 0;
				setProp(e, "special", 0);
				setProp(e, "extra", 1);
				sound(e.dimension, "sift_unbound.entity.sprout.link", e.location, 1, 1);
			}
			return;
		}
		if (s.ticks % 10 === 0) {
			for (const [fx, amp] of [["regeneration", 2], ["speed", 0], ["strength", 0], ["resistance", 0]] as const) {
				try {
					ally.addEffect(fx, 30, { amplifier: amp, showParticles: false });
				} catch {
					/* gone */
				}
			}
			dustBurst(ally.dimension, { x: ally.location.x, y: ally.location.y + 1, z: ally.location.z }, 0xffe14a, 6, 0.3, 0.5, 0.3);
		}
		if (s.ticks % 2 === 0) beam(e.dimension, top, { x: ally.location.x, y: ally.location.y + 0.9, z: ally.location.z }, 0x46e8d2, 0.6);
		if (s.ticks >= 160) endLink(e, s);
	},
	hit(e) {
		anim(e, "attack", 10);
	},
	died(e, _s, killer) {
		enrageAround(e, killer);
	},
});

// ------------------------------------------------------------------ Harmonizer: roars up a band, binds it, and pulls you into its vortex
interface Harmonizer { roarCd: number; vortexCd: number; action: 0 | 1 | 2; ticks: number; summons: Entity[] }
const SUMMONS: [string, number][] = [["sentinel", 7], ["nester", 14], ["seedling", 18], ["pollinator", 20]];
brain<Harmonizer>("sift_unbound:harmonizer", {
	...base, follow: 32, armor: 6,
	init: () => ({ roarCd: 20, vortexCd: 160, action: 0, ticks: 0, summons: [] }),
	tick(e, s, t) {
		s.summons = s.summons.filter(alive);
		const d = e.dimension, at = e.location;
		// bound summons
		if (t % 10 === 0) for (const m of s.summons) for (const fx of ["regeneration", "strength", "speed"]) m.addEffect(fx, 30, { showParticles: false });
		if (t % 4 === 0) for (const m of s.summons) beam(d, { x: at.x, y: at.y + 3.6 * 0.7, z: at.z }, { x: m.location.x, y: m.location.y + 1, z: m.location.z }, 0xc07cff, 0.67);
		if (s.action !== 0) {
			s.ticks++;
			if (s.action === 1) roar(e, s);
			else vortex(e, s);
			return;
		}
		s.roarCd--;
		s.vortexCd--;
		const target = targetOf(e);
		if (!target) return;
		if (s.roarCd <= 0 && s.summons.length < 4) {
			s.action = 1;
			s.ticks = 0;
			hold(e, 40);
			anim(e, "special", 40);
			sound(d, "sift_unbound.entity.harmonizer.roar", at, 3, 1);
		} else if (s.vortexCd <= 0 && (target.location.x - at.x) ** 2 + (target.location.y - at.y) ** 2 + (target.location.z - at.z) ** 2 < 64) {
			s.action = 2;
			s.ticks = 0;
			hold(e, 70);
			setProp(e, "extra", 1);
			sound(d, "portal.trigger", at, 2, 0.6);
		}
	},
	hit(e) {
		anim(e, "attack", 12);
	},
	died(e, s, killer) {
		enrageAround(e, killer);
		void s;
	},
});
function roar(e: Entity, s: Harmonizer) {
	const d = e.dimension, at = e.location;
	if (s.ticks === 20) {
		for (const v of nearby(d, at, 8, (v) => !isSifter(v))) {
			hurt(v, 5, e);
			push(v, at, 1.2, 0.4);
		}
		burst(d, "minecraft:large_explosion", { x: at.x, y: at.y + 1, z: at.z }, 6, 2.5, 0.5, 2.5);
		ring(d, { x: at.x, y: at.y + 0.3, z: at.z }, 4, 48, RAGE);
		const n = 3 + Math.floor(Math.random() * 2);
		const target = targetOf(e);
		for (let i = 0; i < n && s.summons.length < 6; i++) {
			const roll = Math.floor(Math.random() * 20);
			const type = SUMMONS.find(([, w]) => roll < w)![0];
			const a = Math.random() * Math.PI * 2;
			try {
				const m = d.spawnEntity(`sift_unbound:${type}`, { x: at.x + Math.cos(a) * 3.5, y: at.y, z: at.z + Math.sin(a) * 3.5 });
				m.setRotation({ x: 0, y: Math.random() * 360 });
				const ms = stateOf(m);
				if (ms && target) ms.target = target;
				burst(d, "minecraft:glow_particle", { x: m.location.x, y: m.location.y + 1, z: m.location.z }, 12, 0.3, 0.5, 0.3);
				s.summons.push(m);
			} catch {
				/* no room */
			}
		}
		if (target) provoke(target);
	}
	if (s.ticks >= 40) {
		s.action = 0;
		s.roarCd = 400 + Math.floor(Math.random() * 100);
		unhold(e);
	}
}
function vortex(e: Entity, s: Harmonizer) {
	const d = e.dimension, c = e.location;
	if (s.ticks < 60) {
		for (let i = 0; i < 3; i++) {
			const a = s.ticks * 0.35 + i * 2.1, r = 3 - (s.ticks % 20) * 0.12;
			particle(d, "minecraft:portal_reverse_particle", { x: c.x + Math.cos(a) * r, y: c.y + 0.4, z: c.z + Math.sin(a) * r });
		}
		for (let i = 0; i < 3; i++) dust(d, { x: c.x + (Math.random() - 0.5) * 0.6, y: c.y + 0.5 + (Math.random() - 0.5) * 0.6, z: c.z + (Math.random() - 0.5) * 0.6 }, 0xc07cff, true);
		if (s.ticks % 2 === 0) {
			for (const v of nearby(d, c, 10, (v) => !isSifter(v) && onGround(v))) {
				const pull = norm({ x: c.x - v.location.x, y: 0, z: c.z - v.location.z });
				try {
					if (v instanceof Player) v.applyKnockback({ x: pull.x * 0.24, z: pull.z * 0.24 }, 0);
					else v.applyImpulse({ x: pull.x * 0.24, y: 0, z: pull.z * 0.24 });
				} catch {
					/* immovable */
				}
			}
		}
	} else if (s.ticks === 60) {
		for (const v of nearby(d, c, 4.5, (v) => !isSifter(v))) hurt(v, 9, e);
		particle(d, "minecraft:huge_explosion_emitter", { x: c.x, y: c.y + 0.5, z: c.z });
		sound(d, "random.explode", c, 1.2, 0.8);
		setProp(e, "extra", 0);
	} else if (s.ticks >= 70) {
		s.action = 0;
		s.vortexCd = 280 + Math.floor(Math.random() * 100);
		unhold(e);
	}
}

// ------------------------------------------------------------------ provoked tags wear off
export function initSifters() {
	system.runInterval(guard("provoked", () => {
		const t = system.currentTick;
		for (const [id, until] of provokedUntil) {
			if (until > t) continue;
			provokedUntil.delete(id);
			const p = world.getEntity(id);
			if (valid(p)) p.removeTag(PROVOKED);
		}
	}), 20);
	for (const p of world.getAllPlayers()) p.removeTag(PROVOKED);
}
