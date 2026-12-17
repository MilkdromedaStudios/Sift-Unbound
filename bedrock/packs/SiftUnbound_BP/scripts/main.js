// scripts/src/main.ts
import { system as system18, world as world18 } from "@minecraft/server";

// scripts/src/blocks.ts
import { BlockPermutation as BlockPermutation3, BlockVolume as BlockVolume2, GameMode as GameMode3, ItemStack as ItemStack2, system as system4, world as world5 } from "@minecraft/server";

// scripts/src/journal.ts
import { EntityComponentTypes as EntityComponentTypes2, Player as Player2, world as world2 } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";

// scripts/src/util.ts
import {
  BlockPermutation,
  EntityComponentTypes,
  GameMode,
  system,
  world
} from "@minecraft/server";
var NS = "sift_unbound";
var id = (name) => name.includes(":") ? name : `${NS}:${name}`;
var SIFT_ID = "sift_unbound:the_sift";
var sift = () => world.getDimension(SIFT_ID);
var overworld = () => world.getDimension("overworld");
var isSift = (d) => d?.id === SIFT_ID;
var vec = (x, y, z) => ({ x, y, z });
var scale = (a, s) => ({ x: a.x * s, y: a.y * s, z: a.z * s });
var len = (a) => Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z);
var dist2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2;
var norm = (a) => {
  const l = len(a);
  return l < 1e-9 ? { x: 0, y: 0, z: 0 } : scale(a, 1 / l);
};
var above = (p, n = 1) => ({ x: p.x, y: p.y + n, z: p.z });
var below = (p, n = 1) => ({ x: p.x, y: p.y - n, z: p.z });
var yRot = (a, rad) => {
  const c = Math.cos(rad), s = Math.sin(rad);
  return { x: a.x * c + a.z * s, y: a.y, z: a.z * c - a.x * s };
};
var NORTH = { name: "north", x: 0, z: -1 };
var EAST = { name: "east", x: 1, z: 0 };
var SOUTH = { name: "south", x: 0, z: 1 };
var WEST = { name: "west", x: -1, z: 0 };
var HORIZONTAL = [NORTH, EAST, SOUTH, WEST];
var clockwise = (d) => HORIZONTAL[(HORIZONTAL.indexOf(d) + 1) % 4];
var opposite = (d) => HORIZONTAL[(HORIZONTAL.indexOf(d) + 2) % 4];
var rel = (p, d, n = 1) => ({ x: p.x + d.x * n, y: p.y, z: p.z + d.z * n });
var SIX = [vec(0, 1, 0), vec(0, -1, 0), vec(1, 0, 0), vec(-1, 0, 0), vec(0, 0, 1), vec(0, 0, -1)];
var Rng = class {
  s;
  constructor(seed) {
    this.s = seed >>> 0;
  }
  next() {
    let t = this.s = this.s + 1831565813 >>> 0;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }
  int(n) {
    return Math.floor(this.next() * n);
  }
  range(lo, hi) {
    return lo + this.int(hi - lo + 1);
  }
  bool() {
    return this.next() < 0.5;
  }
  pick(a) {
    return a[this.int(a.length)];
  }
};
var randInt = (n) => Math.floor(Math.random() * n);
function hash(...n) {
  let h = 2166136261;
  for (const v of n) {
    h = Math.imul(h ^ (v | 0), 16777619);
    h ^= h >>> 13;
    h = Math.imul(h, 1540483477);
    h ^= h >>> 15;
  }
  return h >>> 0;
}
function blockAt(d, p) {
  try {
    return d.getBlock(p);
  } catch {
    return void 0;
  }
}
function typeAt(d, p) {
  return blockAt(d, p)?.typeId;
}
var permCache = /* @__PURE__ */ new Map();
function perm(type, states) {
  const k2 = states ? type + JSON.stringify(states) : type;
  let p = permCache.get(k2);
  if (!p) {
    p = BlockPermutation.resolve(id(type), states);
    permCache.set(k2, p);
  }
  return p;
}
function setBlock(d, p, type) {
  try {
    const b = d.getBlock(p);
    if (!b) return false;
    if (typeof type === "string") b.setPermutation(perm(type));
    else b.setPermutation(type);
    return true;
  } catch {
    return false;
  }
}
var isAir = (t) => t === "minecraft:air" || t === "minecraft:cave_air" || t === "minecraft:void_air";
var REPLACEABLE = /* @__PURE__ */ new Set([
  "minecraft:short_grass",
  "minecraft:tall_grass",
  "minecraft:fern",
  "minecraft:large_fern",
  "minecraft:snow_layer",
  "minecraft:deadbush",
  "minecraft:vine",
  "minecraft:glow_lichen",
  "minecraft:sculk_vein",
  "minecraft:fire",
  "minecraft:soul_fire",
  "minecraft:seagrass",
  "minecraft:short_dry_grass",
  "minecraft:tall_dry_grass",
  "minecraft:bush",
  "minecraft:leaf_litter",
  "sift_unbound:short_sift_grass",
  "sift_unbound:tall_sift_grass",
  "sift_unbound:teal_sprouts"
]);
function isReplaceable(t) {
  return t === void 0 || isAir(t) || REPLACEABLE.has(t);
}
var isLiquid = (t) => t === "minecraft:water" || t === "minecraft:flowing_water" || t === "minecraft:lava" || t === "minecraft:flowing_lava" || t === "sift_unbound:soul_water";
function isSiftGround(b) {
  try {
    return !!b && b.hasTag("sift_unbound:sift_ground");
  } catch {
    return false;
  }
}
function valid(e) {
  try {
    return !!e && e.isValid;
  } catch {
    return false;
  }
}
function heldItem(p) {
  return p.getComponent(EntityComponentTypes.Inventory)?.container?.getItem(p.selectedSlotIndex);
}
function setHeldItem(p, item) {
  p.getComponent(EntityComponentTypes.Inventory)?.container?.setItem(p.selectedSlotIndex, item);
}
function give(p, item) {
  const left = p.getComponent(EntityComponentTypes.Inventory)?.container?.addItem(item);
  if (left) p.dimension.spawnItem(left, p.location);
}
function consumeHeld(p, n = 1) {
  if (p.getGameMode() === GameMode.Creative) return;
  const it = heldItem(p);
  if (!it) return;
  if (it.amount > n) {
    it.amount -= n;
    setHeldItem(p, it);
  } else setHeldItem(p, void 0);
}
function wearHeld(p, n = 1) {
  if (p.getGameMode() === GameMode.Creative) return;
  const it = heldItem(p);
  const dur = it?.getComponent("minecraft:durability");
  if (!it || !dur) return;
  const unbreaking = it.getComponent("minecraft:enchantable")?.getEnchantment("unbreaking")?.level ?? 0;
  for (let i = 0; i < n; i++) {
    if (unbreaking > 0 && Math.random() > 1 / (unbreaking + 1)) continue;
    dur.damage += 1;
  }
  if (dur.damage >= dur.maxDurability) {
    setHeldItem(p, void 0);
    p.playSound("random.break");
  } else setHeldItem(p, it);
}
var tr = (key, ...w) => w.length ? { translate: key, with: { rawtext: w.map((x) => typeof x === "string" ? { text: x } : x) } } : { translate: key };
function overlay(p, msg) {
  try {
    p.onScreenDisplay.setActionBar(msg);
  } catch {
  }
}
function sound(d, name, at, volume = 1, pitch = 1) {
  try {
    d.playSound(name, at, { volume, pitch });
  } catch {
  }
}
function particle(d, name, at) {
  try {
    d.spawnParticle(name, at);
  } catch {
  }
}
function burst(d, name, at, count2, sx, sy, sz) {
  for (let i = 0; i < count2; i++) {
    particle(d, name, { x: at.x + (Math.random() * 2 - 1) * sx, y: at.y + (Math.random() * 2 - 1) * sy, z: at.z + (Math.random() * 2 - 1) * sz });
  }
}
function playersNear(d, at, r) {
  try {
    return d.getPlayers({ location: at, maxDistance: r });
  } catch {
    return [];
  }
}
function guard(name, fn) {
  return (...a) => {
    try {
      fn(...a);
    } catch (e) {
      console.warn(`[sift] ${name}: ${e}${e instanceof Error && e.stack ? "\n" + e.stack : ""}`);
    }
  };
}
function every(ticks, name, fn) {
  return system.runInterval(guard(name, fn), ticks);
}
var now = () => system.currentTick;
function loadJson(prop2, fallback) {
  try {
    const s = world.getDynamicProperty(prop2);
    return typeof s === "string" ? JSON.parse(s) : fallback;
  } catch {
    return fallback;
  }
}
function saveJson(prop2, value) {
  world.setDynamicProperty(prop2, JSON.stringify(value));
}
function stateVal(p, name) {
  return p?.getState(name);
}

// scripts/src/journal.ts
var I = (n) => `textures/items/sift_unbound/${n}`;
var B = (n) => `textures/blocks/sift_unbound/${n}`;
var V = (n) => `textures/${n}`;
var ADVANCEMENTS = [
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
  { id: "tide_thrive", parent: "tide_endure", frame: "task", icon: V("items/melon_speckled") }
];
var BY_ID = new Map(ADVANCEMENTS.map((a) => [a.id, a]));
var PROP = "sift_unbound:journal";
var cache = /* @__PURE__ */ new Map();
function progress(p) {
  let pr = cache.get(p.id);
  if (!pr) {
    pr = { done: [], kills: [], biomes: [] };
    try {
      const v = p.getDynamicProperty(PROP);
      if (typeof v === "string") Object.assign(pr, JSON.parse(v));
    } catch {
    }
    cache.set(p.id, pr);
  }
  return pr;
}
function store(p, pr) {
  try {
    p.setDynamicProperty(PROP, JSON.stringify(pr));
  } catch {
  }
}
function has(p, id2) {
  return progress(p).done.includes(id2);
}
function award(p, id2) {
  const a = BY_ID.get(id2);
  if (!a) return;
  const pr = progress(p);
  if (pr.done.includes(id2)) return;
  pr.done.push(id2);
  store(p, pr);
  const title = tr(`advancements.sift_unbound.${id2}.title`);
  try {
    p.onScreenDisplay.setTitle({ rawtext: [{ text: " " }] }, {
      subtitle: tr(`sift_unbound.adv.${a.frame}`, title),
      fadeInDuration: 5,
      stayDuration: 50,
      fadeOutDuration: 15
    });
    p.playSound(a.frame === "challenge" ? "random.levelup" : "random.orb", { volume: 0.8, pitch: a.frame === "challenge" ? 1 : 0.6 });
    world2.sendMessage({ rawtext: [{ text: `${p.name} ` }, tr(`sift_unbound.adv.${a.frame}`, title)] });
    if (pr.done.length === 1) p.sendMessage(tr("sift_unbound.adv.hint"));
  } catch {
  }
}
var SIFTERS = ["seedling", "nester", "pollinator", "sentinel", "sprout", "harmonizer"];
function onKill(p, typeId) {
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
var ALL_BIOMES = ["sift_meadows", "pallid_grove", "soul_wetlands", "husklands", "lullaby_hills", "sifter_canyons"];
function visitBiome(p, biome) {
  const pr = progress(p);
  if (pr.biomes.includes(biome)) return;
  pr.biomes.push(biome);
  store(p, pr);
  if (ALL_BIOMES.every((b) => pr.biomes.includes(b))) award(p, "explore_sift");
}
var HAS_ITEM = {
  "sift_unbound:echo_tuner": "root",
  "sift_unbound:chiseled_soulshale": "chiseled_soulshale",
  "sift_unbound:blub_jelly": "blub_jelly",
  "sift_unbound:soul_shard": "soul_shard"
};
function checkInventory(p) {
  const c = p.getComponent(EntityComponentTypes2.Inventory)?.container;
  if (!c) return;
  for (let i = 0; i < c.size; i++) {
    const it = c.getItem(i);
    const adv = it && HAS_ITEM[it.typeId];
    if (adv) award(p, adv);
  }
}
function line(p, a) {
  return a.parent === void 0 || has(p, a.parent) || has(p, a.id);
}
async function openJournal(p, page = 0) {
  const pr = progress(p);
  const list = ADVANCEMENTS;
  const form = new ActionFormData().title(tr("sift_unbound.journal.title")).body(tr("sift_unbound.journal.progress", String(pr.done.length), String(list.length)));
  for (const a2 of list) {
    const done = pr.done.includes(a2.id);
    const label = line(p, a2) ? { rawtext: [{ text: done ? "\xA72\u2714 \xA7r" : "\xA78\u2022 \xA7r" }, tr(`advancements.sift_unbound.${a2.id}.title`)] } : tr("sift_unbound.journal.locked");
    form.button(label, line(p, a2) ? a2.icon : void 0);
  }
  form.button(tr("sift_unbound.journal.close"));
  const r = await form.show(p);
  if (r.canceled || r.selection === void 0 || r.selection >= list.length) return;
  const a = list[r.selection];
  if (!line(p, a)) return openJournal(p, page);
  const detail = new ActionFormData().title(tr(`advancements.sift_unbound.${a.id}.title`)).body({ rawtext: [tr(`advancements.sift_unbound.${a.id}.description`), { text: "\n\n" }, tr(pr.done.includes(a.id) ? "sift_unbound.journal.done" : "sift_unbound.journal.todo")] }).button(tr("sift_unbound.journal.back"));
  const r2 = await detail.show(p);
  if (!r2.canceled) return openJournal(p, page);
}
function initJournal() {
  every(40, "journal.inventory", () => {
    for (const p of world2.getAllPlayers()) checkInventory(p);
  });
  world2.afterEvents.playerLeave.subscribe(guard("journal.leave", (ev) => cache.delete(ev.playerId)));
  world2.afterEvents.entityDie.subscribe(guard("journal.kill", (ev) => {
    const killer = ev.damageSource.damagingEntity;
    let p = killer instanceof Player2 ? killer : void 0;
    if (!p && ev.damageSource.damagingProjectile) {
      const owner = ev.damageSource.damagingProjectile.getComponent(EntityComponentTypes2.Projectile)?.owner;
      if (owner instanceof Player2) p = owner;
    }
    if (p) onKill(p, ev.deadEntity.typeId);
  }));
}

// scripts/src/portal/travel.ts
import { BlockPermutation as BlockPermutation2, EntityComponentTypes as EntityComponentTypes3, GameMode as GameMode2, Player as Player3, system as system3, world as world4 } from "@minecraft/server";

// scripts/src/world/gen.ts
import { system as system2, world as world3 } from "@minecraft/server";

// scripts/src/world/features.ts
var FACE = { x: "east", y: "up", z: "south" };
var pillar = (type, axis) => perm(type, { "minecraft:block_face": FACE[axis] });
var bottomSlab = (type) => perm(type, { "minecraft:vertical_half": "bottom", "sift_unbound:double": false });
var leaves = (persistent = false) => perm("pallid_leaves", { "sift_unbound:persistent": persistent });
var axisOf = (d) => d.x !== 0 ? "x" : "z";
var PROTECTED = /* @__PURE__ */ new Set([
  "minecraft:bedrock",
  "minecraft:reinforced_deepslate",
  "minecraft:chest",
  "minecraft:mob_spawner",
  "minecraft:end_portal_frame",
  "sift_unbound:sift_portal",
  "minecraft:barrier"
]);
var SIFT_GROUND = /* @__PURE__ */ new Set([
  "sift_unbound:sift_grass_block",
  "sift_unbound:sift_soil",
  "sift_unbound:sift_sculk",
  "sift_unbound:dark_sift_sculk",
  "sift_unbound:sift_sand"
]);
var W = class {
  constructor(d) {
    this.d = d;
  }
  d;
  block(p) {
    try {
      return this.d.getBlock(p);
    } catch {
      return void 0;
    }
  }
  type(p) {
    return this.block(p)?.typeId;
  }
  set(p, s) {
    const b = this.block(p);
    if (!b || PROTECTED.has(b.typeId)) return false;
    try {
      b.setPermutation(typeof s === "string" ? perm(s) : s);
      return true;
    } catch {
      return false;
    }
  }
  /** Air or a replaceable plant, and no fluid: what Java features call "replaceable". */
  open(p) {
    const t = this.type(p);
    return t !== void 0 && isReplaceable(t);
  }
  ground(p) {
    const t = this.type(p);
    return t !== void 0 && SIFT_GROUND.has(t);
  }
  solid(p) {
    const t = this.type(p);
    return t !== void 0 && !isReplaceable(t) && !isLiquid(t) && !t.endsWith("leaves");
  }
  /** The first open block above solid, dry ground in this column, within 6 blocks of p's height (Java's surface()). */
  surface(p) {
    for (let dy = 6; dy >= -6; dy--) {
      const q = { x: p.x, y: p.y + dy, z: p.z };
      if (this.open(q) && this.solid(below(q))) return q;
    }
    return null;
  }
  /** WORLD_SURFACE_WG: just above the highest non-air block (fluids count). */
  surfaceWG(x, z) {
    try {
      const top = this.d.getTopmostBlock({ x, z });
      return top ? { x, y: top.location.y + 1, z } : null;
    } catch {
      return null;
    }
  }
  /** OCEAN_FLOOR: just above the highest solid block. */
  oceanFloor(x, z) {
    const s = this.surfaceWG(x, z);
    if (!s) return null;
    let p = below(s);
    for (let i = 0; i < 64 && !this.solid(p); i++) p = below(p);
    return above(p);
  }
  /** Puts a block only into air, plants or Sift ground (as the mod's features' put()). */
  put(p, s, alsoSoulshale = false) {
    const t = this.type(p);
    if (t === void 0) return;
    if (isReplaceable(t) || SIFT_GROUND.has(t) || alsoSoulshale && t === "sift_unbound:soulshale") this.set(p, s);
  }
};
var dirOf = (r) => HORIZONTAL[r.int(4)];
var uniform = (r, lo, hi) => r.range(lo, hi);
var off = (p, x, y, z) => ({ x: p.x + x, y: p.y + y, z: p.z + z });
function lake(w, r, at, min = -64) {
  let o = off(at, -8, 0, -8);
  while (o.y > min + 5 && isAir(w.type(o))) o = below(o);
  if (o.y <= min + 4) return false;
  o = below(o, 4);
  const grid = new Uint8Array(16 * 16 * 8);
  const spots = r.int(4) + 4;
  for (let i = 0; i < spots; i++) {
    const sx = r.next() * 6 + 3, sy = r.next() * 4 + 2, sz = r.next() * 6 + 3;
    const cx = r.next() * (16 - sx - 2) + 1 + sx / 2, cy = r.next() * (8 - sy - 4) + 2 + sy / 2, cz = r.next() * (16 - sz - 2) + 1 + sz / 2;
    for (let x = 1; x < 15; x++) for (let z = 1; z < 15; z++) for (let y = 1; y < 7; y++) {
      const dx = (x - cx) / (sx / 2), dy = (y - cy) / (sy / 2), dz = (z - cz) / (sz / 2);
      if (dx * dx + dy * dy + dz * dz < 1) grid[(x * 16 + z) * 8 + y] = 1;
    }
  }
  const inGrid = (x, y, z) => x >= 0 && x < 16 && z >= 0 && z < 16 && y >= 0 && y < 8 && grid[(x * 16 + z) * 8 + y] === 1;
  const edge = (x, y, z) => !inGrid(x, y, z) && (inGrid(x + 1, y, z) || inGrid(x - 1, y, z) || inGrid(x, y + 1, z) || inGrid(x, y - 1, z) || inGrid(x, y, z + 1) || inGrid(x, y, z - 1));
  for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) for (let y = 0; y < 8; y++) {
    if (!edge(x, y, z)) continue;
    const t = w.type(off(o, x, y, z));
    if (t === void 0 || PROTECTED.has(t)) return false;
    if (y >= 4 && isLiquid(t)) return false;
    if (y < 4 && !w.solid(off(o, x, y, z)) && t !== "sift_unbound:soul_water") return false;
  }
  const ichor = perm("soul_water");
  const air = perm("minecraft:air");
  for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) for (let y = 0; y < 8; y++) {
    if (inGrid(x, y, z)) w.set(off(o, x, y, z), y >= 4 ? air : ichor);
  }
  const barrier = perm("soulshale");
  for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) for (let y = 0; y < 8; y++) {
    if (edge(x, y, z) && (y < 4 || r.int(2) !== 0)) {
      const p = off(o, x, y, z);
      if (w.solid(p) && w.type(p) !== "sift_unbound:soul_water") w.set(p, barrier);
    }
  }
  return true;
}
function weathered(r) {
  const roll = r.int(40);
  if (roll === 0) return perm("soul_shard_ore");
  return roll < 6 ? perm("cobbled_soulshale") : roll < 10 ? perm("soulshale") : perm("soulshale_bricks");
}
function monolith(w, r, origin, toppledChance, hLo, hHi) {
  if (!w.ground(below(origin)) || isLiquid(w.type(origin))) return false;
  const front = dirOf(r);
  const right2 = clockwise(front);
  const h = uniform(r, hLo, hHi);
  const toppled = r.next() < toppledChance;
  const at = (base2, rr, d, y = 0) => above(rel(rel(base2, right2, rr), front, d), y);
  for (let rr = -2; rr <= 2; rr++) {
    for (let d = -2; d <= 1; d++) {
      const p = at(origin, rr, d);
      const corner2 = Math.abs(rr) === 2 && (d === -2 || d === 1);
      w.put(p, corner2 ? bottomSlab("polished_soulshale_slab") : perm("polished_soulshale"), true);
      let q = below(p);
      for (let i = 0; i < 6 && w.open(q); i++) {
        w.set(q, "soulshale_bricks");
        q = below(q);
      }
    }
  }
  const standing = toppled ? 1 + r.int(2) : h;
  for (let y = 1; y <= standing; y++) {
    for (let rr = -1; rr <= 1; rr++) {
      for (let d = -1; d <= 0; d++) {
        if (!toppled && y === h && rr !== 0) continue;
        w.put(at(origin, rr, d, y), !toppled && y === h - 1 && rr !== 0 ? bottomSlab("soulshale_brick_slab") : weathered(r), true);
      }
    }
  }
  if (!toppled) {
    const reliefY = Math.max(2, Math.floor(h / 2) + 1);
    for (let d = -1; d <= 0; d++) w.set(at(origin, 0, d, reliefY), "chiseled_soulshale");
  } else {
    const length = h - standing;
    const gap = 1 + r.int(2);
    const breakAt = Math.floor(length / 2) + r.int(2);
    for (let i = 0; i < length; i++) {
      const along = 2 + gap + i + (i >= breakAt ? 1 : 0);
      for (let rr = -1; rr <= 1; rr++) {
        const p = w.surface(at(origin, rr, along));
        if (!p) continue;
        w.put(p, weathered(r), true);
        const relief = rr === 0 && i === Math.floor(length / 2);
        w.put(above(p), relief ? perm("chiseled_soulshale") : weathered(r), true);
      }
    }
  }
  for (let i = 0; i < 10; i++) {
    const p = w.surface(off(origin, r.int(9) - 4, 0, r.int(9) - 4));
    if (!p) continue;
    if (r.int(3) === 0) {
      if (w.ground(below(p))) w.set(below(p), "sift_sculk");
    } else if (isAir(w.type(p))) {
      w.set(p, r.bool() ? perm("cobbled_soulshale") : bottomSlab("cobbled_soulshale_slab"));
    }
  }
  return true;
}
function sculkFormation(w, r, origin, radius = 5) {
  if (!w.ground(below(origin)) || isLiquid(w.type(origin))) return false;
  for (let dx = -radius; dx <= radius; dx++) {
    for (let dz = -radius; dz <= radius; dz++) {
      const d = Math.sqrt(dx * dx + dz * dz) / radius + (r.next() - 0.5) * 0.35;
      if (d > 1) continue;
      const top = w.surface(off(origin, dx, 0, dz));
      if (!top || !w.ground(below(top))) continue;
      w.set(below(top), d < 0.45 ? "dark_sift_sculk" : "sift_sculk");
      if (d < 0.3) w.set(top, "sift_sculk");
    }
  }
  const count2 = uniform(r, 2, 5);
  const tallest = uniform(r, 6, 13);
  for (let k2 = 0; k2 < count2; k2++) {
    const angle = r.next() * Math.PI * 2;
    const offset = k2 === 0 ? 0 : 1.5 + r.next() * radius * 0.5;
    const base2 = w.surface(off(origin, Math.floor(Math.cos(angle) * offset), 0, Math.floor(Math.sin(angle) * offset)));
    if (base2) spire(w, r, base2, k2 === 0 ? tallest : Math.max(3, Math.floor(tallest * (4 + r.int(5)) / 10)));
  }
  return true;
}
function spire(w, r, base2, h) {
  const lean = r.next() * Math.PI * 2;
  const bend = Math.min(7, h * (0.35 + r.next() * 0.35));
  const r0 = 1.2 + h / 8;
  for (let y = -2; y < h; y++) {
    const t = Math.max(0, y) / h;
    const cx = base2.x + 0.5 + Math.cos(lean) * bend * t * t;
    const cz = base2.z + 0.5 + Math.sin(lean) * bend * t * t;
    const rad = r0 * (1 - t * 0.9) * (1 - t * 0.25) + 0.3;
    for (let bx = Math.floor(cx - rad); bx <= Math.floor(cx + rad); bx++) {
      for (let bz = Math.floor(cz - rad); bz <= Math.floor(cz + rad); bz++) {
        const dist = Math.sqrt((bx + 0.5 - cx) ** 2 + (bz + 0.5 - cz) ** 2);
        if (dist > rad) continue;
        const p = { x: bx, y: base2.y + y, z: bz };
        if (w.open(p) || w.ground(p)) {
          const core = dist < rad - 1.3 || t > 0.78;
          w.set(p, core ? "dark_sift_sculk" : "sift_sculk");
        }
      }
    }
  }
}
function sifterNest(w, r, origin) {
  if (!w.ground(below(origin)) || isLiquid(w.type(origin))) return false;
  const rad = 3 + r.int(2);
  for (let dx = -rad; dx <= rad; dx++) {
    for (let dz = -rad; dz <= rad; dz++) {
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d > rad + 0.4) continue;
      const floor = w.surface(off(origin, dx, 0, dz));
      if (!floor) continue;
      if (d > rad - 1) {
        const axis = Math.abs(dx) > Math.abs(dz) ? "z" : "x";
        w.set(floor, pillar("pallid_wood", axis));
        if (r.int(3) !== 0) w.set(above(floor), pillar("stripped_pallid_wood", axis === "x" ? "z" : "x"));
      } else {
        w.set(below(floor), leaves(true));
        if (r.int(6) === 0) w.set(floor, "lullaby_bloom");
      }
    }
  }
  return true;
}
var shell = (axis) => pillar("husk_shell", axis);
function humblerHusk(w, r, origin, size = 16) {
  if (!w.ground(below(origin)) || isLiquid(w.type(origin))) return false;
  const dir = dirOf(r);
  switch (r.int(3)) {
    case 0:
      huskRibs(w, r, below(origin), dir, size);
      break;
    case 1:
      huskCarapace(w, below(origin, 2), size);
      break;
    default:
      huskSkull(w, r, origin, dir);
  }
  return true;
}
function huskRibs(w, r, base2, dir, size) {
  const side = clockwise(dir);
  const length = Math.min(size, 12);
  for (let i = 0; i <= length; i++) {
    const t = i / length;
    const radius = 2.5 + 3 * Math.sin(t * Math.PI);
    const along = rel(base2, dir, i - Math.floor(length / 2));
    w.put(above(along, Math.floor(radius * 1.15)), shell(axisOf(dir)));
    if (i % 3 !== 1 || r.int(6) === 0) continue;
    for (let s = -1; s <= 1; s += 2) {
      for (let a = 0.15; a < Math.PI / 2; a += 0.12) {
        if (r.int(14) === 0) break;
        const across = Math.floor(Math.cos(a) * radius * s + 0.5);
        const up = Math.floor(Math.sin(a) * radius * 1.15);
        w.put(above(rel(along, side, across), up), shell(a > 1 ? axisOf(side) : "y"));
      }
    }
  }
  let x = 0, z = 0, heading = 0;
  const turn = (r.next() - 0.5) * 0.25;
  const tailStart = rel(base2, opposite(dir), Math.floor(length / 2) + 1);
  for (let i = 0; i < Math.min(Math.floor(size / 2), 8); i++) {
    heading += turn;
    x += Math.sin(heading);
    z += Math.cos(heading);
    const p = w.surface(above(rel(rel(tailStart, opposite(dir), Math.floor(z)), side, Math.floor(x))));
    if (p && i % 2 === 0) {
      w.put(p, shell(axisOf(dir)));
      if (i < size / 4) w.put(above(p), shell("y"));
    }
  }
}
function huskCarapace(w, c, size) {
  const rad = Math.max(5, Math.min(Math.floor(size / 2), 11));
  for (let dx = -rad; dx <= rad; dx++) {
    for (let dz = -rad; dz <= rad; dz++) {
      for (let dy = 0; dy <= rad; dy++) {
        const d = Math.sqrt(dx * dx + dz * dz + dy * dy * 1.4);
        if (d > rad || d < rad - 1.2) continue;
        const hole = Math.sin(dx * 0.9 + dz * 0.4) + Math.cos(dz * 0.8 - dy * 0.7) > 1.25;
        if (!hole) w.put(off(c, dx, dy, dz), shell(dy > rad * 0.6 ? "y" : Math.abs(dx) > Math.abs(dz) ? "z" : "x"));
      }
    }
  }
  for (let dx = -rad + 2; dx <= rad - 2; dx++) {
    w.put(off(c, dx, Math.floor(Math.sqrt(Math.max(0, rad * rad - dx * dx) / 1.4)) + 1, 0), shell("x"));
  }
}
function huskSkull(w, r, base2, dir) {
  const side = clockwise(dir);
  const wd = 4, h = 6, l = 5;
  for (let a = -wd; a <= wd; a++) {
    for (let y = -1; y < h; y++) {
      for (let f = -l; f <= l; f++) {
        const wall = Math.abs(a) === wd || y === -1 || y === h - 1 || Math.abs(f) === l;
        if (!wall) continue;
        const eye2 = f === l && y >= 2 && y <= 3 && (a === -2 || a === -1 || a === 1 || a === 2);
        const broken = r.int(9) === 0 && y > 0;
        if (!eye2 && !broken) w.put(above(rel(rel(base2, side, a), dir, f), y), shell("y"));
      }
    }
  }
  for (let a = -wd + 1; a <= wd - 1; a++) {
    for (let f = l + 1; f <= l + 4; f++) w.put(below(rel(rel(base2, side, a), dir, f)), shell(axisOf(dir)));
    if (a % 2 === 0) w.put(rel(rel(base2, side, a), dir, l + 4), shell("y"));
  }
}
function darkSculkDisk(w, r, origin) {
  const rad = uniform(r, 2, 5);
  for (let dx = -rad; dx <= rad; dx++) {
    for (let dz = -rad; dz <= rad; dz++) {
      if (dx * dx + dz * dz > rad * rad) continue;
      for (let dy = 1; dy >= -1; dy--) {
        const p = off(origin, dx, dy, dz);
        const t = w.type(p);
        if (t === "sift_unbound:sift_sand" || t === "sift_unbound:sift_soil" || t === "sift_unbound:sift_grass_block") w.set(p, "dark_sift_sculk");
      }
    }
  }
}
function huskRock(w, r, origin, min = -64) {
  let o = origin;
  while (o.y > min + 3) {
    if (!isAir(w.type(below(o))) && w.ground(below(o))) break;
    o = below(o);
  }
  if (o.y <= min + 3) return;
  for (let i = 0; i < 3; i++) {
    const xr = r.int(2), yr = r.int(2), zr = r.int(2);
    const rr = (xr + yr + zr) * 0.333 + 0.5;
    for (let x = -xr; x <= xr; x++) for (let y = -yr; y <= yr; y++) for (let z = -zr; z <= zr; z++) {
      if (x * x + y * y + z * z <= rr * rr) w.set(off(o, x, y, z), shell("y"));
    }
    o = off(o, -1 + r.int(2), -r.int(2), -1 + r.int(2));
  }
}
function spring(w, at) {
  const valid2 = (t2) => t2 === "sift_unbound:soulshale" || t2 === "sift_unbound:sift_soil" || t2 === "sift_unbound:sift_sculk";
  if (!valid2(w.type(above(at))) || !valid2(w.type(below(at)))) return null;
  const t = w.type(at);
  if (!isAir(t) && !valid2(t)) return null;
  let rocks = 0, holes = 0;
  for (const p of [...HORIZONTAL.map((d) => rel(at, d)), below(at)]) {
    const tp = w.type(p);
    if (valid2(tp)) rocks++;
    if (isAir(tp)) holes++;
  }
  if (rocks !== 4 || holes !== 1) return null;
  w.set(at, perm("soul_water", { "sift_unbound:level": 0, "sift_unbound:falling": true }));
  return at;
}
function plant(w, p, type) {
  if (!isAir(w.type(p)) || !w.ground(below(p))) return false;
  if (type === "tall_sift_grass") return tallGrass(w, p);
  return w.set(p, type);
}
function tallGrass(w, p) {
  if (!isAir(w.type(above(p)))) return false;
  w.set(p, perm("tall_sift_grass", { "minecraft:multi_block_part": 0 }));
  w.set(above(p), perm("tall_sift_grass", { "minecraft:multi_block_part": 1 }));
  return true;
}
function patch(w, r, origin, type) {
  for (let i = 0; i < 24; i++) {
    const p = off(origin, r.int(8) - r.int(8), r.int(4) - r.int(4), r.int(8) - r.int(8));
    plant(w, p, type);
  }
}
var PALLID = { radius: 3, height: 4, cornerHole: 0.3, hanging: 0.45, hangingExt: 0.55, wideHole: 0.2 };
var TALL_PALLID = { radius: 4, height: 5, cornerHole: 0.25, hanging: 0.5, hangingExt: 0.6, wideHole: 0.25 };
var canGrowThrough = (t) => t !== void 0 && (isReplaceable(t) || t === "sift_unbound:pallid_leaves" || t === "sift_unbound:pallid_sapling");
function pallidTree(w, r, base2, tall) {
  const ground = w.type(below(base2));
  if (!ground || !(w.ground(below(base2)) || ground === "minecraft:dirt" || ground === "minecraft:grass_block")) return false;
  const height = tall ? 9 + r.int(3) + r.int(2) : 7 + r.int(4) + r.int(3);
  for (let y = 0; y <= height + 1; y++) {
    const rad = y < 1 ? 0 : y >= height - 1 ? 2 : 1;
    for (let dx = -rad; dx <= rad; dx++) for (let dz = -rad; dz <= rad; dz++) {
      if (!canGrowThrough(w.type(off(base2, dx, y, dz)))) return false;
    }
  }
  const log = pillar("pallid_log", "y");
  w.set(below(base2), "sift_soil");
  const attachments = [];
  if (!tall) {
    for (let y = 0; y < height; y++) if (canGrowThrough(w.type(above(base2, y)))) w.set(above(base2, y), log);
    attachments.push(above(base2, height));
  } else {
    const branches = r.int(3) < 2 ? 1 : 2;
    const first = dirOf(r);
    const trunkTop = branches === 2 ? height - 1 : height;
    for (let y = 0; y < trunkTop; y++) if (canGrowThrough(w.type(above(base2, y)))) w.set(above(base2, y), log);
    attachments.push(above(base2, trunkTop));
    for (let b = 0; b < branches; b++) {
      const dir = b === 0 ? first : opposite(first);
      const startY = height + uniform(r, -4, -3);
      const endY = height + uniform(r, -1, 0);
      const lengthH = uniform(r, 2, 3);
      let p = above(base2, startY);
      for (let i = 1; i <= lengthH; i++) {
        p = rel(p, dir);
        if (p.y < base2.y + endY) p = above(p);
        if (canGrowThrough(w.type(p))) w.set(p, pillar("pallid_log", axisOf(dir)));
      }
      while (p.y < base2.y + endY) {
        p = above(p);
        if (canGrowThrough(w.type(p))) w.set(p, log);
      }
      attachments.push(above(p));
    }
  }
  const shape = tall ? TALL_PALLID : PALLID;
  for (const a of attachments) cherryFoliage(w, r, a, shape);
  return true;
}
function cherryFoliage(w, r, pos, s) {
  const rr = s.radius - 1;
  const leaf = leaves(false);
  const placed = /* @__PURE__ */ new Set();
  const tryLeaf = (p) => {
    if (canGrowThrough(w.type(p)) && w.type(p) !== "sift_unbound:pallid_leaves") {
      w.set(p, leaf);
      placed.add(`${p.x},${p.y},${p.z}`);
    } else if (w.type(p) === "sift_unbound:pallid_leaves") placed.add(`${p.x},${p.y},${p.z}`);
  };
  const skip = (dx, y, dz, range) => {
    const ax = Math.abs(dx), az = Math.abs(dz);
    if (y === -1) return (ax === range || az === range) && r.next() < s.wideHole;
    const corner2 = ax === range && az === range;
    if (range > 2) return corner2 || ax + az > range * 2 - 2 && r.next() < s.cornerHole;
    return corner2 && r.next() < s.cornerHole;
  };
  const row = (range, y) => {
    if (range < 0) return;
    for (let dx = -range; dx <= range; dx++) for (let dz = -range; dz <= range; dz++) {
      if (!skip(dx, y, dz, range)) tryLeaf(off(pos, dx, y, dz));
    }
  };
  const hangingRow = (range, y) => {
    row(range, y);
    for (let dx = -range; dx <= range; dx++) for (let dz = -range; dz <= range; dz++) {
      if (Math.abs(dx) !== range && Math.abs(dz) !== range) continue;
      const p = off(pos, dx, y, dz);
      if (!placed.has(`${p.x},${p.y},${p.z}`) || r.next() >= s.hanging) continue;
      const b1 = below(p);
      tryLeaf(b1);
      if (r.next() < s.hangingExt) tryLeaf(below(b1));
    }
  };
  row(rr - 2, s.height - 3);
  row(rr - 1, s.height - 4);
  for (let y = s.height - 5; y >= 0; y--) row(rr, y);
  hangingRow(rr, -1);
  hangingRow(rr - 1, -2);
}

