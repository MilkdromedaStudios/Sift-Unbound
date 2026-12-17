// The Sift's peaceful creatures: Blub, Nuzzle, Slabber, Echo Golem, Singer and Soul Wisp.
import { Entity, EntityComponentTypes, ItemStack, system, Vector3, world } from "@minecraft/server";
import { award } from "../journal";
import { dormantPortalNear, hum, melodyText, wakePortalNear } from "../portal/notes";
import { currentTide } from "../tides";
import { burst, consumeHeld, guard, isSift, overlay, particle, sound, tr, valid, wearHeld } from "../util";
import { alive, anim, brain, nearby, onGround, setProp } from "./core";

const ICHOR = "sift_unbound:soul_water";
function inIchor(e: Entity) {
	try {
		const l = e.location;
		return e.dimension.getBlock({ x: Math.floor(l.x), y: Math.floor(l.y), z: Math.floor(l.z) })?.typeId === ICHOR;
	} catch {
		return false;
	}
}
/** An ichor block right beside the mob's feet (the "shore" of MoveToBlockGoal), if any. */
function ichorBeside(e: Entity): Vector3 | undefined {
	const l = e.location;
	for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
		const p = { x: Math.floor(l.x) + dx, y: Math.floor(l.y), z: Math.floor(l.z) + dz };
		for (const y of [p.y, p.y - 1]) {
			try {
				if (e.dimension.getBlock({ x: p.x, y, z: p.z })?.typeId === ICHOR) return { x: p.x, y, z: p.z };
			} catch {
				return undefined;
			}
		}
	}
	return undefined;
}
function hopInto(e: Entity, pool: Vector3) {
	try {
		e.applyImpulse({ x: (pool.x + 0.5 - e.location.x) * 0.15, y: 0.35, z: (pool.z + 0.5 - e.location.z) * 0.15 });
	} catch {
		/* no physics */
	}
}
const isBaby = (e: Entity) => {
	try {
		return !!e.getComponent(EntityComponentTypes.IsBaby);
	} catch {
		return false;
	}
};
const mobLoot = () => world.gameRules.doMobLoot;
const dropAt = (e: Entity, item: string) => e.dimension.spawnItem(new ItemStack(item), { x: e.location.x, y: e.location.y + 0.3, z: e.location.z });

