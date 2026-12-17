// Item behaviour: Echo Tuner (EchoTunerItem), Pollen Glob throw sound (PollenGlobItem), Blub Jelly's glow, the Ichor
// Bucket and the Bucket of Blub (Bucketable), and picking ichor up with an empty bucket.
import {
	Block, Dimension, Entity, Direction, EntityComponentTypes, GameMode, ItemStack, Player, system, Vector3, world,
} from "@minecraft/server";
import { ichorChanged } from "./fluid";
import { award } from "./journal";
import { hum, melodyText } from "./portal/notes";
import { FRAME, tryLight } from "./portal/portal";
import { every, give, guard, heldItem, isReplaceable, overlay, particle, perm, setHeldItem, sound, stateVal, tr, typeAt, valid, wearHeld } from "./util";

const OFFSET: Record<string, Vector3> = {
	Up: { x: 0, y: 1, z: 0 }, Down: { x: 0, y: -1, z: 0 }, North: { x: 0, y: 0, z: -1 },
	South: { x: 0, y: 0, z: 1 }, East: { x: 1, y: 0, z: 0 }, West: { x: -1, y: 0, z: 0 },
};
const facing = (b: Block, face: Direction): Vector3 => {
	const o = OFFSET[face];
	return { x: b.location.x + o.x, y: b.location.y + o.y, z: b.location.z + o.z };
};

// ------------------------------------------------------------------ Echo Tuner
const TUNER_COOLDOWN = "sift_unbound:echo_tuner";
function hummed(p: Player) {
	if (p.getItemCooldown(TUNER_COOLDOWN) > 0) return;
	hum(p.dimension, () => (valid(p) ? p.location : undefined));
	overlay(p, tr("message.sift_unbound.melody", melodyText()));
	p.startItemCooldown(TUNER_COOLDOWN, 60);
	award(p, "hum_melody");
}
function tunerOn(p: Player, block: Block, face: Direction) {
	const d = block.dimension;
	const clicked = block.location;
	const start = block.typeId === FRAME ? facing(block, face) : clicked;
	const lit = tryLight(d, start) ?? tryLight(d, clicked);
	if (lit) {
		sound(d, "sift_unbound.block.sift_portal.activate", clicked, 1, 1);
		sound(d, "note.chime", clicked, 0.8, 1);
		for (let i = 0; i < 30; i++) {
			particle(d, "minecraft:sculk_soul_particle", { x: clicked.x + 0.5 + (Math.random() * 2 - 1), y: clicked.y + 1 + (Math.random() * 2 - 1), z: clicked.z + 0.5 + (Math.random() * 2 - 1) });
		}
		overlay(p, tr("message.sift_unbound.portal.lit"));
		wearHeld(p, 1);
		award(p, "light_portal");
	} else {
		sound(d, "note.bass", clicked, 0.6, 0.5);
		overlay(p, tr("message.sift_unbound.portal.no_frame"));
	}
}

// ------------------------------------------------------------------ buckets
const BUCKET = "minecraft:bucket";
const ICHOR_BUCKET = "sift_unbound:soul_water_bucket";
const BLUB_BUCKET = "sift_unbound:blub_bucket";
const ICHOR = "sift_unbound:soul_water";
const SOURCE = () => perm(ICHOR, { "sift_unbound:level": 0, "sift_unbound:falling": false });

function swapHeld(p: Player, result: ItemStack) {
	if (p.getGameMode() === GameMode.Creative) {
		if (result.typeId !== BUCKET) give(p, result);
		return;
	}
	const held = heldItem(p);
	if (held && held.amount > 1) {
		held.amount -= 1;
		setHeldItem(p, held);
		give(p, result);
	} else setHeldItem(p, result);
}
/** Where an ichor bucket used on a block pours. */
function pourAt(block: Block, face: Direction): Vector3 | undefined {
	if (isReplaceable(block.typeId) || block.typeId === ICHOR) return block.location;
	const p = facing(block, face);
	const t = typeAt(block.dimension, p);
	return t !== undefined && (isReplaceable(t) || t === ICHOR) ? p : undefined;
}
function pour(d: Dimension, p: Vector3): boolean {
	try {
		const b = d.getBlock(p);
		if (!b) return false;
		if (!isReplaceable(b.typeId) && b.typeId !== ICHOR) return false;
		if (b.typeId !== ICHOR && !b.isAir) d.runCommand(`setblock ${p.x} ${p.y} ${p.z} air destroy`);
		b.setPermutation(SOURCE());
		ichorChanged(d, p);
		return true;
	} catch {
		return false;
	}
}