// scripts/src/world/terrain.ts
import { BlockVolume } from "@minecraft/server";

// scripts/src/world/noise.ts
var G3 = [
  [1, 1, 0],
  [-1, 1, 0],
  [1, -1, 0],
  [-1, -1, 0],
  [1, 0, 1],
  [-1, 0, 1],
  [1, 0, -1],
  [-1, 0, -1],
  [0, 1, 1],
  [0, -1, 1],
  [0, 1, -1],
  [0, -1, -1],
  [1, 1, 0],
  [0, -1, 1],
  [-1, 1, 0],
  [0, -1, -1]
];
var S = Math.SQRT1_2;
var G2X = [1, -1, 0, 0, S, -S, S, -S];
var G2Z = [0, 0, 1, -1, S, S, -S, -S];
var fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
var Noise = class {
  p = new Uint8Array(512);
  ox;
  oy;
  oz;
  constructor(seed) {
    const r = new Rng(seed);
    const a = Array.from({ length: 256 }, (_, i) => i);
    for (let i = 255; i > 0; i--) {
      const j = r.int(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    for (let i = 0; i < 512; i++) this.p[i] = a[i & 255];
    this.ox = r.next() * 256;
    this.oy = r.next() * 256;
    this.oz = r.next() * 256;
  }
  /** 3D noise in about [-1, 1]. */
  n3(x, y, z) {
    x += this.ox;
    y += this.oy;
    z += this.oz;
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
    x -= X;
    y -= Y;
    z -= Z;
    const xi = X & 255, yi = Y & 255, zi = Z & 255;
    const u = fade(x), v = fade(y), w = fade(z);
    const p = this.p;
    const A = p[xi] + yi, AA = p[A] + zi, AB = p[A + 1] + zi;
    const B2 = p[xi + 1] + yi, BA = p[B2] + zi, BB = p[B2 + 1] + zi;
    const g = (h, dx, dy, dz) => {
      const c = G3[h & 15];
      return c[0] * dx + c[1] * dy + c[2] * dz;
    };
    const l1 = g(p[AA], x, y, z) + u * (g(p[BA], x - 1, y, z) - g(p[AA], x, y, z));
    const l2 = g(p[AB], x, y - 1, z) + u * (g(p[BB], x - 1, y - 1, z) - g(p[AB], x, y - 1, z));
    const l3 = g(p[AA + 1], x, y, z - 1) + u * (g(p[BA + 1], x - 1, y, z - 1) - g(p[AA + 1], x, y, z - 1));
    const l4 = g(p[AB + 1], x, y - 1, z - 1) + u * (g(p[BB + 1], x - 1, y - 1, z - 1) - g(p[AB + 1], x, y - 1, z - 1));
    const m1 = l1 + v * (l2 - l1);
    const m2 = l3 + v * (l4 - l3);
    return m1 + w * (m2 - m1);
  }
  /** 2D noise in about [-1, 1]. */
  n2(x, z) {
    x += this.ox;
    z += this.oz;
    const X = Math.floor(x), Z = Math.floor(z);
    x -= X;
    z -= Z;
    const p = this.p;
    const xi = X & 255, zi = Z & 255;
    const u = fade(x), w = fade(z);
    const h00 = p[p[xi] + zi] & 7, h10 = p[p[xi + 1] + zi] & 7, h01 = p[p[xi] + zi + 1] & 7, h11 = p[p[xi + 1] + zi + 1] & 7;
    const g00 = G2X[h00] * x + G2Z[h00] * z;
    const g10 = G2X[h10] * (x - 1) + G2Z[h10] * z;
    const g01 = G2X[h01] * x + G2Z[h01] * (z - 1);
    const g11 = G2X[h11] * (x - 1) + G2Z[h11] * (z - 1);
    const a = g00 + u * (g10 - g00);
    const b = g01 + u * (g11 - g01);
    return (a + w * (b - a)) * 1.25;
  }
  /** Fractal 2D noise: octaves halving in scale, normalised back to about [-1, 1]. */
  f2(x, z, scale2, octaves, gain = 0.5) {
    let sum = 0, amp = 1, norm2 = 0, f = 1 / scale2;
    for (let o = 0; o < octaves; o++) {
      sum += this.n2(x * f, z * f) * amp;
      norm2 += amp;
      amp *= gain;
      f *= 2;
    }
    return sum / norm2 * 1.6;
  }
  f3(x, y, z, scale2, octaves, gain = 0.5) {
    let sum = 0, amp = 1, norm2 = 0, f = 1 / scale2;
    for (let o = 0; o < octaves; o++) {
      sum += this.n3(x * f, y * f, z * f) * amp;
      norm2 += amp;
      amp *= gain;
      f *= 2;
    }
    return sum / norm2 * 1.6;
  }
};

// scripts/src/world/terrain.ts
var SEA_LEVEL = 52;
var MIN_Y = -64;
var LAVA_LEVEL = -55;
var BIOME_IDS = ["sift_meadows", "sifter_canyons", "pallid_grove", "husklands", "lullaby_hills", "soul_wetlands"];
var smooth = (a, b, x) => {
  const t = x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a);
  return t * t * (3 - 2 * t);
};
var SiftTerrain = class _SiftTerrain {
  seed;
  temp;
  humid;
  cont;
  eros;
  weird;
  detail;
  rough;
  ridge;
  marsh;
  caveA;
  caveB;
  cheese;
  climateCache = /* @__PURE__ */ new Map();
  constructor(seed) {
    this.seed = seed;
    const n = (salt) => new Noise(hash(seed, salt));
    this.temp = n(1);
    this.humid = n(2);
    this.cont = n(3);
    this.eros = n(4);
    this.weird = n(5);
    this.detail = n(6);
    this.rough = n(7);
    this.ridge = n(8);
    this.marsh = n(9);
    this.caveA = n(10);
    this.caveB = n(11);
    this.cheese = n(12);
  }
  /** Climate on a 4-block grid; everything else interpolates it so biomes and heights agree everywhere. */
  rawClimate(gx, gz) {
    const k2 = (gx & 65535) * 65536 + (gz & 65535);
    let c = this.climateCache.get(k2);
    if (c) return c;
    const x = gx * 4 + this.marsh.f2(gx * 4, gz * 4 + 7e3, 180, 2) * 48, z = gz * 4 + this.marsh.f2(gx * 4 + 7e3, gz * 4, 180, 2) * 48;
    c = {
      t: this.temp.f2(x, z, 1200, 2, 0.4),
      h: this.humid.f2(x, z, 1e3, 2, 0.4),
      c: this.cont.f2(x, z, 1400, 3, 0.45) + 0.15,
      e: this.eros.f2(x, z, 700, 2),
      w: this.weird.f2(x, z, 650, 2, 0.4) * 1.6
    };
    if (this.climateCache.size > 2e4) this.climateCache.clear();
    this.climateCache.set(k2, c);
    return c;
  }
  climate(x, z) {
    const gx = Math.floor(x / 4), gz = Math.floor(z / 4);
    const fx = (x - gx * 4) / 4, fz = (z - gz * 4) / 4;
    const a = this.rawClimate(gx, gz), b = this.rawClimate(gx + 1, gz), c = this.rawClimate(gx, gz + 1), d = this.rawClimate(gx + 1, gz + 1);
    const l = (k2) => {
      const top = a[k2] + (b[k2] - a[k2]) * fx;
      const bot = c[k2] + (d[k2] - c[k2]) * fx;
      return top + (bot - top) * fz;
    };
    return { t: l("t"), h: l("h"), c: l("c"), e: l("e"), w: l("w") };
  }
  /** The biome for a climate, following the Java multi-noise parameter ranges. */
  static biomeOf(cl) {
    if (cl.c < -0.2) return 5 /* WETLANDS */;
    if (cl.t >= 0.2) return cl.h < 0 ? 3 /* HUSKLANDS */ : 4 /* HILLS */;
    if (cl.h >= 0.1) return 2 /* GROVE */;
    return cl.w > 0.45 ? 1 /* CANYONS */ : 0 /* MEADOWS */;
  }
  biomeAt(x, z) {
    return _SiftTerrain.biomeOf(this.climate(Math.floor(x), Math.floor(z)));
  }
  /** Height of the top solid block of a column (before caves and features). */
  heightFor(x, z, cl) {
    let land = 61 + cl.c * 11;
    let amp = 4 + (1 - (cl.e + 1) / 2) * 13;
    const hill = smooth(0.1, 0.3, cl.t) * smooth(-0.1, 0.1, cl.h) * smooth(-0.05, 0.2, cl.c);
    land += hill * 9;
    amp += hill * 16;
    let hgt = land + this.detail.f2(x, z, 140, 4) * amp + this.rough.f2(x, z, 22, 2) * 1.6;
    const cw = smooth(0.35, 0.55, cl.w) * (1 - smooth(0.1, 0.3, cl.t)) * (1 - smooth(0, 0.2, cl.h)) * smooth(-0.25, -0.1, cl.c);
    if (cw > 0) {
      const r = 1 - Math.abs(this.ridge.n2(x / 75, z / 75));
      const cut = smooth(0.78, 0.93, r);
      hgt += cw * 7 - cw * cut * 32;
      if (cw > 0.4) hgt = Math.max(hgt, SEA_LEVEL + 2);
    }
    const ww = 1 - smooth(-0.38, -0.16, cl.c);
    if (ww > 0) {
      const wet2 = 48 + (cl.c + 0.2) * 14 + this.marsh.f2(x, z, 48, 3) * 3 + Math.max(0, this.marsh.f2(x + 3e3, z, 28, 2)) * 7;
      hgt = hgt * (1 - ww) + wet2 * ww;
    }
    return Math.floor(Math.max(MIN_Y + 10, Math.min(300, hgt)));
  }
  heightAt(x, z) {
    x = Math.floor(x);
    z = Math.floor(z);
    return this.heightFor(x, z, this.climate(x, z));
  }
  /**
   * Writes one chunk's terrain. A generator: it yields between columns so the work spreads over ticks. The bedrock
   * marker at the chunk's corner is written last: a chunk without it is (re)generated from scratch.
   */
  *generate(d, cx, cz) {
    const x0 = cx * 16, z0 = cz * 16;
    const rng = new Rng(hash(this.seed, cx, cz, 77));
    const heights = new Int16Array(256);
    const biomes = new Uint8Array(256);
    let minH = 999, maxH = -999;
    for (let i = 0; i < 256; i++) {
      const x = x0 + (i & 15), z = z0 + (i >> 4);
      const cl = this.climate(x, z);
      heights[i] = this.heightFor(x, z, cl);
      biomes[i] = _SiftTerrain.biomeOf(cl);
      minH = Math.min(minH, heights[i]);
      maxH = Math.max(maxH, heights[i]);
    }
    yield;
    const gy0 = MIN_Y, ny = Math.ceil((maxH + 2 - gy0) / 8) + 1;
    const grid = new Float32Array(5 * 5 * ny * 3);
    for (let gx = 0; gx < 5; gx++) {
      for (let gz = 0; gz < 5; gz++) {
        for (let gy = 0; gy < ny; gy++) {
          const x = x0 + gx * 4, y = gy0 + gy * 8, z = z0 + gz * 4;
          const o = ((gx * 5 + gz) * ny + gy) * 3;
          grid[o] = this.caveA.n3(x / 42, y / 26, z / 42);
          grid[o + 1] = this.caveB.n3(x / 42, y / 26, z / 42);
          grid[o + 2] = this.cheese.f3(x, y * 1.6, z, 70, 2);
        }
      }
    }
    yield;
    const soulshale = perm("soulshale");
    const bulkTop = Math.min(minH - 5, 300);
    for (let y = MIN_Y + 1; y <= bulkTop; y += 128) {
      d.fillBlocks(new BlockVolume({ x: x0, y, z: z0 }, { x: x0 + 15, y: Math.min(bulkTop, y + 127), z: z0 + 15 }), soulshale);
      yield;
    }
    const air = perm("minecraft:air");
    const lava = perm("minecraft:lava");
    const ichor = perm("soul_water");
    const sand = perm("sift_sand"), soil = perm("sift_soil"), grass = perm("sift_grass_block"), sculk = perm("sift_sculk");
    const bedrock = perm("minecraft:bedrock");
    const col = new Float32Array(ny * 3);
    for (let i = 0; i < 256; i++) {
      const lx = i & 15, lz = i >> 4, x = x0 + lx, z = z0 + lz;
      const h = heights[i];
      const biome = biomes[i];
      if (h - 4 > bulkTop) d.fillBlocks(new BlockVolume({ x, y: bulkTop + 1, z }, { x, y: h - 4, z }), soulshale);
      const under = biome === 3 /* HUSKLANDS */ ? sand : biome === 4 /* HILLS */ ? sculk : soil;
      const top = biome === 3 /* HUSKLANDS */ ? sand : biome === 4 /* HILLS */ ? sculk : h < SEA_LEVEL - 1 ? soil : grass;
      d.fillBlocks(new BlockVolume({ x, y: h - 3, z }, { x, y: h - 1, z }), under);
      d.setBlockPermutation({ x, y: h, z }, top);
      if (h < SEA_LEVEL - 1) d.fillBlocks(new BlockVolume({ x, y: h + 1, z }, { x, y: SEA_LEVEL - 1, z }), ichor);
      for (let y = MIN_Y + 1; y <= MIN_Y + 4; y++) if (rng.next() < (MIN_Y + 5 - y) / 5) d.setBlockPermutation({ x, y, z }, bedrock);
      const gx = lx >> 2, gz = lz >> 2, fx = (lx & 3) / 4, fz = (lz & 3) / 4;
      for (let gy = 0; gy < ny; gy++) {
        for (let k2 = 0; k2 < 3; k2++) {
          const v00 = grid[((gx * 5 + gz) * ny + gy) * 3 + k2], v10 = grid[(((gx + 1) * 5 + gz) * ny + gy) * 3 + k2];
          const v01 = grid[((gx * 5 + gz + 1) * ny + gy) * 3 + k2], v11 = grid[(((gx + 1) * 5 + gz + 1) * ny + gy) * 3 + k2];
          const a = v00 + (v10 - v00) * fx, b = v01 + (v11 - v01) * fx;
          col[gy * 3 + k2] = a + (b - a) * fz;
        }
      }
      let inRun = false, runStart = 0;
      const caveTop = h < SEA_LEVEL + 1 ? h - 6 : h;
      for (let y = MIN_Y + 5; y <= caveTop + 1; y++) {
        let carve = false;
        if (y <= caveTop) {
          const gy = Math.floor((y - gy0) / 8), f = (y - gy0 - gy * 8) / 8;
          const o = gy * 3, p = o + 3;
          const a = col[o] + (col[p] - col[o]) * f, b = col[o + 1] + (col[p + 1] - col[o + 1]) * f;
          const ch = col[o + 2] + (col[p + 2] - col[o + 2]) * f;
          const depth = h - y;
          const tunnel = a * a + b * b < (depth < 6 ? 35e-4 : 0.011);
          const cave = depth > 12 && ch > (y < 0 ? 0.56 : 0.64);
          carve = tunnel || cave;
        }
        if (carve && !inRun) {
          inRun = true;
          runStart = y;
        } else if (!carve && inRun) {
          inRun = false;
          const end = y - 1;
          if (runStart <= LAVA_LEVEL) d.fillBlocks(new BlockVolume({ x, y: runStart, z }, { x, y: Math.min(end, LAVA_LEVEL), z }), lava);
          if (end > LAVA_LEVEL) d.fillBlocks(new BlockVolume({ x, y: Math.max(runStart, LAVA_LEVEL + 1), z }, { x, y: end, z }), air);
        }
      }
      if ((i & 7) === 7) yield;
    }
    for (let v = 0; v < 14; v++) {
      const ox = x0 + rng.int(16), oz = z0 + rng.int(16);
      const oy = Math.round(-48 + (rng.next() + rng.next()) / 2 * 128);
      let p = { x: ox, y: oy, z: oz };
      for (let n = 0; n < 6; n++) {
        try {
          const b = d.getBlock(p);
          if (b?.typeId === "sift_unbound:soulshale") b.setPermutation(perm("soul_shard_ore"));
        } catch {
        }
        p = { x: p.x + rng.int(3) - 1, y: p.y + rng.int(3) - 1, z: p.z + rng.int(3) - 1 };
        if (p.x < x0 || p.x > x0 + 15 || p.z < z0 || p.z > z0 + 15) break;
      }
    }
    d.fillBlocks(new BlockVolume({ x: x0, y: MIN_Y, z: z0 }, { x: x0 + 15, y: MIN_Y, z: z0 + 15 }), bedrock);
  }
};

// scripts/src/world/nest.ts
var RX = 15;
var RY = 8;
var DEPTH = 26;
var SPACING = 30;
var SEPARATION = 12;
var SALT = 7341823;
var NEST_BIOMES = /* @__PURE__ */ new Set([0 /* MEADOWS */, 3 /* HUSKLANDS */, 4 /* HILLS */]);
function nestChunkFor(t, cx, cz) {
  const rx = Math.floor(cx / SPACING), rz = Math.floor(cz / SPACING);
  const r = new Rng(hash(t.seed, rx, rz, SALT));
  return { cx: rx * SPACING + r.int(SPACING - SEPARATION), cz: rz * SPACING + r.int(SPACING - SEPARATION) };
}
function planNest(t, cx, cz) {
  const x = cx * 16 + 8, z = cz * 16 + 8;
  if (!NEST_BIOMES.has(t.biomeAt(x, z))) return null;
  const surface = t.heightAt(x, z) + 1;
  const cy = surface - DEPTH;
  if (cy - RY < -64 + 8) return null;
  const r = new Rng(hash(t.seed, cx, cz, SALT, 1));
  const door = r.int(4);
  const run = DEPTH + 4;
  const dir = HORIZONTAL[door];
  const exit = rel({ x, y: cy, z }, dir, RX + run);
  const exitSurface = t.heightAt(exit.x, exit.z) + 1;
  return { x, y: cy, z, door, exitY: Math.max(cy + 4, exitSurface), built: false };
}
function nestBounds(n) {
  const dir = HORIZONTAL[n.door];
  const reach = RX + (n.exitY - n.y) + 4;
  const far = rel(n, dir, reach);
  const minX = Math.min(n.x - RX - 2, far.x - 3), maxX = Math.max(n.x + RX + 2, far.x + 3);
  const minZ = Math.min(n.z - RX - 2, far.z - 3), maxZ = Math.max(n.z + RX + 2, far.z + 3);
  return { minX, maxX, minZ, maxZ, minY: n.y - RY - 2, maxY: n.exitY + 6 };
}
var NESTS_PROP = "sift_unbound:nests";
function knownNests() {
  return loadJson(NESTS_PROP, []);
}
function rememberNest(n) {
  const all = knownNests().filter((o) => !(o.x === n.x && o.z === n.z));
  all.push(n);
  saveJson(NESTS_PROP, all.slice(-200));
}
function nestAt(p) {
  for (const n of knownNests()) {
    const b = nestBounds(n);
    if (p.x >= b.minX && p.x <= b.maxX && p.z >= b.minZ && p.z <= b.maxZ && p.y >= b.minY && p.y <= b.maxY) {
      const dx = p.x - n.x, dz = p.z - n.z, dy = p.y - n.y;
      if (dx * dx + dz * dz <= (RX + 2) ** 2 && Math.abs(dy) <= RY + 2) return n;
      const dir = HORIZONTAL[n.door];
      const along = (p.x - n.x) * dir.x + (p.z - n.z) * dir.z;
      const across = Math.abs((p.x - n.x) * dir.z - (p.z - n.z) * dir.x);
      if (along > RX - 4 && across <= 3) return n;
    }
  }
  return void 0;
}
function cellHash(p) {
  return ((p.x * 73856093 ^ p.y * 19349663 ^ p.z * 83492791) % 1e3 + 1e3) % 1e3;
}
function* buildNest(d, n) {
  const w = new W(d);
  const c = { x: n.x, y: n.y, z: n.z };
  const door = HORIZONTAL[n.door];
  const air = perm("minecraft:air"), sculk = perm("sift_sculk"), dark = perm("dark_sift_sculk");
  for (let dx = -RX - 2; dx <= RX + 2; dx++) {
    for (let dz = -RX - 2; dz <= RX + 2; dz++) {
      for (let dy = -RY - 2; dy <= RY + 2; dy++) {
        const p = { x: c.x + dx, y: c.y + dy, z: c.z + dz };
        const wobble = Math.sin(dx * 0.7) * 0.06 + Math.cos(dz * 0.6) * 0.06;
        const e = (dx * dx + dz * dz) / (RX * RX) + (dy > 0 ? dy * dy / (RY * RY) : dy * dy / 9) + wobble;
        if (dy >= -3 && e < 1) w.set(p, air);
        else if (e < 1.35 || dy < -3 && dy >= -5 && dx * dx + dz * dz < RX * RX) w.set(p, cellHash(p) % 5 === 0 ? dark : dy <= -3 ? dark : sculk);
      }
      if ((dz & 3) === 0) yield;
    }
  }
  const layout = new Rng(hash(n.x, n.y, n.z, 99));
  for (let i = 0; i < 4; i++) {
    const pool = { x: c.x + layout.int(17) - 8, y: c.y - 4, z: c.z + layout.int(17) - 8 };
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
      const p = { x: pool.x + dx, y: pool.y, z: pool.z + dz };
      if (dx * dx + dz * dz <= 4 && (p.x - c.x) ** 2 + (p.z - c.z) ** 2 > 16) w.set(p, "soul_water");
    }
  }
  for (let i = 0; i < 7; i++) {
    const a = layout.next() * Math.PI * 2;
    const r = 6 + layout.next() * 7;
    const base2 = { x: c.x + Math.floor(Math.cos(a) * r), y: c.y - 3, z: c.z + Math.floor(Math.sin(a) * r) };
    const h = 3 + layout.int(6);
    for (let y = 0; y < h; y++) w.set({ x: base2.x, y: base2.y + y, z: base2.z }, y > h - 3 ? dark : sculk);
  }
  for (let i = 0; i < 24; i++) {
    const p = { x: c.x + layout.int(2 * RX + 1) - RX, y: c.y + layout.int(RY + 4) - 3, z: c.z + layout.int(2 * RX + 1) - RX };
    if (w.type(p) === "sift_unbound:sift_sculk") w.set(p, "soul_shard_ore");
  }
  const plinth = rel({ x: c.x, y: c.y - 3, z: c.z }, opposite(door), RX - 4);
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) w.set({ x: plinth.x + dx, y: plinth.y, z: plinth.z + dz }, "minecraft:obsidian");
  const chestAt = { x: plinth.x, y: plinth.y + 1, z: plinth.z };
  w.set(chestAt, perm("minecraft:chest", { "minecraft:cardinal_direction": door.name }));
  try {
    d.runCommand(`loot insert ${chestAt.x} ${chestAt.y} ${chestAt.z} loot "sift_unbound/chests/sculker_nest"`);
  } catch (e) {
    console.warn(`[sift] nest chest loot: ${e}`);
  }
  const side = clockwise(door);
  const steps = n.exitY - (c.y - 3);
  for (let i = 0; i <= steps + 2; i++) {
    const floor = rel({ x: c.x, y: c.y - 3 + Math.min(i, steps), z: c.z }, door, RX - 3 + i);
    for (let s = -2; s <= 2; s++) {
      for (let y = -1; y <= 5; y++) {
        const p = rel({ x: floor.x, y: floor.y + y, z: floor.z }, side, s);
        const inside = Math.abs(s) <= 1 && y >= 0 && y <= 3;
        if (inside) w.set(p, air);
        else if (!(w.type(p) === "minecraft:air") || y === -1) w.set(p, sculk);
      }
    }
    yield;
  }
  const top = rel({ x: c.x, y: n.exitY, z: c.z }, door, RX - 3 + steps + 1);
  for (let s = -2; s <= 2; s++) {
    for (let y = 0; y <= 4; y++) {
      if (Math.abs(s) === 2 || y === 4) w.set(rel({ x: top.x, y: top.y + y, z: top.z }, side, s), y === 4 && s === 0 ? "chiseled_soulshale" : "polished_soulshale");
    }
  }
  try {
    const yaw = { north: 180, east: -90, south: 0, west: 90 }[door.name];
    const monarch = d.spawnEntity("sift_unbound:monarch", { x: c.x + 0.5, y: c.y - 3, z: c.z + 0.5 });
    monarch.setRotation({ x: 0, y: yaw });
  } catch (e) {
    console.warn(`[sift] nest monarch: ${e}`);
  }
  n.built = true;
  rememberNest(n);
}

