// Simulated-player checks for The Sift Unbound (needs the Beta APIs experiment; see bedrock/README.md).
// /scriptevent sifttest:all runs portal, melody, golem, ichor, pollinator and mobs in turn and logs PASS/FAIL lines;
// sifttest:<name> runs one, sifttest:spawning watches natural spawning for a minute.
// Simulated players send no block or entity interaction events, so right-clicks go through /scriptevent sift_unbound:use.
import { world, system, GameMode, ItemStack, Direction, BlockVolume } from "@minecraft/server";
import { spawnSimulatedPlayer } from "@minecraft/server-gametest";

const log = (m) => console.warn(`[test] ${m}`);
const wait = (n) => new Promise((r) => system.runTimeout(r, n));
const ow = () => world.getDimension("overworld");
const sift = () => world.getDimension("sift_unbound:the_sift");
let sim;
const spawned = new Map();
world.afterEvents.entitySpawn.subscribe((e) => { try { const t = e.entity.typeId; if (t.startsWith("sift_unbound:")) spawned.set(t, (spawned.get(t) ?? 0) + 1); } catch {} });

function check(name, ok, extra = "") { log(`${ok ? "PASS" : "FAIL"} ${name} ${extra}`); }
function fill(d, a, b, type) { d.fillBlocks(new BlockVolume(a, b), type); }
function frame(d, x0, y0, z, w, h) {
	// outer frame along x: corners included
	for (let x = x0; x < x0 + w; x++) { d.setBlockType({ x, y: y0, z }, "minecraft:reinforced_deepslate"); d.setBlockType({ x, y: y0 + h - 1, z }, "minecraft:reinforced_deepslate"); }
	for (let y = y0; y < y0 + h; y++) { d.setBlockType({ x: x0, y, z }, "minecraft:reinforced_deepslate"); d.setBlockType({ x: x0 + w - 1, y, z }, "minecraft:reinforced_deepslate"); }
}
async function ensureSim(d, at) {
	if (!sim || !sim.isValid) {
		sim = spawnSimulatedPlayer({ dimension: d, x: at.x, y: at.y, z: at.z }, "Tester", GameMode.Survival);
		await wait(5);
		sim.addEffect("resistance", 20000, { amplifier: 4, showParticles: false });
		sim.addEffect("regeneration", 20000, { amplifier: 2, showParticles: false });
	} else sim.teleport(at, { dimension: d });
	await wait(2);
}

