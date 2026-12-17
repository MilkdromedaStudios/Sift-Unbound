// Operator debugging through /scriptevent:
//   sift_unbound:gen <x> <z> <r>     generate (2r+1)^2 chunks of the Sift around x, z now
//   sift_unbound:map <x> <z> <size>  log a top-down map and a vertical slice of the generated area
//   sift_unbound:biomes <x> <z> <n> <step>  log biome:height samples straight from the noise
//   sift_unbound:use block <x> <y> <z>   the nearest player uses the note block there
//   sift_unbound:use entity <type>       the nearest player uses their held item on the nearest mob of that type
//   sift_unbound:status                  log each player's soulsick time and journal progress
// ("use" runs the same code as a right-click: simulated players don't send interaction events.)
import { Player, system, world } from "@minecraft/server";
import { pickUpBlub } from "./items";
import { ADVANCEMENTS, has } from "./journal";
import { soulsickLeft } from "./soulsick";
import { interactAs } from "./mobs/core";
import { useNoteBlock } from "./portal/notes";
import { heldItem, SIFT_ID } from "./util";
import { ensureDecorated, siftTerrain } from "./world/gen";

export function initDebug() {
	system.afterEvents.scriptEventReceive.subscribe(async (e) => {
		if (e.id !== "sift_unbound:gen") return;
		const [x, z, r] = e.message.split(" ").map(Number);
		const d = world.getDimension(SIFT_ID);
		const cx = Math.floor(x / 16), cz = Math.floor(z / 16);
		await world.tickingAreaManager.createTickingArea("sift_unbound:debug", { dimension: d, from: { x: (cx - r - 1) * 16, y: 0, z: (cz - r - 1) * 16 }, to: { x: (cx + r + 1) * 16 + 15, y: 0, z: (cz + r + 1) * 16 + 15 } });
		const t0 = Date.now();
		await ensureDecorated(d, cx - r, cz - r, cx + r, cz + r, 0);
		console.warn(`[sift] generated ${(2 * r + 1) ** 2} chunks (+ring) in ${Date.now() - t0} ms`);
	});

	// debug: a top-down map of the generated area, one log line per row ("type:height" per column)
	system.afterEvents.scriptEventReceive.subscribe((e) => {
		if (e.id !== "sift_unbound:map") return;
		const [x0, z0, size] = e.message.split(" ").map(Number);
		const d = world.getDimension(SIFT_ID);
		for (let z = z0; z < z0 + size; z++) {
			const row: string[] = [];
			for (let x = x0; x < x0 + size; x++) {
				try {
					const b = d.getTopmostBlock({ x, z });
					row.push(b ? `${b.typeId.replace(/^.*:/, "")}:${b.location.y}` : "none:0");
				} catch {
					row.push("unloaded:0");
				}
			}
			console.warn(`[map] ${z} ${row.join(",")}`);
		}
		for (let y = -64; y < 120; y++) {
			const r: string[] = [];
			for (let x = x0; x < x0 + size; x++) {
				try {
					r.push(d.getBlock({ x, y, z: z0 + (size >> 1) })?.typeId.replace(/^.*:/, "") ?? "none");
				} catch {
					r.push("unloaded");
				}
			}
			console.warn(`[slice] ${y} ${r.join(",")}`);
		}
	});

	// debug: biome and height samples straight from the noise ("biome:height" per sample)
	system.afterEvents.scriptEventReceive.subscribe((e) => {
		if (e.id !== "sift_unbound:biomes") return;
		const [x0, z0, n, step] = e.message.split(" ").map(Number);
		const t = siftTerrain();
		const t0 = Date.now();
		for (let j = 0; j < n; j++) {
			const row: string[] = [];
			for (let i = 0; i < n; i++) {
				const x = x0 + i * step, z = z0 + j * step;
				row.push(`${t.biomeAt(x, z)}:${t.heightAt(x, z)}`);
			}
			console.warn(`[biomes] ${j} ${row.join(",")}`);
		}
		console.warn(`[sift] sampled ${n * n} columns in ${Date.now() - t0} ms`);
	});

	system.afterEvents.scriptEventReceive.subscribe((e) => {
		if (e.id !== "sift_unbound:use") return;
		const [what, ...args] = e.message.split(" ");
		const src = e.sourceEntity;
		const d = src?.dimension ?? world.getDimension("overworld");
		const near = (at: { x: number; y: number; z: number }) =>
			src instanceof Player ? src : d.getPlayers({ location: at, closest: 1 })[0];
		if (what === "block") {
			const [x, y, z] = args.map(Number);
			const p = near({ x, y, z });
			const b = d.getBlock({ x, y, z });
			if (p && b?.typeId === "minecraft:noteblock") useNoteBlock(p, b);
		} else if (what === "entity") {
			const anyP = src instanceof Player ? src : world.getAllPlayers()[0];
			if (!anyP) return;
			const mob = anyP.dimension.getEntities({ location: anyP.location, type: args[0], closest: 1 })[0];
			if (!mob) return;
			const item = heldItem(anyP)?.typeId;
			if (mob.typeId === "sift_unbound:blub" && item === "sift_unbound:soul_water_bucket") pickUpBlub(anyP, mob);
			else interactAs(mob, anyP, item);
		}
	});
	system.afterEvents.scriptEventReceive.subscribe((e) => {
		if (e.id !== "sift_unbound:status") return;
		for (const p of world.getAllPlayers()) {
			const done = ADVANCEMENTS.filter((a) => has(p, a.id)).map((a) => a.id);
			console.warn(`[sift] status ${p.name}: soulsick=${soulsickLeft(p)} advancements=${done.length}/${ADVANCEMENTS.length} ${done.join(",")}`);
		}
	});
}