// scripts/src/world/gen.ts
var terrain;
function siftTerrain() {
  if (!terrain) {
    let seed = 0;
    for (const ch of world3.seed) seed = Math.imul(seed, 31) + ch.charCodeAt(0) | 0;
    terrain = new SiftTerrain(hash(seed, 20983));
  }
  return terrain;
}
var biomeAt = (p) => siftTerrain().biomeAt(p.x, p.z);
var genHooks = {
  spring: (_d, _p) => {
  },
  populate: (_d, _cx, _cz, _r) => {
  }
};
var ck = (cx, cz) => `${cx},${cz}`;
var terrainDone = /* @__PURE__ */ new Set();
var decorDone = /* @__PURE__ */ new Set();
function corner(d, x, z) {
  try {
    return d.getBlock({ x, y: MIN_Y, z })?.typeId;
  } catch {
    return void 0;
  }
}
function hasTerrain(d, cx, cz) {
  if (terrainDone.has(ck(cx, cz))) return true;
  const t = corner(d, cx * 16, cz * 16);
  if (t === void 0) return void 0;
  if (t === "minecraft:bedrock") terrainDone.add(ck(cx, cz));
  return t === "minecraft:bedrock";
}
function isDecorated(d, cx, cz) {
  if (decorDone.has(ck(cx, cz))) return true;
  const t = corner(d, cx * 16 + 15, cz * 16 + 15);
  if (t === void 0) return void 0;
  if (t === "minecraft:barrier") decorDone.add(ck(cx, cz));
  return t === "minecraft:barrier";
}
var queue = /* @__PURE__ */ new Map();
var running = false;
function enqueue(kind, cx, cz, prio, waiter) {
  const k2 = kind + ck(cx, cz);
  const j = queue.get(k2);
  if (j) {
    j.prio = Math.min(j.prio, prio);
    if (waiter) (j.waiters ??= []).push(waiter);
    return;
  }
  queue.set(k2, { kind, cx, cz, prio, waiters: waiter ? [waiter] : void 0 });
  if (!running) {
    running = true;
    system2.runJob(worker());
  }
}
function* worker() {
  const t = siftTerrain();
  while (queue.size) {
    let best;
    for (const j of queue.values()) if (!best || j.prio < best.prio || j.prio === best.prio && j.kind === "terrain" && best.kind === "decor") best = j;
    const job = best;
    queue.delete(job.kind + ck(job.cx, job.cz));
    const d = sift();
    try {
      if (job.kind === "terrain") {
        if (hasTerrain(d, job.cx, job.cz) === false) {
          yield* t.generate(d, job.cx, job.cz);
          terrainDone.add(ck(job.cx, job.cz));
        }
      } else if (isDecorated(d, job.cx, job.cz) === false && neighboursReady(d, job.cx, job.cz)) {
        yield* decorate(d, job.cx, job.cz);
      }
    } catch (e) {
      if (!/Unloaded|unloaded/.test(String(e))) console.warn(`[sift] generating chunk ${job.cx},${job.cz}: ${e}`);
    }
    for (const w of job.waiters ?? []) w();
    yield;
  }
  running = false;
}
function neighboursReady(d, cx, cz) {
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) if (hasTerrain(d, cx + dx, cz + dz) !== true) return false;
  return true;
}
var inSquare = (r, x0, z0) => ({ x: x0 + r.int(16), z: z0 + r.int(16) });
var rarity = (n, f) => (w, r, x0, z0, d) => {
  if (r.int(n) === 0) f(w, r, x0, z0, d);
};
var count = (n, f) => (w, r, x0, z0, d) => {
  const c = typeof n === "number" ? n : n(r);
  for (let i = 0; i < c; i++) f(w, r, x0, z0, d);
};
var atSurface = (fn, biomeFeature) => (w, r, x0, z0) => {
  const { x, z } = inSquare(r, x0, z0);
  const p = w.surfaceWG(x, z);
  if (p && hasFeature(siftTerrain().biomeAt(x, z), biomeFeature)) fn(w, r, p);
};
var tree = (tall, name) => (w, r, x0, z0) => {
  const { x, z } = inSquare(r, x0, z0);
  const top = w.surfaceWG(x, z);
  if (!top || !hasFeature(siftTerrain().biomeAt(x, z), name)) return;
  const t = w.type({ x, y: top.y - 1, z });
  if (t === "sift_unbound:soul_water" || t === "minecraft:water") return;
  const p = w.oceanFloor(x, z);
  if (p) pallidTree(w, r, p, tall);
};
var patchOf = (type, name) => atSurface((w, r, p) => patch(w, r, p, type), name);
var FEATURES = {
  soul_water_lake_rare: rarity(14, atSurface((w, r, p) => lake(w, r, p), "soul_water_lake_rare")),
  soul_water_lake_common: rarity(3, atSurface((w, r, p) => lake(w, r, p), "soul_water_lake_common")),
  soulshale_monoliths: rarity(9, atSurface((w, r, p) => monolith(w, r, p, 0.3, 6, 11), "soulshale_monoliths")),
  soulshale_monoliths_rare: rarity(24, atSurface((w, r, p) => monolith(w, r, p, 0.3, 6, 11), "soulshale_monoliths_rare")),
  sifter_nests: rarity(2, atSurface((w, r, p) => sifterNest(w, r, p), "sifter_nests")),
  sifter_nests_rare: rarity(14, atSurface((w, r, p) => sifterNest(w, r, p), "sifter_nests_rare")),
  sculk_formations: rarity(5, atSurface((w, r, p) => sculkFormation(w, r, p), "sculk_formations")),
  sculk_formations_rare: rarity(16, atSurface((w, r, p) => sculkFormation(w, r, p), "sculk_formations_rare")),
  humbler_husks: rarity(7, atSurface((w, r, p) => humblerHusk(w, r, p), "humbler_husks")),
  dark_sculk_disks: count(2, atSurface((w, r, p) => darkSculkDisk(w, r, p), "dark_sculk_disks")),
  soul_water_springs: count(12, (w, r, x0, z0, d) => {
    const { x, z } = inSquare(r, x0, z0);
    const p = { x, y: r.range(MIN_Y + 8, 160), z };
    if (hasFeature(siftTerrain().biomeAt(x, z), "soul_water_springs") && spring(w, p)) genHooks.spring(d, p);
  }),
  pallid_trees_sparse: rarity(3, tree(false, "pallid_trees_sparse")),
  pallid_trees_dense: count((r) => r.int(4) < 3 ? 4 : 6, tree(false, "pallid_trees_dense")),
  tall_pallid_trees: count((r) => r.int(4) < 3 ? 1 : 2, tree(true, "tall_pallid_trees")),
  patch_tall_sift_grass: count(3, patchOf("tall_sift_grass", "patch_tall_sift_grass")),
  patch_short_sift_grass: count(6, patchOf("short_sift_grass", "patch_short_sift_grass")),
  patch_teal_sprouts: count(2, patchOf("teal_sprouts", "patch_teal_sprouts")),
  patch_lullaby_bloom: rarity(3, patchOf("lullaby_bloom", "patch_lullaby_bloom")),
  husk_rocks: count(2, (w, r, x0, z0) => {
    const { x, z } = inSquare(r, x0, z0);
    const p = w.surfaceWG(x, z);
    if (p && hasFeature(siftTerrain().biomeAt(x, z), "husk_rocks")) huskRock(w, r, p);
  })
};
var BIOME_FEATURES = {
  [3 /* HUSKLANDS */]: [
    "soul_water_lake_rare",
    "soulshale_monoliths_rare",
    "sculk_formations",
    "humbler_husks",
    "dark_sculk_disks",
    "soul_water_springs",
    "husk_rocks",
    "patch_teal_sprouts"
  ],
  [4 /* HILLS */]: [
    "soul_water_lake_rare",
    "soulshale_monoliths",
    "soul_water_springs",
    "patch_short_sift_grass",
    "patch_teal_sprouts",
    "patch_lullaby_bloom"
  ],
  [2 /* GROVE */]: [
    "soul_water_lake_rare",
    "soulshale_monoliths_rare",
    "sculk_formations_rare",
    "soul_water_springs",
    "pallid_trees_dense",
    "tall_pallid_trees",
    "patch_short_sift_grass",
    "patch_teal_sprouts",
    "patch_lullaby_bloom"
  ],
  [0 /* MEADOWS */]: [
    "soul_water_lake_rare",
    "soulshale_monoliths",
    "sifter_nests_rare",
    "soul_water_springs",
    "pallid_trees_sparse",
    "patch_tall_sift_grass",
    "patch_short_sift_grass",
    "patch_teal_sprouts",
    "patch_lullaby_bloom"
  ],
  [1 /* CANYONS */]: [
    "soul_water_lake_rare",
    "sifter_nests",
    "soul_water_springs",
    "pallid_trees_sparse",
    "patch_tall_sift_grass",
    "patch_short_sift_grass",
    "patch_teal_sprouts",
    "patch_lullaby_bloom"
  ],
  [5 /* WETLANDS */]: [
    "soul_water_lake_common",
    "sculk_formations_rare",
    "soul_water_springs",
    "pallid_trees_sparse",
    "patch_short_sift_grass",
    "patch_teal_sprouts"
  ]
};
var STEP_ORDER = [
  "soul_water_lake_rare",
  "soul_water_lake_common",
  "soulshale_monoliths",
  "soulshale_monoliths_rare",
  "sifter_nests",
  "sifter_nests_rare",
  "sculk_formations",
  "sculk_formations_rare",
  "humbler_husks",
  "dark_sculk_disks",
  "soul_water_springs",
  "pallid_trees_sparse",
  "pallid_trees_dense",
  "tall_pallid_trees",
  "patch_tall_sift_grass",
  "husk_rocks",
  "patch_short_sift_grass",
  "patch_teal_sprouts",
  "patch_lullaby_bloom"
];
var hasFeature = (b, f) => BIOME_FEATURES[b].includes(f);
function* decorate(d, cx, cz) {
  const t = siftTerrain();
  const x0 = cx * 16, z0 = cz * 16;
  d.setBlockPermutation({ x: x0 + 15, y: MIN_Y, z: z0 + 15 }, perm("minecraft:barrier"));
  decorDone.add(ck(cx, cz));
  const present = /* @__PURE__ */ new Set();
  for (const [x, z] of [[0, 0], [15, 0], [0, 15], [15, 15], [8, 8]]) present.add(t.biomeAt(x0 + x, z0 + z));
  const w = new W(d);
  for (const name of STEP_ORDER) {
    if (![...present].some((b) => hasFeature(b, name))) continue;
    const r = new Rng(hash(t.seed, cx, cz, STEP_ORDER.indexOf(name), 57024));
    FEATURES[name](w, r, x0, z0, d);
    yield;
  }
  genHooks.populate(d, cx, cz, new Rng(hash(t.seed, cx, cz, 23457)));
  const start = nestChunkFor(t, cx, cz);
  if (start.cx === cx && start.cz === cz) {
    const plan = planNest(t, cx, cz);
    if (plan && !knownNests().some((n) => n.x === plan.x && n.z === plan.z)) {
      rememberNest(plan);
      startNest(d, plan);
    }
  }
}
async function placeNest(d, plan) {
  const b = nestBounds(plan);
  const area = `sift_unbound:nest_${plan.x}_${plan.z}`;
  try {
    await world3.tickingAreaManager.createTickingArea(area, { dimension: d, from: { x: b.minX, y: 0, z: b.minZ }, to: { x: b.maxX, y: 0, z: b.maxZ } });
    await ensureTerrain(d, b.minX >> 4, b.minZ >> 4, b.maxX >> 4, b.maxZ >> 4, 0);
    await new Promise((res, rej) => {
      system2.runJob((function* () {
        try {
          yield* buildNest(d, plan);
          res();
        } catch (e) {
          rej(e);
        }
      })());
    });
  } catch (e) {
    console.warn(`[sift] sculker nest at ${plan.x},${plan.z}: ${e}`);
  } finally {
    try {
      world3.tickingAreaManager.removeTickingArea(area);
    } catch {
    }
  }
}
function ensureTerrain(d, cx0, cz0, cx1, cz1, prio) {
  const pending2 = [];
  for (let cx = cx0; cx <= cx1; cx++) {
    for (let cz = cz0; cz <= cz1; cz++) {
      if (hasTerrain(d, cx, cz) !== true) pending2.push(new Promise((res) => enqueue("terrain", cx, cz, prio, res)));
    }
  }
  return Promise.all(pending2).then(() => void 0);
}
async function ensureDecorated(d, cx0, cz0, cx1, cz1, prio) {
  await ensureTerrain(d, cx0 - 1, cz0 - 1, cx1 + 1, cz1 + 1, prio);
  const pending2 = [];
  for (let cx = cx0; cx <= cx1; cx++) {
    for (let cz = cz0; cz <= cz1; cz++) {
      if (isDecorated(d, cx, cz) !== true) pending2.push(new Promise((res) => enqueue("decor", cx, cz, prio, res)));
    }
  }
  await Promise.all(pending2);
}
var RADIUS = 6;
var tick = 0;
function initGeneration() {
  system2.runInterval(() => {
    tick++;
    let d;
    try {
      d = sift();
    } catch {
      return;
    }
    for (const p of world3.getAllPlayers()) {
      if (!isSift(p.dimension)) continue;
      const pcx = Math.floor(p.location.x / 16), pcz = Math.floor(p.location.z / 16);
      for (let r = 0; r <= RADIUS; r++) {
        for (let dx = -r; dx <= r; dx++) {
          for (let dz = -r; dz <= r; dz++) {
            if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
            const cx = pcx + dx, cz = pcz + dz;
            const has2 = hasTerrain(d, cx, cz);
            if (has2 === false) enqueue("terrain", cx, cz, r);
            else if (has2 && r < RADIUS && isDecorated(d, cx, cz) === false && neighboursReady(d, cx, cz)) enqueue("decor", cx, cz, r + 0.5);
          }
        }
      }
    }
    if (tick % 30 === 0) {
      for (const n of knownNests()) {
        if (n.built) continue;
        const near = world3.getAllPlayers().some((p) => isSift(p.dimension) && Math.abs(p.location.x - n.x) < 128 && Math.abs(p.location.z - n.z) < 128);
        if (near) startNest(d, n);
      }
    }
  }, 10);
}
var building = /* @__PURE__ */ new Set();
function startNest(d, n) {
  const k2 = `${n.x},${n.z}`;
  if (building.has(k2)) return;
  building.add(k2);
  void placeNest(d, n).finally(() => building.delete(k2));
}

// scripts/src/portal/portal.ts
var MIN_WIDTH = 2;
var MIN_HEIGHT = 3;
var MAX_SIZE = 23;
var FRAME = "minecraft:reinforced_deepslate";
var PORTAL = "sift_unbound:sift_portal";
var right = (axis) => axis === "x" ? { x: 1, z: 0 } : { x: 0, z: 1 };
var step = (p, axis, n) => {
  const r = right(axis);
  return { x: p.x + r.x * n, y: p.y, z: p.z + r.z * n };
};
var rightOf = right;
var isFrame = (t) => t === FRAME;
var KEEP = /* @__PURE__ */ new Set([
  "minecraft:bedrock",
  "minecraft:barrier",
  "minecraft:end_portal_frame",
  "minecraft:chest",
  "minecraft:trapped_chest",
  "minecraft:barrel",
  "minecraft:furnace",
  "minecraft:blast_furnace",
  "minecraft:smoker",
  "minecraft:hopper",
  "minecraft:dispenser",
  "minecraft:dropper",
  "minecraft:mob_spawner",
  "minecraft:trial_spawner",
  "minecraft:vault",
  "minecraft:command_block",
  "minecraft:chain_command_block",
  "minecraft:repeating_command_block",
  "minecraft:structure_block",
  "minecraft:jigsaw",
  "minecraft:beacon",
  "minecraft:lectern",
  "minecraft:enchanting_table",
  "minecraft:brewing_stand",
  "minecraft:jukebox",
  "minecraft:sculk_shrieker",
  "minecraft:sculk_sensor",
  "minecraft:calibrated_sculk_sensor",
  "minecraft:sculk_catalyst",
  "minecraft:crafter",
  "minecraft:decorated_pot",
  "minecraft:noteblock",
  "minecraft:portal",
  "minecraft:end_portal",
  "minecraft:end_gateway",
  "minecraft:light_block"
]);
function clearable(t) {
  if (t === void 0) return false;
  if (isReplaceable(t) || t === PORTAL) return true;
  return !isFrame(t) && !KEEP.has(t) && !t.includes("shulker_box") && !t.includes("sign") && !t.includes("bed") && !t.includes("banner");
}
function find(d, start) {
  for (const axis of ["x", "z"]) {
    for (const c of [start, above(start), below(start), step(start, axis, 1), step(start, axis, -1)]) {
      if (isFrame(typeAt(d, c))) continue;
      const s = findFrom(d, c, axis);
      if (s) return s;
    }
  }
  return void 0;
}
function findFrom(d, inside, axis) {
  const t = (p2) => typeAt(d, p2);
  let p = inside;
  let steps = 0;
  while (!isFrame(t(below(p)))) {
    if (++steps > MAX_SIZE || !clearable(t(below(p)))) return void 0;
    p = below(p);
  }
  steps = 0;
  while (!isFrame(t(step(p, axis, -1)))) {
    if (++steps > MAX_SIZE || !clearable(t(step(p, axis, -1)))) return void 0;
    p = step(p, axis, -1);
  }
  const bottomLeft = p;
  let width = 0;
  let q = bottomLeft;
  while (!isFrame(t(q))) {
    if (++width > MAX_SIZE || !isFrame(t(below(q)))) return void 0;
    q = step(q, axis, 1);
  }
  let height = 0;
  q = bottomLeft;
  while (!isFrame(t(q))) {
    if (++height > MAX_SIZE || !isFrame(t(step(q, axis, -1)))) return void 0;
    q = above(q);
  }
  if (width < MIN_WIDTH || height < MIN_HEIGHT) return void 0;
  for (let x = 0; x < width; x++) if (!isFrame(t(above(step(bottomLeft, axis, x), height)))) return void 0;
  for (let y = 0; y < height; y++) if (!isFrame(t(above(step(bottomLeft, axis, width), y)))) return void 0;
  const shape = { bottomLeft, axis, width, height };
  for (const ip of interior(shape)) if (!clearable(t(ip))) return void 0;
  return shape;
}
function* interior(s) {
  for (let x = 0; x < s.width; x++) for (let y = 0; y < s.height; y++) yield above(step(s.bottomLeft, s.axis, x), y);
}
function fill(d, s) {
  const portal = perm(PORTAL, { "sift_unbound:axis": s.axis });
  for (const p of interior(s)) {
    const b = blockAt(d, p);
    if (!b) continue;
    if (!isReplaceable(b.typeId) && b.typeId !== PORTAL) {
      try {
        d.runCommand(`setblock ${p.x} ${p.y} ${p.z} air destroy`);
      } catch {
      }
    }
    b.setPermutation(portal);
  }
  registerPortal(d, s);
}
function tryLight(d, start) {
  const s = find(d, start);
  if (s) fill(d, s);
  return s;
}
function isIntact(d, p, axis) {
  for (const n of [above(p), below(p), step(p, axis, 1), step(p, axis, -1)]) {
    const t = typeAt(d, n);
    if (t === void 0) return true;
    if (t !== PORTAL && !isFrame(t)) return false;
  }
  return true;
}
function buildSmallPortal(d, base2, axis, platform) {
  const fwd = axis === "x" ? { x: 0, z: 1 } : { x: -1, z: 0 };
  const at = (a, f, y) => {
    const p = step(base2, axis, a);
    return { x: p.x + fwd.x * f, y: p.y + y, z: p.z + fwd.z * f };
  };
  const set = (p, type) => {
    try {
      d.setBlockPermutation(p, perm(type));
    } catch {
    }
  };
  for (let a = -1; a <= 2; a++) {
    for (let f = -1; f <= 1; f++) {
      const floor = at(a, f, -1);
      const ft = typeAt(d, floor);
      if (ft === void 0 || isReplaceable(ft) || ft.includes("water") || ft.includes("lava") || ft.includes("leaves")) set(floor, platform);
      for (let y = 0; y < 4; y++) if (f !== 0 || a < 0 || a > 1 || y > 2) set(at(a, f, y), "minecraft:air");
    }
  }
  for (let a = -1; a <= 2; a++) {
    set(at(a, 0, -1), FRAME);
    set(at(a, 0, 3), FRAME);
  }
  for (let y = 0; y < 3; y++) {
    set(at(-1, 0, y), FRAME);
    set(at(2, 0, y), FRAME);
  }
  const s = { bottomLeft: base2, axis, width: 2, height: 3 };
  fill(d, s);
  return s;
}
function shapeCentre(s) {
  const p = step(s.bottomLeft, s.axis, Math.floor(s.width / 2));
  return above(p, Math.floor(s.height / 2));
}
var prop = (d) => `sift_unbound:portals:${d.id}`;
var cache2 = /* @__PURE__ */ new Map();
function entries(d) {
  let e = cache2.get(d.id);
  if (!e) {
    e = loadJson(prop(d), []);
    cache2.set(d.id, e);
  }
  return e;
}
function save(d) {
  const e = entries(d);
  if (e.length > 600) e.splice(0, e.length - 600);
  saveJson(prop(d), e);
}
function registerPortal(d, s) {
  const e = entries(d);
  const p = s.bottomLeft;
  if (!e.some((o) => o.x === p.x && o.y === p.y && o.z === p.z)) {
    e.push({ x: p.x, y: p.y, z: p.z, a: s.axis, w: s.width, h: s.height });
    save(d);
  }
}
function findPortal(d, near, radius = 64) {
  const e = entries(d);
  let best, bestD = Infinity;
  let changed = false;
  for (let i = e.length - 1; i >= 0; i--) {
    const o = e[i];
    if (Math.abs(o.x - near.x) > radius || Math.abs(o.z - near.z) > radius) continue;
    const t = typeAt(d, o);
    if (t !== void 0 && t !== PORTAL) {
      e.splice(i, 1);
      changed = true;
      continue;
    }
    const dd = (o.x - near.x) ** 2 + (o.y - near.y) ** 2 + (o.z - near.z) ** 2;
    if (dd < bestD || dd === bestD && best && o.y < best.y) {
      best = o;
      bestD = dd;
    }
  }
  if (changed) save(d);
  return best && { pos: { x: best.x, y: best.y, z: best.z }, axis: best.a };
}
function knownPortals(d) {
  return entries(d);
}
function forgetPortal(d, p) {
  const e = entries(d);
  const i = e.findIndex((o) => o.x === p.x && o.y === p.y && o.z === p.z);
  if (i >= 0) {
    e.splice(i, 1);
    save(d);
  }
}

