// Block behaviour the Java blocks get from their classes: grass (SiftGrassBlock), plants (SiftPlantBlock), the
// sapling (SaplingBlock + pallid tree grower), leaves (decay and drops), logs (stripping), sand (falling), soul shard
// ore (experience, fortune, silk touch), slabs (stacking), doors, fence gates, trapdoors, buttons, pressure plates and the
// Sift portal block.
import { Block, BlockComponentOnPlaceEvent, BlockComponentPlayerBreakEvent, BlockComponentPlayerInteractEvent, BlockComponentPlayerPlaceBeforeEvent, BlockComponentRandomTickEvent, BlockComponentRedstoneUpdateEvent, BlockComponentTickEvent, BlockPermutation, BlockVolume, Dimension, GameMode, ItemStack, Player, system, Vector3, world } from "@minecraft/server";
import { award } from "./journal";
import { portalTick } from "./portal/travel";
import { consumeHeld, guard, heldItem, isReplaceable, particle, Rng, sound, typeAt, wearHeld } from "./util";
import { pallidTree, W } from "./world/features";

type Reg = { registerCustomComponent: (name: string, c: object) => void };

const get = (d: Dimension, p: Vector3) => {
	try {
		return d.getBlock(p);
	} catch {
		return undefined;
	}
};
const enchant = (it: ItemStack | undefined, name: string) => {
	try {
		return it?.getComponent("minecraft:enchantable")?.getEnchantment(name)?.level ?? 0;
	} catch {
		return 0;
	}
};
const drop = (d: Dimension, p: Vector3, item: string, n = 1) => {
	if (n > 0) d.spawnItem(new ItemStack(item, n), { x: p.x + 0.5, y: p.y + 0.5, z: p.z + 0.5 });
};
const creative = (p: Player | undefined) => p?.getGameMode() === GameMode.Creative;
const boneMealFx = (d: Dimension, p: Vector3) => {
	for (let i = 0; i < 8; i++) particle(d, "minecraft:crop_growth_emitter", { x: p.x + Math.random(), y: p.y + Math.random() * 0.6 + 0.2, z: p.z + Math.random() });
};
/** Java's isSolidRender, near enough: a full, opaque block. */
function solidAbove(b: Block | undefined) {
	if (!b || b.isAir || isReplaceable(b.typeId) || b.isLiquid || b.typeId === "sift_unbound:soul_water") return false;
	const t = b.typeId;
	return !/(slab|stairs|fence|wall|leaves|glass|door|pane|button|plate|sign|torch|carpet|flower|sapling|lantern|chain|rail|banner|bed|head|skull|portal|_bars|lichen|vine|candle|pot|grass$|sprouts|bloom)/.test(t);
}
function wet(b: Block | undefined) {
	return !!b && (b.isLiquid || b.typeId === "sift_unbound:soul_water" || b.typeId.includes("water") || b.typeId.includes("lava"));
}