let owReady = false;
async function owSetup() {
	if (owReady) return;
	owReady = true;
	await world.tickingAreaManager.createTickingArea("t:ow", { dimension: ow(), from: { x: -32, y: 0, z: -32 }, to: { x: 64, y: 0, z: 64 } });
	fill(ow(), { x: -6, y: 99, z: -6 }, { x: 60, y: 99, z: 30 }, "minecraft:stone");
	fill(ow(), { x: -6, y: 100, z: -6 }, { x: 60, y: 112, z: 30 }, "minecraft:air");
}
async function portal() {
	const d = ow();
	await ensureSim(d, { x: 2.5, y: 101, z: 2.5 });
	await owSetup();
	frame(d, 0, 100, 8, 4, 5);
	sim.teleport({ x: 1.5, y: 100, z: 5.5 });
	await wait(5);
	sim.setItem(new ItemStack("sift_unbound:echo_tuner"), 0, true);
	sim.lookAtBlock({ x: 1, y: 100, z: 8 });
	const used = sim.useItemInSlotOnBlock(0, { x: 1, y: 100, z: 8 }, Direction.Up, { x: 0.5, y: 1, z: 0.5 });
	await wait(5);
	const lit = d.getBlock({ x: 1, y: 101, z: 8 })?.typeId;
	check("tuner lights the frame", lit === "sift_unbound:sift_portal", `used=${used} block=${lit}`);
	const tuner = sim.getComponent("inventory").container.getItem(0);
	check("tuner loses durability", !!tuner && tuner.getComponent("durability")?.damage > 0, `damage=${tuner?.getComponent("durability")?.damage}`);
	// walk in
	sim.teleport({ x: 1.5, y: 101, z: 8.5 });
	for (let i = 0; i < 300 && sim.dimension.id === "minecraft:overworld"; i++) { await wait(1); if (i % 20 === 0 && sim.dimension.id === "minecraft:overworld") sim.teleport({ x: 1.5, y: 101, z: 8.5 }); }
	check("travel to the Sift", sim.dimension.id === "sift_unbound:the_sift", `dim=${sim.dimension.id} at=${JSON.stringify(sim.location)}`);
	await wait(40);
	const l = sim.location;
	let portals = 0;
	try { for (const _ of sim.dimension.getBlocks(new BlockVolume({ x: l.x - 4, y: l.y - 3, z: l.z - 4 }, { x: l.x + 4, y: l.y + 4, z: l.z + 4 }), { includeTypes: ["sift_unbound:sift_portal"] }, true).getBlockLocationIterator()) portals++; } catch (e) { log(e); }
	check("return portal built in the Sift", portals >= 6, `portal blocks=${portals}`);
	const singer = sim.dimension.getEntities({ location: l, maxDistance: 16, type: "sift_unbound:singer" }).length;
	const golems = sim.dimension.getEntities({ location: l, maxDistance: 16, type: "sift_unbound:echo_golem" }).length;
	check("singer's portal decorated", singer === 1 && golems >= 1, `singers=${singer} golems=${golems}`);
	// back again: step out, then in
	sim.teleport({ x: l.x + 3, y: l.y, z: l.z + 3 });
	await wait(10);
	const back = sim.dimension.getBlocks(new BlockVolume({ x: l.x - 4, y: l.y - 3, z: l.z - 4 }, { x: l.x + 4, y: l.y + 4, z: l.z + 4 }), { includeTypes: ["sift_unbound:sift_portal"] }, true).getBlockLocationIterator().next().value;
	if (back) {
		sim.teleport({ x: back.x + 0.5, y: back.y, z: back.z + 0.5 });
		for (let i = 0; i < 300 && sim.dimension.id !== "minecraft:overworld"; i++) { await wait(1); if (i % 20 === 0 && sim.dimension.id !== "minecraft:overworld") sim.teleport({ x: back.x + 0.5, y: back.y, z: back.z + 0.5 }); }
	}
	check("travel back to the overworld", sim.dimension.id === "minecraft:overworld", `at=${JSON.stringify(sim.location)}`);
	// breaking the frame collapses the portal
	sim.teleport({ x: 1.5, y: 100, z: 4.5 });
	await wait(10);
	d.runCommand("setblock 0 102 8 air destroy");
	await wait(30);
	check("portal collapses when the frame breaks", d.getBlock({ x: 1, y: 101, z: 8 })?.typeId === "minecraft:air", d.getBlock({ x: 1, y: 101, z: 8 })?.typeId);
}

async function melody() {
	const d = ow();
	await ensureSim(d, { x: 30.5, y: 101, z: 2.5 });
	await owSetup();
	frame(d, 30, 100, 12, 4, 5);
	const MEL = [12, 15, 19, 17, 15, 10, 7, 12];
	const xs = MEL.map((_, i) => 26 + i);
	for (const x of xs) d.setBlockType({ x, y: 100, z: 6 }, "minecraft:noteblock");
	for (let i = 0; i < 8; i++) {
		const p = { x: xs[i], y: 100, z: 6 };
		sim.teleport({ x: p.x + 0.5, y: 101, z: 4.5 });
		await wait(2);
		sim.lookAtBlock(p);
		for (let c = 0; c < MEL[i] + 1; c++) { d.runCommand(`scriptevent sift_unbound:use block ${p.x} ${p.y} ${p.z}`); await wait(1); }
	}
	await wait(50);
	sim.teleport({ x: 30.5, y: 101, z: 2.5 });
	await wait(5);
	for (let i = 0; i < 8; i++) {
		d.setBlockType({ x: xs[i], y: 99, z: 6 }, "minecraft:redstone_block");
		await wait(6);
		d.setBlockType({ x: xs[i], y: 99, z: 6 }, "minecraft:stone");
	}
	await wait(10);
	check("note-block melody wakes the portal", d.getBlock({ x: 31, y: 101, z: 12 })?.typeId === "sift_unbound:sift_portal", d.getBlock({ x: 31, y: 101, z: 12 })?.typeId);
}

