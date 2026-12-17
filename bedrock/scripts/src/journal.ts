// The mod's 25 advancements (data/sift_unbound/advancement). Bedrock add-ons can't add advancements, so the script
// tracks them per player, announces each one like Java's toast and keeps them in a "Sift Journal" (/sift journal).
import { EntityComponentTypes, Player, world } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { every, guard, tr } from "./util";

type Frame = "task" | "goal" | "challenge";
interface Adv { id: string; parent?: string; frame: Frame; icon: string }
const I = (n: string) => `textures/items/sift_unbound/${n}`;
const B = (n: string) => `textures/blocks/sift_unbound/${n}`;
const V = (n: string) => `textures/${n}`;

export const ADVANCEMENTS: Adv[] = [
	{ id: "root", frame: "task", icon: I("echo_tuner") },
	{ id: "hum_melody", parent: "root", frame: "task", icon: V("items/record_5") },
	{ id: "note_block_machine", parent: "hum_melody", frame: "goal", icon: V("blocks/noteblock") },
	{ id: "light_portal", parent: "root", frame: "goal", icon: V("blocks/reinforced_deepslate_top") },
	{ id: "chiseled_soulshale", parent: "root", frame: "task", icon: B("chiseled_soulshale") },
	{ id: "enter_sift", parent: "light_portal", frame: "challenge", icon: B("sift_grass_block_side") },
	{ id: "explore_sift", parent: "enter_sift", frame: "challenge", icon: V("items/recovery_compass_item") },
	{ id: "blub_jelly", parent: "enter_sift", frame: "task", icon: I("blub_jelly") },
	{ id: "blub_friend", parent: "blub_jelly", frame: "task", icon: B("lullaby_bloom") },
	{ id: "feed_slabber", parent: "enter_sift", frame: "task", icon: B("teal_sprouts") },
	{ id: "singer", parent: "enter_sift", frame: "task", icon: V("blocks/sculk_catalyst_top") },
	{ id: "echo_golem", parent: "singer", frame: "task", icon: V("items/soul_lantern") },
	{ id: "golem_portal", parent: "echo_golem", frame: "goal", icon: V("blocks/reinforced_deepslate_top") },
	{ id: "prowler", parent: "enter_sift", frame: "task", icon: V("items/echo_shard") },
	{ id: "scavenger", parent: "prowler", frame: "task", icon: I("soul_bolt") },
	{ id: "sculker_nest", parent: "scavenger", frame: "task", icon: B("dark_sift_sculk") },
	{ id: "monarch", parent: "sculker_nest", frame: "challenge", icon: I("monarch_feather") },
	{ id: "shear_nuzzle", parent: "enter_sift", frame: "task", icon: V("items/shears") },
	{ id: "sifter", parent: "enter_sift", frame: "task", icon: I("sentinel_quill") },
	{ id: "sprout_enrage", parent: "sifter", frame: "task", icon: B("lullaby_bloom") },
	{ id: "harmonizer", parent: "sprout_enrage", frame: "goal", icon: I("harmonizer_spawn_egg") },
	{ id: "all_sifters", parent: "harmonizer", frame: "challenge", icon: I("pollen_glob") },
	{ id: "soul_shard", parent: "enter_sift", frame: "task", icon: I("soul_shard") },
	{ id: "soulsick", parent: "enter_sift", frame: "task", icon: I("soul_water_bucket") },
	{ id: "tide_endure", parent: "enter_sift", frame: "task", icon: V("blocks/sculk_shrieker_top") },
	{ id: "tide_thrive", parent: "tide_endure", frame: "task", icon: V("items/melon_speckled") },
];
const BY_ID = new Map(ADVANCEMENTS.map((a) => [a.id, a]));

interface Progress { done: string[]; kills: string[]; biomes: string[] }
const PROP = "sift_unbound:journal";
const cache = new Map<string, Progress>();
function progress(p: Player): Progress {
	let pr = cache.get(p.id);
	if (!pr) {
		pr = { done: [], kills: [], biomes: [] };
		try {
			const v = p.getDynamicProperty(PROP);
			if (typeof v === "string") Object.assign(pr, JSON.parse(v));
		} catch {
			/* bad data: start over */
		}
		cache.set(p.id, pr);
	}
	return pr;
}
function store(p: Player, pr: Progress) {
	try {
		p.setDynamicProperty(PROP, JSON.stringify(pr));
	} catch {
		/* left */
	}
}

export function has(p: Player, id: string) {
	return progress(p).done.includes(id);
}