// ------------------------------------------------------------------ grass, plants, sapling
function canStayGrass(d: Dimension, p: Vector3) {
	const a = get(d, { x: p.x, y: p.y + 1, z: p.z });
	return !solidAbove(a) && !wet(a);
}
function grassTick(ev: BlockComponentRandomTickEvent) {
	const { block: b, dimension: d } = ev;
	const p = b.location;
	if (!canStayGrass(d, p)) {
		b.setType("sift_unbound:sift_soil");
		return;
	}
	let light = 0;
	try {
		light = d.getLightLevel({ x: p.x, y: p.y + 1, z: p.z });
	} catch {
		return;
	}
	if (light < 9) return;
	for (let i = 0; i < 4; i++) {
		const t = { x: p.x + Math.floor(Math.random() * 3) - 1, y: p.y + Math.floor(Math.random() * 5) - 3, z: p.z + Math.floor(Math.random() * 3) - 1 };
		const tb = get(d, t);
		if (tb?.typeId === "sift_unbound:sift_soil" && canStayGrass(d, t)) tb.setType("sift_unbound:sift_grass_block");
	}
}
function placeTall(d: Dimension, p: Vector3) {
	try {
		d.setBlockPermutation(p, BlockPermutation.resolve("sift_unbound:tall_sift_grass", { "minecraft:multi_block_part": 0 }));
		d.setBlockPermutation({ x: p.x, y: p.y + 1, z: p.z }, BlockPermutation.resolve("sift_unbound:tall_sift_grass", { "minecraft:multi_block_part": 1 }));
	} catch {
		/* unloaded */
	}
}
const onGround = (d: Dimension, p: Vector3) => {
	const g = get(d, { x: p.x, y: p.y - 1, z: p.z });
	return !!g && (g.hasTag("sift_unbound:sift_ground") || /^minecraft:(grass_block|dirt|coarse_dirt|podzol|moss_block|mud|muddy_mangrove_roots|farmland|dirt_with_roots)$/.test(g.typeId));
};
/** SiftGrassBlock.performBonemeal. */
function grassBonemeal(d: Dimension, pos: Vector3) {
	const start = { x: pos.x, y: pos.y + 1, z: pos.z };
	for (let i = 0; i < 64; i++) {
		let p = start;
		let ok = true;
		for (let j = 0; j < Math.floor(i / 16); j++) {
			p = { x: p.x + Math.floor(Math.random() * 3) - 1, y: p.y + Math.floor(((Math.floor(Math.random() * 3) - 1) * Math.floor(Math.random() * 3)) / 2), z: p.z + Math.floor(Math.random() * 3) - 1 };
			const under = typeAt(d, { x: p.x, y: p.y - 1, z: p.z });
			if (under !== "sift_unbound:sift_grass_block" || solidAbove(get(d, p))) {
				ok = false;
				break;
			}
		}
		if (!ok || !get(d, p)?.isAir) continue;
		const roll = Math.floor(Math.random() * 16);
		if (roll >= 3 && roll < 5) {
			if (onGround(d, p) && get(d, { x: p.x, y: p.y + 1, z: p.z })?.isAir) placeTall(d, p);
			continue;
		}
		const plant = roll === 0 ? "sift_unbound:lullaby_bloom" : roll < 3 ? "sift_unbound:teal_sprouts" : "sift_unbound:short_sift_grass";
		if (onGround(d, p)) get(d, p)?.setType(plant);
	}
}

const saplingStage = new Set<string>();
function growSapling(d: Dimension, p: Vector3): boolean {
	const b = get(d, p);
	if (!b || b.typeId !== "sift_unbound:pallid_sapling") return false;
	const seed = (Math.random() * 2 ** 31) | 0;
	b.setType("minecraft:air");
	const ok = pallidTree(new W(d), new Rng(seed), p, Math.floor(Math.random() * 5) === 0);
	if (!ok) b.setType("sift_unbound:pallid_sapling");
	return ok;
}
function saplingAdvance(d: Dimension, p: Vector3) {
	const k = `${d.id}|${p.x},${p.y},${p.z}`;
	if (!saplingStage.has(k)) {
		saplingStage.add(k);
		return;
	}
	saplingStage.delete(k);
	growSapling(d, p);
}

// ------------------------------------------------------------------ leaves
const LOGS = ["sift_unbound:pallid_log", "sift_unbound:pallid_wood", "sift_unbound:stripped_pallid_log", "sift_unbound:stripped_pallid_wood"];
function hasLogNear(d: Dimension, p: Vector3) {
	try {
		const v = d.getBlocks(new BlockVolume({ x: p.x - 6, y: p.y - 6, z: p.z - 6 }, { x: p.x + 6, y: p.y + 6, z: p.z + 6 }), { includeTypes: LOGS }, true);
		for (const _ of v.getBlockLocationIterator()) return true;
		return false;
	} catch {
		return true; // part of the area isn't loaded: leave it be
	}
}
const FORTUNE_SAPLING = [0.05, 0.0625, 0.083333336, 0.1];
const FORTUNE_STICK = [0.02, 0.022222223, 0.025, 0.033333335, 0.1];
function leafDrops(d: Dimension, p: Vector3, tool: ItemStack | undefined) {
	if (tool && (tool.typeId === "minecraft:shears" || enchant(tool, "silk_touch") > 0)) {
		drop(d, p, "sift_unbound:pallid_leaves");
		return;
	}
	const f = enchant(tool, "fortune");
	if (Math.random() < FORTUNE_SAPLING[Math.min(f, 3)]) drop(d, p, "sift_unbound:pallid_sapling");
	if (Math.random() < FORTUNE_STICK[Math.min(f, 4)]) drop(d, p, "minecraft:stick", 1 + Math.floor(Math.random() * 2));
}

