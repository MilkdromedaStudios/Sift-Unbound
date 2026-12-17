// The Sift Unbound for Bedrock: entry point. Registers the dimension, the custom item and block components and the
// /sift command at startup, then starts every gameplay system once the world has loaded.
import { system, world } from "@minecraft/server";
import { initBlocks, registerBlockComponents } from "./blocks";
import { registerCommands } from "./commands";
import { initDebug } from "./debug";
import { initFluid } from "./fluid";
import { initClouds } from "./fx";
import { initItems, registerItemComponents } from "./items";
import { initJournal } from "./journal";
import { initMobs } from "./mobs/core";
import { initCreatures } from "./mobs/creatures";
import { initProjectiles } from "./mobs/projectiles";
import { initSculkers } from "./mobs/sculkers";
import { initShots } from "./mobs/shots";
import { initSifters } from "./mobs/sifters";
import { initNotes } from "./portal/notes";
import { initTravel } from "./portal/travel";
import { initSoulsick } from "./soulsick";
import { initTides } from "./tides";
import { SIFT_ID } from "./util";
import { initGeneration } from "./world/gen";
import { initSpawning } from "./world/spawning";

system.beforeEvents.startup.subscribe((e) => {
	e.dimensionRegistry.registerCustomDimension(SIFT_ID);
	registerItemComponents(e.itemComponentRegistry);
	registerBlockComponents(e.blockComponentRegistry);
	registerCommands(e);
});

const systems: [string, () => void][] = [
	["generation", initGeneration],
	["spawning", initSpawning],
	["clouds", initClouds],
	["soulsick", initSoulsick],
	["journal", initJournal],
	["tides", initTides],
	["travel", initTravel],
	["notes", initNotes],
	["items", initItems],
	["fluid", initFluid],
	["blocks", initBlocks],
	["mobs", initMobs],
	["projectiles", initProjectiles],
	["shots", initShots],
	["sifters", initSifters],
	["sculkers", initSculkers],
	["creatures", initCreatures],
	["debug", initDebug],
];

world.afterEvents.worldLoad.subscribe(() => {
	for (const [name, init] of systems) {
		try {
			init();
		} catch (err) {
			console.error(`[sift] failed to start ${name}: ${err}\n${(err as Error)?.stack ?? ""}`);
		}
	}
	console.warn("[sift] The Sift Unbound is running");
});
