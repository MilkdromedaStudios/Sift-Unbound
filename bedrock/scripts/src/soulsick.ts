// Soulsick (SoulsickEffect.java): 1 damage every 25 >> level ticks, and players lose an experience point each time.
// Bedrock has no custom status effects, so the script keeps the timer (on the entity, to survive reloads), shows
// the effect's sculk souls and a HUD line for players, and clears it on milk, death and totems.
import { EntityDamageCause, Entity, Player, world } from "@minecraft/server";
import { award } from "./journal";
import { every, guard, now, overlay, particle, tr, valid } from "./util";

const PROP = "sift_unbound:soulsick";
/** Mobs that ichor and soulsickness leave alone (ModTags.SOUL_WATER_IMMUNE). */
export function isImmune(e: Entity) {
	return e.typeId.startsWith("sift_unbound:") || e.typeId === "minecraft:warden";
}

interface Sick { until: number; amp: number; age: number }
const sick = new Map<string, { e: Entity; s: Sick }>();

/** Ticks of soulsickness left (0 when none). */
export function soulsickLeft(e: Entity): number {
	const s = sick.get(e.id);
	return s ? Math.max(0, s.s.until - now()) : 0;
}

export function applySoulsick(e: Entity, ticks: number, amp = 0) {
	if (!valid(e) || isImmune(e)) return;
	if (e instanceof Player && e.getGameMode() === "Creative") return;
	const cur = sick.get(e.id);
	const until = now() + ticks;
	if (cur && cur.s.until >= until && cur.s.amp >= amp) return;
	const s: Sick = { until: Math.max(until, cur?.s.until ?? 0), amp: Math.max(amp, cur?.s.amp ?? 0), age: cur?.s.age ?? 0 };
	sick.set(e.id, { e, s });
	save(e, s);
	if (e instanceof Player) award(e, "soulsick");
}
export function clearSoulsick(e: Entity) {
	if (!sick.delete(e.id)) return;
	try {
		e.setDynamicProperty(PROP, undefined);
	} catch {
		/* gone */
	}
}
function save(e: Entity, s: Sick) {
	try {
		// stored as ticks left, since system ticks restart from zero on a reload
		e.setDynamicProperty(PROP, JSON.stringify({ left: s.until - now(), amp: s.amp }));
	} catch {
		/* gone */
	}
}
function restore(e: Entity) {
	try {
		const v = e.getDynamicProperty(PROP);
		if (typeof v !== "string") return;
		const o = JSON.parse(v) as { left: number; amp: number };
		if (o.left > 0) sick.set(e.id, { e, s: { until: now() + o.left, amp: o.amp, age: 0 } });
	} catch {
		/* bad data */
	}
}

export function initSoulsick() {
	world.afterEvents.entityLoad.subscribe(guard("soulsick.load", (ev) => restore(ev.entity)));
	world.afterEvents.playerSpawn.subscribe(guard("soulsick.spawn", (ev) => {
		if (ev.initialSpawn) restore(ev.player);
	}));
	for (const p of world.getAllPlayers()) restore(p);
	world.afterEvents.entityDie.subscribe(guard("soulsick.die", (ev) => clearSoulsick(ev.deadEntity)));
	world.afterEvents.itemCompleteUse.subscribe(guard("soulsick.milk", (ev) => {
		if (ev.itemStack.typeId === "minecraft:milk_bucket") clearSoulsick(ev.source);
	}));
	every(1, "soulsick", () => {
		const t = now();
		for (const [k, { e, s }] of sick) {
			if (!valid(e)) {
				sick.delete(k);
				continue;
			}
			if (t >= s.until) {
				clearSoulsick(e);
				continue;
			}
			s.age++;
			const interval = 25 >> s.amp;
			if (interval <= 0 || s.age % interval === 0) {
				try {
					e.applyDamage(1, { cause: EntityDamageCause.magic });
				} catch {
					/* invulnerable or gone */
				}
				if (e instanceof Player && e.getTotalXp() > 0) e.addExperience(-1);
			}
			if (s.age % 6 === 0) {
				const l = e.location;
				particle(e.dimension, "minecraft:sculk_soul_particle", { x: l.x + (Math.random() - 0.5) * 0.8, y: l.y + Math.random() * 1.6, z: l.z + (Math.random() - 0.5) * 0.8 });
			}
			if (e instanceof Player && s.age % 10 === 0) overlay(e, tr("sift_unbound.soulsick.hud", String(Math.ceil((s.until - t) / 20))));
			if (s.age % 100 === 0) save(e, s);
		}
	});
}