// scripts/src/portal/travel.ts
var PLAYER_DELAY = 80;
var CREATIVE_DELAY = 1;
var ENTITY_COOLDOWN = 300;
function collapseFrom(d, start) {
  const todo = [start];
  const seen = /* @__PURE__ */ new Set();
  while (todo.length && seen.size < 600) {
    const p = todo.pop();
    const k2 = `${p.x},${p.y},${p.z}`;
    if (seen.has(k2)) continue;
    seen.add(k2);
    const b = blockAt(d, p);
    if (b?.typeId !== PORTAL) continue;
    const axis = stateVal(b.permutation, "sift_unbound:axis");
    if (isIntact(d, p, axis)) continue;
    b.setType("minecraft:air");
    forgetPortal(d, p);
    const r = rightOf(axis);
    todo.push(above(p), below(p), { x: p.x + r.x, y: p.y, z: p.z + r.z }, { x: p.x - r.x, y: p.y, z: p.z - r.z });
  }
}
function collapseAround(d, p) {
  for (const n of [above(p), below(p), { x: p.x + 1, y: p.y, z: p.z }, { x: p.x - 1, y: p.y, z: p.z }, { x: p.x, y: p.y, z: p.z + 1 }, { x: p.x, y: p.y, z: p.z - 1 }]) {
    if (typeAt(d, n) === PORTAL) collapseFrom(d, n);
  }
}
var areaSeq = 0;
async function loadArea(d, at, chunks) {
  const id2 = `sift_unbound:travel_${++areaSeq}_${system3.currentTick}`;
  const r = chunks * 16;
  await world4.tickingAreaManager.createTickingArea(id2, { dimension: d, from: { x: at.x - r, y: 0, z: at.z - r }, to: { x: at.x + r, y: 0, z: at.z + r } });
  return id2;
}
function dropArea(id2, delay = 300) {
  system3.runTimeout(() => {
    try {
      world4.tickingAreaManager.removeTickingArea(id2);
    } catch {
    }
  }, delay);
}
var solid = (t) => !!t && !isReplaceable(t) && !t.includes("water") && !t.includes("lava") && !t.includes("leaves") && t !== PORTAL;
function surfaceY(d, x, z) {
  let top;
  try {
    top = d.getTopmostBlock({ x, z })?.location.y;
  } catch {
    return void 0;
  }
  if (top === void 0) return void 0;
  let y = top;
  while (y > d.heightRange.min) {
    const t = typeAt(d, { x, y, z });
    if (t === void 0) return void 0;
    if (!isReplaceable(t) && !t.includes("leaves") && !t.includes("log")) break;
    y--;
  }
  return Math.max(d.heightRange.min + 6, Math.min(y + 1, d.heightRange.max - 8));
}
function findDryLand(d, approx) {
  for (let r = 0; r <= 48; r += 4) {
    for (let dx = -r; dx <= r; dx += 4) {
      for (let dz = -r; dz <= r; dz += 4) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        const x = approx.x + dx, z = approx.z + dz;
        const y = surfaceY(d, x, z);
        if (y === void 0) continue;
        const g = typeAt(d, { x, y: y - 1, z });
        const a = typeAt(d, { x, y, z });
        if (solid(g) && !a?.includes("water") && !a?.includes("lava") && a !== "sift_unbound:soul_water") return { x, y, z };
      }
    }
  }
  return void 0;
}
function siftDryColumn(approx) {
  const t = siftTerrain();
  for (let r = 0; r <= 48; r += 4) {
    for (let dx = -r; dx <= r; dx += 4) {
      for (let dz = -r; dz <= r; dz += 4) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        const h = t.heightAt(approx.x + dx, approx.z + dz);
        if (h >= SEA_LEVEL) return { x: approx.x + dx, y: h + 1, z: approx.z + dz };
      }
    }
  }
  return { x: approx.x, y: Math.max(SEA_LEVEL + 1, t.heightAt(approx.x, approx.z) + 1), z: approx.z };
}
var pending = /* @__PURE__ */ new Map();
function prepare(from, entity, entryAxis) {
  const to = isSift(from) ? overworld() : sift();
  const l = entity.location;
  const approx = { x: Math.floor(l.x), y: Math.floor(l.y), z: Math.floor(l.z) };
  const k2 = `${to.id}:${approx.x >> 3},${approx.z >> 3}`;
  let p = pending.get(k2);
  if (!p) {
    p = locate(to, approx, entryAxis, entity instanceof Player3).finally(() => system3.runTimeout(() => pending.delete(k2), 20));
    pending.set(k2, p);
  }
  return p;
}
async function locate(to, approx, entryAxis, mayBuild) {
  for (let tries = 0; tries < 4; tries++) {
    const found = findPortal(to, approx, 64);
    if (!found) break;
    const area2 = await loadArea(to, found.pos, 1);
    if (isSift(to)) await ensureDecorated(to, (found.pos.x >> 4) - 1, (found.pos.z >> 4) - 1, (found.pos.x >> 4) + 1, (found.pos.z >> 4) + 1, -2);
    if (typeAt(to, found.pos) === PORTAL) {
      let p = found.pos;
      while (typeAt(to, below(p)) === PORTAL) p = below(p);
      const axis = stateVal(blockAt(to, p)?.permutation, "sift_unbound:axis") ?? found.axis;
      return { d: to, at: p, axis, area: area2 };
    }
    forgetPortal(to, found.pos);
    dropArea(area2, 1);
  }
  if (!mayBuild) return void 0;
  let base2;
  let area;
  if (isSift(to)) {
    const col = siftDryColumn(approx);
    area = await loadArea(to, col, 2);
    await ensureDecorated(to, (col.x >> 4) - 1, (col.z >> 4) - 1, (col.x >> 4) + 1, (col.z >> 4) + 1, -2);
    base2 = findDryLand(to, col) ?? { x: col.x, y: surfaceY(to, col.x, col.z) ?? col.y, z: col.z };
  } else {
    area = await loadArea(to, approx, 3);
    base2 = findDryLand(to, approx);
    if (!base2) base2 = { x: approx.x, y: surfaceY(to, approx.x, approx.z) ?? Math.max(approx.y, 64), z: approx.z };
  }
  const shape = buildSmallPortal(to, base2, entryAxis, isSift(to) ? "sift_unbound:polished_soulshale" : "minecraft:polished_deepslate");
  if (isSift(to)) decorateSingersPortal(to, shape);
  return { d: to, at: shape.bottomLeft, axis: entryAxis, area };
}
function surfaceNear(d, p) {
  for (let dy = 6; dy >= -6; dy--) {
    const q = { x: p.x, y: p.y + dy, z: p.z };
    const t = typeAt(d, q);
    if (t === "minecraft:air" && solid(typeAt(d, below(q)))) return q;
  }
  return void 0;
}
function decorateSingersPortal(d, s) {
  const right2 = rightOf(s.axis);
  const front = { x: -right2.z, z: right2.x };
  const c = { x: s.bottomLeft.x + right2.x * Math.floor(s.width / 2), y: s.bottomLeft.y, z: s.bottomLeft.z + right2.z * Math.floor(s.width / 2) };
  for (let dx = -6; dx <= 6; dx++) {
    for (let dz = -6; dz <= 6; dz++) {
      const d22 = dx * dx + dz * dz;
      if (d22 < 9 || d22 > 36 || randInt(3) === 0) continue;
      const top = surfaceNear(d, { x: c.x + dx, y: c.y, z: c.z + dz });
      if (!top) continue;
      const ground = blockAt(d, below(top));
      if (isSiftGround(ground) && ground?.typeId !== "sift_unbound:polished_soulshale") {
        setBlock(d, below(top), "sift_unbound:sift_sculk");
        if (randInt(3) === 0 && typeAt(d, top) === "minecraft:air" && typeAt(d, above(top)) === "minecraft:air") {
          try {
            d.setBlockPermutation(top, BlockPermutationOf("tall_sift_grass", 0));
            d.setBlockPermutation(above(top), BlockPermutationOf("tall_sift_grass", 1));
          } catch {
          }
        } else if (randInt(3) === 0 && typeAt(d, top) === "minecraft:air") setBlock(d, top, "sift_unbound:teal_sprouts");
      }
    }
  }
  let singerAt;
  let facing2 = front;
  for (const dir of [front, { x: -front.x, z: -front.z }]) {
    for (const dist of [4, 3, 5, 2, 6]) {
      singerAt = surfaceNear(d, { x: c.x + dir.x * dist, y: c.y, z: c.z + dir.z * dist });
      if (singerAt) break;
    }
    if (singerAt) {
      facing2 = dir;
      break;
    }
  }
  if (!singerAt) return;
  const frontYaw = Math.atan2(-facing2.x, facing2.z) * (180 / Math.PI);
  try {
    const singer = d.spawnEntity("sift_unbound:singer", { x: singerAt.x + 0.5, y: singerAt.y, z: singerAt.z + 0.5 });
    singer.setRotation({ x: 0, y: frontYaw + 180 });
  } catch (e) {
    console.warn(`[sift] singer: ${e}`);
  }
  for (const side of [-3, 3]) {
    const p = surfaceNear(d, { x: c.x + facing2.x * 3 + right2.x * side, y: c.y, z: c.z + facing2.z * 3 + right2.z * side }) ?? surfaceNear(d, { x: c.x + facing2.x * 2 + right2.x * side, y: c.y, z: c.z + facing2.z * 2 + right2.z * side });
    if (!p) continue;
    try {
      const g = d.spawnEntity("sift_unbound:echo_golem", { x: p.x + 0.5, y: p.y, z: p.z + 0.5 });
      g.setRotation({ x: 0, y: Math.random() * 360 });
    } catch {
    }
  }
}
function BlockPermutationOf(name, part) {
  return BlockPermutation2.resolve(`sift_unbound:${name}`, { "minecraft:multi_block_part": part });
}
function axisAt(d, p) {
  return stateVal(blockAt(d, p)?.permutation, "sift_unbound:axis") ?? "x";
}
async function travel(e, from, entry) {
  const entryAxis = axisAt(from, entry);
  const dest = await prepare(from, e, entryAxis);
  if (!dest || !valid(e)) return false;
  const r = rightOf(dest.axis);
  const at = { x: dest.at.x + 0.5 + r.x * 0.5, y: dest.at.y, z: dest.at.z + 0.5 + r.z * 0.5 };
  const rot = e.getRotation();
  try {
    e.teleport(at, { dimension: dest.d, rotation: { x: rot.x, y: rot.y + (dest.axis === entryAxis ? 0 : 90) }, keepVelocity: false });
  } catch (err) {
    console.warn(`[sift] travel: ${err}`);
    return false;
  }
  dropArea(dest.area);
  system3.runTimeout(() => sound(dest.d, "sift_unbound.block.sift_portal.travel", at, 0.7, 1), 1);
  if (e instanceof Player3 && isSift(dest.d)) award(e, "enter_sift");
  return true;
}
var playerState = /* @__PURE__ */ new Map();
var entityCooldown = /* @__PURE__ */ new Map();
function portalUnder(e) {
  const d = e.dimension, l = e.location;
  const feet = { x: Math.floor(l.x), y: Math.floor(l.y), z: Math.floor(l.z) };
  if (typeAt(d, feet) === PORTAL) return feet;
  const head = above(feet);
  if (e instanceof Player3 && typeAt(d, head) === PORTAL) return head;
  return void 0;
}
function tickPlayers() {
  for (const p of world4.getAllPlayers()) {
    let s = playerState.get(p.id);
    const entry = portalUnder(p);
    if (!entry) {
      if (s) {
        s.ticks = 0;
        s.mustLeave = false;
      }
      continue;
    }
    if (!s) {
      s = { ticks: 0, busy: false, mustLeave: false };
      playerState.set(p.id, s);
    }
    if (s.mustLeave || s.busy) continue;
    const mode = p.getGameMode();
    if (mode === GameMode2.Spectator) continue;
    s.ticks++;
    if (s.ticks === 1) {
      award(p, "light_portal");
      void prepare(p.dimension, p, axisAt(p.dimension, entry));
    }
    if (s.ticks % 20 === 1) {
      try {
        p.addEffect("nausea", 100, { amplifier: 0, showParticles: false });
      } catch {
      }
    }
    const delay = mode === GameMode2.Creative ? CREATIVE_DELAY : PLAYER_DELAY;
    if (s.ticks >= delay) {
      s.busy = true;
      const st = s;
      void travel(p, p.dimension, entry).then((ok) => {
        st.busy = false;
        st.ticks = 0;
        st.mustLeave = ok || st.mustLeave;
        if (ok) {
          try {
            p.removeEffect("nausea");
          } catch {
          }
        }
      });
    }
  }
}
function tickEntities() {
  const t = system3.currentTick;
  for (const d of [overworld(), sift()]) {
    const players2 = d.getPlayers();
    if (!players2.length) continue;
    for (const pe of knownPortals(d)) {
      if (!players2.some((p) => Math.abs(p.location.x - pe.x) < 96 && Math.abs(p.location.z - pe.z) < 96)) continue;
      const c = portalCentre(pe);
      let near;
      try {
        near = d.getEntities({ location: c, maxDistance: Math.max(pe.w ?? 2, pe.h ?? 3) / 2 + 1.5 });
      } catch {
        continue;
      }
      for (const e of near) {
        if (e instanceof Player3 || !valid(e)) continue;
        const until = entityCooldown.get(e.id);
        if (until !== void 0 && until > t) continue;
        const entry = portalUnder(e);
        if (!entry) continue;
        if (e.getComponent(EntityComponentTypes3.Rideable)?.getRiders().length) continue;
        entityCooldown.set(e.id, t + ENTITY_COOLDOWN);
        void travel(e, d, entry).then((ok) => {
          if (ok) entityCooldown.set(e.id, system3.currentTick + ENTITY_COOLDOWN);
        });
      }
    }
  }
  if (entityCooldown.size > 2e3) {
    for (const [k2, v] of entityCooldown) if (v < t) entityCooldown.delete(k2);
  }
}
function portalCentre(pe) {
  const r = rightOf(pe.a);
  const w = pe.w ?? 2, h = pe.h ?? 3;
  return { x: pe.x + 0.5 + r.x * w / 2 - r.x * 0.5, y: pe.y + h / 2, z: pe.z + 0.5 + r.z * w / 2 - r.z * 0.5 };
}
function shimmer() {
  for (const d of [overworld(), sift()]) {
    const players2 = d.getPlayers();
    if (!players2.length) continue;
    for (const pe of knownPortals(d)) {
      if (!players2.some((p) => Math.abs(p.location.x - pe.x) < 48 && Math.abs(p.location.z - pe.z) < 48 && Math.abs(p.location.y - pe.y) < 48)) continue;
      const w = pe.w ?? 2, h = pe.h ?? 3;
      const r = rightOf(pe.a);
      const n = Math.min(w * h * 2, 16);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * w, y = Math.random() * h;
        const at = { x: pe.x + r.x * a + (r.x ? 0 : Math.random()), y: pe.y + y, z: pe.z + r.z * a + (r.z ? 0 : Math.random()) };
        try {
          d.spawnParticle(randInt(3) === 0 ? "minecraft:sculk_soul_particle" : "minecraft:blue_flame_particle", at);
        } catch {
        }
      }
      if (Math.random() < w * h / 120 / 2) {
        const at = { x: pe.x + r.x * Math.random() * w + 0.5, y: pe.y + Math.random() * h, z: pe.z + r.z * Math.random() * w + 0.5 };
        sound(d, "sift_unbound.block.sift_portal.ambient", at, 0.4, 0.85 + Math.random() * 0.3);
      }
    }
  }
}
function initTravel() {
  every(1, "portal.players", tickPlayers);
  every(5, "portal.entities", tickEntities);
  every(2, "portal.shimmer", shimmer);
  world4.afterEvents.playerLeave.subscribe(guard("portal.leave", (ev) => playerState.delete(ev.playerId)));
  world4.afterEvents.playerBreakBlock.subscribe(guard("portal.break", (ev) => {
    if (ev.brokenBlockPermutation.type.id === FRAME || ev.brokenBlockPermutation.type.id === PORTAL) collapseAround(ev.dimension, ev.block.location);
  }));
  world4.afterEvents.blockExplode.subscribe(guard("portal.explode", (ev) => {
    if (ev.explodedBlockPermutation.type.id === FRAME || ev.explodedBlockPermutation.type.id === PORTAL) collapseAround(ev.dimension, ev.block.location);
  }));
}
function portalTick(d, p) {
  collapseFrom(d, p);
}

// scripts/src/blocks.ts
var get = (d, p) => {
  try {
    return d.getBlock(p);
  } catch {
    return void 0;
  }
};
var enchant = (it, name) => {
  try {
    return it?.getComponent("minecraft:enchantable")?.getEnchantment(name)?.level ?? 0;
  } catch {
    return 0;
  }
};
var drop = (d, p, item, n = 1) => {
  if (n > 0) d.spawnItem(new ItemStack2(item, n), { x: p.x + 0.5, y: p.y + 0.5, z: p.z + 0.5 });
};
var creative = (p) => p?.getGameMode() === GameMode3.Creative;
var boneMealFx = (d, p) => {
  for (let i = 0; i < 8; i++) particle(d, "minecraft:crop_growth_emitter", { x: p.x + Math.random(), y: p.y + Math.random() * 0.6 + 0.2, z: p.z + Math.random() });
};
function solidAbove(b) {
  if (!b || b.isAir || isReplaceable(b.typeId) || b.isLiquid || b.typeId === "sift_unbound:soul_water") return false;
  const t = b.typeId;
  return !/(slab|stairs|fence|wall|leaves|glass|door|pane|button|plate|sign|torch|carpet|flower|sapling|lantern|chain|rail|banner|bed|head|skull|portal|_bars|lichen|vine|candle|pot|grass$|sprouts|bloom)/.test(t);
}
function wet(b) {
  return !!b && (b.isLiquid || b.typeId === "sift_unbound:soul_water" || b.typeId.includes("water") || b.typeId.includes("lava"));
}
function canStayGrass(d, p) {
  const a = get(d, { x: p.x, y: p.y + 1, z: p.z });
  return !solidAbove(a) && !wet(a);
}
function grassTick(ev) {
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
function placeTall(d, p) {
  try {
    d.setBlockPermutation(p, BlockPermutation3.resolve("sift_unbound:tall_sift_grass", { "minecraft:multi_block_part": 0 }));
    d.setBlockPermutation({ x: p.x, y: p.y + 1, z: p.z }, BlockPermutation3.resolve("sift_unbound:tall_sift_grass", { "minecraft:multi_block_part": 1 }));
  } catch {
  }
}
var onGround = (d, p) => {
  const g = get(d, { x: p.x, y: p.y - 1, z: p.z });
  return !!g && (g.hasTag("sift_unbound:sift_ground") || /^minecraft:(grass_block|dirt|coarse_dirt|podzol|moss_block|mud|muddy_mangrove_roots|farmland|dirt_with_roots)$/.test(g.typeId));
};
function grassBonemeal(d, pos) {
  const start = { x: pos.x, y: pos.y + 1, z: pos.z };
  for (let i = 0; i < 64; i++) {
    let p = start;
    let ok = true;
    for (let j = 0; j < Math.floor(i / 16); j++) {
      p = { x: p.x + Math.floor(Math.random() * 3) - 1, y: p.y + Math.floor((Math.floor(Math.random() * 3) - 1) * Math.floor(Math.random() * 3) / 2), z: p.z + Math.floor(Math.random() * 3) - 1 };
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
    const plant2 = roll === 0 ? "sift_unbound:lullaby_bloom" : roll < 3 ? "sift_unbound:teal_sprouts" : "sift_unbound:short_sift_grass";
    if (onGround(d, p)) get(d, p)?.setType(plant2);
  }
}
var saplingStage = /* @__PURE__ */ new Set();
function growSapling(d, p) {
  const b = get(d, p);
  if (!b || b.typeId !== "sift_unbound:pallid_sapling") return false;
  const seed = Math.random() * 2 ** 31 | 0;
  b.setType("minecraft:air");
  const ok = pallidTree(new W(d), new Rng(seed), p, Math.floor(Math.random() * 5) === 0);
  if (!ok) b.setType("sift_unbound:pallid_sapling");
  return ok;
}
function saplingAdvance(d, p) {
  const k2 = `${d.id}|${p.x},${p.y},${p.z}`;
  if (!saplingStage.has(k2)) {
    saplingStage.add(k2);
    return;
  }
  saplingStage.delete(k2);
  growSapling(d, p);
}
var LOGS = ["sift_unbound:pallid_log", "sift_unbound:pallid_wood", "sift_unbound:stripped_pallid_log", "sift_unbound:stripped_pallid_wood"];
function hasLogNear(d, p) {
  try {
    const v = d.getBlocks(new BlockVolume2({ x: p.x - 6, y: p.y - 6, z: p.z - 6 }, { x: p.x + 6, y: p.y + 6, z: p.z + 6 }), { includeTypes: LOGS }, true);
    for (const _ of v.getBlockLocationIterator()) return true;
    return false;
  } catch {
    return true;
  }
}
var FORTUNE_SAPLING = [0.05, 0.0625, 0.083333336, 0.1];
var FORTUNE_STICK = [0.02, 0.022222223, 0.025, 0.033333335, 0.1];
function leafDrops(d, p, tool) {
  if (tool && (tool.typeId === "minecraft:shears" || enchant(tool, "silk_touch") > 0)) {
    drop(d, p, "sift_unbound:pallid_leaves");
    return;
  }
  const f = enchant(tool, "fortune");
  if (Math.random() < FORTUNE_SAPLING[Math.min(f, 3)]) drop(d, p, "sift_unbound:pallid_sapling");
  if (Math.random() < FORTUNE_STICK[Math.min(f, 4)]) drop(d, p, "minecraft:stick", 1 + Math.floor(Math.random() * 2));
}
var SAND = "sift_unbound:sift_sand";
var falls = (b) => !!b && (b.isAir || isReplaceable(b.typeId) || wet(b) || b.typeId === "minecraft:fire");
var falling = /* @__PURE__ */ new Set();
function checkFall(d, p) {
  const b = get(d, p);
  if (b?.typeId !== SAND || !falls(get(d, { x: p.x, y: p.y - 1, z: p.z }))) return;
  const k2 = `${d.id}|${p.x},${p.y},${p.z}`;
  if (falling.has(k2)) return;
  falling.add(k2);
  let cur = { ...p };
  const step2 = () => {
    falling.delete(k2);
    const here = get(d, cur);
    if (here?.typeId !== SAND) return;
    const down = { x: cur.x, y: cur.y - 1, z: cur.z };
    const db = get(d, down);
    if (!falls(db) || down.y < d.heightRange.min) return;
    here.setType("minecraft:air");
    checkFall(d, { x: cur.x, y: cur.y + 1, z: cur.z });
    if (db && !db.isAir && !wet(db)) {
      try {
        d.runCommand(`setblock ${down.x} ${down.y} ${down.z} air destroy`);
      } catch {
      }
    }
    db?.setType(SAND);
    cur = down;
    if (falls(get(d, { x: cur.x, y: cur.y - 1, z: cur.z }))) {
      falling.add(`${d.id}|${cur.x},${cur.y},${cur.z}`);
      system4.runTimeout(guard("sand", () => {
        falling.delete(`${d.id}|${cur.x},${cur.y},${cur.z}`);
        falling.add(k2);
        step2();
      }), 1);
    } else sound(d, "fall.sand", cur, 0.6, 1);
  };
  system4.runTimeout(guard("sand", step2), 2);
}
var OPEN = "sift_unbound:open";
var facingOf = (p) => {
  const y = (p.getRotation().y % 360 + 360) % 360;
  return y >= 45 && y < 135 ? "west" : y >= 135 && y < 225 ? "north" : y >= 225 && y < 315 ? "east" : "south";
};
var OPP = { north: "south", south: "north", east: "west", west: "east" };
function setState(b, states) {
  let perm2 = b.permutation;
  for (const [k2, v] of Object.entries(states)) perm2 = perm2.withState(k2, v);
  b.setPermutation(perm2);
}
function doorParts(b) {
  const part = b.permutation.getState("minecraft:multi_block_part");
  const other = part === 0 ? b.above() : b.below();
  return other?.typeId === b.typeId ? [b, other] : [b];
}
function setDoor(b, open2, by) {
  const parts = doorParts(b);
  if (!!b.permutation.getState(OPEN) === open2) return;
  for (const part of parts) setState(part, { [OPEN]: open2 });
  sound(b.dimension, open2 ? "random.door_open" : "random.door_close", b.location, 1, 0.9 + Math.random() * 0.1);
  void by;
}
function toggleGate(b, p) {
  const open2 = !b.permutation.getState(OPEN);
  const states = { [OPEN]: open2 };
  if (open2 && p) {
    const f = facingOf(p);
    if (b.permutation.getState("minecraft:cardinal_direction") === OPP[f]) states["minecraft:cardinal_direction"] = f;
  }
  setState(b, states);
  sound(b.dimension, open2 ? "random.door_open" : "random.door_close", b.location, 1, 0.9 + Math.random() * 0.1);
}
var PRESSED = "sift_unbound:pressed";
var buttonsDown = /* @__PURE__ */ new Set();
function pressButton(b) {
  if (b.typeId !== "sift_unbound:pallid_button" || b.permutation.getState(PRESSED)) return;
  setState(b, { [PRESSED]: true });
  sound(b.dimension, "random.click", b.location, 0.3, 0.6);
  const d = b.dimension, p = b.location;
  const k2 = `${d.id}|${p.x},${p.y},${p.z}`;
  buttonsDown.add(k2);
  system4.runTimeout(guard("button", () => {
    buttonsDown.delete(k2);
    const nb = get(d, p);
    if (nb?.typeId === "sift_unbound:pallid_button" && nb.permutation.getState(PRESSED)) {
      setState(nb, { [PRESSED]: false });
      sound(d, "random.click", p, 0.3, 0.5);
    }
  }), 30);
}
function plateTick(ev) {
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
  const was = !!b.permutation.getState(PRESSED);
  if (on !== was) {
    setState(b, { [PRESSED]: on });
    sound(d, "random.click", p, 0.3, on ? 0.8 : 0.7);
  }
}
function registerBlockComponents(reg) {
  reg.registerCustomComponent("sift_unbound:grass", { onRandomTick: guard("grass", grassTick) });
  reg.registerCustomComponent("sift_unbound:plant", {});
  reg.registerCustomComponent("sift_unbound:sapling", {
    onRandomTick: guard("sapling", (ev) => {
      const p = ev.block.location;
      let light = 0;
      try {
        light = ev.dimension.getLightLevel({ x: p.x, y: p.y + 1, z: p.z });
      } catch {
        return;
      }
      if (light >= 9 && Math.floor(Math.random() * 7) === 0) saplingAdvance(ev.dimension, p);
    })
  });
  reg.registerCustomComponent("sift_unbound:leaves", {
    beforeOnPlayerPlace: guard("leaves.place", (ev) => {
      ev.permutationToPlace = ev.permutationToPlace.withState("sift_unbound:persistent", true);
    }),
    onRandomTick: guard("leaves.decay", (ev) => {
      const b = ev.block;
      if (b.permutation.getState("sift_unbound:persistent")) return;
      if (hasLogNear(ev.dimension, b.location)) return;
      const p = b.location;
      b.setType("minecraft:air");
      leafDrops(ev.dimension, p, void 0);
    }),
    onPlayerBreak: guard("leaves.break", (ev) => {
      if (creative(ev.player)) return;
      leafDrops(ev.dimension, ev.block.location, ev.player ? heldItem(ev.player) : void 0);
    })
  });
  reg.registerCustomComponent("sift_unbound:strippable", {});
  reg.registerCustomComponent("sift_unbound:falling", {
    onPlace: guard("sand.place", (ev) => checkFall(ev.dimension, ev.block.location))
  });
  reg.registerCustomComponent("sift_unbound:ore", {
    onPlayerBreak: guard("ore", (ev) => {
      const pl = ev.player;
      if (!pl || creative(pl)) return;
      const tool = heldItem(pl);
      if (!tool?.hasTag("minecraft:is_pickaxe")) return;
      const d = ev.dimension, p = ev.block.location;
      if (enchant(tool, "silk_touch") > 0) {
        drop(d, p, "sift_unbound:soul_shard_ore");
        return;
      }
      const f = enchant(tool, "fortune");
      const bonus = f > 0 ? Math.max(0, Math.floor(Math.random() * (f + 2)) - 1) : 0;
      drop(d, p, "sift_unbound:soul_shard", (1 + Math.floor(Math.random() * 2)) * (bonus + 1));
      const xp = 2 + Math.floor(Math.random() * 4);
      for (let i = 0; i < xp; i++) d.spawnEntity("minecraft:xp_orb", { x: p.x + 0.5, y: p.y + 0.5, z: p.z + 0.5 });
      award(pl, "soul_shard");
    })
  });
  reg.registerCustomComponent("sift_unbound:slab", {
    beforeOnPlayerPlace: guard("slab", (ev) => {
      const placing = ev.permutationToPlace.type.id;
      const other = ev.face === "Up" ? ev.block.below() : ev.face === "Down" ? ev.block.above() : void 0;
      if (!other || other.typeId !== placing || other.permutation.getState("sift_unbound:double")) return;
      const half = other.permutation.getState("minecraft:vertical_half");
      if (ev.face === "Up" && half !== "bottom" || ev.face === "Down" && half !== "top") return;
      ev.cancel = true;
      const pl = ev.player;
      system4.run(guard("slab.double", () => {
        if (other.typeId !== placing) return;
        setState(other, { "sift_unbound:double": true });
        sound(other.dimension, placing.includes("pallid") ? "use.wood" : "use.stone", other.location, 1, 0.8);
        if (pl) consumeHeld(pl, 1);
      }));
    })
  });
  reg.registerCustomComponent("sift_unbound:door", {
    beforeOnPlayerPlace: guard("door.place", (ev) => {
      const pl = ev.player;
      if (!pl) return;
      const f = facingOf(pl);
      const left = { north: [-1, 0], south: [1, 0], east: [0, -1], west: [0, 1] }[f];
      const p = ev.block.location;
      const at = (s, dy) => get(ev.dimension, { x: p.x + left[0] * s, y: p.y + dy, z: p.z + left[1] * s });
      const solidAt = (s, dy) => solidAbove(at(s, dy));
      const doorLeft = at(1, 0)?.typeId === "sift_unbound:pallid_door";
      const doorRight = at(-1, 0)?.typeId === "sift_unbound:pallid_door";
      const i = (solidAt(1, 0) ? -1 : 0) + (solidAt(1, 1) ? -1 : 0) + (solidAt(-1, 0) ? 1 : 0) + (solidAt(-1, 1) ? 1 : 0);
      let right2;
      if (doorLeft && !doorRight) right2 = true;
      else if (doorRight && !doorLeft) right2 = false;
      else right2 = i > 0 ? true : i < 0 ? false : false;
      ev.permutationToPlace = ev.permutationToPlace.withState("sift_unbound:hinge_right", right2);
    }),
    onPlayerInteract: guard("door", (ev) => setDoor(ev.block, !ev.block.permutation.getState(OPEN), ev.player)),
    onRedstoneUpdate: guard("door.redstone", (ev) => {
      if (ev.powerLevel > 0 !== ev.previousPowerLevel > 0) setDoor(ev.block, ev.powerLevel > 0);
    })
  });
  reg.registerCustomComponent("sift_unbound:fence_gate", {
    onPlayerInteract: guard("gate", (ev) => toggleGate(ev.block, ev.player)),
    onRedstoneUpdate: guard("gate.redstone", (ev) => {
      const on = ev.powerLevel > 0;
      if (on !== ev.previousPowerLevel > 0 && !!ev.block.permutation.getState(OPEN) !== on) toggleGate(ev.block);
    })
  });
  reg.registerCustomComponent("sift_unbound:trapdoor", {
    onPlayerInteract: guard("trapdoor", (ev) => {
      const open2 = !ev.block.permutation.getState(OPEN);
      setState(ev.block, { [OPEN]: open2 });
      sound(ev.dimension, open2 ? "random.door_open" : "random.door_close", ev.block.location, 1, 0.9 + Math.random() * 0.1);
    }),
    onRedstoneUpdate: guard("trapdoor.redstone", (ev) => {
      const on = ev.powerLevel > 0;
      if (on === ev.previousPowerLevel > 0 || !!ev.block.permutation.getState(OPEN) === on) return;
      setState(ev.block, { [OPEN]: on });
      sound(ev.dimension, on ? "random.door_open" : "random.door_close", ev.block.location, 1, 0.95);
    })
  });
  reg.registerCustomComponent("sift_unbound:button", {
    onPlayerInteract: guard("button", (ev) => pressButton(ev.block))
  });
  reg.registerCustomComponent("sift_unbound:pressure_plate", { onTick: guard("plate", plateTick) });
  reg.registerCustomComponent("sift_unbound:portal", {
    onTick: guard("portal.tick", (ev) => portalTick(ev.dimension, ev.block.location))
  });
}
function initBlocks() {
  world5.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
    const it = ev.itemStack;
    if (!it) return;
    const b = ev.block, t = b.typeId, pl = ev.player;
    if (it.typeId === "minecraft:bone_meal") {
      if (t === "sift_unbound:sift_grass_block") {
        ev.cancel = true;
        system4.run(guard("grass.bonemeal", () => {
          if (!get(b.dimension, { x: b.location.x, y: b.location.y + 1, z: b.location.z })?.isAir) return;
          grassBonemeal(b.dimension, b.location);
          boneMealFx(b.dimension, { x: b.location.x, y: b.location.y + 1, z: b.location.z });
          consumeHeld(pl, 1);
        }));
      } else if (t === "sift_unbound:short_sift_grass") {
        ev.cancel = true;
        system4.run(guard("plant.bonemeal", () => {
          if (!get(b.dimension, { x: b.location.x, y: b.location.y + 1, z: b.location.z })?.isAir) return;
          placeTall(b.dimension, b.location);
          boneMealFx(b.dimension, b.location);
          consumeHeld(pl, 1);
        }));
      } else if (t === "sift_unbound:pallid_sapling") {
        ev.cancel = true;
        system4.run(guard("sapling.bonemeal", () => {
          boneMealFx(b.dimension, b.location);
          consumeHeld(pl, 1);
          if (Math.random() < 0.45) saplingAdvance(b.dimension, b.location);
        }));
      }
      return;
    }
    if ((t === "sift_unbound:pallid_log" || t === "sift_unbound:pallid_wood") && it.hasTag("minecraft:is_axe")) {
      ev.cancel = true;
      system4.run(guard("strip", () => {
        const into = t === "sift_unbound:pallid_log" ? "sift_unbound:stripped_pallid_log" : "sift_unbound:stripped_pallid_wood";
        const face = b.permutation.getState("minecraft:block_face");
        b.setPermutation(BlockPermutation3.resolve(into, face ? { "minecraft:block_face": face } : void 0));
        sound(b.dimension, "use.wood", b.location, 1, 0.8);
        wearHeld(pl, 1);
      }));
    }
  });
  world5.afterEvents.playerBreakBlock.subscribe(guard("sand.support", (ev) => {
    const p = ev.block.location;
    checkFall(ev.dimension, { x: p.x, y: p.y + 1, z: p.z });
  }));
  world5.afterEvents.blockExplode.subscribe(guard("sand.explode", (ev) => {
    const p = ev.block.location;
    checkFall(ev.dimension, { x: p.x, y: p.y + 1, z: p.z });
  }));
  world5.afterEvents.projectileHitBlock.subscribe((ev) => {
    let b;
    try {
      b = ev.getBlockHit().block;
      if (b.typeId !== "sift_unbound:pallid_button") return;
    } catch {
      return;
    }
    guard("button.arrow", pressButton)(b);
  });
}