/** The first ichor block along the player's line of sight (ichor has no outline, so the game's own ray misses it). */
export function ichorInSight(p: Player, reach = 5): Block | undefined {
	const eye = p.getHeadLocation(), dir = p.getViewDirection(), d = p.dimension;
	let last = "";
	for (let t = 0; t <= reach; t += 0.1) {
		const q = { x: Math.floor(eye.x + dir.x * t), y: Math.floor(eye.y + dir.y * t), z: Math.floor(eye.z + dir.z * t) };
		const k = `${q.x},${q.y},${q.z}`;
		if (k === last) continue;
		last = k;
		let b: Block | undefined;
		try {
			b = d.getBlock(q);
		} catch {
			return undefined;
		}
		if (!b) return undefined;
		if (b.typeId === ICHOR) return b;
		if (!isReplaceable(b.typeId) && !b.typeId.includes("water")) return undefined;
	}
	return undefined;
}
const isSource = (b: Block) => b.typeId === ICHOR && stateVal(b.permutation, "sift_unbound:level") === 0 && !stateVal(b.permutation, "sift_unbound:falling");

function scoopIchor(p: Player, b: Block) {
	b.setType("minecraft:air");
	ichorChanged(b.dimension, b.location);
	sound(b.dimension, "bucket.fill_water", b.location, 1, 1);
	swapHeld(p, new ItemStack(ICHOR_BUCKET));
}

// ------------------------------------------------------------------ Bucket of Blub
function blubBucketFrom(blub: { variant: number; baby: boolean }) {
	const it = new ItemStack(BLUB_BUCKET);
	it.setDynamicProperty("variant", blub.variant);
	it.setDynamicProperty("baby", blub.baby);
	it.setLore([`§7${["Soul", "Meadows", "Carapace"][blub.variant] ?? "Soul"}${blub.baby ? " (baby)" : ""}`]);
	return it;
}
function releaseBlub(p: Player, item: ItemStack, d: Dimension, at: Vector3) {
	if (!pour(d, at)) return;
	const blub = d.spawnEntity("sift_unbound:blub", { x: at.x + 0.5, y: at.y, z: at.z + 0.5 });
	const v = item.getDynamicProperty("variant");
	blub.setProperty("sift_unbound:variant", typeof v === "number" ? v : 0);
	if (item.getDynamicProperty("baby") === true) blub.triggerEvent("sift_unbound:make_baby");
	else blub.triggerEvent("sift_unbound:grow_up");
	blub.setDynamicProperty("sift_unbound:from_bucket", true);
	sound(d, "bucket.empty_fish", at, 1, 1);
	swapHeld(p, new ItemStack(BUCKET));
}

export function pickUpBlub(p: Player, blub: Entity) {
	if (!valid(blub)) return;
	const variant = (blub.getProperty("sift_unbound:variant") as number) ?? 0;
	const baby = !!blub.getComponent(EntityComponentTypes.IsBaby);
	sound(blub.dimension, "bucket.fill_fish", blub.location, 1, 1);
	blub.remove();
	swapHeld(p, blubBucketFrom({ variant, baby }));
}

// ------------------------------------------------------------------ Blub Jelly: glowing
const glowing = new Map<string, { p: Player; until: number }>();