// ------------------------------------------------------------------ falling sand
const SAND = "sift_unbound:sift_sand";
const falls = (b: Block | undefined) => !!b && (b.isAir || isReplaceable(b.typeId) || wet(b) || b.typeId === "minecraft:fire");
const falling = new Set<string>();
/** Moves unsupported sand down a block a tick until it lands (Java FallingBlockEntity, minus the entity). */
export function checkFall(d: Dimension, p: Vector3) {
	const b = get(d, p);
	if (b?.typeId !== SAND || !falls(get(d, { x: p.x, y: p.y - 1, z: p.z }))) return;
	const k = `${d.id}|${p.x},${p.y},${p.z}`;
	if (falling.has(k)) return;
	falling.add(k);
	let cur = { ...p };
	const step = () => {
		falling.delete(k);
		const here = get(d, cur);
		if (here?.typeId !== SAND) return;
		const down = { x: cur.x, y: cur.y - 1, z: cur.z };
		const db = get(d, down);
		if (!falls(db) || down.y < d.heightRange.min) return;
		here.setType("minecraft:air");
		checkFall(d, { x: cur.x, y: cur.y + 1, z: cur.z }); // the sand above follows
		if (db && !db.isAir && !wet(db)) {
			try {
				d.runCommand(`setblock ${down.x} ${down.y} ${down.z} air destroy`);
			} catch {
				/* gone */
			}
		}
		db?.setType(SAND);
		cur = down;
		if (falls(get(d, { x: cur.x, y: cur.y - 1, z: cur.z }))) {
			falling.add(`${d.id}|${cur.x},${cur.y},${cur.z}`);
			system.runTimeout(guard("sand", () => {
				falling.delete(`${d.id}|${cur.x},${cur.y},${cur.z}`);
				falling.add(k);
				step();
			}), 1);
		} else sound(d, "fall.sand", cur, 0.6, 1);
	};
	system.runTimeout(guard("sand", step), 2);
}

// ------------------------------------------------------------------ doors, gates, trapdoors, buttons, plates
const OPEN = "sift_unbound:open";
const facingOf = (p: Player) => {
	const y = ((p.getRotation().y % 360) + 360) % 360;
	return y >= 45 && y < 135 ? "west" : y >= 135 && y < 225 ? "north" : y >= 225 && y < 315 ? "east" : "south";
};
const OPP: Record<string, string> = { north: "south", south: "north", east: "west", west: "east" };
function setState(b: Block, states: Record<string, string | number | boolean>) {
	let perm = b.permutation;
	for (const [k, v] of Object.entries(states)) perm = perm.withState(k as never, v as never);
	b.setPermutation(perm);
}
function doorParts(b: Block): Block[] {
	const part = b.permutation.getState("minecraft:multi_block_part" as never) as unknown as number;
	const other = part === 0 ? b.above() : b.below();
	return other?.typeId === b.typeId ? [b, other] : [b];
}
function setDoor(b: Block, open: boolean, by?: Player) {
	const parts = doorParts(b);
	if (!!b.permutation.getState(OPEN as never) === open) return;
	for (const part of parts) setState(part, { [OPEN]: open });
	sound(b.dimension, open ? "random.door_open" : "random.door_close", b.location, 1, 0.9 + Math.random() * 0.1);
	void by;
}
function toggleGate(b: Block, p?: Player) {
	const open = !b.permutation.getState(OPEN as never);
	const states: Record<string, string | boolean> = { [OPEN]: open };
	if (open && p) {
		const f = facingOf(p);
		if (b.permutation.getState("minecraft:cardinal_direction" as never) === OPP[f]) states["minecraft:cardinal_direction"] = f;
	}
	setState(b, states);
	sound(b.dimension, open ? "random.door_open" : "random.door_close", b.location, 1, 0.9 + Math.random() * 0.1);
}
const PRESSED = "sift_unbound:pressed";
const buttonsDown = new Set<string>();
export function pressButton(b: Block) {
	if (b.typeId !== "sift_unbound:pallid_button" || b.permutation.getState(PRESSED as never)) return;
	setState(b, { [PRESSED]: true });
	sound(b.dimension, "random.click", b.location, 0.3, 0.6);
	const d = b.dimension, p = b.location;
	const k = `${d.id}|${p.x},${p.y},${p.z}`;
	buttonsDown.add(k);
	system.runTimeout(guard("button", () => {
		buttonsDown.delete(k);
		const nb = get(d, p);
		if (nb?.typeId === "sift_unbound:pallid_button" && nb.permutation.getState(PRESSED as never)) {
			setState(nb, { [PRESSED]: false });
			sound(d, "random.click", p, 0.3, 0.5);
		}
	}), 30);
}
function plateTick(ev: BlockComponentTickEvent) {
	const { block: b, dimension: d } = ev;
	const p = b.location;
	let on = false;
	try {
		for (const e of d.getEntities({ location: { x: p.x + 0.5, y: p.y + 0.25, z: p.z + 0.5 }, maxDistance: 1.2 })) {
			const l = e.location;
			if (l.x >= p.x - 0.3 && l.x <= p.x + 1.3 && l.z >= p.z - 0.3 && l.z <= p.z + 1.3 && l.y >= p.y - 0.2 && l.y <= p.y + 0.5) {
				on = true;
				break;
			}
		}
	} catch {
		return;
	}
	const was = !!b.permutation.getState(PRESSED as never);
	if (on !== was) {
		setState(b, { [PRESSED]: on });
		sound(d, "random.click", p, 0.3, on ? 0.8 : 0.7);
	}
}