// scripts/src/commands.ts
import { CommandPermissionLevel, CustomCommandParamType, CustomCommandStatus, Player as Player6, system as system6 } from "@minecraft/server";

// scripts/src/tides.ts
import { Player as Player5, system as system5, world as world6 } from "@minecraft/server";
function currentTide() {
  const t = (world6.getTimeOfDay() % 24e3 + 24e3) % 24e3;
  return t < 8e3 ? "flow" : t < 16e3 ? "endure" : "thrive";
}
function empowerIfEndure(e) {
  if (!isSift(e.dimension) || currentTide() !== "endure") return;
  try {
    e.addEffect("strength", 2e7, { amplifier: 0, showParticles: false });
    e.addEffect("resistance", 2e7, { amplifier: 0, showParticles: false });
  } catch {
  }
}
var players = /* @__PURE__ */ new Map();
function state(p) {
  let s = players.get(p.id);
  if (!s) {
    s = { loopAt: 0, musicAt: system5.currentTick + 200 + randInt(1200), moodAt: system5.currentTick + 6e3, inSift: false };
    players.set(p.id, s);
  }
  return s;
}
function setFog(p, s, fog) {
  if (s.fog === fog) return;
  try {
    if (s.fog) p.runCommand(`fog @s remove sift_unbound_fog`);
    if (fog) p.runCommand(`fog @s push sift_unbound:${fog} sift_unbound_fog`);
    s.fog = fog;
  } catch {
  }
}
var ASH = "minecraft:white_ash_particle";
var BIOME_PARTICLE = {
  husklands: ["minecraft:glow_particle", 5e-4],
  lullaby_hills: ["minecraft:glow_particle", 5e-4],
  sift_meadows: ["minecraft:glow_particle", 5e-4],
  sifter_canyons: ["minecraft:glow_particle", 5e-4],
  pallid_grove: ["minecraft:sculk_soul_particle", 6e-4],
  soul_wetlands: ["minecraft:soul_particle", 9e-4]
};
function ambientParticles(p, biome) {
  const l = p.location;
  const spawn = (name, n) => {
    let k2 = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0);
    while (k2-- > 0) {
      const at = { x: l.x + (Math.random() * 2 - 1) * 16, y: l.y + (Math.random() * 2 - 1) * 12, z: l.z + (Math.random() * 2 - 1) * 16 };
      try {
        p.spawnParticle(name, at);
      } catch {
      }
    }
  };
  spawn(ASH, 2668 * 12e-4 * 0.5);
  const bp = BIOME_PARTICLE[biome];
  if (bp) spawn(bp[0], 2668 * bp[1] * 0.5);
}
var lastTide;
function announce(d, tide) {
  for (const p of d.getPlayers()) {
    overlay(p, tr(`message.sift_unbound.tide.${tide}`));
    if (tide !== "flow") {
      award(p, tide === "endure" ? "tide_endure" : "tide_thrive");
      p.playSound(tide === "endure" ? "shriek.sculk_shrieker" : "resonate.amethyst_block", { volume: 0.6, pitch: tide === "endure" ? 0.6 : 1.2 });
    }
  }
}
function initTides() {
  every(20, "tides", () => {
    const tide = currentTide();
    if (lastTide !== void 0 && lastTide !== tide) announce(sift(), tide);
    lastTide = tide;
  });
  world6.beforeEvents.entityHeal.subscribe((ev) => {
    if (ev.healSource.cause !== "SelfHeal" || !(ev.healedEntity instanceof Player5)) return;
    try {
      if (!isSift(ev.healedEntity.dimension)) return;
    } catch {
      return;
    }
    const tide = currentTide();
    if (tide === "endure") ev.cancel = true;
    else if (tide === "thrive") ev.healing *= 1.5;
  });
  world6.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
    const t = ev.block.typeId;
    if (!(t === "minecraft:bed" || t === "minecraft:respawn_anchor") || !isSift(ev.block.dimension)) return;
    if (t === "minecraft:respawn_anchor" && ev.itemStack?.typeId === "minecraft:glowstone") return;
    ev.cancel = true;
    if (t === "minecraft:bed") {
      const p = ev.player;
      system5.run(() => overlay(p, tr("message.sift_unbound.bed")));
    }
  });
  every(2, "sift.ambience", () => {
    const t = system5.currentTick;
    const tide = currentTide();
    for (const p of world6.getAllPlayers()) {
      const s = state(p);
      const inSift = isSift(p.dimension);
      if (!inSift) {
        if (s.inSift) {
          s.inSift = false;
          setFog(p, s, void 0);
          try {
            p.stopMusic();
          } catch {
          }
        }
        continue;
      }
      s.inSift = true;
      const head = p.getHeadLocation();
      let inIchor3 = false;
      try {
        inIchor3 = p.dimension.getBlock(head)?.typeId === "sift_unbound:soul_water";
      } catch {
      }
      setFog(p, s, inIchor3 ? "ichor" : tide);
      if (t % 20 === 0) {
        const biome = BIOME_IDS[biomeAt(p.location)];
        visitBiome(p, biome);
        if (nestAt(p.location)) award(p, "sculker_nest");
      }
      ambientParticles(p, BIOME_IDS[biomeAt(p.location)]);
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
        }
        if (dark) {
          p.playSound("sift_unbound.ambient.sift.mood", { volume: 0.7, location: { x: head.x + (Math.random() - 0.5) * 16, y: head.y, z: head.z + (Math.random() - 0.5) * 16 } });
          s.moodAt = t + 6e3;
        }
      }
      if (t >= s.musicAt) {
        try {
          p.playMusic("sift_unbound.music.sift", { fade: 2, loop: false, volume: 1 });
        } catch {
        }
        s.musicAt = t + 1280 + 6e3 + randInt(12e3);
      }
    }
  });
  world6.afterEvents.playerLeave.subscribe(guard("tides.leave", (ev) => players.delete(ev.playerId)));
}

// scripts/src/commands.ts
function registerCommands(e) {
  const reg = e.customCommandRegistry;
  reg.registerEnum("sift_unbound:sift_action", ["credits", "tide", "journal"]);
  reg.registerCommand(
    {
      name: "sift_unbound:sift",
      description: "sift_unbound.cmd.sift",
      permissionLevel: CommandPermissionLevel.Any,
      cheatsRequired: false,
      mandatoryParameters: [{ type: CustomCommandParamType.Enum, name: "sift_unbound:sift_action" }]
    },
    (origin, action) => {
      const who = origin.initiator ?? origin.sourceEntity;
      const tell = (msg) => {
        if (who instanceof Player6) system6.run(() => who.sendMessage(msg));
      };
      if (action === "credits") {
        tell(tr("commands.sift_unbound.credits"));
        return { status: CustomCommandStatus.Success };
      }
      if (action === "tide") {
        const t = currentTide();
        tell(tr("message.sift_unbound.tide", tr(`tide.sift_unbound.${t}`)));
        return { status: CustomCommandStatus.Success, message: t };
      }
      if (who instanceof Player6) {
        system6.run(() => void openJournal(who));
        return { status: CustomCommandStatus.Success };
      }
      return { status: CustomCommandStatus.Failure, message: "Only a player can open the journal." };
    }
  );
}

// scripts/src/debug.ts
import { Player as Player12, system as system11, world as world12 } from "@minecraft/server";

// scripts/src/items.ts
import {
  EntityComponentTypes as EntityComponentTypes5,
  GameMode as GameMode4,
  ItemStack as ItemStack3,
  Player as Player10,
  system as system9,
  world as world10
} from "@minecraft/server";

// scripts/src/fluid.ts
import { BlockVolume as BlockVolume3, ButtonState, EntityComponentTypes as EntityComponentTypes4, InputButton, Player as Player8, system as system7, world as world8 } from "@minecraft/server";

// scripts/src/fx.ts
import { MolangVariableMap } from "@minecraft/server";
var maps = /* @__PURE__ */ new Map();
function vars(hex, still) {
  const k2 = `${hex}:${still}`;
  let m = maps.get(k2);
  if (!m) {
    m = new MolangVariableMap();
    m.setColorRGB("variable.color", { red: (hex >> 16 & 255) / 255, green: (hex >> 8 & 255) / 255, blue: (hex & 255) / 255 });
    m.setFloat("variable.still", still ? 1 : 0);
    maps.set(k2, m);
  }
  return m;
}
function dust(d, at, hex, still = false) {
  try {
    d.spawnParticle("sift_unbound:dust", at, vars(hex, still));
  } catch {
  }
}
function dustBurst(d, at, hex, count2, sx, sy, sz) {
  for (let i = 0; i < count2; i++) {
    dust(d, { x: at.x + (Math.random() * 2 - 1) * sx, y: at.y + (Math.random() * 2 - 1) * sy, z: at.z + (Math.random() * 2 - 1) * sz }, hex);
  }
}
function drip(d, at, hex) {
  try {
    d.spawnParticle("sift_unbound:drip", at, vars(hex, false));
  } catch {
  }
}
function beam(d, from, to, hex, spacing = 0.5) {
  const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
  const n = Math.max(1, Math.floor(Math.sqrt(dx * dx + dy * dy + dz * dz) / spacing));
  for (let i = 0; i <= n; i++) dust(d, { x: from.x + dx * i / n, y: from.y + dy * i / n, z: from.z + dz * i / n }, hex, true);
}
function ring(d, c, r, n, hex) {
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2;
    dust(d, { x: c.x + Math.cos(a) * r, y: c.y, z: c.z + Math.sin(a) * r }, hex, true);
  }
}
var clouds = [];
function addCloud(c) {
  c.last = /* @__PURE__ */ new Map();
  clouds.push(c);
}
var tick2 = 0;
function initClouds() {
  every(5, "clouds", () => {
    tick2 += 5;
    for (let i = clouds.length - 1; i >= 0; i--) {
      const c = clouds[i];
      c.life -= 5;
      c.radius -= c.shrink * 5;
      if (c.life <= 0 || c.radius <= 0.1) {
        clouds.splice(i, 1);
        continue;
      }
      const area = Math.PI * c.radius * c.radius;
      const motes = Math.min(14, Math.ceil(area * 0.6));
      for (let k2 = 0; k2 < motes; k2++) {
        const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * c.radius;
        const p = { x: c.at.x + Math.cos(a) * r, y: c.at.y + 0.1, z: c.at.z + Math.sin(a) * r };
        if (c.particle && k2 % 3 === 0) {
          try {
            c.d.spawnParticle(c.particle, p);
          } catch {
          }
        } else dust(c.d, p, c.hex, true);
      }
      let inside = [];
      try {
        inside = c.d.getEntities({ location: c.at, maxDistance: c.radius + 1.5, excludeTypes: ["minecraft:item", "minecraft:xp_orb"] });
      } catch {
        continue;
      }
      for (const e of inside) {
        if (!valid(e) || e.id === c.owner) continue;
        const l = e.location;
        if (Math.abs(l.y - c.at.y) > 2 || dist2({ x: l.x, y: c.at.y, z: l.z }, c.at) > c.radius * c.radius) continue;
        const t = c.last.get(e.id);
        if (t !== void 0 && tick2 - t < c.every) continue;
        c.last.set(e.id, tick2);
        guard("cloud", c.apply)(e);
      }
    }
  });
}

// scripts/src/soulsick.ts
import { EntityDamageCause, Player as Player7, world as world7 } from "@minecraft/server";
var PROP2 = "sift_unbound:soulsick";
function isImmune(e) {
  return e.typeId.startsWith("sift_unbound:") || e.typeId === "minecraft:warden";
}
var sick = /* @__PURE__ */ new Map();
function soulsickLeft(e) {
  const s = sick.get(e.id);
  return s ? Math.max(0, s.s.until - now()) : 0;
}
function applySoulsick(e, ticks, amp = 0) {
  if (!valid(e) || isImmune(e)) return;
  if (e instanceof Player7 && e.getGameMode() === "Creative") return;
  const cur = sick.get(e.id);
  const until = now() + ticks;
  if (cur && cur.s.until >= until && cur.s.amp >= amp) return;
  const s = { until: Math.max(until, cur?.s.until ?? 0), amp: Math.max(amp, cur?.s.amp ?? 0), age: cur?.s.age ?? 0 };
  sick.set(e.id, { e, s });
  save2(e, s);
  if (e instanceof Player7) award(e, "soulsick");
}
function clearSoulsick(e) {
  if (!sick.delete(e.id)) return;
  try {
    e.setDynamicProperty(PROP2, void 0);
  } catch {
  }
}
function save2(e, s) {
  try {
    e.setDynamicProperty(PROP2, JSON.stringify({ left: s.until - now(), amp: s.amp }));
  } catch {
  }
}
function restore(e) {
  try {
    const v = e.getDynamicProperty(PROP2);
    if (typeof v !== "string") return;
    const o = JSON.parse(v);
    if (o.left > 0) sick.set(e.id, { e, s: { until: now() + o.left, amp: o.amp, age: 0 } });
  } catch {
  }
}
function initSoulsick() {
  world7.afterEvents.entityLoad.subscribe(guard("soulsick.load", (ev) => restore(ev.entity)));
  world7.afterEvents.playerSpawn.subscribe(guard("soulsick.spawn", (ev) => {
    if (ev.initialSpawn) restore(ev.player);
  }));
  for (const p of world7.getAllPlayers()) restore(p);
  world7.afterEvents.entityDie.subscribe(guard("soulsick.die", (ev) => clearSoulsick(ev.deadEntity)));
  world7.afterEvents.itemCompleteUse.subscribe(guard("soulsick.milk", (ev) => {
    if (ev.itemStack.typeId === "minecraft:milk_bucket") clearSoulsick(ev.source);
  }));
  every(1, "soulsick", () => {
    const t = now();
    for (const [k2, { e, s }] of sick) {
      if (!valid(e)) {
        sick.delete(k2);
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
        }
        if (e instanceof Player7 && e.getTotalXp() > 0) e.addExperience(-1);
      }
      if (s.age % 6 === 0) {
        const l = e.location;
        particle(e.dimension, "minecraft:sculk_soul_particle", { x: l.x + (Math.random() - 0.5) * 0.8, y: l.y + Math.random() * 1.6, z: l.z + (Math.random() - 0.5) * 0.8 });
      }
      if (e instanceof Player7 && s.age % 10 === 0) overlay(e, tr("sift_unbound.soulsick.hud", String(Math.ceil((s.until - t) / 20))));
      if (s.age % 100 === 0) save2(e, s);
    }
  });
}

// scripts/src/fluid.ts
var ICHOR = "sift_unbound:soul_water";
var DELAY = 20;
var DROP_OFF = 2;
var SLOPE = 2;
function fluidOf(b) {
  if (!b || b.typeId !== ICHOR) return void 0;
  const level = stateVal(b.permutation, "sift_unbound:level") ?? 0;
  const falling2 = !!stateVal(b.permutation, "sift_unbound:falling");
  if (level === 0 && !falling2) return { amount: 8, source: true, falling: false };
  return { amount: falling2 ? 8 : 8 - level, source: false, falling: falling2 };
}
var flowing = (amount, falling2) => perm(ICHOR, { "sift_unbound:level": falling2 ? 0 : Math.max(1, Math.min(7, 8 - amount)), "sift_unbound:falling": falling2 });
var H = [{ x: 1, z: 0 }, { x: -1, z: 0 }, { x: 0, z: 1 }, { x: 0, z: -1 }];
var get2 = (d, p) => {
  try {
    return d.getBlock(p);
  } catch {
    return void 0;
  }
};
var passable = (b) => !!b && b.typeId !== ICHOR && isReplaceable(b.typeId) && !b.typeId.includes("water") && !b.typeId.includes("lava");
var queue2 = /* @__PURE__ */ new Map();
function schedule(d, p, delay = DELAY) {
  const k2 = `${d.id}|${p.x},${p.y},${p.z}`;
  if (!queue2.has(k2)) queue2.set(k2, { d, p: { x: p.x, y: p.y, z: p.z }, at: system7.currentTick + delay });
}
function ichorChanged(d, p) {
  schedule(d, p);
  schedule(d, { x: p.x, y: p.y + 1, z: p.z });
  schedule(d, { x: p.x, y: p.y - 1, z: p.z });
  for (const h of H) schedule(d, { x: p.x + h.x, y: p.y, z: p.z + h.z });
}
function newAmount(d, p) {
  const above2 = fluidOf(get2(d, { x: p.x, y: p.y + 1, z: p.z }));
  if (above2) return { amount: 8, source: false, falling: true };
  let best = 0;
  for (const h of H) {
    const f = fluidOf(get2(d, { x: p.x + h.x, y: p.y, z: p.z + h.z }));
    if (!f) continue;
    if (!f.source) {
      const under = get2(d, { x: p.x + h.x, y: p.y - 1, z: p.z + h.z });
      if (passable(under) || fluidOf(under)?.source === false) continue;
    }
    best = Math.max(best, f.amount);
  }
  const a = best - DROP_OFF;
  return a > 0 ? { amount: a, source: false, falling: false } : void 0;
}
function holeAt(d, p) {
  const b = get2(d, { x: p.x, y: p.y - 1, z: p.z });
  return passable(b) || fluidOf(b) !== void 0;
}
function slopeDistance(d, p, depth, from) {
  let best = 1e3;
  for (const h of H) {
    if (h.x === -from.x && h.z === -from.z) continue;
    const n = { x: p.x + h.x, y: p.y, z: p.z + h.z };
    const b = get2(d, n);
    if (!passable(b) && fluidOf(b)?.source !== false) continue;
    if (holeAt(d, n)) return depth;
    if (depth < SLOPE) best = Math.min(best, slopeDistance(d, n, depth + 1, h));
  }
  return best;
}
function spreadTo(d, p, f) {
  const b = get2(d, p);
  if (!b) return;
  const cur = fluidOf(b);
  if (cur && (cur.source || cur.amount >= f.amount && cur.falling === f.falling)) return;
  if (!cur && !passable(b)) return;
  if (!cur && !b.isAir) {
    try {
      d.runCommand(`setblock ${p.x} ${p.y} ${p.z} air destroy`);
    } catch {
    }
  }
  b.setPermutation(flowing(f.amount, f.falling));
  schedule(d, p);
}
function update(d, p) {
  const b = get2(d, p);
  if (!b) return;
  let f = fluidOf(b);
  if (!f) return;
  if (!f.source) {
    const want = newAmount(d, p);
    if (!want) {
      b.setType("minecraft:air");
      ichorChanged(d, p);
      return;
    }
    if (want.amount !== f.amount || want.falling !== f.falling) {
      b.setPermutation(flowing(want.amount, want.falling));
      ichorChanged(d, p);
      f = want;
    }
  }
  const below2 = { x: p.x, y: p.y - 1, z: p.z };
  const bb = get2(d, below2);
  const bf = fluidOf(bb);
  if (passable(bb) || bf && !bf.source) {
    spreadTo(d, below2, { amount: 8, source: false, falling: true });
    let sources = 0;
    for (const h of H) if (fluidOf(get2(d, { x: p.x + h.x, y: p.y, z: p.z + h.z }))?.source) sources++;
    if (sources < 3) return;
  } else if (!f.source && bf) {
    return;
  }
  const amount = (f.falling ? 8 : f.amount) - DROP_OFF;
  if (amount <= 0) return;
  const dirs = [];
  for (const h of H) {
    const n = { x: p.x + h.x, y: p.y, z: p.z + h.z };
    const nb = get2(d, n);
    const nf = fluidOf(nb);
    if (!passable(nb) && !(nf && !nf.source)) continue;
    const cost = holeAt(d, n) ? 0 : slopeDistance(d, n, 1, h);
    dirs.push({ h, cost });
  }
  if (!dirs.length) return;
  const min = Math.min(...dirs.map((x) => x.cost));
  for (const { h, cost } of dirs) if (cost === min) spreadTo(d, { x: p.x + h.x, y: p.y, z: p.z + h.z }, { amount, source: false, falling: false });
}
var touching = /* @__PURE__ */ new Set();
function inIchor(e) {
  const l = e.location;
  try {
    const d = e.dimension;
    return d.getBlock({ x: Math.floor(l.x), y: Math.floor(l.y), z: Math.floor(l.z) })?.typeId === ICHOR || d.getBlock({ x: Math.floor(l.x), y: Math.floor(l.y + 0.9), z: Math.floor(l.z) })?.typeId === ICHOR;
  } catch {
    return false;
  }
}
function entityInside(e) {
  try {
    e.extinguishFire(false);
  } catch {
  }
  if (isImmune(e) || !e.getComponent(EntityComponentTypes4.Health)) return;
  if (e instanceof Player8 && (e.getGameMode() === "Creative" || e.getGameMode() === "Spectator")) return;
  const left = soulsickLeft(e);
  if (left < 40) {
    if (left === 0 && !touching.has(e.id)) sound(e.dimension, "sift_unbound.block.soul_water.burn", e.location, 0.8, 1);
    applySoulsick(e, 100, 0);
  }
}
var surfaces = /* @__PURE__ */ new Map();
function surfaceNear2(p) {
  let s = surfaces.get(p.id);
  const t = system7.currentTick;
  if (!s || t - s.at > 40) {
    const l = p.location, list = [];
    try {
      const vol = p.dimension.getBlocks(new BlockVolume3({ x: l.x - 12, y: l.y - 8, z: l.z - 12 }, { x: l.x + 12, y: l.y + 6, z: l.z + 12 }), { includeTypes: [ICHOR] }, true);
      for (const q of vol.getBlockLocationIterator()) {
        if (list.length >= 500) break;
        list.push({ x: q.x, y: q.y, z: q.z });
      }
    } catch {
    }
    s = { at: t, list };
    surfaces.set(p.id, s);
  }
  return s.list;
}
function initFluid() {
  every(1, "ichor.flow", () => {
    const t = system7.currentTick;
    let n = 0;
    for (const [k2, q] of queue2) {
      if (q.at > t) continue;
      queue2.delete(k2);
      update(q.d, q.p);
      if (++n > 300) break;
    }
  });
  const nearIchor = (d, p) => {
    for (const o of [{ x: 0, y: 1, z: 0 }, { x: 0, y: -1, z: 0 }, ...H.map((h) => ({ x: h.x, y: 0, z: h.z }))]) {
      if (get2(d, { x: p.x + o.x, y: p.y + o.y, z: p.z + o.z })?.typeId === ICHOR) return true;
    }
    return false;
  };
  world8.afterEvents.playerBreakBlock.subscribe(guard("ichor.break", (ev) => {
    if (nearIchor(ev.dimension, ev.block.location)) ichorChanged(ev.dimension, ev.block.location);
  }));
  world8.afterEvents.playerPlaceBlock.subscribe(guard("ichor.place", (ev) => {
    if (nearIchor(ev.dimension, ev.block.location)) ichorChanged(ev.dimension, ev.block.location);
  }));
  world8.afterEvents.blockExplode.subscribe(guard("ichor.explode", (ev) => {
    if (nearIchor(ev.dimension, ev.block.location)) ichorChanged(ev.dimension, ev.block.location);
  }));
  every(5, "ichor.entities", () => {
    const seen = /* @__PURE__ */ new Set();
    for (const p of world8.getAllPlayers()) {
      let near = [];
      try {
        near = p.dimension.getEntities({ location: p.location, maxDistance: 48, excludeTypes: ["minecraft:item", "minecraft:xp_orb"] });
      } catch {
        continue;
      }
      for (const e of near) {
        if (seen.has(e.id) || !valid(e)) continue;
        seen.add(e.id);
        if (!inIchor(e)) {
          touching.delete(e.id);
          continue;
        }
        entityInside(e);
        touching.add(e.id);
        if (!(e instanceof Player8) && e.typeId.startsWith("sift_unbound:") && e.getComponent(EntityComponentTypes4.Health)) {
          const head = e.location.y + 0.5;
          if (get2(e.dimension, { x: Math.floor(e.location.x), y: Math.floor(head), z: Math.floor(e.location.z) })?.typeId === ICHOR) {
            try {
              e.applyImpulse({ x: 0, y: 0.12, z: 0 });
            } catch {
            }
          }
        }
      }
    }
  });
  every(2, "ichor.swim", () => {
    for (const p of world8.getAllPlayers()) {
      if (!inIchor(p)) continue;
      try {
        const v = p.getVelocity();
        const jumping = p.inputInfo.getButtonState(InputButton.Jump) === ButtonState.Pressed;
        if (jumping) p.applyKnockback({ x: v.x * 0.6, z: v.z * 0.6 }, 0.18);
        else if (v.y < -0.12) p.addEffect("slow_falling", 4, { showParticles: false });
        p.addEffect("slowness", 6, { amplifier: 1, showParticles: false });
      } catch {
      }
    }
  });
  world8.beforeEvents.entityHurt.subscribe((ev) => {
    if (ev.damageSource.cause !== "fall") return;
    const e = ev.hurtEntity, l = e.location;
    try {
      if (e.dimension.getBlock({ x: Math.floor(l.x), y: Math.floor(l.y), z: Math.floor(l.z) })?.typeId === ICHOR) ev.cancel = true;
    } catch {
    }
  });
  every(2, "ichor.ambience", () => {
    for (const p of world8.getAllPlayers()) {
      const list = surfaceNear2(p);
      if (!list.length) continue;
      const d = p.dimension;
      const tries = Math.min(list.length, 24);
      for (let i = 0; i < tries; i++) {
        const q = list[Math.floor(Math.random() * list.length)];
        const scale2 = list.length / tries;
        if (Math.random() < 2 / 48 * scale2 * 0.05) sound(d, "sift_unbound.block.soul_water.ambient", { x: q.x + 0.5, y: q.y + 0.5, z: q.z + 0.5 }, 0.4 + Math.random() * 0.25, 0.8 + Math.random() * 0.4);
        const b = get2(d, q);
        if (!fluidOf(b)?.source || !get2(d, { x: q.x, y: q.y + 1, z: q.z })?.isAir) continue;
        if (Math.random() < 2 / 14 * Math.min(scale2, 3) * 0.3) {
          try {
            p.spawnParticle(Math.random() < 0.25 ? "minecraft:soul_particle" : "minecraft:sculk_soul_particle", { x: q.x + Math.random(), y: q.y + 0.9, z: q.z + Math.random() });
          } catch {
          }
        }
        if (Math.random() < 2 / 9 * Math.min(scale2, 3) * 0.3) dust(d, { x: q.x + Math.random(), y: q.y + 0.88, z: q.z + Math.random() }, 10482664, true);
      }
    }
  });
  world8.afterEvents.playerLeave.subscribe(guard("ichor.leave", (ev) => surfaces.delete(ev.playerId)));
}