async function golem() {
	const d = ow();
	await ensureSim(d, { x: 50.5, y: 101, z: 2.5 });
	await owSetup();
	frame(d, 50, 100, 12, 4, 5);
	const g = d.spawnEntity("sift_unbound:echo_golem", { x: 51.5, y: 100, z: 8.5 });
	await wait(5);
	sim.teleport({ x: 51.5, y: 100, z: 6.5 });
	sim.setItem(new ItemStack("minecraft:echo_shard", 2), 1, true);
	await wait(2);
	sim.lookAtEntity(g);
	const ok = sim.runCommand("scriptevent sift_unbound:use entity sift_unbound:echo_golem");
	await wait(80);
	check("echo golem wakes the portal", d.getBlock({ x: 51, y: 101, z: 12 })?.typeId === "sift_unbound:sift_portal", `interact=${ok} ${d.getBlock({ x: 51, y: 101, z: 12 })?.typeId} shards=${sim.getComponent("inventory").container.getItem(1)?.amount}`);
}

async function ichor() {
	const d = sift();
	await world.tickingAreaManager.createTickingArea("t:sift", { dimension: d, from: { x: -40, y: 0, z: -40 }, to: { x: 40, y: 0, z: 40 } });
	await ensureSim(d, { x: 0.5, y: 140, z: 0.5 });
	fill(d, { x: -3, y: 119, z: -3 }, { x: 8, y: 119, z: 8 }, "sift_unbound:polished_soulshale");
	fill(d, { x: -3, y: 120, z: -3 }, { x: 8, y: 126, z: 8 }, "minecraft:air");
	sim.teleport({ x: 0.5, y: 120, z: 0.5 });
	await wait(5);
	d.setBlockType({ x: 3, y: 120, z: 0 }, "sift_unbound:soul_water");
	await wait(2);
	sim.setItem(new ItemStack("minecraft:bucket"), 2, true);
	sim.lookAtBlock({ x: 3, y: 120, z: 0 });
	await wait(2);
	sim.useItemInSlot(2);
	await wait(5);
	const got = sim.getComponent("inventory").container.getItem(2)?.typeId;
	check("bucket scoops ichor", got === "sift_unbound:soul_water_bucket", `slot=${got} block=${d.getBlock({ x: 3, y: 120, z: 0 })?.typeId}`);
	sim.setItem(new ItemStack("sift_unbound:soul_water_bucket"), 2, true);
	sim.lookAtBlock({ x: 0, y: 119, z: 4 });
	sim.selectedSlotIndex = 2;
	const poured = sim.useItemInSlotOnBlock(2, { x: 0, y: 119, z: 4 }, Direction.Up, { x: 0.5, y: 1, z: 0.5 });
	await wait(2);
	log(`pour used=${poured} block=${d.getBlock({ x: 0, y: 120, z: 4 })?.typeId} held=${sim.getComponent("inventory").container.getItem(2)?.typeId}`);
	await wait(80);
	let n = 0;
	for (const _ of d.getBlocks(new BlockVolume({ x: -3, y: 120, z: -3 }, { x: 8, y: 120, z: 8 }), { includeTypes: ["sift_unbound:soul_water"] }, true).getBlockLocationIterator()) n++;
	check("poured ichor flows", n > 5, `ichor blocks=${n}`);
	// blub pickup
	const b = d.spawnEntity("sift_unbound:blub", { x: 2.5, y: 120, z: 2.5 });
	await wait(5);
	sim.setItem(new ItemStack("sift_unbound:soul_water_bucket"), 3, true);
	sim.runCommand("scriptevent sift_unbound:use entity sift_unbound:blub");
	await wait(5);
	check("blub goes into a bucket", sim.getComponent("inventory").container.getItem(3)?.typeId === "sift_unbound:blub_bucket", `${sim.getComponent("inventory").container.getItem(3)?.typeId} blubValid=${b.isValid}`);
	// soulsick from ichor
	sim.teleport({ x: 0.5, y: 120, z: 4.5 });
	await wait(20);
	sim.runCommand("scriptevent sift_unbound:status");
	log(`(soulsick: see the status line above; expect > 0)`);
}