export function registerItemComponents(reg: { registerCustomComponent: (name: string, c: object) => void }) {
	reg.registerCustomComponent("sift_unbound:echo_tuner", {
		onUse: guard("tuner.use", (ev: { source: Player }) => {
			if (ev.source.isSneaking) hummed(ev.source);
		}),
		onUseOn: guard("tuner.useOn", (ev: { source: Player; block: Block; blockFace: Direction }) => {
			if (!(ev.source instanceof Player)) return;
			if (ev.source.isSneaking) hummed(ev.source);
			else tunerOn(ev.source, ev.block, ev.blockFace);
		}),
	});
	reg.registerCustomComponent("sift_unbound:glow_food", {
		onConsume: guard("glow_food", (ev: { source: Player }, params: { params: unknown }) => {
			const dur = (params.params as { duration?: number })?.duration ?? 200;
			if (ev.source instanceof Player) glowing.set(ev.source.id, { p: ev.source, until: system.currentTick + dur });
		}),
	});
	reg.registerCustomComponent("sift_unbound:ichor_bucket", {
		onUseOn: guard("ichor_bucket", (ev: { source: Player; block: Block; blockFace: Direction }) => {
			if (!(ev.source instanceof Player)) return;
			const at = pourAt(ev.block, ev.blockFace);
			if (at && pour(ev.block.dimension, at)) {
				sound(ev.block.dimension, "bucket.empty_water", at, 1, 1);
				swapHeld(ev.source, new ItemStack(BUCKET));
			}
		}),
	});
	reg.registerCustomComponent("sift_unbound:blub_bucket", {
		onUseOn: guard("blub_bucket", (ev: { source: Player; block: Block; blockFace: Direction; itemStack: ItemStack }) => {
			if (!(ev.source instanceof Player)) return;
			const at = pourAt(ev.block, ev.blockFace);
			if (at) releaseBlub(ev.source, ev.itemStack, ev.block.dimension, at);
		}),
	});
}

export function initItems() {
	// empty bucket: scoop up an ichor source the player is looking at
	world.beforeEvents.itemUse.subscribe((ev) => {
		if (ev.itemStack.typeId !== BUCKET) return;
		const b = ichorInSight(ev.source);
		if (!b) return;
		ev.cancel = true;
		if (!isSource(b)) return;
		const p = ev.source;
		system.run(guard("bucket.scoop", () => scoopIchor(p, b)));
	});
	world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
		const t = ev.itemStack?.typeId;
		if (t !== BUCKET) return;
		const b = ichorInSight(ev.player);
		if (!b || !isSource(b)) return;
		ev.cancel = true;
		const p = ev.player;
		system.run(guard("bucket.scoop", () => scoopIchor(p, b)));
	});
	// an ichor bucket used on a blub carries it away
	world.beforeEvents.playerInteractWithEntity.subscribe((ev) => {
		if (ev.target.typeId !== "sift_unbound:blub" || ev.itemStack?.typeId !== ICHOR_BUCKET) return;
		ev.cancel = true;
		const p = ev.player, blub = ev.target;
		system.run(guard("blub.pickup", () => pickUpBlub(p, blub)));
	});
	// Pollen Glob: Java's snowball throw sound (the throwable component does the rest)
	world.afterEvents.itemUse.subscribe(guard("glob.throw", (ev) => {
		if (ev.itemStack.typeId !== "sift_unbound:pollen_glob") return;
		sound(ev.source.dimension, "random.bow", ev.source.location, 0.5, 0.6);
	}));
	// glowing (Bedrock has no Glowing effect): a halo of glow motes others can see
	every(4, "glowing", () => {
		const t = system.currentTick;
		for (const [k, g] of glowing) {
			if (!valid(g.p) || t > g.until) {
				glowing.delete(k);
				continue;
			}
			const l = g.p.location;
			for (let i = 0; i < 2; i++) {
				particle(g.p.dimension, "minecraft:glow_particle", { x: l.x + (Math.random() - 0.5) * 0.9, y: l.y + Math.random() * 1.9, z: l.z + (Math.random() - 0.5) * 0.9 });
			}
		}
	});
	// tooltips: the Java items' description lines
	every(40, "lore", () => {
		for (const p of world.getAllPlayers()) {
			const c = p.getComponent(EntityComponentTypes.Inventory)?.container;
			if (!c) continue;
			for (let i = 0; i < c.size; i++) {
				const it = c.getItem(i);
				if (!it || it.getLore().length) continue;
				if (it.typeId === "sift_unbound:echo_tuner") it.setLore([tr("item.sift_unbound.echo_tuner.desc"), tr("item.sift_unbound.echo_tuner.desc2")]);
				else if (it.typeId === "sift_unbound:pollen_glob") it.setLore([tr("item.sift_unbound.pollen_glob.desc")]);
				else continue;
				c.setItem(i, it);
			}
		}
	});
}