// scripts/src/portal/notes.ts
import { BlockVolume as BlockVolume4, Player as Player9, system as system8, world as world9 } from "@minecraft/server";
var MELODY = [12, 15, 19, 17, 15, 10, 7, 12];
var NAMES = ["F\u266F", "G", "G\u266F", "A", "A\u266F", "B", "C", "C\u266F", "D", "D\u266F", "E", "F"];
var WINDOW = 400;
var SEARCH_RADIUS = 24;
var AWARD_RADIUS = 32;
var MACHINE_RADIUS_SQR = 144;
var NOTE_BLOCK = "minecraft:noteblock";
var noteName = (n) => NAMES[(n % 12 + 12) % 12];
var melodyText = () => MELODY.map(noteName).join(" ");
var pitchOf = (note) => Math.pow(2, (note - 12) / 12);
var pitchProp = (d) => `sift_unbound:notes:${d.id}`;
var pitches = /* @__PURE__ */ new Map();
function table(d) {
  let t = pitches.get(d.id);
  if (!t) {
    t = /* @__PURE__ */ new Map();
    try {
      const v = world9.getDynamicProperty(pitchProp(d));
      if (typeof v === "string") for (const [k2, n] of Object.entries(JSON.parse(v))) t.set(k2, n);
    } catch {
    }
    pitches.set(d.id, t);
  }
  return t;
}
var dirty = /* @__PURE__ */ new Set();
function saveSoon(d) {
  if (dirty.has(d)) return;
  dirty.add(d);
  system8.runTimeout(() => {
    dirty.delete(d);
    const t = table(d);
    while (t.size > 4e3) t.delete(t.keys().next().value);
    world9.setDynamicProperty(pitchProp(d), JSON.stringify(Object.fromEntries(t)));
  }, 40);
}
var k = (p) => `${p.x},${p.y},${p.z}`;
function soundNote(d, p, note) {
  if (!isAir(typeAt(d, { x: p.x, y: p.y + 1, z: p.z }))) return;
  onNotePlayed(d, p, note);
}
var machines = /* @__PURE__ */ new Map();
function onNotePlayed(d, pos, note) {
  const now2 = system8.currentTick;
  let list = machines.get(d.id);
  if (!list) machines.set(d.id, list = []);
  for (let i = list.length - 1; i >= 0; i--) if (now2 - list[i].last > WINDOW) list.splice(i, 1);
  const dist = (m2) => (pos.x - m2.x) ** 2 + (pos.y - m2.y) ** 2 + (pos.z - m2.z) ** 2;
  let m = list.filter((m2) => dist(m2) <= MACHINE_RADIUS_SQR).sort((a, b) => dist(a) - dist(b))[0];
  if (!m) {
    m = { notes: [], x: pos.x, y: pos.y, z: pos.z, last: now2 };
    list.push(m);
  }
  m.notes = m.notes.filter((n) => now2 - n.time <= WINDOW && !(n.p.x === pos.x && n.p.y === pos.y && n.p.z === pos.z));
  m.notes.push({ p: { ...pos }, note, time: now2 });
  while (m.notes.length > MELODY.length) m.notes.shift();
  m.x = m.notes.reduce((s, n) => s + n.p.x, 0) / m.notes.length;
  m.y = m.notes.reduce((s, n) => s + n.p.y, 0) / m.notes.length;
  m.z = m.notes.reduce((s, n) => s + n.p.z, 0) / m.notes.length;
  m.last = now2;
  const progress2 = progressOf(m.notes);
  if (progress2 === 0) return;
  particle(d, "minecraft:sculk_soul_particle", { x: pos.x + 0.5, y: pos.y + 1.3, z: pos.z + 0.5 });
  if (progress2 === MELODY.length) {
    const blocks = m.notes.map((n) => n.p);
    if (wakeNearestPortal(d, blocks)) {
      m.notes = [];
      for (const pl of playersNear(d, centreOf(blocks), AWARD_RADIUS)) {
        award(pl, "note_block_machine");
        award(pl, "light_portal");
      }
    }
  }
}
function progressOf(list) {
  for (let n = Math.min(list.length, MELODY.length); n > 0; n--) {
    let ok = true;
    for (let i = 0; i < n && ok; i++) ok = list[list.length - n + i].note === MELODY[i];
    if (ok) return n;
  }
  return 0;
}
function centreOf(ps) {
  const n = ps.length;
  return {
    x: Math.trunc(ps.reduce((s, p) => s + p.x, 0) / n),
    y: Math.trunc(ps.reduce((s, p) => s + p.y, 0) / n),
    z: Math.trunc(ps.reduce((s, p) => s + p.z, 0) / n)
  };
}
var SIX2 = [{ x: 0, y: -1, z: 0 }, { x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: -1 }, { x: 0, y: 0, z: 1 }, { x: -1, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }];
function findDormant(d, c) {
  let frames = [];
  try {
    const vol = d.getBlocks(
      new BlockVolume4({ x: c.x - SEARCH_RADIUS, y: c.y - 8, z: c.z - SEARCH_RADIUS }, { x: c.x + SEARCH_RADIUS, y: c.y + 12, z: c.z + SEARCH_RADIUS }),
      { includeTypes: [FRAME] },
      true
    );
    for (const p of vol.getBlockLocationIterator()) frames.push({ x: p.x, y: p.y, z: p.z });
  } catch {
    frames = [];
  }
  const d22 = (p) => (p.x - c.x) ** 2 + (p.y - c.y) ** 2 + (p.z - c.z) ** 2;
  frames.sort((a, b) => d22(a) - d22(b));
  let tries = 0;
  for (const f of frames) {
    for (const s of SIX2) {
      const start = { x: f.x + s.x, y: f.y + s.y, z: f.z + s.z };
      if (isFrame(typeAt(d, start))) continue;
      const shape = find(d, start);
      if (shape && typeAt(d, shape.bottomLeft) !== PORTAL) return { start, shape };
    }
    if (++tries > 48) break;
  }
  return void 0;
}
function wakeNearestPortal(d, noteBlocks) {
  const found = findDormant(d, centreOf(noteBlocks));
  if (!found || !tryLight(d, found.start)) return false;
  celebrate(d, noteBlocks, found.shape);
  return true;
}
function wakePortalNear(d, p) {
  if (!wakeNearestPortal(d, [p])) return false;
  for (const pl of playersNear(d, p, AWARD_RADIUS)) {
    award(pl, "golem_portal");
    award(pl, "light_portal");
  }
  return true;
}
function dormantPortalNear(d, p) {
  return !!findDormant(d, p);
}
function celebrate(d, noteBlocks, s) {
  const mid = shapeCentre(s);
  sound(d, "sift_unbound.block.sift_portal.activate", mid, 1, 1);
  for (const p of noteBlocks) for (let i = 0; i < 6; i++) particle(d, "minecraft:sculk_soul_particle", { x: p.x + 0.5 + (Math.random() - 0.5) * 0.4, y: p.y + 1.2 + Math.random() * 0.6, z: p.z + 0.5 + (Math.random() - 0.5) * 0.4 });
  for (let i = 0; i < 60; i++) {
    particle(d, "minecraft:sculk_soul_particle", { x: mid.x + 0.5 + (Math.random() - 0.5) * s.width, y: mid.y + 0.5 + (Math.random() - 0.5) * s.height, z: mid.z + 0.5 + (Math.random() - 0.5) * 2 });
  }
  for (const pl of playersNear(d, mid, 64)) overlay(pl, tr("message.sift_unbound.portal.machine"));
}
var hums = [];
function hum(d, at) {
  const now2 = system8.currentTick;
  const f = typeof at === "function" ? at : () => at;
  MELODY.forEach((note, i) => hums.push({ d, at: f, note, tick: now2 + 1 + i * 6 }));
}
function useNoteBlock(p, b) {
  const d = b.dimension, pos = b.location, t = table(d);
  let note = t.get(k(pos));
  if (note === void 0) {
    b.setType("minecraft:air");
    b.setType(NOTE_BLOCK);
    note = 0;
  } else note = (note + 1) % 25;
  t.set(k(pos), note);
  saveSoon(d);
  overlay(p, { rawtext: [{ text: `\xA7b\u266A ${noteName(note)} \xA77(${note})` }] });
  soundNote(d, pos, note);
}
var powered = /* @__PURE__ */ new Map();
function initNotes() {
  every(1, "notes.hum", () => {
    const now2 = system8.currentTick;
    for (let i = hums.length - 1; i >= 0; i--) {
      const h = hums[i];
      if (h.tick > now2) continue;
      hums.splice(i, 1);
      const at = h.at();
      if (!at) continue;
      sound(h.d, "note.harp", at, 1, pitchOf(h.note));
      particle(h.d, "minecraft:note_particle", { x: at.x, y: at.y + 1.6, z: at.z });
    }
  });
  world9.afterEvents.playerPlaceBlock.subscribe(guard("notes.place", (ev) => {
    if (ev.block.typeId !== NOTE_BLOCK) return;
    table(ev.dimension).set(k(ev.block.location), 0);
    saveSoon(ev.dimension);
  }));
  world9.afterEvents.playerBreakBlock.subscribe(guard("notes.break", (ev) => {
    if (ev.brokenBlockPermutation.type.id !== NOTE_BLOCK) return;
    table(ev.dimension).delete(k(ev.block.location));
    saveSoon(ev.dimension);
  }));
  world9.afterEvents.playerInteractWithBlock.subscribe(guard("notes.use", (ev) => {
    if (!ev.isFirstEvent || ev.block.typeId !== NOTE_BLOCK || ev.player.isSneaking && ev.beforeItemStack) return;
    useNoteBlock(ev.player, ev.block);
  }));
  world9.afterEvents.entityHitBlock.subscribe(guard("notes.hit", (ev) => {
    const b = ev.hitBlock;
    if (b.typeId !== NOTE_BLOCK || !(ev.damagingEntity instanceof Player9)) return;
    const note = table(b.dimension).get(k(b.location));
    if (note !== void 0) soundNote(b.dimension, b.location, note);
    else overlay(ev.damagingEntity, { rawtext: [{ text: "\xA77\u266A ?" }] });
  }));
  every(1, "notes.redstone", () => {
    for (const [dimId, t] of pitches) {
      let d;
      try {
        d = world9.getDimension(dimId);
      } catch {
        continue;
      }
      const players2 = d.getPlayers();
      if (!players2.length) continue;
      for (const [key, note] of t) {
        const [x, y, z] = key.split(",").map(Number);
        if (!players2.some((p) => Math.abs(p.location.x - x) < 96 && Math.abs(p.location.z - z) < 96)) continue;
        const b = blockAt(d, { x, y, z });
        if (!b) continue;
        if (b.typeId !== NOTE_BLOCK) {
          t.delete(key);
          saveSoon(d);
          continue;
        }
        const on = (b.getRedstonePower() ?? 0) > 0;
        const was = powered.get(dimId + key) ?? false;
        if (on !== was) powered.set(dimId + key, on);
        if (on && !was) soundNote(d, { x, y, z }, note);
      }
    }
  });
}

