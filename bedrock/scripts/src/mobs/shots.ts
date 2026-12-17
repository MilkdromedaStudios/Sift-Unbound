// The JSON ranged_attack goal decides *when* a sentinel, pollinator or scavenger shoots (it paths, keeps its distance
// and times the volley like Java's RangedAttackGoal). Its plain projectile is swapped for the Java attack: the wind-up
// animation, then the script's homing quills, arcing glob or twin soul bolts.
import { Entity, EntityComponentTypes, system, world } from "@minecraft/server";
import { dist2, guard, valid } from "../util";
import { alive, stateOf, targetable } from "./core";
import { BOLT, GLOB, QUILL, scripted } from "./projectiles";
import { scavengerShoot } from "./sculkers";
import { pollinatorShoot, sentinelShoot } from "./sifters";

const SHOOTERS: Record<string, { owner: string; shoot: (e: Entity) => void }> = {
	[QUILL]: { owner: "sift_unbound:sentinel", shoot: sentinelShoot },
	[GLOB]: { owner: "sift_unbound:pollinator", shoot: pollinatorShoot },
	[BOLT]: { owner: "sift_unbound:scavenger", shoot: scavengerShoot },
};

export function initShots() {
	world.afterEvents.entitySpawn.subscribe(guard("shots.spawn", (ev) => {
		const pr = ev.entity;
		const how = SHOOTERS[pr.typeId];
		if (!how || scripted.has(pr.id)) return;
		let owner: Entity | undefined;
		try {
			owner = pr.getComponent(EntityComponentTypes.Projectile)?.owner;
		} catch {
			return;
		}
		if (!owner || owner.typeId !== how.owner) return;
		try {
			pr.remove();
		} catch {
			/* already gone */
		}
		const mob = owner;
		system.run(() => {
			if (!alive(mob)) return;
			// the JSON goal had a target even if the script hasn't picked one yet: take the nearest player in reach
			const s = stateOf(mob);
			if (s && !alive(s.target)) {
				let best: Entity | undefined, bd = Infinity;
				for (const p of mob.dimension.getPlayers({ location: mob.location, maxDistance: 32 })) {
					const d = dist2(p.location, mob.location);
					if (targetable(p) && d < bd) {
						best = p;
						bd = d;
					}
				}
				s.target = best;
			}
			if (valid(mob)) how.shoot(mob);
		});
	}));
}