/** Grants an advancement (once) and announces it to everyone, like Java's chat line and toast. */
export function award(p: Player, id: string) {
	const a = BY_ID.get(id);
	if (!a) return;
	const pr = progress(p);
	if (pr.done.includes(id)) return;
	pr.done.push(id);
	store(p, pr);
	const title = tr(`advancements.sift_unbound.${id}.title`);
	try {
		p.onScreenDisplay.setTitle({ rawtext: [{ text: " " }] }, {
			subtitle: tr(`sift_unbound.adv.${a.frame}`, title), fadeInDuration: 5, stayDuration: 50, fadeOutDuration: 15,
		});
		p.playSound(a.frame === "challenge" ? "random.levelup" : "random.orb", { volume: 0.8, pitch: a.frame === "challenge" ? 1 : 0.6 });
		world.sendMessage({ rawtext: [{ text: `${p.name} ` }, tr(`sift_unbound.adv.${a.frame}`, title)] });
		if (pr.done.length === 1) p.sendMessage(tr("sift_unbound.adv.hint"));
	} catch {
		/* left */
	}
}

const SIFTERS = ["seedling", "nester", "pollinator", "sentinel", "sprout", "harmonizer"];
/** Kill-based advancements. */
export function onKill(p: Player, typeId: string) {
	const name = typeId.replace("sift_unbound:", "");
	if (name === "sculk_prowler") award(p, "prowler");
	if (name === "scavenger") award(p, "scavenger");
	if (name === "monarch") award(p, "monarch");
	if (name === "harmonizer") award(p, "harmonizer");
	if (SIFTERS.includes(name)) {
		if (name !== "harmonizer") award(p, "sifter");
		const pr = progress(p);
		if (!pr.kills.includes(name)) {
			pr.kills.push(name);
			store(p, pr);
		}
		if (SIFTERS.every((s) => pr.kills.includes(s))) award(p, "all_sifters");
	}
}
export const ALL_BIOMES = ["sift_meadows", "pallid_grove", "soul_wetlands", "husklands", "lullaby_hills", "sifter_canyons"];
export function visitBiome(p: Player, biome: string) {
	const pr = progress(p);
	if (pr.biomes.includes(biome)) return;
	pr.biomes.push(biome);
	store(p, pr);
	if (ALL_BIOMES.every((b) => pr.biomes.includes(b))) award(p, "explore_sift");
}

/** Inventory-change criteria (Java's inventory_changed triggers). */
const HAS_ITEM: Record<string, string> = {
	"sift_unbound:echo_tuner": "root",
	"sift_unbound:chiseled_soulshale": "chiseled_soulshale",
	"sift_unbound:blub_jelly": "blub_jelly",
	"sift_unbound:soul_shard": "soul_shard",
};
function checkInventory(p: Player) {
	const c = p.getComponent(EntityComponentTypes.Inventory)?.container;
	if (!c) return;
	for (let i = 0; i < c.size; i++) {
		const it = c.getItem(i);
		const adv = it && HAS_ITEM[it.typeId];
		if (adv) award(p, adv);
	}
}

// ------------------------------------------------------------------ the journal screen
function line(p: Player, a: Adv) {
	return a.parent === undefined || has(p, a.parent) || has(p, a.id);
}
export async function openJournal(p: Player, page = 0): Promise<void> {
	const pr = progress(p);
	const list = ADVANCEMENTS;
	const form = new ActionFormData().title(tr("sift_unbound.journal.title"))
		.body(tr("sift_unbound.journal.progress", String(pr.done.length), String(list.length)));
	for (const a of list) {
		const done = pr.done.includes(a.id);
		const label = line(p, a)
			? { rawtext: [{ text: done ? "§2✔ §r" : "§8• §r" }, tr(`advancements.sift_unbound.${a.id}.title`)] }
			: tr("sift_unbound.journal.locked");
		form.button(label, line(p, a) ? a.icon : undefined);
	}
	form.button(tr("sift_unbound.journal.close"));
	const r = await form.show(p);
	if (r.canceled || r.selection === undefined || r.selection >= list.length) return;
	const a = list[r.selection];
	if (!line(p, a)) return openJournal(p, page);
	const detail = new ActionFormData().title(tr(`advancements.sift_unbound.${a.id}.title`))
		.body({ rawtext: [tr(`advancements.sift_unbound.${a.id}.description`), { text: "\n\n" }, tr(pr.done.includes(a.id) ? "sift_unbound.journal.done" : "sift_unbound.journal.todo")] })
		.button(tr("sift_unbound.journal.back"));
	const r2 = await detail.show(p);
	if (!r2.canceled) return openJournal(p, page);
}

export function initJournal() {
	every(40, "journal.inventory", () => {
		for (const p of world.getAllPlayers()) checkInventory(p);
	});
	world.afterEvents.playerLeave.subscribe(guard("journal.leave", (ev) => cache.delete(ev.playerId)));
	world.afterEvents.entityDie.subscribe(guard("journal.kill", (ev) => {
		const killer = ev.damageSource.damagingEntity;
		let p: Player | undefined = killer instanceof Player ? killer : undefined;
		// a kill by the player's own projectile counts too
		if (!p && ev.damageSource.damagingProjectile) {
			const owner = ev.damageSource.damagingProjectile.getComponent(EntityComponentTypes.Projectile)?.owner;
			if (owner instanceof Player) p = owner;
		}
		if (p) onKill(p, ev.deadEntity.typeId);
	}));
}
