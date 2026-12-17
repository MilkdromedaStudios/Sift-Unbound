# The Sift Unbound for Bedrock

The Bedrock add-on edition of [The Sift Unbound](../README.md): a behaviour pack and a resource pack for **Minecraft Bedrock
1.26.30 or later** (tested on Bedrock Dedicated Server 1.26.71). It adds the Sift as its own dimension, opens it through
the Warden Portal, and carries over the Java mod's features.

## Install

1. Build it (see below) or take `SiftUnbound.mcaddon` from a release, and open the file: Minecraft imports both packs.
2. Create or edit a world and turn on both **The Sift Unbound** packs. The behaviour pack lists the resource pack as a
   dependency. No experimental toggles are needed: the add-on uses only stable Script API modules
   (`@minecraft/server` 2.9.0 and `@minecraft/server-ui` 2.2.0).
3. Optional: also add the resource pack as a **global resource pack** to get the Sift title-screen panorama and the
   Sift splash texts.

On a dedicated server, copy `packs/SiftUnbound_BP` into `development_behavior_packs` (or `behavior_packs`) and
`packs/SiftUnbound_RP` into the resource-pack folder, then list both in the world's `world_behavior_packs.json` and
`world_resource_packs.json`.

## How to get to the Sift

As in Java:

1. Find an ancient city and collect **echo shards**.
2. Craft the **Echo Tuner**. Put 3 echo shards top, left and right, an **amethyst shard** in the centre, and a
   **note block** bottom-middle.
3. Wake the reinforced-deepslate frame. There are three ways:
   - use the tuner on the frame;
   - play F♯ A C♯ B A E C♯ F♯ (clicks 12, 15, 19, 17, 15, 10, 7, 12) on eight **note blocks** near the frame;
   - hand an **echo shard** to an **Echo Golem** standing near it.

   Sneak-use the tuner to hear the melody.
4. Stand in the portal for 4 seconds. On arrival a **Singer's Portal** is built for you, with the Singer and two echo
   golems. The way back works the same way.

Any reinforced-deepslate frame works, from 2×3 up to 23×23 inside. Breaking the frame collapses the portal.

## What is in it

| Java feature | Bedrock add-on |
|---|---|
| The Sift dimension: 6 biomes, monoliths, sculk formations, humbler husks, lakes, springs, caves, ichor seas | A custom dimension (`sift_unbound:the_sift`) that the script generates around players, from the same noise and feature code. It is generated in jobs spread over ticks, and markers make it survive restarts. |
| Sculker nest with the Monarch | Generated in its own regions, with the Monarch, sculker spawn overrides and the `sculker_nest` advancement. |
| Warden Portal: tuner, note-block melody, golem wake, portal linking, collapse | All three ways to wake a portal, a portal registry that links pairs within 64 blocks, the Singer's Portal on arrival, travel for mobs and items, and cascading collapse. |
| Ichor (soul water) | A scripted fluid: sources, flowing levels, falling, spreading to slopes and springs. It works with buckets and the Bucket of Blub, gives Soulsick to non-Sift creatures, and Sift mobs float in it. |
| Soulsick | A scripted effect: 1 damage and 1 XP drained per pulse, with a countdown on the action bar. Milk and death clear it. |
| Tides: Flow, Endure and Thrive | Tide announcements. Endure stops natural regeneration and empowers newly spawned monsters; Thrive heals faster. Tide-coloured fog, the Sift's ambient loop, additions, mood and music, plus ash and biome particles. |
| 15 mobs and 4 projectiles | Every mob's Java goals run in script ("brains") on top of the JSON AI. That includes sentinel quill volleys, pollinator globs and tongue, life-linking sprouts, the Harmonizer's roar and vortex, prowler and scavenger attacks, and the Monarch's stomp, summon, dash, hover and Echo. Sifter bands, enraging, armour values, blub variants, bathing and jelly, nuzzle grazing and shearing, slabber sleep, echo golem charge, and Singer songs and golems are all scripted too. |
| Natural spawning from the biome tables | Bedrock spawn rules can't see the Sift's biomes, so a script spawn cycle uses the Java tables, caps, light rules and nest overrides. New chunks also get their first creatures. |
| 43 blocks, 27 items, 68 recipes, loot tables, 12 armour pieces | Generated from the Java data by `tools/gen`. Grass spread, bone meal, saplings into pallid trees, leaf decay, falling sand, ore drops with silk touch and fortune, slabs, doors, gates, trapdoors, buttons and pressure plates are all scripted. |
| 26 advancements | A **Sift Journal**: `/sift_unbound:sift journal` opens a form that lists each advancement, its description and your progress. A title and a chat message announce each one as it is earned. |
| `/sift credits`, `/sift tide` | `/sift_unbound:sift credits`, `tide` or `journal`. |
| Title screen panorama, splash texts | Included in the resource pack. Use it as a global resource pack to see them. |
| Sifter's Originals shader pack | Not ported: it is an Iris shader pack for Java. |