// ------------------------------------------------------------------ Blub
interface Blub { soak: number; hopCd: number; bath: number }
brain<Blub>("sift_unbound:blub", {
	init: () => ({ soak: 0, hopCd: 0, bath: 0 }),
	spawned(e, _s, cause) {
		if (cause === "Born") {
			// the baby takes after either parent; whoever bred them gets the advancement
			const parents = nearby(e.dimension, e.location, 4, (o) => o.typeId === "sift_unbound:blub" && o.id !== e.id && !isBaby(o));
			const parent = parents[Math.floor(Math.random() * parents.length)];
			if (parent) setProp(e, "variant", (parent.getProperty("sift_unbound:variant") as number) ?? 0);
			for (const p of e.dimension.getPlayers({ location: e.location, maxDistance: 16 })) award(p, "blub_friend");
			return;
		}
		if (e.getDynamicProperty("sift_unbound:from_bucket")) return;
		let below: string | undefined;
		try {
			const l = e.location;
			below = e.dimension.getBlock({ x: Math.floor(l.x), y: Math.floor(l.y) - 1, z: Math.floor(l.z) })?.typeId;
		} catch {
			/* unloaded */
		}
		const v = below === "sift_unbound:sift_sand" || below === "sift_unbound:dark_sift_sculk" ? 2 : Math.random() < 0.25 ? 1 : 0;
		setProp(e, "variant", v);
	},
	tick(e, s, t) {
		const variant = e.getProperty("sift_unbound:variant");
		if (variant === 0 && Math.random() < 1 / 30) particle(e.dimension, "minecraft:sculk_soul_particle", { x: e.location.x + (Math.random() - 0.5) * 0.4, y: e.location.y + 0.4, z: e.location.z + (Math.random() - 0.5) * 0.4 });
		const wet = t % 2 === 0 ? inIchor(e) : s.soak > 0;
		if (wet) {
			s.soak++;
			if (s.soak % 40 === 0) burst(e.dimension, "minecraft:sculk_soul_particle", { x: e.location.x, y: e.location.y + 0.5, z: e.location.z }, 2, 0.2, 0.1, 0.2);
		} else if (s.soak > 0) {
			if (s.soak >= 200 && !isBaby(e) && Math.random() < 1 / 3 && mobLoot()) {
				dropAt(e, "sift_unbound:blub_jelly");
				sound(e.dimension, "sift_unbound.entity.blub.ambient", e.location, 0.6, 1.2);
			}
			s.soak = 0;
		}
		// BathingGoal's last step: hop from the shore into the pool
		if (!wet && t % 10 === 0 && !isBaby(e) && Math.random() < 0.15) {
			const pool = ichorBeside(e);
			if (pool) hopInto(e, pool);
		}
		// bouncy hop while wandering
		if (s.hopCd > 0) s.hopCd--;
		else if (onGround(e) && Math.random() < 1 / 6) {
			let v = { x: 0, y: 0, z: 0 };
			try {
				v = e.getVelocity();
			} catch {
				return;
			}
			if (v.x * v.x + v.z * v.z > 1e-4) {
				try {
					e.applyImpulse({ x: 0, y: 0.42, z: 0 });
				} catch {
					/* no physics */
				}
				sound(e.dimension, "sift_unbound.entity.blub.jump", e.location, 0.4, 1);
				s.hopCd = 12;
			}
		}
	},
});

// ------------------------------------------------------------------ Nuzzle
interface Nuzzle { graze: number }
brain<Nuzzle>("sift_unbound:nuzzle", {
	init: () => ({ graze: 0 }),
	tick(e, s) {
		const sheared = !!e.getProperty("sift_unbound:flag");
		if (s.graze > 0) {
			s.graze--;
			if (s.graze % 2 === 0) setProp(e, "progress", Math.round((s.graze / 40) * 100) / 100);
			if (s.graze === 4) {
				const l = e.location, d = e.dimension;
				const at = { x: Math.floor(l.x), y: Math.floor(l.y), z: Math.floor(l.z) };
				const griefing = world.gameRules.mobGriefing;
				const here = d.getBlock(at), under = d.getBlock({ x: at.x, y: at.y - 1, z: at.z });
				let ate = false;
				if (here?.typeId === "sift_unbound:short_sift_grass") {
					if (griefing) d.runCommand(`setblock ${at.x} ${at.y} ${at.z} air destroy`);
					ate = true;
				} else if (under?.typeId === "sift_unbound:sift_grass_block") {
					if (griefing) {
						sound(d, "dig.grass", under.location, 1, 1);
						under.setType("sift_unbound:sift_soil");
					}
					ate = true;
				}
				if (ate && sheared) e.triggerEvent("sift_unbound:regrow");
			}
			if (s.graze === 0) setProp(e, "progress", 0);
			return;
		}
		const chance = isBaby(e) ? 50 : sheared ? 300 : 1000;
		if (Math.floor(Math.random() * chance) !== 0) return;
		const l = e.location;
		let ok = false;
		try {
			ok = e.dimension.getBlock({ x: Math.floor(l.x), y: Math.floor(l.y), z: Math.floor(l.z) })?.typeId === "sift_unbound:short_sift_grass"
				|| e.dimension.getBlock({ x: Math.floor(l.x), y: Math.floor(l.y) - 1, z: Math.floor(l.z) })?.typeId === "sift_unbound:sift_grass_block";
		} catch {
			return;
		}
		if (!ok) return;
		s.graze = 40;
		setProp(e, "progress", 1);
		try {
			e.addEffect("slowness", 40, { amplifier: 255, showParticles: false });
		} catch {
			/* gone */
		}
	},
	interact(e, _s, p, item) {
		if (item !== "minecraft:shears") return false;
		if (e.getProperty("sift_unbound:flag") || isBaby(e)) return false;
		system.run(guard("nuzzle.shear", () => {
			if (!valid(e) || e.getProperty("sift_unbound:flag")) return;
			e.triggerEvent("sift_unbound:shear");
			const l = e.location;
			e.dimension.runCommand(`loot spawn ${l.x.toFixed(2)} ${(l.y + 1).toFixed(2)} ${l.z.toFixed(2)} loot "sift_unbound/shearing/nuzzle"`);
			sound(e.dimension, "mob.sheep.shear", l, 1, 1.2);
			award(p, "shear_nuzzle");
			wearHeld(p, 1);
		}));
		return true;
	},
});