// scripts/src/items.ts
var OFFSET = {
  Up: { x: 0, y: 1, z: 0 },
  Down: { x: 0, y: -1, z: 0 },
  North: { x: 0, y: 0, z: -1 },
  South: { x: 0, y: 0, z: 1 },
  East: { x: 1, y: 0, z: 0 },
  West: { x: -1, y: 0, z: 0 }
};
var facing = (b, face) => {
  const o = OFFSET[face];
  return { x: b.location.x + o.x, y: b.location.y + o.y, z: b.location.z + o.z };
};
var TUNER_COOLDOWN = "sift_unbound:echo_tuner";
function hummed(p) {
  if (p.getItemCooldown(TUNER_COOLDOWN) > 0) return;
  hum(p.dimension, () => valid(p) ? p.location : void 0);
  overlay(p, tr("message.sift_unbound.melody", melodyText()));
  p.startItemCooldown(TUNER_COOLDOWN, 60);
  award(p, "hum_melody");
}
function tunerOn(p, block, face) {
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
var BUCKET = "minecraft:bucket";
var ICHOR_BUCKET = "sift_unbound:soul_water_bucket";
var BLUB_BUCKET = "sift_unbound:blub_bucket";
var ICHOR2 = "sift_unbound:soul_water";
var SOURCE = () => perm(ICHOR2, { "sift_unbound:level": 0, "sift_unbound:falling": false });
function swapHeld(p, result) {
  if (p.getGameMode() === GameMode4.Creative) {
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
function pourAt(block, face) {
  if (isReplaceable(block.typeId) || block.typeId === ICHOR2) return block.location;
  const p = facing(block, face);
  const t = typeAt(block.dimension, p);
  return t !== void 0 && (isReplaceable(t) || t === ICHOR2) ? p : void 0;
}
function pour(d, p) {
  try {
    const b = d.getBlock(p);
    if (!b) return false;
    if (!isReplaceable(b.typeId) && b.typeId !== ICHOR2) return false;
    if (b.typeId !== ICHOR2 && !b.isAir) d.runCommand(`setblock ${p.x} ${p.y} ${p.z} air destroy`);
    b.setPermutation(SOURCE());
    ichorChanged(d, p);
    return true;
  } catch {
    return false;
  }
}
function ichorInSight(p, reach = 5) {
  const eye2 = p.getHeadLocation(), dir = p.getViewDirection(), d = p.dimension;
  let last = "";
  for (let t = 0; t <= reach; t += 0.1) {
    const q = { x: Math.floor(eye2.x + dir.x * t), y: Math.floor(eye2.y + dir.y * t), z: Math.floor(eye2.z + dir.z * t) };
    const k2 = `${q.x},${q.y},${q.z}`;
    if (k2 === last) continue;
    last = k2;
    let b;
    try {
      b = d.getBlock(q);
    } catch {
      return void 0;
    }
    if (!b) return void 0;
    if (b.typeId === ICHOR2) return b;
    if (!isReplaceable(b.typeId) && !b.typeId.includes("water")) return void 0;
  }
  return void 0;
}
var isSource = (b) => b.typeId === ICHOR2 && stateVal(b.permutation, "sift_unbound:level") === 0 && !stateVal(b.permutation, "sift_unbound:falling");
function scoopIchor(p, b) {
  b.setType("minecraft:air");
  ichorChanged(b.dimension, b.location);
  sound(b.dimension, "bucket.fill_water", b.location, 1, 1);
  swapHeld(p, new ItemStack3(ICHOR_BUCKET));
}
function blubBucketFrom(blub) {
  const it = new ItemStack3(BLUB_BUCKET);
  it.setDynamicProperty("variant", blub.variant);
  it.setDynamicProperty("baby", blub.baby);
  it.setLore([`\xA77${["Soul", "Meadows", "Carapace"][blub.variant] ?? "Soul"}${blub.baby ? " (baby)" : ""}`]);
  return it;
}
function releaseBlub(p, item, d, at) {
  if (!pour(d, at)) return;
  const blub = d.spawnEntity("sift_unbound:blub", { x: at.x + 0.5, y: at.y, z: at.z + 0.5 });
  const v = item.getDynamicProperty("variant");
  blub.setProperty("sift_unbound:variant", typeof v === "number" ? v : 0);
  if (item.getDynamicProperty("baby") === true) blub.triggerEvent("sift_unbound:make_baby");
  else blub.triggerEvent("sift_unbound:grow_up");
  blub.setDynamicProperty("sift_unbound:from_bucket", true);
  sound(d, "bucket.empty_fish", at, 1, 1);
  swapHeld(p, new ItemStack3(BUCKET));
}
function pickUpBlub(p, blub) {
  if (!valid(blub)) return;
  const variant = blub.getProperty("sift_unbound:variant") ?? 0;
  const baby = !!blub.getComponent(EntityComponentTypes5.IsBaby);
  sound(blub.dimension, "bucket.fill_fish", blub.location, 1, 1);
  blub.remove();
  swapHeld(p, blubBucketFrom({ variant, baby }));
}
var glowing = /* @__PURE__ */ new Map();
function registerItemComponents(reg) {
  reg.registerCustomComponent("sift_unbound:echo_tuner", {
    onUse: guard("tuner.use", (ev) => {
      if (ev.source.isSneaking) hummed(ev.source);
    }),
    onUseOn: guard("tuner.useOn", (ev) => {
      if (!(ev.source instanceof Player10)) return;
      if (ev.source.isSneaking) hummed(ev.source);
      else tunerOn(ev.source, ev.block, ev.blockFace);
    })
  });
  reg.registerCustomComponent("sift_unbound:glow_food", {
    onConsume: guard("glow_food", (ev, params) => {
      const dur = params.params?.duration ?? 200;
      if (ev.source instanceof Player10) glowing.set(ev.source.id, { p: ev.source, until: system9.currentTick + dur });
    })
  });
  reg.registerCustomComponent("sift_unbound:ichor_bucket", {
    onUseOn: guard("ichor_bucket", (ev) => {
      if (!(ev.source instanceof Player10)) return;
      const at = pourAt(ev.block, ev.blockFace);
      if (at && pour(ev.block.dimension, at)) {
        sound(ev.block.dimension, "bucket.empty_water", at, 1, 1);
        swapHeld(ev.source, new ItemStack3(BUCKET));
      }
    })
  });
  reg.registerCustomComponent("sift_unbound:blub_bucket", {
    onUseOn: guard("blub_bucket", (ev) => {
      if (!(ev.source instanceof Player10)) return;
      const at = pourAt(ev.block, ev.blockFace);
      if (at) releaseBlub(ev.source, ev.itemStack, ev.block.dimension, at);
    })
  });
}
function initItems() {
  world10.beforeEvents.itemUse.subscribe((ev) => {
    if (ev.itemStack.typeId !== BUCKET) return;
    const b = ichorInSight(ev.source);
    if (!b) return;
    ev.cancel = true;
    if (!isSource(b)) return;
    const p = ev.source;
    system9.run(guard("bucket.scoop", () => scoopIchor(p, b)));
  });
  world10.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
    const t = ev.itemStack?.typeId;
    if (t !== BUCKET) return;
    const b = ichorInSight(ev.player);
    if (!b || !isSource(b)) return;
    ev.cancel = true;
    const p = ev.player;
    system9.run(guard("bucket.scoop", () => scoopIchor(p, b)));
  });
  world10.beforeEvents.playerInteractWithEntity.subscribe((ev) => {
    if (ev.target.typeId !== "sift_unbound:blub" || ev.itemStack?.typeId !== ICHOR_BUCKET) return;
    ev.cancel = true;
    const p = ev.player, blub = ev.target;
    system9.run(guard("blub.pickup", () => pickUpBlub(p, blub)));
  });
  world10.afterEvents.itemUse.subscribe(guard("glob.throw", (ev) => {
    if (ev.itemStack.typeId !== "sift_unbound:pollen_glob") return;
    sound(ev.source.dimension, "random.bow", ev.source.location, 0.5, 0.6);
  }));
  every(4, "glowing", () => {
    const t = system9.currentTick;
    for (const [k2, g] of glowing) {
      if (!valid(g.p) || t > g.until) {
        glowing.delete(k2);
        continue;
      }
      const l = g.p.location;
      for (let i = 0; i < 2; i++) {
        particle(g.p.dimension, "minecraft:glow_particle", { x: l.x + (Math.random() - 0.5) * 0.9, y: l.y + Math.random() * 1.9, z: l.z + (Math.random() - 0.5) * 0.9 });
      }
    }
  });
  every(40, "lore", () => {
    for (const p of world10.getAllPlayers()) {
      const c = p.getComponent(EntityComponentTypes5.Inventory)?.container;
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

// scripts/src/mobs/core.ts
import { EntityComponentTypes as EntityComponentTypes6, EntityDamageCause as EntityDamageCause2, GameMode as GameMode5, Player as Player11, system as system10, world as world11 } from "@minecraft/server";
var brains = /* @__PURE__ */ new Map();
var mobs = /* @__PURE__ */ new Map();
function brain(typeId, b) {
  brains.set(typeId, b);
}
function interactAs(e, p, item) {
  const m = mobs.get(e.id);
  if (!m?.b.interact) return false;
  return m.b.interact(m.e, m.s, p, item);
}
function stateOf(e) {
  return mobs.get(e.id)?.s;
}
function tracked(typeId) {
  const out = [];
  for (const m of mobs.values()) if (!typeId || m.e.typeId === typeId) out.push(m.e);
  return out;
}
function track(e) {
  if (mobs.has(e.id)) return false;
  const b = brains.get(e.typeId);
  if (!b) return false;
  const s = Object.assign(b.init(e), { lastHurtAt: -1e3, anims: /* @__PURE__ */ new Map(), born: system10.currentTick });
  mobs.set(e.id, { e, s, b });
  return true;
}
function anim(e, prop2, ticks) {
  const m = mobs.get(e.id);
  if (!m) return;
  m.s.anims.set(prop2, { t: ticks, max: ticks });
  setProp(e, prop2, 1);
}
function setProp(e, prop2, v) {
  try {
    const full = prop2.includes(":") ? prop2 : `sift_unbound:${prop2}`;
    if (e.getProperty(full) !== v) e.setProperty(full, v);
  } catch {
  }
}
function tickAnims(e, s) {
  for (const [prop2, a] of s.anims) {
    a.t--;
    if (a.t <= 0) {
      s.anims.delete(prop2);
      setProp(e, prop2, 0);
    } else if (a.t % 2 === 0) setProp(e, prop2, Math.round(a.t / a.max * 100) / 100);
  }
}
function alive(e) {
  if (!valid(e)) return false;
  try {
    const h = e.getComponent(EntityComponentTypes6.Health);
    return !h || h.currentValue > 0;
  } catch {
    return false;
  }
}
function targetable(e) {
  if (e instanceof Player11) {
    const m = e.getGameMode();
    return m === GameMode5.Survival || m === GameMode5.Adventure;
  }
  return true;
}
function isSifter(e) {
  try {
    return !!e.getComponent(EntityComponentTypes6.TypeFamily)?.hasTypeFamily("sifter");
  } catch {
    return false;
  }
}
function isSculker(e) {
  try {
    return !!e.getComponent(EntityComponentTypes6.TypeFamily)?.hasTypeFamily("sculker");
  } catch {
    return false;
  }
}
function canSee(a, b) {
  try {
    const from = a.getHeadLocation(), to = b.getHeadLocation();
    const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (dist < 0.01) return true;
    const hit = a.dimension.getBlockFromRay(from, { x: dx / dist, y: dy / dist, z: dz / dist }, { maxDistance: dist, includeLiquidBlocks: false, includePassableBlocks: false });
    return !hit;
  } catch {
    return false;
  }
}
function targetOf(e) {
  const m = mobs.get(e.id);
  if (!m) return void 0;
  const s = m.s, b = m.b, range = b.follow ?? 0;
  if (!range) return void 0;
  const t = s.target;
  if (alive(t) && t.dimension.id === e.dimension.id && targetable(t) && dist2(t.location, e.location) <= range * range) return t;
  s.target = void 0;
  return void 0;
}
function acquire(e, s, b) {
  const range = b.follow ?? 0;
  if (!range) return;
  if (alive(s.target) && targetable(s.target) && s.target.dimension.id === e.dimension.id && dist2(s.target.location, e.location) <= range * range) return;
  s.target = void 0;
  let best, bestD = Infinity;
  try {
    for (const p of e.dimension.getPlayers({ location: e.location, maxDistance: range })) {
      if (!targetable(p)) continue;
      const d22 = dist2(p.location, e.location);
      if (d22 < bestD && canSee(e, p)) {
        best = p;
        bestD = d22;
      }
    }
    if (b.huntsSifters) {
      for (const o of e.dimension.getEntities({ location: e.location, maxDistance: range, families: ["sifter"] })) {
        const d22 = dist2(o.location, e.location);
        if (d22 < bestD && canSee(e, o)) {
          best = o;
          bestD = d22;
        }
      }
    }
  } catch {
  }
  s.target = best;
}
function hurt(victim, amount, by, cause = EntityDamageCause2.entityAttack) {
  try {
    return victim.applyDamage(amount, by ? { cause, damagingEntity: by } : { cause });
  } catch {
    return false;
  }
}
function push(victim, from, horizontal, vertical) {
  const dx = victim.location.x - from.x, dz = victim.location.z - from.z;
  const l = Math.sqrt(dx * dx + dz * dz) || 1;
  try {
    victim.applyKnockback({ x: dx / l * horizontal, z: dz / l * horizontal }, vertical);
  } catch {
  }
}
function launch(e, v) {
  try {
    if (e instanceof Player11) e.applyKnockback({ x: v.x, z: v.z }, v.y);
    else {
      e.clearVelocity();
      e.applyImpulse(v);
    }
  } catch {
  }
}
function onGround2(e) {
  try {
    return e.isOnGround;
  } catch {
    return false;
  }
}
function eye(e) {
  try {
    return e.getHeadLocation();
  } catch {
    return e.location;
  }
}
function healBy(e, amount) {
  const h = e.getComponent(EntityComponentTypes6.Health);
  if (h) h.setCurrentValue(Math.min(h.effectiveMax, h.currentValue + amount));
}
function nearby(d, at, r, filter) {
  try {
    return d.getEntities({ location: at, maxDistance: r, excludeTypes: ["minecraft:item", "minecraft:xp_orb"] }).filter((e) => !!e.getComponent(EntityComponentTypes6.Health) && (!filter || filter(e)));
  } catch {
    return [];
  }
}
var ARMOR_CAUSES = /* @__PURE__ */ new Set(["entityAttack", "projectile", "entityExplosion", "blockExplosion", "fire", "fireTick", "lava", "contact", "anvil", "fallingBlock", "thorns", "stalactite", "stalagmite", "maceSmash", "ramAttack", "piston", "flyIntoWall"]);
function armourReduce(damage, armor) {
  const g = Math.min(20, Math.max(armor * 0.2, armor - damage / 2));
  return damage * (1 - g / 25);
}
function initMobs() {
  for (const id2 of ["overworld", "nether", "the_end", "sift_unbound:the_sift"]) {
    try {
      for (const e of world11.getDimension(id2).getEntities()) track(e);
    } catch {
    }
  }
  world11.afterEvents.entitySpawn.subscribe(guard("mobs.spawn", (ev) => {
    const e = ev.entity;
    if (!valid(e)) return;
    if (track(e)) {
      const m = mobs.get(e.id);
      m.b.spawned?.(e, m.s, ev.cause);
    }
  }));
  world11.afterEvents.entityLoad.subscribe(guard("mobs.load", (ev) => track(ev.entity)));
  world11.beforeEvents.entityRemove.subscribe((ev) => {
    mobs.delete(ev.removedEntity.id);
  });
  world11.afterEvents.entityDie.subscribe(guard("mobs.die", (ev) => {
    const m = mobs.get(ev.deadEntity.id);
    if (!m) return;
    mobs.delete(ev.deadEntity.id);
    m.b.died?.(m.e, m.s, ev.damageSource.damagingEntity);
  }));
  world11.beforeEvents.entityHurt.subscribe((ev) => {
    const m = mobs.get(ev.hurtEntity.id);
    if (!m) return;
    const cause = ev.damageSource.cause;
    if (m.b.armor && ARMOR_CAUSES.has(cause)) ev.damage = armourReduce(ev.damage, m.b.armor);
    if (m.b.beforeHurt) {
      const box = { cancel: false, damage: ev.damage, cause, attacker: ev.damageSource.damagingEntity };
      m.b.beforeHurt(m.e, m.s, box);
      ev.cancel = box.cancel;
      ev.damage = box.damage;
    }
  });
  world11.afterEvents.entityHurt.subscribe(guard("mobs.hurt", (ev) => {
    const src = ev.damageSource;
    let attacker = src.damagingEntity;
    if (!attacker && src.damagingProjectile) {
      try {
        attacker = src.damagingProjectile.getComponent(EntityComponentTypes6.Projectile)?.owner;
      } catch {
      }
    }
    const m = mobs.get(ev.hurtEntity.id);
    if (m) {
      m.s.lastHurtAt = system10.currentTick;
      if (attacker && attacker.id !== m.e.id) {
        m.s.lastHurtBy = attacker;
        if (m.b.follow && targetable(attacker)) m.s.target = attacker;
      }
      m.b.hurt?.(m.e, m.s, attacker, src.cause, ev.damage);
    }
    if (src.cause === "entityAttack" && src.damagingEntity) {
      const am = mobs.get(src.damagingEntity.id);
      if (am?.b.hit) am.b.hit(am.e, am.s, ev.hurtEntity);
    }
  }));
  world11.beforeEvents.playerInteractWithEntity.subscribe((ev) => {
    const m = mobs.get(ev.target.id);
    if (!m?.b.interact) return;
    try {
      if (m.b.interact(m.e, m.s, ev.player, ev.itemStack?.typeId)) ev.cancel = true;
    } catch (err) {
      console.warn(`[sift] ${m.e.typeId} interact: ${err}`);
    }
  });
  system10.runInterval(() => {
    const t = system10.currentTick;
    for (const [k2, m] of mobs) {
      if (!valid(m.e)) {
        mobs.delete(k2);
        continue;
      }
      try {
        if (m.s.anims.size) tickAnims(m.e, m.s);
        if (m.b.follow && (t + m.s.born) % 20 === 0) acquire(m.e, m.s, m.b);
        m.b.tick?.(m.e, m.s, t);
      } catch (err) {
        if (!/Unloaded/.test(String(err))) console.warn(`[sift] ${m.e.typeId}: ${err}`);
      }
    }
  }, 1);
}

// scripts/src/debug.ts
function initDebug() {
  system11.afterEvents.scriptEventReceive.subscribe(async (e) => {
    if (e.id !== "sift_unbound:gen") return;
    const [x, z, r] = e.message.split(" ").map(Number);
    const d = world12.getDimension(SIFT_ID);
    const cx = Math.floor(x / 16), cz = Math.floor(z / 16);
    await world12.tickingAreaManager.createTickingArea("sift_unbound:debug", { dimension: d, from: { x: (cx - r - 1) * 16, y: 0, z: (cz - r - 1) * 16 }, to: { x: (cx + r + 1) * 16 + 15, y: 0, z: (cz + r + 1) * 16 + 15 } });
    const t0 = Date.now();
    await ensureDecorated(d, cx - r, cz - r, cx + r, cz + r, 0);
    console.warn(`[sift] generated ${(2 * r + 1) ** 2} chunks (+ring) in ${Date.now() - t0} ms`);
  });
  system11.afterEvents.scriptEventReceive.subscribe((e) => {
    if (e.id !== "sift_unbound:map") return;
    const [x0, z0, size] = e.message.split(" ").map(Number);
    const d = world12.getDimension(SIFT_ID);
    for (let z = z0; z < z0 + size; z++) {
      const row = [];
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
      const r = [];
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
  system11.afterEvents.scriptEventReceive.subscribe((e) => {
    if (e.id !== "sift_unbound:biomes") return;
    const [x0, z0, n, step2] = e.message.split(" ").map(Number);
    const t = siftTerrain();
    const t0 = Date.now();
    for (let j = 0; j < n; j++) {
      const row = [];
      for (let i = 0; i < n; i++) {
        const x = x0 + i * step2, z = z0 + j * step2;
        row.push(`${t.biomeAt(x, z)}:${t.heightAt(x, z)}`);
      }
      console.warn(`[biomes] ${j} ${row.join(",")}`);
    }
    console.warn(`[sift] sampled ${n * n} columns in ${Date.now() - t0} ms`);
  });
  system11.afterEvents.scriptEventReceive.subscribe((e) => {
    if (e.id !== "sift_unbound:use") return;
    const [what, ...args] = e.message.split(" ");
    const src = e.sourceEntity;
    const d = src?.dimension ?? world12.getDimension("overworld");
    const near = (at) => src instanceof Player12 ? src : d.getPlayers({ location: at, closest: 1 })[0];
    if (what === "block") {
      const [x, y, z] = args.map(Number);
      const p = near({ x, y, z });
      const b = d.getBlock({ x, y, z });
      if (p && b?.typeId === "minecraft:noteblock") useNoteBlock(p, b);
    } else if (what === "entity") {
      const anyP = src instanceof Player12 ? src : world12.getAllPlayers()[0];
      if (!anyP) return;
      const mob = anyP.dimension.getEntities({ location: anyP.location, type: args[0], closest: 1 })[0];
      if (!mob) return;
      const item = heldItem(anyP)?.typeId;
      if (mob.typeId === "sift_unbound:blub" && item === "sift_unbound:soul_water_bucket") pickUpBlub(anyP, mob);
      else interactAs(mob, anyP, item);
    }
  });
  system11.afterEvents.scriptEventReceive.subscribe((e) => {
    if (e.id !== "sift_unbound:status") return;
    for (const p of world12.getAllPlayers()) {
      const done = ADVANCEMENTS.filter((a) => has(p, a.id)).map((a) => a.id);
      console.warn(`[sift] status ${p.name}: soulsick=${soulsickLeft(p)} advancements=${done.length}/${ADVANCEMENTS.length} ${done.join(",")}`);
    }
  });
}

// scripts/src/mobs/creatures.ts
import { EntityComponentTypes as EntityComponentTypes7, ItemStack as ItemStack4, system as system12, world as world13 } from "@minecraft/server";
var ICHOR3 = "sift_unbound:soul_water";
function inIchor2(e) {
  try {
    const l = e.location;
    return e.dimension.getBlock({ x: Math.floor(l.x), y: Math.floor(l.y), z: Math.floor(l.z) })?.typeId === ICHOR3;
  } catch {
    return false;
  }
}
function ichorBeside(e) {
  const l = e.location;
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const p = { x: Math.floor(l.x) + dx, y: Math.floor(l.y), z: Math.floor(l.z) + dz };
    for (const y of [p.y, p.y - 1]) {
      try {
        if (e.dimension.getBlock({ x: p.x, y, z: p.z })?.typeId === ICHOR3) return { x: p.x, y, z: p.z };
      } catch {
        return void 0;
      }
    }
  }
  return void 0;
}
function hopInto(e, pool) {
  try {
    e.applyImpulse({ x: (pool.x + 0.5 - e.location.x) * 0.15, y: 0.35, z: (pool.z + 0.5 - e.location.z) * 0.15 });
  } catch {
  }
}
var isBaby = (e) => {
  try {
    return !!e.getComponent(EntityComponentTypes7.IsBaby);
  } catch {
    return false;
  }
};
var mobLoot = () => world13.gameRules.doMobLoot;
var dropAt = (e, item) => e.dimension.spawnItem(new ItemStack4(item), { x: e.location.x, y: e.location.y + 0.3, z: e.location.z });
brain("sift_unbound:blub", {
  init: () => ({ soak: 0, hopCd: 0, bath: 0 }),
  spawned(e, _s, cause) {
    if (cause === "Born") {
      const parents = nearby(e.dimension, e.location, 4, (o) => o.typeId === "sift_unbound:blub" && o.id !== e.id && !isBaby(o));
      const parent = parents[Math.floor(Math.random() * parents.length)];
      if (parent) setProp(e, "variant", parent.getProperty("sift_unbound:variant") ?? 0);
      for (const p of e.dimension.getPlayers({ location: e.location, maxDistance: 16 })) award(p, "blub_friend");
      return;
    }
    if (e.getDynamicProperty("sift_unbound:from_bucket")) return;
    let below2;
    try {
      const l = e.location;
      below2 = e.dimension.getBlock({ x: Math.floor(l.x), y: Math.floor(l.y) - 1, z: Math.floor(l.z) })?.typeId;
    } catch {
    }
    const v = below2 === "sift_unbound:sift_sand" || below2 === "sift_unbound:dark_sift_sculk" ? 2 : Math.random() < 0.25 ? 1 : 0;
    setProp(e, "variant", v);
  },
  tick(e, s, t) {
    const variant = e.getProperty("sift_unbound:variant");
    if (variant === 0 && Math.random() < 1 / 30) particle(e.dimension, "minecraft:sculk_soul_particle", { x: e.location.x + (Math.random() - 0.5) * 0.4, y: e.location.y + 0.4, z: e.location.z + (Math.random() - 0.5) * 0.4 });
    const wet2 = t % 2 === 0 ? inIchor2(e) : s.soak > 0;
    if (wet2) {
      s.soak++;
      if (s.soak % 40 === 0) burst(e.dimension, "minecraft:sculk_soul_particle", { x: e.location.x, y: e.location.y + 0.5, z: e.location.z }, 2, 0.2, 0.1, 0.2);
    } else if (s.soak > 0) {
      if (s.soak >= 200 && !isBaby(e) && Math.random() < 1 / 3 && mobLoot()) {
        dropAt(e, "sift_unbound:blub_jelly");
        sound(e.dimension, "sift_unbound.entity.blub.ambient", e.location, 0.6, 1.2);
      }
      s.soak = 0;
    }
    if (!wet2 && t % 10 === 0 && !isBaby(e) && Math.random() < 0.15) {
      const pool = ichorBeside(e);
      if (pool) hopInto(e, pool);
    }
    if (s.hopCd > 0) s.hopCd--;
    else if (onGround2(e) && Math.random() < 1 / 6) {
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
        }
        sound(e.dimension, "sift_unbound.entity.blub.jump", e.location, 0.4, 1);
        s.hopCd = 12;
      }
    }
  }
});
brain("sift_unbound:nuzzle", {
  init: () => ({ graze: 0 }),
  tick(e, s) {
    const sheared = !!e.getProperty("sift_unbound:flag");
    if (s.graze > 0) {
      s.graze--;
      if (s.graze % 2 === 0) setProp(e, "progress", Math.round(s.graze / 40 * 100) / 100);
      if (s.graze === 4) {
        const l2 = e.location, d = e.dimension;
        const at = { x: Math.floor(l2.x), y: Math.floor(l2.y), z: Math.floor(l2.z) };
        const griefing = world13.gameRules.mobGriefing;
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
    const chance = isBaby(e) ? 50 : sheared ? 300 : 1e3;
    if (Math.floor(Math.random() * chance) !== 0) return;
    const l = e.location;
    let ok = false;
    try {
      ok = e.dimension.getBlock({ x: Math.floor(l.x), y: Math.floor(l.y), z: Math.floor(l.z) })?.typeId === "sift_unbound:short_sift_grass" || e.dimension.getBlock({ x: Math.floor(l.x), y: Math.floor(l.y) - 1, z: Math.floor(l.z) })?.typeId === "sift_unbound:sift_grass_block";
    } catch {
      return;
    }
    if (!ok) return;
    s.graze = 40;
    setProp(e, "progress", 1);
    try {
      e.addEffect("slowness", 40, { amplifier: 255, showParticles: false });
    } catch {
    }
  },
  interact(e, _s, p, item) {
    if (item !== "minecraft:shears") return false;
    if (e.getProperty("sift_unbound:flag") || isBaby(e)) return false;
    system12.run(guard("nuzzle.shear", () => {
      if (!valid(e) || e.getProperty("sift_unbound:flag")) return;
      e.triggerEvent("sift_unbound:shear");
      const l = e.location;
      e.dimension.runCommand(`loot spawn ${l.x.toFixed(2)} ${(l.y + 1).toFixed(2)} ${l.z.toFixed(2)} loot "sift_unbound/shearing/nuzzle"`);
      sound(e.dimension, "mob.sheep.shear", l, 1, 1.2);
      award(p, "shear_nuzzle");
      wearHeld(p, 1);
    }));
    return true;
  }
});
brain("sift_unbound:slabber", {
  init: (e) => ({ wake: 0, asleep: !!e.getProperty("sift_unbound:flag") }),
  hurt(e, s) {
    s.wake = 600;
  },
  tick(e, s, t) {
    if (s.wake > 0) s.wake--;
    if (t % 20 !== 0) return;
    const time = world13.getTimeOfDay();
    const sleepy = isSift(e.dimension) ? currentTide() === "endure" : time >= 12542 && time <= 23460;
    let water = false;
    try {
      water = e.isInWater || inIchor2(e);
    } catch {
    }
    const sleep = s.wake === 0 && sleepy && onGround2(e) && !water;
    if (sleep === s.asleep) return;
    s.asleep = sleep;
    setProp(e, "flag", sleep);
    e.triggerEvent(sleep ? "sift_unbound:stop" : "sift_unbound:go");
  },
  interact(_e, _s, p, item) {
    if (item === "sift_unbound:teal_sprouts") system12.run(() => award(p, "feed_slabber"));
    return false;
  }
});
var CHARGE = "sift_unbound:charge";
brain("sift_unbound:echo_golem", {
  init: (e) => {
    const c = e.getDynamicProperty(CHARGE);
    return { charge: typeof c === "number" ? c : 100, wakeIn: -1, seeking: false };
  },
  tick(e, s, t) {
    const before = s.charge;
    const wet2 = t % 4 === 0 || t % 30 === 0 || t % 60 === 0 ? inIchor2(e) : false;
    if (wet2) {
      if (t % 4 === 0) s.charge = Math.min(100, s.charge + 1);
      if (t % 30 === 0) particle(e.dimension, "minecraft:soul_particle", { x: e.location.x, y: e.location.y + 1.6, z: e.location.z });
    } else if (t % 60 === 0) s.charge = Math.max(0, s.charge - 1);
    if (s.charge !== before) e.setDynamicProperty(CHARGE, s.charge);
    if (!s.seeking && s.charge < 40 && !wet2 && t % 20 === 0) {
      s.seeking = true;
      e.triggerEvent("sift_unbound:seek_ichor");
    } else if (s.seeking && s.charge >= 100) {
      s.seeking = false;
      e.triggerEvent("sift_unbound:charged");
    }
    if (s.seeking && t % 10 === 0 && !inIchor2(e)) {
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
    system12.run(guard("golem.shard", () => {
      if (!valid(e) || s.wakeIn >= 0) return;
      hum(e.dimension, () => valid(e) ? e.location : void 0);
      anim(e, "sing", 50);
      const l = e.location;
      if (dormantPortalNear(e.dimension, { x: Math.floor(l.x), y: Math.floor(l.y), z: Math.floor(l.z) })) {
        s.wakeIn = 8 * 6 + 10;
        consumeHeld(p, 1);
        award(p, "echo_golem");
      } else overlay(p, tr("message.sift_unbound.melody", melodyText()));
    }));
    return true;
  }
});
function sing(e) {
  hum(e.dimension, () => valid(e) ? { x: e.location.x, y: e.location.y + 1.2, z: e.location.z } : void 0);
  anim(e, "sing", 60);
}
brain("sift_unbound:singer", {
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
        }
      }
    }
    if (Math.random() < 1 / 40) particle(e.dimension, "minecraft:sculk_soul_particle", { x: e.location.x + (Math.random() - 0.5) * 0.6, y: e.location.y + 1.6, z: e.location.z + (Math.random() - 0.5) * 0.6 });
  },
  interact(e, s, p) {
    system12.run(guard("singer.sing", () => {
      if (!valid(e)) return;
      sing(e);
      p.sendMessage(tr("message.sift_unbound.singer", melodyText()));
      s.song = Math.max(s.song, 200);
      award(p, "singer");
    }));
    return true;
  }
});
brain("sift_unbound:soul_wisp", {
  init: () => ({}),
  tick(e) {
    if (Math.random() < 1 / 3) particle(e.dimension, Math.random() < 0.2 ? "minecraft:soul_particle" : "minecraft:sculk_soul_particle", { x: e.location.x + (Math.random() - 0.5) * 0.5, y: e.location.y + 0.2 + Math.random() * 0.3, z: e.location.z + (Math.random() - 0.5) * 0.5 });
  }
});
function initCreatures() {
  world13.afterEvents.dataDrivenEntityTrigger.subscribe(guard("blub.grow", (ev) => {
    if (ev.entity.typeId === "sift_unbound:blub" && mobLoot() && alive(ev.entity)) dropAt(ev.entity, "sift_unbound:blub_jelly");
  }), { entityTypes: ["sift_unbound:blub"], eventTypes: ["sift_unbound:grow_up"] });
}

// scripts/src/mobs/projectiles.ts
import { EntityComponentTypes as EntityComponentTypes8, Player as Player13, system as system13, world as world14 } from "@minecraft/server";
var QUILL = "sift_unbound:sentinel_quill";
var BOLT = "sift_unbound:soul_bolt";
var GLOB = "sift_unbound:pollen_glob";
var FEATHER = "sift_unbound:monarch_feather";
var flights = /* @__PURE__ */ new Map();
var scripted = /* @__PURE__ */ new Set();
function setVelocity(e, v) {
  try {
    e.clearVelocity();
    e.applyImpulse(v);
  } catch {
    try {
      e.getComponent(EntityComponentTypes8.Projectile)?.shoot(v);
    } catch {
    }
  }
}
function velocity(e) {
  try {
    return e.getVelocity();
  } catch {
    return { x: 0, y: 0, z: 0 };
  }
}
function aimed(dir, speed, inaccuracy) {
  const n = norm(dir);
  const g = () => {
    let u = 0, v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  const s = 75e-4 * inaccuracy;
  const d = { x: n.x + g() * s, y: n.y + g() * s, z: n.z + g() * s };
  return { x: d.x * speed, y: d.y * speed, z: d.z * speed };
}
function launchProjectile(d, kind, from, v, owner, extra = {}) {
  let e;
  try {
    e = d.spawnEntity(kind, from);
  } catch {
    return void 0;
  }
  scripted.add(e.id);
  const proj = e.getComponent(EntityComponentTypes8.Projectile);
  try {
    if (proj && owner) proj.owner = owner;
    if (proj) proj.shoot(v);
    else setVelocity(e, v);
  } catch {
    setVelocity(e, v);
  }
  flights.set(e.id, { e, kind, age: 0, owner, ...extra });
  return e;
}
function globBurst(d, at, owner) {
  sound(d, "random.pop", at, 1, 0.7);
  sound(d, "mob.slime.small", at, 1, 1.3);
  dustBurst(d, at, 15255610, 20, 0.6, 0.4, 0.6);
  for (const e of nearby(d, at, 1.8, (e2) => !isSifter(e2))) hurt(e, 2, owner);
  addCloud({
    d,
    at: { x: at.x, y: at.y, z: at.z },
    radius: 2.2,
    shrink: 0.01,
    life: 100,
    hex: 15255610,
    every: 20,
    owner: owner?.id,
    apply: (e) => {
      if (isSifter(e)) return;
      e.addEffect("slowness", 40, { amplifier: 1 });
    }
  });
}
function boltBurst(d, at, owner) {
  sound(d, "mob.allay.idle", at, 0.5, 0.6);
  sound(d, "particle.soul_escape", at, 1.5, 0.8);
  for (let i = 0; i < 16; i++) particle(d, "minecraft:sculk_soul_particle", { x: at.x + (Math.random() - 0.5) * 1.2, y: at.y + Math.random() * 0.6, z: at.z + (Math.random() - 0.5) * 1.2 });
  addCloud({
    d,
    at: { x: at.x, y: at.y, z: at.z },
    radius: 2,
    shrink: 8e-3,
    life: 120,
    hex: 5230037,
    particle: "minecraft:sculk_soul_particle",
    every: 20,
    owner: owner?.id,
    apply: (e) => {
      if (!isSculker(e)) applySoulsick(e, 60, 0);
    }
  });
}
function finish(f) {
  if (f.burst) return;
  f.burst = true;
  flights.delete(f.e.id);
  let at;
  let d;
  try {
    at = f.e.location;
    d = f.e.dimension;
  } catch {
  }
  if (at && d) {
    if (f.kind === GLOB) globBurst(d, at, f.owner);
    if (f.kind === BOLT) boltBurst(d, at, f.owner);
  }
  try {
    f.e.remove();
  } catch {
  }
}
function nearestPlayer(d, at, r) {
  try {
    return d.getPlayers({ location: at, maxDistance: r, closest: 1, excludeGameModes: ["Creative", "Spectator"] })[0];
  } catch {
    return void 0;
  }
}
function fly(f) {
  const e = f.e;
  if (!valid(e)) {
    flights.delete(f.e.id);
    return;
  }
  f.age++;
  const d = e.dimension, l = e.location;
  switch (f.kind) {
    case QUILL: {
      if (f.age > 100) return finish(f);
      if (f.age <= 10 && valid(f.target)) {
        const v = velocity(e), sp = Math.max(0.6, len(v));
        const want = norm({ x: eye(f.target).x - l.x, y: eye(f.target).y - 0.2 - l.y, z: eye(f.target).z - l.z });
        const cur = norm(v);
        setVelocity(e, { x: (cur.x + (want.x - cur.x) * 0.3) * sp, y: (cur.y + (want.y - cur.y) * 0.3) * sp, z: (cur.z + (want.z - cur.z) * 0.3) * sp });
      }
      if (f.age % 2 === 0) particle(d, "minecraft:critical_hit_emitter", l);
      break;
    }
    case BOLT: {
      if (f.age > 90) return finish(f);
      if (f.age > 6 && valid(f.target)) {
        const v = velocity(e), sp = Math.max(0.3, len(v));
        const tl = f.target.location;
        const want = norm({ x: tl.x - l.x, y: tl.y + 0.9 - l.y, z: tl.z - l.z });
        const cur = norm(v);
        setVelocity(e, { x: (cur.x + (want.x - cur.x) * 0.12) * sp, y: (cur.y + (want.y - cur.y) * 0.12) * sp, z: (cur.z + (want.z - cur.z) * 0.12) * sp });
      }
      particle(d, f.age % 3 === 0 ? "minecraft:soul_particle" : "minecraft:blue_flame_particle", l);
      break;
    }
    case GLOB: {
      if (f.age >= 60) return finish(f);
      if (f.age % 4 === 0) drip(d, { x: l.x, y: l.y - 0.1, z: l.z }, 15255610);
      break;
    }
    case FEATHER: {
      if (f.age > 400) return finish(f);
      if (f.delay !== void 0 && f.delay > 0) {
        f.delay--;
        setVelocity(e, { x: 0, y: 0, z: 0 });
        if (f.age % 5 === 0) particle(d, "minecraft:sculk_soul_particle", { x: l.x, y: l.y + 0.2, z: l.z });
        if (f.delay === 0) {
          const p = nearestPlayer(d, l, 32);
          if (!p) return finish(f);
          const to = eye(p);
          setVelocity(e, aimed({ x: to.x - l.x, y: to.y - l.y, z: to.z - l.z }, 1.1, 0));
          sound(d, "mob.phantom.swoop", l, 0.6, 1.4);
        }
      } else dust(d, l, 2781048);
      break;
    }
  }
}
function initProjectiles() {
  system13.runInterval(() => {
    for (const f of [...flights.values()]) {
      try {
        fly(f);
      } catch (err) {
        console.warn(`[sift] projectile: ${err}`);
      }
    }
  }, 1);
  world14.afterEvents.projectileHitEntity.subscribe(guard("proj.hitEntity", (ev) => {
    const f = flights.get(ev.projectile.id);
    if (!f) return;
    if (f.kind === GLOB || f.kind === BOLT) finish(f);
    else flights.delete(f.e.id);
  }));
  world14.afterEvents.projectileHitBlock.subscribe(guard("proj.hitBlock", (ev) => {
    const f = flights.get(ev.projectile.id);
    if (!f) return;
    if (f.kind === BOLT) finish(f);
    else if (f.kind === GLOB) f.stuck = true;
    else if (f.kind === QUILL || f.kind === FEATHER) flights.delete(f.e.id);
  }));
  world14.beforeEvents.entityHurt.subscribe((ev) => {
    const pr = ev.damageSource.damagingProjectile;
    if (!pr) return;
    const t = pr.typeId, victim = ev.hurtEntity;
    if (t === QUILL && isSifter(victim)) ev.cancel = true;
    else if ((t === BOLT || t === FEATHER) && isSculker(victim)) ev.cancel = true;
    else if (t === GLOB && isSifter(victim) && ev.damageSource.damagingEntity && isSifter(ev.damageSource.damagingEntity)) ev.cancel = true;
  });
  world14.afterEvents.entitySpawn.subscribe(guard("proj.spawn", (ev) => {
    const e = ev.entity;
    if (e.typeId !== GLOB || scripted.has(e.id) || flights.has(e.id)) return;
    let owner;
    try {
      owner = e.getComponent(EntityComponentTypes8.Projectile)?.owner;
    } catch {
    }
    if (owner instanceof Player13) flights.set(e.id, { e, kind: GLOB, age: 0, owner });
  }));
  system13.runInterval(() => {
    if (scripted.size > 500) scripted.clear();
  }, 1200);
}

// scripts/src/mobs/sculkers.ts
import { system as system14 } from "@minecraft/server";
var d2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2;
function hold(e, ticks) {
  try {
    e.addEffect("slowness", ticks, { amplifier: 255, showParticles: false });
  } catch {
  }
}
function unhold(e) {
  try {
    e.removeEffect("slowness");
  } catch {
  }
}
brain("sift_unbound:sculk_prowler", {
  follow: 24,
  armor: 2,
  huntsSifters: true,
  init: () => ({ lungeCd: 0, trail: 0, slashAt: -1 }),
  spawned: (e) => empowerIfEndure(e),
  hit(e, s, victim) {
    applySoulsick(victim, 80, 0);
    if (s.slashAt < 0) {
      s.slashAt = system14.currentTick + 6;
      s.slashVictim = victim;
    }
  },
  tick(e, s, t) {
    if (s.slashAt >= 0 && t >= s.slashAt) {
      const v = s.slashVictim;
      s.slashAt = -1;
      s.slashVictim = void 0;
      if (alive(v) && d2(v.location, e.location) < 2.6 * 2.6) {
        hurt(v, 5, e);
        applySoulsick(v, 80, 0);
      }
    }
    if (s.trail > 0) {
      s.trail--;
      particle(e.dimension, "minecraft:sculk_soul_particle", { x: e.location.x, y: e.location.y + 0.4, z: e.location.z });
    }
    if (s.lungeCd > 0) {
      s.lungeCd--;
      return;
    }
    const target = targetOf(e);
    if (!target || !onGround2(e) || Math.random() >= 0.1) return;
    const dist = Math.sqrt(d2(target.location, e.location));
    if (dist < 4 || dist > 10 || !canSee(e, target)) return;
    const to = norm({ x: target.location.x - e.location.x, y: 0, z: target.location.z - e.location.z });
    const sp = Math.min(1.6, dist * 0.22);
    launch(e, { x: to.x * sp, y: 0.45, z: to.z * sp });
    sound(e.dimension, "sift_unbound.entity.sculk_prowler.ambient", e.location, 1, 0.7);
    s.trail = 12;
    s.lungeCd = 80;
  }
});
brain("sift_unbound:scavenger", {
  follow: 28,
  armor: 2,
  huntsSifters: true,
  init: () => ({ cast: 0, hand: 1, dashCd: 0, after: 0, flame: 0 }),
  spawned: (e) => empowerIfEndure(e),
  tick(e, s) {
    const target = targetOf(e);
    if (s.flame > 0) {
      s.flame--;
      for (const side of [-1, 1]) {
        const r = e.getRotation().y * Math.PI / 180;
        particle(e.dimension, "minecraft:blue_flame_particle", { x: e.location.x + Math.cos(r) * 0.55 * side, y: e.location.y + 1.25, z: e.location.z + Math.sin(r) * 0.55 * side });
      }
    }
    if (s.cast > 0) {
      s.cast--;
      if ((s.cast === 8 || s.cast === 0) && target) shootBolt(e, s, target);
      if (s.cast === 0) setProp(e, "attack", 0);
    }
    if (s.after > 0) {
      s.after--;
      dustBurst(e.dimension, { x: e.location.x, y: e.location.y + 1.1, z: e.location.z }, 15910475, 3, 0.3, 0.6, 0.3);
    }
    if (s.dashCd > 0) s.dashCd--;
    else if (target && onGround2(e) && d2(target.location, e.location) < 4.5 * 4.5) {
      const away = norm({ x: e.location.x - target.location.x, y: 0, z: e.location.z - target.location.z });
      launch(e, { x: away.x * 1.3, y: 0.35, z: away.z * 1.3 });
      anim(e, "special", 10);
      sound(e.dimension, "sift_unbound.entity.scavenger.dash", e.location, 1, 1);
      s.after = 10;
      s.dashCd = 70;
    }
  }
});
function shootBolt(e, s, target) {
  s.hand = -s.hand;
  const r = (e.getRotation().y + 90) * Math.PI / 180;
  const side = { x: -Math.sin(r) * s.hand, z: Math.cos(r) * s.hand };
  const from = { x: e.location.x + side.x * 0.6, y: e.location.y + 2.2 * 0.65, z: e.location.z + side.z * 0.6 };
  const to = eye(target);
  const aim = { x: to.x + side.x * 4 - from.x, y: to.y + 2 - from.y, z: to.z + side.z * 4 - from.z };
  launchProjectile(e.dimension, BOLT, from, aimed(aim, 0.45, 4), e, { target });
}
function scavengerShoot(e) {
  const s = stateOf(e);
  if (!s || s.cast > 0 || !targetOf(e)) return;
  s.cast = 16;
  s.flame = 20;
  setProp(e, "attack", 1);
  sound(e.dimension, "sift_unbound.entity.scavenger.cast", e.location, 1, 1);
}
var STOMP = 1;
var SUMMON = 2;
var DASH = 3;
var HOVER = 4;
var spares = (v) => /^sift_unbound:(monarch|monarch_echo|sculk_prowler|scavenger)$/.test(v.typeId);
function hurtAround(e, r, dmg) {
  for (const v of nearby(e.dimension, e.location, r + 1.2, (v2) => v2.id !== e.id && !spares(v2))) {
    if (hurt(v, dmg, e)) push(v, e.location, 0.8, 0.3);
  }
}
function feather(e, at) {
  launchProjectile(e.dimension, FEATHER, at, { x: 0, y: 0, z: 0 }, e, { delay: 100 });
}
function monarchBrain(isEcho) {
  return {
    follow: 40,
    armor: isEcho ? 4 : 10,
    huntsSifters: true,
    init: () => ({ action: 0, ticks: 0, stompCd: 40, summonCd: 60, dashCd: 100, hoverCd: 200, summons: [], path: [], echoCd: 0 }),
    spawned: (e) => empowerIfEndure(e),
    hit(e) {
      healBy(e, 6);
      burst(e.dimension, "minecraft:sculk_soul_particle", { x: e.location.x, y: e.location.y + 3.6 * 0.7, z: e.location.z }, 6, 0.4, 0.4, 0.4);
    },
    died(e, s) {
      if (!isEcho && alive(s.echo)) s.echo.remove();
    },
    tick(e, s) {
      s.summons = s.summons.filter(alive);
      const target = targetOf(e);
      if (!isEcho) tendEcho(e, s, target);
      const pitch = isEcho ? 1.3 : 1;
      const begin = (a, animProp, animTicks, snd) => {
        s.action = a;
        s.ticks = 0;
        anim(e, animProp, animTicks);
        if (snd) sound(e.dimension, snd, e.location, 2, pitch);
      };
      const end = (cd) => {
        if (s.action === STOMP) s.stompCd = cd;
        else if (s.action === SUMMON) s.summonCd = cd;
        else if (s.action === DASH) s.dashCd = cd;
        else s.hoverCd = cd;
        s.action = 0;
        unhold(e);
      };
      if (s.action !== 0) {
        s.ticks++;
        const at = e.location;
        switch (s.action) {
          case STOMP:
            hold(e, 2);
            if (s.ticks === 8) {
              hurtAround(e, 2.5, 7);
              burst(e.dimension, "minecraft:critical_hit_emitter", { x: at.x, y: at.y + 1, z: at.z }, 6, 1.5, 0.2, 1.5);
            } else if (s.ticks >= 16) end(50);
            break;
          case SUMMON:
            hold(e, 2);
            if (s.ticks === 15) {
              for (let i = 0; i < 4; i++) {
                const a = i * Math.PI / 2 + Math.random() * 0.5;
                try {
                  const m = e.dimension.spawnEntity(i < 2 ? "sift_unbound:sculk_prowler" : "sift_unbound:scavenger", { x: at.x + Math.cos(a) * 4, y: at.y, z: at.z + Math.sin(a) * 4 });
                  m.setRotation({ x: 0, y: Math.random() * 360 });
                  const ms = stateOf(m);
                  if (ms && target) ms.target = target;
                  burst(e.dimension, "minecraft:sculk_soul_particle", { x: m.location.x, y: m.location.y + 1, z: m.location.z }, 20, 0.4, 0.6, 0.4);
                  s.summons.push(m);
                } catch {
                }
              }
            } else if (s.ticks >= 30) end(400);
            break;
          case DASH:
            if (s.ticks < 10) {
              hold(e, 2);
              if (s.ticks === 1) s.path = [];
              if (target) {
                const dx = target.location.x - at.x, dz = target.location.z - at.z;
                e.setRotation({ x: 0, y: Math.atan2(-dx, dz) * 180 / Math.PI });
              }
            } else if (s.ticks === 10 && target) {
              unhold(e);
              const to = norm({ x: target.location.x - at.x, y: 0, z: target.location.z - at.z });
              launch(e, { x: to.x * 1.7, y: 0.15, z: to.z * 1.7 });
            } else if (s.ticks < 20) {
              hurtAround(e, 0.6, 8);
              if (s.ticks % 2 === 0) s.path.push({ x: at.x, y: at.y + 1.4, z: at.z });
              burst(e.dimension, "minecraft:sculk_soul_particle", { x: at.x, y: at.y + 1, z: at.z }, 3, 0.3, 0.5, 0.3);
            } else {
              for (const p of s.path) feather(e, p);
              s.path = [];
              end(140);
            }
            break;
          default:
            if (s.ticks <= 30) {
              e.setRotation({ x: 0, y: e.getRotation().y + 40 });
              if (target) {
                const to = norm({ x: target.location.x - at.x, y: 0, z: target.location.z - at.z });
                try {
                  const v = e.getVelocity();
                  e.clearVelocity();
                  e.applyImpulse({ x: to.x * 0.35, y: v.y, z: to.z * 0.35 });
                } catch {
                }
              }
              if (s.ticks % 5 === 0) hurtAround(e, 1, 5);
              burst(e.dimension, "minecraft:sculk_soul_particle", { x: at.x, y: at.y + 1.5, z: at.z }, 2, 0.8, 0.3, 0.8);
              if (s.ticks % 15 === 0) anim(e, "extra", 16);
            } else {
              for (let i = 0; i < 8; i++) {
                const a = i * Math.PI / 4;
                feather(e, { x: at.x + Math.cos(a) * 3, y: at.y + 1.6, z: at.z + Math.sin(a) * 3 });
              }
              end(220);
            }
        }
        return;
      }
      s.stompCd--;
      s.summonCd--;
      s.dashCd--;
      s.hoverCd--;
      if (!target) return;
      const dd = d2(target.location, e.location);
      if (!isEcho && s.summonCd <= 0 && s.summons.length === 0) begin(SUMMON, "special", 30, "sift_unbound.entity.monarch.roar");
      else if (s.stompCd <= 0 && dd < 3.5 * 3.5) begin(STOMP, "extra", 16);
      else if (s.dashCd <= 0 && dd > 25 && dd < 256 && canSee(e, target)) begin(DASH, "attack", 20, "sift_unbound.entity.monarch.dash");
      else if (s.hoverCd <= 0 && dd < 100) begin(HOVER, "extra", 16, "sift_unbound.entity.monarch.dash");
    }
  };
}
function tendEcho(e, s, target) {
  if (alive(s.echo)) return;
  if (s.echo || s.echoId) {
    s.echo = void 0;
    s.echoId = void 0;
    s.echoCd = 300;
  }
  if (s.echoCd > 0) {
    s.echoCd--;
    return;
  }
  const h = e.getComponent("minecraft:health");
  if (!target || !h || h.currentValue > h.effectiveMax * 0.75) return;
  try {
    const c = e.dimension.spawnEntity("sift_unbound:monarch_echo", { x: e.location.x + 2, y: e.location.y, z: e.location.z + 2 });
    c.setRotation({ x: 0, y: e.getRotation().y });
    const cs = stateOf(c);
    if (cs) cs.target = target;
    burst(e.dimension, "minecraft:sculk_soul_particle", { x: c.location.x, y: c.location.y + 1.5, z: c.location.z }, 40, 0.5, 1, 0.5);
    sound(e.dimension, "sift_unbound.entity.monarch.echo", c.location, 2, 1);
    s.echo = c;
    s.echoId = c.id;
  } catch {
  }
}
brain("sift_unbound:monarch", monarchBrain(false));
brain("sift_unbound:monarch_echo", monarchBrain(true));
function initSculkers() {
  system14.runInterval(guard("echo.orphans", () => {
    const monarchs = tracked("sift_unbound:monarch");
    for (const c of tracked("sift_unbound:monarch_echo")) {
      const owned = monarchs.some((m) => stateOf(m)?.echoId === c.id);
      if (!owned && !monarchs.some((m) => d2(m.location, c.location) < 48 * 48)) c.remove();
    }
  }), 200);
}

// scripts/src/mobs/shots.ts
import { EntityComponentTypes as EntityComponentTypes9, system as system16, world as world16 } from "@minecraft/server";

// scripts/src/mobs/sifters.ts
import { Player as Player14, system as system15, world as world15 } from "@minecraft/server";
var RAGE = 11820287;
var SIFTER_TYPES = ["seedling", "nester", "pollinator", "sentinel", "sprout", "harmonizer"].map((n) => `sift_unbound:${n}`);
var PROVOKED = "sift_unbound:provoked";
function provoke(culprit) {
  if (!(culprit instanceof Player14)) return;
  try {
    culprit.addTag(PROVOKED);
  } catch {
    return;
  }
  const until = system15.currentTick + 200;
  provokedUntil.set(culprit.id, until);
}
var provokedUntil = /* @__PURE__ */ new Map();
function enrage(e, culprit) {
  if (!alive(e)) return;
  try {
    if (e.getProperty("sift_unbound:enraged")) return;
    const h = e.getComponent("minecraft:health");
    const ratio = h ? h.currentValue / h.effectiveMax : 1;
    e.triggerEvent("sift_unbound:enrage");
    system15.runTimeout(() => {
      try {
        const h2 = e.getComponent("minecraft:health");
        if (h2) h2.setCurrentValue(Math.max(1, h2.effectiveMax * ratio));
      } catch {
      }
    }, 2);
    sound(e.dimension, "sift_unbound.entity.sifter.enrage", e.location, 1.2, 0.8 + Math.random() * 0.3);
    dustBurst(e.dimension, { x: e.location.x, y: e.location.y + 1, z: e.location.z }, RAGE, 16, 0.4, 0.6, 0.4);
    if (culprit) {
      const s = stateOf(e);
      if (s && alive(culprit)) s.target = culprit;
      provoke(culprit);
    }
  } catch {
  }
}
function enrageAround(e, killer) {
  let any = false;
  for (const o of nearby(e.dimension, e.location, 16, (o2) => o2.id !== e.id && isSifter(o2))) {
    if (!o.getProperty("sift_unbound:enraged")) any = true;
    enrage(o, killer);
  }
  if (any) {
    sound(e.dimension, "sift_unbound.entity.sifter.enrage", e.location, 2, 0.6);
    if (killer instanceof Player14) award(killer, "sprout_enrage");
  }
}
function alertBand(e, attacker) {
  if (!attacker || isSifter(attacker)) return;
  for (const o of nearby(e.dimension, e.location, 12, (o2) => o2.id !== e.id && isSifter(o2))) {
    const s = stateOf(o);
    if (s && !targetOf(o)) s.target = attacker;
  }
  provoke(attacker);
}
function hold2(e, ticks) {
  try {
    e.addEffect("slowness", ticks, { amplifier: 255, showParticles: false });
  } catch {
  }
}
function unhold2(e) {
  try {
    e.removeEffect("slowness");
  } catch {
  }
}
var base = {
  spawned(e) {
    empowerIfEndure(e);
  },
  hurt(e, _s, attacker) {
    alertBand(e, attacker);
  }
};
brain("sift_unbound:seedling", {
  ...base,
  follow: 20,
  init: () => ({}),
  beforeHurt(e, _s, ev) {
    if (ev.cause !== "projectile" || Math.random() >= 0.2) return;
    ev.cancel = true;
    system15.run(guard("seedling.catch", () => {
      for (const a of e.dimension.getEntities({ location: e.location, maxDistance: 2.5, type: "minecraft:arrow" })) a.remove();
      sound(e.dimension, "random.eat", e.location, 1, 1.4);
      healBy(e, 2);
      anim(e, "attack", 8);
    }));
  },
  hit(e) {
    anim(e, "attack", 8);
  }
});
brain("sift_unbound:nester", {
  ...base,
  follow: 24,
  init: () => ({}),
  beforeHurt(e, _s, ev) {
    if (ev.cause !== "entityAttack" || !ev.attacker || Math.random() >= 0.25) return;
    let grounded = false;
    try {
      grounded = e.isOnGround;
    } catch {
      return;
    }
    if (!grounded) return;
    ev.cancel = true;
    const from = ev.attacker.location;
    system15.run(guard("nester.dodge", () => {
      const away = norm({ x: e.location.x - from.x, y: 0, z: e.location.z - from.z });
      const side = Math.random() < 0.5 ? 1 : -1;
      launch(e, { x: -away.z * side * 0.7 + away.x * 0.2, y: 0.3, z: away.x * side * 0.7 + away.z * 0.2 });
      sound(e.dimension, "sift_unbound.entity.sifter.dodge", e.location, 1, 1);
    }));
  },
  hit(e) {
    anim(e, "attack", 10);
  }
});
brain("sift_unbound:sentinel", {
  ...base,
  follow: 28,
  init: () => ({ shake: 0, rest: 0 }),
  tick(e, s) {
    if (s.rest > 0) s.rest--;
    if (s.shake <= 0) return;
    s.shake--;
    if (s.shake > 0) return;
    setProp(e, "special", 0);
    const target = targetOf(e);
    if (!target) return;
    const from = { x: e.location.x, y: eye(e).y - 0.1, z: e.location.z };
    const to = eye(target);
    const dir = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z };
    for (const yr of [-0.35, 0, 0.35]) {
      const d = yRot(dir, yr);
      launchProjectile(e.dimension, QUILL, from, aimed({ x: d.x, y: d.y + 0.15 * Math.sqrt(d.x * d.x + d.z * d.z), z: d.z }, 0.9, 2), e, { target });
    }
    sound(e.dimension, "sift_unbound.entity.sentinel.quills", e.location, 1, 1);
    s.rest = 50;
  }
});
function sentinelShoot(e) {
  const s = stateOf(e);
  if (!s || s.shake > 0 || s.rest > 0 || !targetOf(e)) return;
  s.shake = 16;
  setProp(e, "special", 1);
  sound(e.dimension, "sift_unbound.entity.sentinel.shake", e.location, 1, 1);
  hold2(e, 16);
}
brain("sift_unbound:pollinator", {
  ...base,
  follow: 24,
  init: () => ({ puff: 0, tongue: 0 }),
  tick(e, s) {
    if (s.tongue > 0) s.tongue--;
    const target = targetOf(e);
    if (s.puff > 0) {
      s.puff--;
      if (s.puff === 0) {
        setProp(e, "special", 0);
        if (target) {
          const from = { x: e.location.x, y: e.location.y + 0.6, z: e.location.z };
          const to = target.location;
          const dx = to.x - from.x, dz = to.z - from.z;
          const dy = to.y + 0.5 - from.y + Math.sqrt(dx * dx + dz * dz) * 0.2;
          launchProjectile(e.dimension, GLOB, from, aimed({ x: dx, y: dy, z: dz }, 0.85, 5), e);
          sound(e.dimension, "mob.llama.spit", e.location, 1, 0.7);
        }
      }
      return;
    }
    if (s.tongue === 0 && target && (e.location.x - target.location.x) ** 2 + (e.location.y - target.location.y) ** 2 + (e.location.z - target.location.z) ** 2 < 3.2 * 3.2 && canSee(e, target)) {
      hurt(target, 3, e);
      push(target, e.location, 0.6, 0.2);
      sound(e.dimension, "mob.frog.tongue", e.location, 1, 0.8);
      anim(e, "attack", 8);
      s.tongue = 30;
    }
  }
});
function pollinatorShoot(e) {
  const s = stateOf(e);
  if (!s || s.puff > 0 || !targetOf(e)) return;
  s.puff = 14;
  setProp(e, "special", 1);
  sound(e.dimension, "sift_unbound.entity.pollinator.puff", e.location, 1, 1);
}
function pickAlly(e) {
  const cands = nearby(e.dimension, e.location, 10, (o) => o.id !== e.id && isSifter(o) && o.typeId !== "sift_unbound:sprout" && canSee(e, o));
  const d22 = (o) => (o.location.x - e.location.x) ** 2 + (o.location.y - e.location.y) ** 2 + (o.location.z - e.location.z) ** 2;
  cands.sort((a, b) => {
    const pa = a.typeId === "sift_unbound:pollinator" ? 0 : 1, pb = b.typeId === "sift_unbound:pollinator" ? 0 : 1;
    return pa - pb || d22(a) - d22(b);
  });
  return cands[0];
}
function endLink(e, s) {
  s.phase = 0;
  s.ally = void 0;
  s.cooldown = 100 + Math.floor(Math.random() * 60);
  setProp(e, "special", 0);
  setProp(e, "extra", 0);
  setProp(e, "flag", false);
}
brain("sift_unbound:sprout", {
  ...base,
  follow: 24,
  init: () => ({ cooldown: 40, phase: 0, ticks: 0, startedAt: 0 }),
  tick(e, s, t) {
    if (s.phase === 0) {
      if (s.cooldown > 0) {
        s.cooldown--;
        return;
      }
      if (t % 10 !== 0 || !targetOf(e)) return;
      const ally2 = pickAlly(e);
      if (!ally2) return;
      s.ally = ally2;
      s.phase = 1;
      s.ticks = 0;
      s.startedAt = t;
      setProp(e, "special", 1);
      setProp(e, "flag", true);
      return;
    }
    const ally = s.ally;
    const st = stateOf(e);
    if (!alive(ally) || st.lastHurtAt > s.startedAt || (ally.location.x - e.location.x) ** 2 + (ally.location.z - e.location.z) ** 2 > 14 * 14) {
      endLink(e, s);
      return;
    }
    s.ticks++;
    const top = { x: e.location.x, y: e.location.y + 1.4, z: e.location.z };
    if (s.phase === 1) {
      if (s.ticks % 3 === 0) particle(e.dimension, "minecraft:glow_particle", { x: top.x + (Math.random() - 0.5), y: top.y + Math.random() * 0.5, z: top.z + (Math.random() - 0.5) });
      if (s.ticks >= 30) {
        s.phase = 2;
        s.ticks = 0;
        setProp(e, "special", 0);
        setProp(e, "extra", 1);
        sound(e.dimension, "sift_unbound.entity.sprout.link", e.location, 1, 1);
      }
      return;
    }
    if (s.ticks % 10 === 0) {
      for (const [fx, amp] of [["regeneration", 2], ["speed", 0], ["strength", 0], ["resistance", 0]]) {
        try {
          ally.addEffect(fx, 30, { amplifier: amp, showParticles: false });
        } catch {
        }
      }
      dustBurst(ally.dimension, { x: ally.location.x, y: ally.location.y + 1, z: ally.location.z }, 16769354, 6, 0.3, 0.5, 0.3);
    }
    if (s.ticks % 2 === 0) beam(e.dimension, top, { x: ally.location.x, y: ally.location.y + 0.9, z: ally.location.z }, 4647122, 0.6);
    if (s.ticks >= 160) endLink(e, s);
  },
  hit(e) {
    anim(e, "attack", 10);
  },
  died(e, _s, killer) {
    enrageAround(e, killer);
  }
});
var SUMMONS = [["sentinel", 7], ["nester", 14], ["seedling", 18], ["pollinator", 20]];
brain("sift_unbound:harmonizer", {
  ...base,
  follow: 32,
  armor: 6,
  init: () => ({ roarCd: 20, vortexCd: 160, action: 0, ticks: 0, summons: [] }),
  tick(e, s, t) {
    s.summons = s.summons.filter(alive);
    const d = e.dimension, at = e.location;
    if (t % 10 === 0) for (const m of s.summons) for (const fx of ["regeneration", "strength", "speed"]) m.addEffect(fx, 30, { showParticles: false });
    if (t % 4 === 0) for (const m of s.summons) beam(d, { x: at.x, y: at.y + 3.6 * 0.7, z: at.z }, { x: m.location.x, y: m.location.y + 1, z: m.location.z }, 12614911, 0.67);
    if (s.action !== 0) {
      s.ticks++;
      if (s.action === 1) roar(e, s);
      else vortex(e, s);
      return;
    }
    s.roarCd--;
    s.vortexCd--;
    const target = targetOf(e);
    if (!target) return;
    if (s.roarCd <= 0 && s.summons.length < 4) {
      s.action = 1;
      s.ticks = 0;
      hold2(e, 40);
      anim(e, "special", 40);
      sound(d, "sift_unbound.entity.harmonizer.roar", at, 3, 1);
    } else if (s.vortexCd <= 0 && (target.location.x - at.x) ** 2 + (target.location.y - at.y) ** 2 + (target.location.z - at.z) ** 2 < 64) {
      s.action = 2;
      s.ticks = 0;
      hold2(e, 70);
      setProp(e, "extra", 1);
      sound(d, "portal.trigger", at, 2, 0.6);
    }
  },
  hit(e) {
    anim(e, "attack", 12);
  },
  died(e, s, killer) {
    enrageAround(e, killer);
    void s;
  }
});
function roar(e, s) {
  const d = e.dimension, at = e.location;
  if (s.ticks === 20) {
    for (const v of nearby(d, at, 8, (v2) => !isSifter(v2))) {
      hurt(v, 5, e);
      push(v, at, 1.2, 0.4);
    }
    burst(d, "minecraft:large_explosion", { x: at.x, y: at.y + 1, z: at.z }, 6, 2.5, 0.5, 2.5);
    ring(d, { x: at.x, y: at.y + 0.3, z: at.z }, 4, 48, RAGE);
    const n = 3 + Math.floor(Math.random() * 2);
    const target = targetOf(e);
    for (let i = 0; i < n && s.summons.length < 6; i++) {
      const roll = Math.floor(Math.random() * 20);
      const type = SUMMONS.find(([, w]) => roll < w)[0];
      const a = Math.random() * Math.PI * 2;
      try {
        const m = d.spawnEntity(`sift_unbound:${type}`, { x: at.x + Math.cos(a) * 3.5, y: at.y, z: at.z + Math.sin(a) * 3.5 });
        m.setRotation({ x: 0, y: Math.random() * 360 });
        const ms = stateOf(m);
        if (ms && target) ms.target = target;
        burst(d, "minecraft:glow_particle", { x: m.location.x, y: m.location.y + 1, z: m.location.z }, 12, 0.3, 0.5, 0.3);
        s.summons.push(m);
      } catch {
      }
    }
    if (target) provoke(target);
  }
  if (s.ticks >= 40) {
    s.action = 0;
    s.roarCd = 400 + Math.floor(Math.random() * 100);
    unhold2(e);
  }
}
function vortex(e, s) {
  const d = e.dimension, c = e.location;
  if (s.ticks < 60) {
    for (let i = 0; i < 3; i++) {
      const a = s.ticks * 0.35 + i * 2.1, r = 3 - s.ticks % 20 * 0.12;
      particle(d, "minecraft:portal_reverse_particle", { x: c.x + Math.cos(a) * r, y: c.y + 0.4, z: c.z + Math.sin(a) * r });
    }
    for (let i = 0; i < 3; i++) dust(d, { x: c.x + (Math.random() - 0.5) * 0.6, y: c.y + 0.5 + (Math.random() - 0.5) * 0.6, z: c.z + (Math.random() - 0.5) * 0.6 }, 12614911, true);
    if (s.ticks % 2 === 0) {
      for (const v of nearby(d, c, 10, (v2) => !isSifter(v2) && onGround2(v2))) {
        const pull = norm({ x: c.x - v.location.x, y: 0, z: c.z - v.location.z });
        try {
          if (v instanceof Player14) v.applyKnockback({ x: pull.x * 0.24, z: pull.z * 0.24 }, 0);
          else v.applyImpulse({ x: pull.x * 0.24, y: 0, z: pull.z * 0.24 });
        } catch {
        }
      }
    }
  } else if (s.ticks === 60) {
    for (const v of nearby(d, c, 4.5, (v2) => !isSifter(v2))) hurt(v, 9, e);
    particle(d, "minecraft:huge_explosion_emitter", { x: c.x, y: c.y + 0.5, z: c.z });
    sound(d, "random.explode", c, 1.2, 0.8);
    setProp(e, "extra", 0);
  } else if (s.ticks >= 70) {
    s.action = 0;
    s.vortexCd = 280 + Math.floor(Math.random() * 100);
    unhold2(e);
  }
}
function initSifters() {
  system15.runInterval(guard("provoked", () => {
    const t = system15.currentTick;
    for (const [id2, until] of provokedUntil) {
      if (until > t) continue;
      provokedUntil.delete(id2);
      const p = world15.getEntity(id2);
      if (valid(p)) p.removeTag(PROVOKED);
    }
  }), 20);
  for (const p of world15.getAllPlayers()) p.removeTag(PROVOKED);
}

// scripts/src/mobs/shots.ts
var SHOOTERS = {
  [QUILL]: { owner: "sift_unbound:sentinel", shoot: sentinelShoot },
  [GLOB]: { owner: "sift_unbound:pollinator", shoot: pollinatorShoot },
  [BOLT]: { owner: "sift_unbound:scavenger", shoot: scavengerShoot }
};
function initShots() {
  world16.afterEvents.entitySpawn.subscribe(guard("shots.spawn", (ev) => {
    const pr = ev.entity;
    const how = SHOOTERS[pr.typeId];
    if (!how || scripted.has(pr.id)) return;
    let owner;
    try {
      owner = pr.getComponent(EntityComponentTypes9.Projectile)?.owner;
    } catch {
      return;
    }
    if (!owner || owner.typeId !== how.owner) return;
    try {
      pr.remove();
    } catch {
    }
    const mob = owner;
    system16.run(() => {
      if (!alive(mob)) return;
      const s = stateOf(mob);
      if (s && !alive(s.target)) {
        let best, bd = Infinity;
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

// scripts/src/world/spawning.ts
import { Difficulty, system as system17, world as world17 } from "@minecraft/server";
var E = (type, min, max, weight) => ({ type: `sift_unbound:${type}`, min, max, weight });
var TABLES = {
  husklands: {
    creature: [E("blub", 1, 3, 6)],
    monster: [E("sculk_prowler", 1, 3, 120), E("scavenger", 1, 2, 60), E("seedling", 1, 2, 10)],
    ambient: [E("soul_wisp", 1, 3, 10)]
  },
  lullaby_hills: {
    creature: [E("blub", 2, 4, 10), E("nuzzle", 2, 4, 8), E("echo_golem", 1, 1, 2)],
    monster: [E("sculk_prowler", 1, 2, 100), E("seedling", 2, 4, 30), E("nester", 1, 2, 15), E("pollinator", 1, 2, 15), E("sentinel", 1, 2, 20), E("sprout", 1, 1, 10), E("harmonizer", 1, 1, 1)],
    ambient: [E("soul_wisp", 1, 3, 10)]
  },
  pallid_grove: {
    creature: [E("blub", 2, 5, 12)],
    monster: [E("sculk_prowler", 1, 2, 100), E("seedling", 2, 3, 20), E("sentinel", 1, 2, 15), E("sprout", 1, 1, 8)],
    ambient: [E("soul_wisp", 1, 3, 16)]
  },
  sift_meadows: {
    creature: [E("blub", 2, 4, 10), E("nuzzle", 2, 4, 8), E("slabber", 1, 2, 5), E("echo_golem", 1, 1, 2)],
    monster: [E("sculk_prowler", 1, 2, 100), E("seedling", 2, 4, 40), E("nester", 1, 2, 25), E("pollinator", 1, 2, 20), E("sentinel", 1, 2, 25), E("sprout", 1, 1, 12), E("harmonizer", 1, 1, 1)],
    ambient: [E("soul_wisp", 1, 3, 10)]
  },
  sifter_canyons: {
    creature: [E("blub", 2, 4, 10), E("nuzzle", 2, 4, 8)],
    monster: [E("seedling", 2, 4, 45), E("nester", 1, 3, 30), E("pollinator", 1, 2, 20), E("sentinel", 1, 2, 30), E("sprout", 1, 1, 15), E("harmonizer", 1, 1, 2)],
    ambient: [E("soul_wisp", 1, 3, 10)]
  },
  soul_wetlands: {
    creature: [E("blub", 3, 6, 14), E("slabber", 1, 2, 5)],
    monster: [E("sculk_prowler", 1, 1, 60), E("pollinator", 1, 2, 20), E("sprout", 1, 1, 8)],
    ambient: [E("soul_wisp", 2, 4, 30)]
  }
};
var NEST_MONSTERS = [E("sculk_prowler", 1, 2, 10), E("scavenger", 1, 1, 6)];
var CAP = { monster: 30, creature: 10, ambient: 8 };
var CAP_RANGE = 72;
var ATTEMPTS = { monster: 4, creature: 3, ambient: 2 };
var SIFT_GROUND2 = /* @__PURE__ */ new Set(["sift_unbound:sift_grass_block", "sift_unbound:sift_soil", "sift_unbound:sift_sculk", "sift_unbound:dark_sift_sculk", "sift_unbound:sift_sand"]);
var ICHOR4 = "sift_unbound:soul_water";
var SCULKERS = /* @__PURE__ */ new Set(["sift_unbound:sculk_prowler", "sift_unbound:scavenger"]);
var FAMILY = { monster: "monster", creature: "animal", ambient: "ambient" };
function pick(list, r) {
  let total = 0;
  for (const e of list) total += e.weight;
  let n = Math.floor(r() * total);
  for (const e of list) if ((n -= e.weight) < 0) return e;
  return void 0;
}
function countAround(d, at, cat) {
  try {
    let n = d.getEntities({ location: at, maxDistance: CAP_RANGE, families: [FAMILY[cat]] }).length;
    if (cat === "creature") n += d.getEntities({ location: at, maxDistance: CAP_RANGE, type: "sift_unbound:echo_golem" }).length;
    return n;
  } catch {
    return 99;
  }
}
function typeAt2(d, p) {
  try {
    return d.getBlock(p)?.typeId;
  } catch {
    return void 0;
  }
}
var open = (t) => t === "minecraft:air" || t?.startsWith("sift_unbound:short_") || t === "sift_unbound:tall_sift_grass" || t === "sift_unbound:teal_sprouts";
function canSpawn(d, type, p, cat) {
  const feet = typeAt2(d, p), head = typeAt2(d, { x: p.x, y: p.y + 1, z: p.z }), floor = typeAt2(d, { x: p.x, y: p.y - 1, z: p.z });
  if (cat === "ambient") return feet === "minecraft:air" || floor === ICHOR4;
  if (type === "sift_unbound:blub" && (feet === ICHOR4 || floor === ICHOR4 && feet === "minecraft:air")) return true;
  if (!open(feet) || !(open(head) || head === void 0)) return false;
  if (!floor || open(floor) || floor === ICHOR4 || floor.includes("leaves") || floor === "minecraft:bedrock" || floor === "minecraft:barrier") return false;
  const siftGround = SIFT_GROUND2.has(floor);
  if (!siftGround && !SCULKERS.has(type)) return false;
  let light = 15, sky = 15;
  try {
    light = d.getLightLevel(p);
    sky = d.getSkyLightLevel(p);
  } catch {
  }
  if (type === "sift_unbound:nuzzle") return light > 6;
  if (SCULKERS.has(type)) {
    const blockLight = Math.max(0, light - sky);
    return siftGround && light < 4 || blockLight === 0 && light <= randInt(8);
  }
  return true;
}
function spawnGroup(d, entry, at, cat, r) {
  const n = entry.min + Math.floor(r() * (entry.max - entry.min + 1));
  let made = 0;
  for (let i = 0; i < n * 3 && made < n; i++) {
    const p = i === 0 ? at : { x: at.x + Math.floor(r() * 7) - 3, y: at.y, z: at.z + Math.floor(r() * 7) - 3 };
    const q = settle(d, p, cat);
    if (!q || !canSpawn(d, entry.type, q, cat)) continue;
    try {
      const e = d.spawnEntity(entry.type, { x: q.x + 0.5, y: q.y + (cat === "ambient" ? 1.5 : 0), z: q.z + 0.5 }, { initialRotation: r() * 360 });
      if (cat === "creature") e.addTag("sift_unbound:natural");
      made++;
    } catch {
    }
  }
  return made;
}
function settle(d, p, cat) {
  let y = p.y;
  for (let i = 0; i < 6; i++) {
    const t = typeAt2(d, { x: p.x, y, z: p.z });
    if (t === void 0) return void 0;
    if (!open(t) && t !== ICHOR4) y++;
    else break;
  }
  for (let i = 0; i < 12; i++) {
    const below2 = typeAt2(d, { x: p.x, y: y - 1, z: p.z });
    if (below2 === void 0) return void 0;
    if (open(below2) && cat !== "ambient") y--;
    else break;
  }
  return { x: p.x, y, z: p.z };
}
function spawnSpot(d, p, cat) {
  const a = Math.random() * Math.PI * 2, r = 24 + Math.random() * 28;
  const x = Math.floor(p.location.x + Math.cos(a) * r), z = Math.floor(p.location.z + Math.sin(a) * r);
  let top;
  try {
    if (!d.isChunkLoaded({ x, y: 0, z })) return void 0;
    top = d.getTopmostBlock({ x, z })?.location.y;
  } catch {
    return void 0;
  }
  if (top === void 0) return void 0;
  if (cat === "monster" && Math.random() < 0.5) {
    const y = -60 + Math.floor(Math.random() * (top + 60));
    const q = settle(d, { x, y, z }, cat);
    if (q && q.y < top) return q;
  }
  if (cat === "ambient") return { x, y: Math.max(top, SEA_LEVEL - 1) + 1 + Math.floor(Math.random() * 6), z };
  return settle(d, { x, y: top + 1, z }, cat);
}
function tableFor(at) {
  return TABLES[BIOME_IDS[biomeAt(at)]];
}
function cycle(cat) {
  const d = sift();
  const players2 = d.getPlayers();
  if (!players2.length) return;
  if (!world17.gameRules.doMobSpawning) return;
  if (cat === "monster" && world17.getDifficulty() === Difficulty.Peaceful) return;
  for (const p of players2) for (let attempt = 0; attempt < ATTEMPTS[cat]; attempt++) {
    if (countAround(d, p.location, cat) >= CAP[cat]) break;
    const at = spawnSpot(d, p, cat);
    if (!at) continue;
    if (players2.some((o) => (o.location.x - at.x) ** 2 + (o.location.z - at.z) ** 2 < 24 * 24)) continue;
    const nest = cat === "monster" ? nestAt(at) : void 0;
    const list = nest ? NEST_MONSTERS : tableFor(at)?.[cat];
    if (!list) continue;
    const entry = pick(list, Math.random);
    if (entry) spawnGroup(d, entry, at, cat, Math.random);
  }
}
function populate(d, cx, cz, r) {
  const rnd = () => r.next();
  if (rnd() >= 0.1) return;
  const x = cx * 16 + Math.floor(rnd() * 16), z = cz * 16 + Math.floor(rnd() * 16);
  let top;
  try {
    top = d.getTopmostBlock({ x, z })?.location.y;
  } catch {
    return;
  }
  if (top === void 0) return;
  const at = { x, y: top + 1, z };
  const entry = pick(tableFor(at)?.creature ?? [], rnd);
  if (entry) spawnGroup(d, entry, at, "creature", rnd);
}
function initSpawning() {
  genHooks.populate = (d, cx, cz, r) => {
    try {
      populate(d, cx, cz, r);
    } catch (err) {
      console.warn(`[sift] populate: ${err}`);
    }
  };
  genHooks.spring = (d, p) => ichorChanged(d, p);
  system17.runInterval(guard("spawn.monster", () => cycle("monster")), 20);
  system17.runInterval(guard("spawn.creature", () => cycle("creature")), 400);
  system17.runInterval(guard("spawn.ambient", () => cycle("ambient")), 80);
}

// scripts/src/main.ts
system18.beforeEvents.startup.subscribe((e) => {
  e.dimensionRegistry.registerCustomDimension(SIFT_ID);
  registerItemComponents(e.itemComponentRegistry);
  registerBlockComponents(e.blockComponentRegistry);
  registerCommands(e);
});
var systems = [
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
  ["debug", initDebug]
];
world18.afterEvents.worldLoad.subscribe(() => {
  for (const [name, init] of systems) {
    try {
      init();
    } catch (err) {
      console.error(`[sift] failed to start ${name}: ${err}
${err?.stack ?? ""}`);
    }
  }
  console.warn("[sift] The Sift Unbound is running");
});