// ------------------------------------------------------------------ registration
export function registerBlockComponents(reg: Reg) {
	reg.registerCustomComponent("sift_unbound:grass", { onRandomTick: guard("grass", grassTick) });
	reg.registerCustomComponent("sift_unbound:plant", {});
	reg.registerCustomComponent("sift_unbound:sapling", {
		onRandomTick: guard("sapling", (ev: BlockComponentRandomTickEvent) => {
			const p = ev.block.location;
			let light = 0;
			try {
				light = ev.dimension.getLightLevel({ x: p.x, y: p.y + 1, z: p.z });
			} catch {
				return;
			}
			if (light >= 9 && Math.floor(Math.random() * 7) === 0) saplingAdvance(ev.dimension, p);
		}),
	});
	reg.registerCustomComponent("sift_unbound:leaves", {
		beforeOnPlayerPlace: guard("leaves.place", (ev: BlockComponentPlayerPlaceBeforeEvent) => {
			ev.permutationToPlace = ev.permutationToPlace.withState("sift_unbound:persistent" as never, true as never);
		}),
		onRandomTick: guard("leaves.decay", (ev: BlockComponentRandomTickEvent) => {
			const b = ev.block;
			if (b.permutation.getState("sift_unbound:persistent" as never)) return;
			if (hasLogNear(ev.dimension, b.location)) return;
			const p = b.location;
			b.setType("minecraft:air");
			leafDrops(ev.dimension, p, undefined);
		}),
		onPlayerBreak: guard("leaves.break", (ev: BlockComponentPlayerBreakEvent) => {
			if (creative(ev.player)) return;
			leafDrops(ev.dimension, ev.block.location, ev.player ? heldItem(ev.player) : undefined);
		}),
	});
	reg.registerCustomComponent("sift_unbound:strippable", {});
	reg.registerCustomComponent("sift_unbound:falling", {
		onPlace: guard("sand.place", (ev: BlockComponentOnPlaceEvent) => checkFall(ev.dimension, ev.block.location)),
	});
	reg.registerCustomComponent("sift_unbound:ore", {
		onPlayerBreak: guard("ore", (ev: BlockComponentPlayerBreakEvent) => {
			const pl = ev.player;
			if (!pl || creative(pl)) return;
			const tool = heldItem(pl);
			if (!tool?.hasTag("minecraft:is_pickaxe")) return;
			const d = ev.dimension, p = ev.block.location;
			if (enchant(tool, "silk_touch") > 0) {
				drop(d, p, "sift_unbound:soul_shard_ore");
				return;
			}
			// ore_drops: count x (1 + max(0, rand(fortune + 2) - 1))
			const f = enchant(tool, "fortune");
			const bonus = f > 0 ? Math.max(0, Math.floor(Math.random() * (f + 2)) - 1) : 0;
			drop(d, p, "sift_unbound:soul_shard", (1 + Math.floor(Math.random() * 2)) * (bonus + 1));
			const xp = 2 + Math.floor(Math.random() * 4);
			for (let i = 0; i < xp; i++) d.spawnEntity("minecraft:xp_orb", { x: p.x + 0.5, y: p.y + 0.5, z: p.z + 0.5 });
			award(pl, "soul_shard");
		}),
	});
	reg.registerCustomComponent("sift_unbound:slab", {
		beforeOnPlayerPlace: guard("slab", (ev: BlockComponentPlayerPlaceBeforeEvent) => {
			const placing = ev.permutationToPlace.type.id;
			const other = ev.face === "Up" ? ev.block.below() : ev.face === "Down" ? ev.block.above() : undefined;
			if (!other || other.typeId !== placing || other.permutation.getState("sift_unbound:double" as never)) return;
			const half = other.permutation.getState("minecraft:vertical_half" as never) as unknown as string;
			if ((ev.face === "Up" && half !== "bottom") || (ev.face === "Down" && half !== "top")) return;
			ev.cancel = true;
			const pl = ev.player;
			system.run(guard("slab.double", () => {
				if (other.typeId !== placing) return;
				setState(other, { "sift_unbound:double": true });
				sound(other.dimension, placing.includes("pallid") ? "use.wood" : "use.stone", other.location, 1, 0.8);
				if (pl) consumeHeld(pl, 1);
			}));
		}),
	});
	reg.registerCustomComponent("sift_unbound:door", {
		beforeOnPlayerPlace: guard("door.place", (ev: BlockComponentPlayerPlaceBeforeEvent) => {
			const pl = ev.player;
			if (!pl) return;
			// DoorBlock.getHinge: a door to the left makes a double door; else the side with more solid blocks; else the click
			const f = facingOf(pl);
			const left = { north: [-1, 0], south: [1, 0], east: [0, -1], west: [0, 1] }[f] as number[];
			const p = ev.block.location;
			const at = (s: number, dy: number) => get(ev.dimension, { x: p.x + left[0] * s, y: p.y + dy, z: p.z + left[1] * s });
			const solidAt = (s: number, dy: number) => solidAbove(at(s, dy));
			const doorLeft = at(1, 0)?.typeId === "sift_unbound:pallid_door";
			const doorRight = at(-1, 0)?.typeId === "sift_unbound:pallid_door";
			const i = (solidAt(1, 0) ? -1 : 0) + (solidAt(1, 1) ? -1 : 0) + (solidAt(-1, 0) ? 1 : 0) + (solidAt(-1, 1) ? 1 : 0);
			let right: boolean;
			if (doorLeft && !doorRight) right = true;
			else if (doorRight && !doorLeft) right = false;
			else right = i > 0 ? true : i < 0 ? false : false;
			ev.permutationToPlace = ev.permutationToPlace.withState("sift_unbound:hinge_right" as never, right as never);
		}),
		onPlayerInteract: guard("door", (ev: BlockComponentPlayerInteractEvent) => setDoor(ev.block, !ev.block.permutation.getState(OPEN as never), ev.player)),
		onRedstoneUpdate: guard("door.redstone", (ev: BlockComponentRedstoneUpdateEvent) => {
			if ((ev.powerLevel > 0) !== (ev.previousPowerLevel > 0)) setDoor(ev.block, ev.powerLevel > 0);
		}),
	});
	reg.registerCustomComponent("sift_unbound:fence_gate", {
		onPlayerInteract: guard("gate", (ev: BlockComponentPlayerInteractEvent) => toggleGate(ev.block, ev.player)),
		onRedstoneUpdate: guard("gate.redstone", (ev: BlockComponentRedstoneUpdateEvent) => {
			const on = ev.powerLevel > 0;
			if (on !== ev.previousPowerLevel > 0 && !!ev.block.permutation.getState(OPEN as never) !== on) toggleGate(ev.block);
		}),
	});
	reg.registerCustomComponent("sift_unbound:trapdoor", {
		onPlayerInteract: guard("trapdoor", (ev: BlockComponentPlayerInteractEvent) => {
			const open = !ev.block.permutation.getState(OPEN as never);
			setState(ev.block, { [OPEN]: open });
			sound(ev.dimension, open ? "random.door_open" : "random.door_close", ev.block.location, 1, 0.9 + Math.random() * 0.1);
		}),
		onRedstoneUpdate: guard("trapdoor.redstone", (ev: BlockComponentRedstoneUpdateEvent) => {
			const on = ev.powerLevel > 0;
			if (on === ev.previousPowerLevel > 0 || !!ev.block.permutation.getState(OPEN as never) === on) return;
			setState(ev.block, { [OPEN]: on });
			sound(ev.dimension, on ? "random.door_open" : "random.door_close", ev.block.location, 1, 0.95);
		}),
	});
	reg.registerCustomComponent("sift_unbound:button", {
		onPlayerInteract: guard("button", (ev: BlockComponentPlayerInteractEvent) => pressButton(ev.block)),
	});
	reg.registerCustomComponent("sift_unbound:pressure_plate", { onTick: guard("plate", plateTick) });
	reg.registerCustomComponent("sift_unbound:portal", {
		onTick: guard("portal.tick", (ev: BlockComponentTickEvent) => portalTick(ev.dimension, ev.block.location)),
	});
}