async function mobs() {
	const d = sift();
	await ensureSim(d, { x: 0.5, y: 140, z: 0.5 });
	fill(d, { x: -20, y: 129, z: -20 }, { x: 20, y: 129, z: 20 }, "sift_unbound:sift_grass_block");
	fill(d, { x: -20, y: 130, z: -20 }, { x: 20, y: 140, z: 20 }, "minecraft:air");
	sim.teleport({ x: 0.5, y: 130, z: 0.5 });
	sim.addEffect("instant_health", 1, { amplifier: 5 });
	spawned.clear();
	const types = ["seedling", "nester", "pollinator", "sentinel", "sprout", "harmonizer", "sculk_prowler", "scavenger", "monarch", "blub", "nuzzle", "slabber", "echo_golem", "singer", "soul_wisp"];
	const ents = types.map((t, i) => d.spawnEntity(`sift_unbound:${t}`, { x: Math.cos(i) * 9 + 0.5, y: 130, z: Math.sin(i) * 9 + 0.5 }));
	const hp0 = sim.getComponent("health").currentValue;
	for (let i = 0; i < 400; i++) { await wait(1); if (i % 40 === 0) sim.addEffect("instant_health", 1, { amplifier: 3 }); }
	log(`spawned during fight: ${JSON.stringify([...spawned])}`);
	log(`alive: ${ents.map((e, i) => `${types[i]}=${e.isValid ? Math.round(e.getComponent("health")?.currentValue ?? -1) : "gone"}`).join(" ")}`);
	check("sentinel fires quills", (spawned.get("sift_unbound:sentinel_quill") ?? 0) >= 3);
	check("pollinator spits globs", (spawned.get("sift_unbound:pollen_glob") ?? 0) >= 1);
	check("scavenger casts bolts", (spawned.get("sift_unbound:soul_bolt") ?? 0) >= 2);
	check("monarch acts", (spawned.get("sift_unbound:monarch_feather") ?? 0) + (spawned.get("sift_unbound:sculk_prowler") ?? 0) >= 1, JSON.stringify([...spawned]));
	for (const e of d.getEntities({ location: { x: 0, y: 130, z: 0 }, maxDistance: 60 })) if (e.typeId !== "minecraft:player") try { e.remove(); } catch {}
}

async function pollinator() {
	const d = sift();
	await ensureSim(d, { x: 0.5, y: 140, z: 0.5 });
	fill(d, { x: -20, y: 129, z: -20 }, { x: 20, y: 129, z: 20 }, "sift_unbound:sift_grass_block");
	fill(d, { x: -20, y: 130, z: -20 }, { x: 20, y: 140, z: 20 }, "minecraft:air");
	sim.teleport({ x: 0.5, y: 130, z: 0.5 });
	spawned.clear();
	const p = d.spawnEntity("sift_unbound:pollinator", { x: 8.5, y: 130, z: 0.5 });
	for (let i = 0; i < 200; i++) await wait(1);
	check("pollinator spits globs", (spawned.get("sift_unbound:pollen_glob") ?? 0) >= 1, `valid=${p.isValid} spawned=${JSON.stringify([...spawned])}`);
	try { p.remove(); } catch {}
}

async function spawning() {
	const d = sift();
	await ensureSim(d, { x: 0.5, y: 140, z: 0.5 });
	const top = d.getTopmostBlock({ x: 0, z: 0 });
	sim.teleport({ x: 0.5, y: (top?.location.y ?? 100) + 1, z: 0.5 });
	spawned.clear();
	await wait(1200);
	log(`natural spawns in 60 s: ${JSON.stringify([...spawned])}`);
	check("natural spawning", [...spawned.values()].reduce((a, b) => a + b, 0) > 0);
}

system.afterEvents.scriptEventReceive.subscribe(async (e) => {
	if (!e.id.startsWith("sifttest:")) return;
	const name = e.id.slice(9);
	const all = async () => { for (const f of [portal, melody, golem, ichor, pollinator, mobs]) { log(`--- ${f.name}`); try { await f(); } catch (err) { log(`FAIL ${f.name} threw ${err} ${err?.stack}`); } } sim.runCommand("scriptevent sift_unbound:status"); };
	const fn = { portal, melody, golem, ichor, mobs, spawning, pollinator, all }[name];
	if (!fn) return;
	log(`--- ${name}`);
	try { await fn(); } catch (err) { log(`FAIL ${name} threw ${err} ${err?.stack}`); }
	log(`--- ${name} done`);
});