### Bedrock differences worth knowing

- Bedrock doesn't let scripts read a note block's pitch, so the add-on tracks it. A note block you place starts at F♯,
  and each use shows the note on the action bar. A note block the add-on hasn't seen yet is retuned to F♯ the first
  time you use it.
- Bedrock's sky can't be recoloured per dimension, so each tide's colour comes through fog instead.
- Bedrock has no advancement screen for add-ons, so the journal replaces it.

## Building from source

Needs Node 20+ and Python 3.

```bash
npm install
```

```bash
npm run all       # gen (packs from the Java sources) + typecheck + build (bundles scripts) + pack (dist/SiftUnbound.mcaddon)
```

Layout:

| Path | What it is |
|---|---|
| `scripts/src` | The TypeScript scripts, bundled by esbuild into `packs/SiftUnbound_BP/scripts/main.js`. |
| `scripts/src/world` | Terrain noise, features, the sculker nest, the generation queue, spawning. |
| `scripts/src/portal` | Portal shapes and registry, travel, the note-block machine. |
| `scripts/src/mobs` | The mob framework (`core.ts`) and the brains for sifters, sculkers and creatures, projectiles, and ranged shots. |
| `tools/gen` | Python generators for blocks, items, entities, recipes, loot, client assets, particles, fogs and lang. They read `../src/main/resources`. |
| `tools/modeldump` | Extracts the Java entity models for the Bedrock geometry. |
| `tools/sim` | Samples the Sift's biome and height noise in Node, for tuning terrain without a server. |
| `tests` | The simulated-player test pack (see below). |

Operator debugging through `/scriptevent`:

| Event | What it does |
|---|---|
| `sift_unbound:gen <x> <z> <r>` | Generates (2r+1)² Sift chunks now. |
| `sift_unbound:map <x> <z> <size>` | Logs a height map and a vertical slice. |
| `sift_unbound:biomes <x> <z> <n> <step>` | Logs biome and height samples. |
| `sift_unbound:use block <x> <y> <z>` | The nearest player uses that note block. |
| `sift_unbound:use entity <type>` | The nearest player uses their held item on the nearest mob of that type. |
| `sift_unbound:status` | Logs each player's Soulsick time and journal progress. |

## Testing

`tests/SiftTest_BP` drives a simulated player on a dedicated server. It needs the Beta APIs experiment, which you
switch on in the test world with:

```bash
python3 tests/enable_beta_apis.py <world>/level.dat
```

Install it next to the add-on, start the server, and run `scriptevent sifttest:all`. Each check is logged as a
`[test] PASS` or `[test] FAIL` line. The checks are:

- lighting a frame with the tuner, travel both ways, the Singer's Portal, and collapse;
- the note-block melody and the golem wake;
- scooping, pouring and flowing ichor, the Bucket of Blub, and Soulsick;
- sentinel, pollinator, scavenger and Monarch attacks.

`scriptevent sifttest:spawning` watches natural spawning for a minute.

## Credits & legal

As for the Java mod: the Sift, the blub, sculk, the ancient city and Minecraft are © Mojang Studios / Microsoft. This
add-on is not affiliated with or endorsed by them, and contains no Mojang assets. See [CREDITS.md](../CREDITS.md) and
[LICENSE](../LICENSE).
