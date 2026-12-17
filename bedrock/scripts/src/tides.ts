// The Sift's tides (SiftTides.java) and the dimension's look and sound (dimension_type/the_sift.json, sift_tides timeline):
// - Flow (0-8000), Endure (8000-16000) and Thrive (16000-24000) of the overworld day;
// - Endure: no natural regeneration, monsters that spawn get Strength and Resistance for good;
// - Thrive: natural regeneration heals 50% more;
// - tide-coloured fog, ambient loop/additions/mood, the Sift's music, white ash and biome particles;
// - beds and respawn anchors don't work in the Sift.
import { Dimension, Entity, Player, system, world } from "@minecraft/server";
import { award, visitBiome } from "./journal";
import { biomeAt } from "./world/gen";
import { nestAt } from "./world/nest";
import { BIOME_IDS } from "./world/terrain";
import { every, guard, isSift, overlay, randInt, sift, tr } from "./util";

export type Tide = "flow" | "endure" | "thrive";
export function currentTide(): Tide {
	const t = ((world.getTimeOfDay() % 24000) + 24000) % 24000;
	return t < 8000 ? "flow" : t < 16000 ? "endure" : "thrive";
}

/** Called for every Sift monster as it spawns (SiftTides.empowerIfEndure). */
export function empowerIfEndure(e: Entity) {
	if (!isSift(e.dimension) || currentTide() !== "endure") return;
	try {
		e.addEffect("strength", 20000000, { amplifier: 0, showParticles: false });
		e.addEffect("resistance", 20000000, { amplifier: 0, showParticles: false });
	} catch {
		/* gone */
	}
}

interface PlayerState { fog?: string; loopAt: number; musicAt: number; moodAt: number; inSift: boolean }
const players = new Map<string, PlayerState>();
function state(p: Player): PlayerState {
	let s = players.get(p.id);
	if (!s) {
		s = { loopAt: 0, musicAt: system.currentTick + 200 + randInt(1200), moodAt: system.currentTick + 6000, inSift: false };
		players.set(p.id, s);
	}
	return s;
}

function setFog(p: Player, s: PlayerState, fog: string | undefined) {
	if (s.fog === fog) return;
	try {
		if (s.fog) p.runCommand(`fog @s remove sift_unbound_fog`);
		if (fog) p.runCommand(`fog @s push sift_unbound:${fog} sift_unbound_fog`);
		s.fog = fog;
	} catch {
		/* left */
	}
}

const ASH = "minecraft:white_ash_particle";
const BIOME_PARTICLE: Record<string, [string, number]> = {
	husklands: ["minecraft:glow_particle", 0.0005],
	lullaby_hills: ["minecraft:glow_particle", 0.0005],
	sift_meadows: ["minecraft:glow_particle", 0.0005],
	sifter_canyons: ["minecraft:glow_particle", 0.0005],
	pallid_grove: ["minecraft:sculk_soul_particle", 0.0006],
	soul_wetlands: ["minecraft:soul_particle", 0.0009],
};
/** Java's animateTick tries ~1300 random spots per tick around the player; this does the same sum in a few spawns. */
function ambientParticles(p: Player, biome: string) {
	const l = p.location;
	const spawn = (name: string, n: number) => {
		let k = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0);
		while (k-- > 0) {
			const at = { x: l.x + (Math.random() * 2 - 1) * 16, y: l.y + (Math.random() * 2 - 1) * 12, z: l.z + (Math.random() * 2 - 1) * 16 };
			try {
				p.spawnParticle(name, at);
			} catch {
				/* outside the world */
			}
		}
	};
	// every 2 ticks: 2 x 1334 tries x probability
	spawn(ASH, 2668 * 0.0012 * 0.5);
	const bp = BIOME_PARTICLE[biome];
	if (bp) spawn(bp[0], 2668 * bp[1] * 0.5);
}