// ------------------------------------------------------------------ Slabber
interface Slabber { wake: number; asleep: boolean }
brain<Slabber>("sift_unbound:slabber", {
	init: (e) => ({ wake: 0, asleep: !!e.getProperty("sift_unbound:flag") }),
	hurt(e, s) {
		s.wake = 600; // startled awake
	},
	tick(e, s, t) {
		if (s.wake > 0) s.wake--;
		if (t % 20 !== 0) return;
		const time = world.getTimeOfDay();
		const sleepy = isSift(e.dimension) ? currentTide() === "endure" : time >= 12542 && time <= 23460;
		let water = false;
		try {
			water = e.isInWater || inIchor(e);
		} catch {
			/* gone */
		}
		const sleep = s.wake === 0 && sleepy && onGround(e) && !water;
		if (sleep === s.asleep) return;
		s.asleep = sleep;
		setProp(e, "flag", sleep);
		e.triggerEvent(sleep ? "sift_unbound:stop" : "sift_unbound:go");
	},
	interact(_e, _s, p, item) {
		if (item === "sift_unbound:teal_sprouts") system.run(() => award(p, "feed_slabber"));
		return false;
	},
});

// ------------------------------------------------------------------ Echo Golem
interface Golem { charge: number; wakeIn: number; seeking: boolean }
const CHARGE = "sift_unbound:charge";
brain<Golem>("sift_unbound:echo_golem", {
	init: (e) => {
		const c = e.getDynamicProperty(CHARGE);
		return { charge: typeof c === "number" ? c : 100, wakeIn: -1, seeking: false };
	},
	tick(e, s, t) {
		const before = s.charge;
		const wet = t % 4 === 0 || t % 30 === 0 || t % 60 === 0 ? inIchor(e) : false;
		if (wet) {
			if (t % 4 === 0) s.charge = Math.min(100, s.charge + 1);
			if (t % 30 === 0) particle(e.dimension, "minecraft:soul_particle", { x: e.location.x, y: e.location.y + 1.6, z: e.location.z });
		} else if (t % 60 === 0) s.charge = Math.max(0, s.charge - 1);
		if (s.charge !== before) e.setDynamicProperty(CHARGE, s.charge);
		// RechargeGoal
		if (!s.seeking && s.charge < 40 && !wet && t % 20 === 0) {
			s.seeking = true;
			e.triggerEvent("sift_unbound:seek_ichor");
		} else if (s.seeking && s.charge >= 100) {
			s.seeking = false;
			e.triggerEvent("sift_unbound:charged");
		}
		if (s.seeking && t % 10 === 0 && !inIchor(e)) {
			const pool = ichorBeside(e);
			if (pool) hopInto(e, pool);
		}
		if (s.wakeIn > 0) s.wakeIn--;
		else if (s.wakeIn === 0) {
			s.wakeIn = -1;
			const l = e.location;
			wakePortalNear(e.dimension, { x: Math.floor(l.x), y: Math.floor(l.y), z: Math.floor(l.z) });
		}
	},
	interact(e, s, p, item) {
		if (item !== "minecraft:echo_shard") return false;
		system.run(guard("golem.shard", () => {
			if (!valid(e) || s.wakeIn >= 0) return;
			hum(e.dimension, () => (valid(e) ? e.location : undefined));
			anim(e, "sing", 50);
			const l = e.location;
			if (dormantPortalNear(e.dimension, { x: Math.floor(l.x), y: Math.floor(l.y), z: Math.floor(l.z) })) {
				s.wakeIn = 8 * 6 + 10; // wake it as the last note fades
				consumeHeld(p, 1);
				award(p, "echo_golem");
			} else overlay(p, tr("message.sift_unbound.melody", melodyText()));
		}));
		return true;
	},
});