export function initBlocks() {
	// bone meal on Sift grass, short grass and saplings; an axe on pallid logs (before the click does anything else)
	world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
		const it = ev.itemStack;
		if (!it) return;
		const b = ev.block, t = b.typeId, pl = ev.player;
		if (it.typeId === "minecraft:bone_meal") {
			if (t === "sift_unbound:sift_grass_block") {
				ev.cancel = true;
				system.run(guard("grass.bonemeal", () => {
					if (!get(b.dimension, { x: b.location.x, y: b.location.y + 1, z: b.location.z })?.isAir) return;
					grassBonemeal(b.dimension, b.location);
					boneMealFx(b.dimension, { x: b.location.x, y: b.location.y + 1, z: b.location.z });
					consumeHeld(pl, 1);
				}));
			} else if (t === "sift_unbound:short_sift_grass") {
				ev.cancel = true;
				system.run(guard("plant.bonemeal", () => {
					if (!get(b.dimension, { x: b.location.x, y: b.location.y + 1, z: b.location.z })?.isAir) return;
					placeTall(b.dimension, b.location);
					boneMealFx(b.dimension, b.location);
					consumeHeld(pl, 1);
				}));
			} else if (t === "sift_unbound:pallid_sapling") {
				ev.cancel = true;
				system.run(guard("sapling.bonemeal", () => {
					boneMealFx(b.dimension, b.location);
					consumeHeld(pl, 1);
					if (Math.random() < 0.45) saplingAdvance(b.dimension, b.location);
				}));
			}
			return;
		}
		if ((t === "sift_unbound:pallid_log" || t === "sift_unbound:pallid_wood") && it.hasTag("minecraft:is_axe")) {
			ev.cancel = true;
			system.run(guard("strip", () => {
				const into = t === "sift_unbound:pallid_log" ? "sift_unbound:stripped_pallid_log" : "sift_unbound:stripped_pallid_wood";
				const face = b.permutation.getState("minecraft:block_face" as never);
				b.setPermutation(BlockPermutation.resolve(into, face ? { "minecraft:block_face": face as unknown as string } : undefined));
				sound(b.dimension, "use.wood", b.location, 1, 0.8);
				wearHeld(pl, 1);
			}));
		}
	});
	// sand loses its support
	world.afterEvents.playerBreakBlock.subscribe(guard("sand.support", (ev) => {
		const p = ev.block.location;
		checkFall(ev.dimension, { x: p.x, y: p.y + 1, z: p.z });
	}));
	world.afterEvents.blockExplode.subscribe(guard("sand.explode", (ev) => {
		const p = ev.block.location;
		checkFall(ev.dimension, { x: p.x, y: p.y + 1, z: p.z });
	}));
	// arrows press wooden buttons
	world.afterEvents.projectileHitBlock.subscribe((ev) => {
		let b;
		try {
			b = ev.getBlockHit().block;
			if (b.typeId !== "sift_unbound:pallid_button") return;
		} catch {
			return; // landed in a chunk that has since unloaded
		}
		guard("button.arrow", pressButton)(b);
	});
}