let lastTide: Tide | undefined;
function announce(d: Dimension, tide: Tide) {
	for (const p of d.getPlayers()) {
		overlay(p, tr(`message.sift_unbound.tide.${tide}`));
		if (tide !== "flow") {
			award(p, tide === "endure" ? "tide_endure" : "tide_thrive");
			p.playSound(tide === "endure" ? "shriek.sculk_shrieker" : "resonate.amethyst_block", { volume: 0.6, pitch: tide === "endure" ? 0.6 : 1.2 });
		}
	}
}

export function initTides() {
	// tide change, checked every second (like Java)
	every(20, "tides", () => {
		const tide = currentTide();
		if (lastTide !== undefined && lastTide !== tide) announce(sift(), tide);
		lastTide = tide;
	});

	// healing rules
	world.beforeEvents.entityHeal.subscribe((ev) => {
		if (ev.healSource.cause !== "SelfHeal" || !(ev.healedEntity instanceof Player)) return;
		try {
			if (!isSift(ev.healedEntity.dimension)) return;
		} catch {
			return;
		}
		const tide = currentTide();
		if (tide === "endure") ev.cancel = true;
		else if (tide === "thrive") ev.healing *= 1.5;
	});

	// beds and respawn anchors
	world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
		const t = ev.block.typeId;
		if (!(t === "minecraft:bed" || t === "minecraft:respawn_anchor") || !isSift(ev.block.dimension)) return;
		if (t === "minecraft:respawn_anchor" && ev.itemStack?.typeId === "minecraft:glowstone") return; // charging still works
		ev.cancel = true;
		if (t === "minecraft:bed") {
			const p = ev.player;
			system.run(() => overlay(p, tr("message.sift_unbound.bed")));
		}
	});

	// fog, sound and particles per player
	every(2, "sift.ambience", () => {
		const t = system.currentTick;
		const tide = currentTide();
		for (const p of world.getAllPlayers()) {
			const s = state(p);
			const inSift = isSift(p.dimension);
			if (!inSift) {
				if (s.inSift) {
					s.inSift = false;
					setFog(p, s, undefined);
					try {
						p.stopMusic();
					} catch {
						/* not playing */
					}
				}
				continue;
			}
			s.inSift = true;
			const head = p.getHeadLocation();
			let inIchor = false;
			try {
				inIchor = p.dimension.getBlock(head)?.typeId === "sift_unbound:soul_water";
			} catch {
				/* unloaded */
			}
			setFog(p, s, inIchor ? "ichor" : tide);
			if (t % 20 === 0) {
				// a biome counts as visited by standing in it (Java's location criterion)
				const biome = BIOME_IDS[biomeAt(p.location)];
				visitBiome(p, biome);
				if (nestAt(p.location)) award(p, "sculker_nest");
			}
			ambientParticles(p, BIOME_IDS[biomeAt(p.location)]);
			// ambient loop (18 s), additions (0.6% a tick), mood (6000-tick delay, only in the dark)
			if (t >= s.loopAt) {
				p.playSound("sift_unbound.ambient.sift.loop", { volume: 0.5 });
				s.loopAt = t + 360;
			}
			if (Math.random() < 0.012) {
				p.playSound("sift_unbound.ambient.sift.additions", { volume: 0.5, pitch: 0.9 + Math.random() * 0.2 });
			}
			if (t >= s.moodAt) {
				let dark = false;
				try {
					dark = p.dimension.getLightLevel(head) < 4 || p.dimension.getSkyLightLevel(head) < 4;
				} catch {
					/* unloaded */
				}
				if (dark) {
					p.playSound("sift_unbound.ambient.sift.mood", { volume: 0.7, location: { x: head.x + (Math.random() - 0.5) * 16, y: head.y, z: head.z + (Math.random() - 0.5) * 16 } });
					s.moodAt = t + 6000;
				}
			}
			if (t >= s.musicAt) {
				try {
					p.playMusic("sift_unbound.music.sift", { fade: 2, loop: false, volume: 1 });
				} catch {
					/* no music */
				}
				s.musicAt = t + 1280 + 6000 + randInt(12000);
			}
		}
	});
	world.afterEvents.playerLeave.subscribe(guard("tides.leave", (ev) => players.delete(ev.playerId)));
}