// ------------------------------------------------------------------ Singer
interface Singer { song: number; golem: number }
function sing(e: Entity) {
	hum(e.dimension, () => (valid(e) ? { x: e.location.x, y: e.location.y + 1.2, z: e.location.z } : undefined));
	anim(e, "sing", 60);
}
brain<Singer>("sift_unbound:singer", {
	init: () => ({ song: 200, golem: 2400 }),
	tick(e, s) {
		if (--s.song <= 0) {
			sing(e);
			s.song = 900 + Math.floor(Math.random() * 900);
		}
		if (--s.golem <= 0) {
			s.golem = 4800 + Math.floor(Math.random() * 2400);
			if (nearby(e.dimension, e.location, 24, (o) => o.typeId === "sift_unbound:echo_golem").length < 2) {
				const a = Math.random() * Math.PI * 2;
				try {
					const g = e.dimension.spawnEntity("sift_unbound:echo_golem", { x: e.location.x + Math.cos(a) * 3, y: e.location.y, z: e.location.z + Math.sin(a) * 3 });
					burst(e.dimension, "minecraft:sculk_soul_particle", { x: g.location.x, y: g.location.y + 1, z: g.location.z }, 30, 0.4, 0.6, 0.4);
					sound(e.dimension, "sift_unbound.block.sift_portal.activate", g.location, 0.5, 1.6);
				} catch {
					/* no room */
				}
			}
		}
		if (Math.random() < 1 / 40) particle(e.dimension, "minecraft:sculk_soul_particle", { x: e.location.x + (Math.random() - 0.5) * 0.6, y: e.location.y + 1.6, z: e.location.z + (Math.random() - 0.5) * 0.6 });
	},
	interact(e, s, p) {
		system.run(guard("singer.sing", () => {
			if (!valid(e)) return;
			sing(e);
			p.sendMessage(tr("message.sift_unbound.singer", melodyText()));
			s.song = Math.max(s.song, 200);
			award(p, "singer");
		}));
		return true;
	},
});

// ------------------------------------------------------------------ Soul Wisp
brain("sift_unbound:soul_wisp", {
	init: () => ({}),
	tick(e) {
		if (Math.random() < 1 / 3) particle(e.dimension, Math.random() < 0.2 ? "minecraft:soul_particle" : "minecraft:sculk_soul_particle", { x: e.location.x + (Math.random() - 0.5) * 0.5, y: e.location.y + 0.2 + Math.random() * 0.3, z: e.location.z + (Math.random() - 0.5) * 0.5 });
	},
});

export function initCreatures() {
	// a blub growing up sheds a jelly (Blub.ageBoundaryReached)
	world.afterEvents.dataDrivenEntityTrigger.subscribe(guard("blub.grow", (ev) => {
		if (ev.entity.typeId === "sift_unbound:blub" && mobLoot() && alive(ev.entity)) dropAt(ev.entity, "sift_unbound:blub_jelly");
	}), { entityTypes: ["sift_unbound:blub"], eventTypes: ["sift_unbound:grow_up"] });
}
