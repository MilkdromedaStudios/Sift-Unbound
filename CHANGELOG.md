# Changelog

All notable changes to The Sift Unbound. Versions follow `MAJOR.MINOR.PATCH`; the release workflow reads the section for each version.

## [Unreleased]

## [0.8.0] - 2026-12-04

### Added
- Sifter's Originals: ambient occlusion — soft contact shadows where blocks meet, under overhangs and around mobs, with a fixed pattern so there is no speckle (Ambient Occlusion and Occlusion Strength, off on the Potato and Low profiles).
- Sifter's Originals: Night Eye — in very dim light colours fade and shift towards blue, like your eyes at night.

### Changed
- Sifter's Originals: the End's black hole is much bigger by default (size 0.2, now up to 0.32), and its disc is colour-shifted by its spin, bluer and brighter on the side turning towards you.
- Sifter's Originals: clouds are lit from the sun's or moon's real direction and their edges glow when you look towards the light through them.
- Sifter's Originals: sunrises and sunsets glow orange along the horizon, strongest around the sun.

## [0.7.0] - 2026-12-03

### Added
- **Sifter's Originals: more realistic, still vanilla, and faster.**
  - **Auto exposure**: your eyes adjust. Caves and interiors open up a little, and bright days settle.
  - **Wet surfaces**: in rain, ground open to the sky darkens and gathers shallow puddles that mirror the sky.
  - **Height fog**: haze pools in valleys and thins towards hills and sky.

### Changed
- **Sifter's Originals runs faster**:
  - Shadows use hardware filtering. The default softness takes 4 lookups instead of 9, and looks smoother.
  - No shadow lookups where sky light doesn't reach (caves, interiors).
  - Shadow casters beyond the shadow distance are no longer drawn.
  - The End's sky is drawn once instead of twice.
  - Reflections are only traced where they will show.
  - God rays and default reflection quality use fewer samples.
- More natural default colour grading (Vibrance 1.25, Contrast 1.1); the old values are still in the options.

## [0.6.0] - 2026-12-03

### Added
- **Sifter's Originals: realistic underwater, and under-ichor.**
  - Light fades by real distance, colour by colour, into the glow of the water. Ichor is murky violet-teal.
  - The surface above is a bright, rippling window onto the sky that turns into a mirror of the depths past the
    critical angle.
  - Ray-marched light shafts slant down through the water, and caustics ripple over the floor.
  - Specks drift in water, and glowing souls rise through ichor. A faint diving-mask fringe completes it.
  - New options: Realistic Underwater, Underwater Clarity, Light Shafts and Underwater Particles.
- **Being inside ichor now counts as submerged for rendering**, as in water. You get thick fog in the biome's water
  fog colour, and shader packs switch to their underwater look. Gameplay is unchanged: ichor is still not water to
  anything else.

## [0.5.3] - 2026-12-03

### Fixed
- **Sifter's Originals water looks like water again**, closer to vanilla but more real:
  - Reflections no longer pick up the sea floor seen through the water. That is what made the broken, overlapping
    shards.
  - Reflections and god rays no longer speckle the screen with dots.
  - The surface no longer moves up and down, so water blocks can't overlap or pull apart. The ripples are gentler,
    light-only, and calm down in the distance.
  - The vanilla water texture shows through again. Refraction and caustics are subtler, and deep water fades to a
    soft blue instead of near-black.

## [0.5.2] - 2026-12-02

### Fixed
- **Sifter's Originals failed to load with Sodium** (`function "signNotZero" is already defined` in
  `sodium_terrain_solid`): Iris adds its own helper of that name to Sodium's terrain shaders. The pack's own helpers now
  all carry a `sift` prefix so they can't clash.

## [0.5.1] - 2026-12-02

### Changed
- **Sifter's Originals is on Modrinth** as its own shader project
  ([modrinth.com/shader/sifteroriginals](https://modrinth.com/shader/sifteroriginals)). Every release now uploads the
  pack there too, and keeps the project's description in step with the pack's README.

## [0.5.0] - 2026-12-02

### Added
- **Sifter's Originals: the shader pack, overhauled.**
  - **Living water**: water and ichor roll in real waves, with ripples on top. They reflect the land, mobs and sky
    around them, and refract what lies beneath. Shallows are clear and deep water fades to blue (ichor to
    violet-teal). Sunlight ripples across the bottom as caustics.
  - **A purple black hole over the End**: a swirling, tilted accretion disc, a burning photon ring, and stars and nebula
    bent around it. **Violet lightning** forks out of it every few seconds and flashes the End islands purple.
  - **Sift veil**: faint teal-and-pink aurora in the Sift's sky, brightest at the Endure Tide.
  - **God rays** from the sun and moon, sharper glints, and a gentle sway underwater.
  - New **Water** and **Skies** option screens (wave height, reflection quality, black hole size, time between
    strikes, and more), with every profile from Potato to Ultra updated.

### Changed
- The shader pack is now called **Sifter's Originals** (`Sifters-Originals-<version>.zip` on each release).

## [0.4.3] - 2026-11-14

### Changed
- **Ichor is an oil film now, not a tiled texture.** Every block of it is tinted by where it is in the world, so ponds
  drift through teal, blue, violet, pink, gold and green in broad, irregular slicks and no two patches look alike. Its
  texture is a pale, seamless film. With Sift Unbound Shaders the film also slowly swirls.
- **A more vivid Sift**: every block texture has richer colour and a little more contrast, the sky and fog of all three
  tides are deeper (teal Flow, indigo Endure, coral Thrive), grass and leaves are brighter, and glowing motes drift
  through the air of most regions.
- **Sift Unbound Shaders overhaul**: bloom (bright things bleed a soft glow), glowing blocks that shine with their own
  colour (lanterns, glowstone, soul shards, the portal), sky lighting (surfaces facing the sky pick up a hint of its
  colour, undersides get warm bounce), sunlight glowing through leaves, sky reflections on water and ichor, and more
  vibrance and contrast by default. New options: Bloom, Sky Lighting, Glowing Blocks.

## [0.4.2] - 2026-11-13

### Changed
- Replaced all 15 custom creature spawn-egg inventory textures and 8 Sift items with cohesive, higher-detail original 32×32 pixel art. No registry IDs, crafting recipes, or game behavior changed.

## [0.4.1] - 2026-11-12

### Changed
- Fix Sift armor visibility and add equipment regression tests

## [0.4.0] - 2026-11-12

### Added
- Three complete wearable, enchantable and repairable Sift-themed armor sets (Sifter, Humbler and Monarch; 12 pieces), with original inventory pixel-art and armor textures, recipes, item tags, and a wiki guide.

### Corrected
- Research notes no longer present the ancient-city portal, Sift grass names or Soulshale's Sift connection as confirmed for the upcoming vanilla edition.
- Clearly separate Dungeons II-inspired armor designs from unannounced 2027 Minecraft gameplay.

## [0.3.3] - 2026-11-11

### Changed
- The Sift Unbound is now also published on **CurseForge**, alongside GitHub and Modrinth.

## [0.3.2] - 2026-11-11

### Fixed
- **Sift Unbound Shaders** looked almost like vanilla: the light was too even for shadows to show, and the sky and fog were
  the game's own. Sunlight is now much stronger than the shade, shadows are darker (90% by default), the sky is a
  gradient with a glow around the sun, distant land fades into a sky-tinted haze (new **Haze** option), and colours have
  more contrast and vibrance. The Overworld's programs now live in the pack's root folder, so any dimension without its
  own folder is sure to get them, and the Sift Tide Light, Water Shine and Waving Plants options show up in the menu.

## [0.3.1] - 2026-11-11

### Changed
- **Sift Unbound Shaders** now comes with every release: the zip of the Iris shader pack is attached to each GitHub
  release next to the mod jar, with the same version number, and each CI build uploads it as an artifact. Changing
  the pack releases a new version like any change to the mod.

## [0.3.0] - 2026-11-11

The Sift, as it really is: this release brings the mod in line with the Sift that Minecraft Dungeons II shipped
(names, mechanics and creatures from the Minecraft Wiki), still with 100% original textures and sounds.

### Added
- **The note block machine**: as in Dungeons II, eight note blocks in front of the Warden Portal play the Sift's melody
  (F♯ A C♯ B A E C♯ F♯) to wake it, by hand or by redstone. Each correct note sends up a soul. The **Echo Tuner** still
  lights a frame directly, and now hums the melody (and shows its notes) when used while sneaking.
- **Tides change gameplay**: during the **Endure Tide** wounds don't heal on their own in the Sift and its monsters spawn
  stronger; during the **Thrive Tide** wounds heal 50% faster. Players in the Sift are told when the tide turns.
- **Chiseled Soulshale depicts a singer** (as in the 26.4 snapshot), is teal on maps, and turns up in 23% of ancient city
  chests.
- Blubs **bathe in ichor**: they wander to nearby pools for a soak and shed **Blub Jelly** when they climb out, and a
  baby blub drops one when it grows up.
- **The Sift's wildlife**:
  - **Nuzzle**: the sheep-like grazer of Singer's Meadow. Shear its salmon fleece for pink wool; it grows back when the
    nuzzle grazes Sift grass. Bred with Sift grass.
  - **Slabber**: a slow, armoured, turtle-like grazer whose shell is a slab of mossy soulshale. It sleeps through the
    Endure Tide (the night outside the Sift) and looks just like the ground while it does. Bred with Teal Sprouts.
  - **Echo Golem**: the Sift's caretaker, powered by the soul block on its head. It runs down slowly and recharges by
    bathing in ichor. Hand one an Echo Shard near a dormant Warden Portal and it plays the melody and wakes it.
  - **The Singer**: a healthy warden, keeper of the Singer's Portal. It can't be hurt, sings the Sift's melody now and
    then (or when you ask), and creates echo golems.
- **The Singer's Portal**: the first return portal in the Sift is ringed with red sculk and tall grass, with the Singer
  and two echo golems standing by.
- **Soulshale monoliths**: old carved steles on polished plinths, a Chiseled Soulshale singer set into both faces, in
  Singer's Meadow and the Lullaby Hills (rarer elsewhere). Some have toppled and lie broken among rubble and creeping
  sculk.
- **Sculk formations**: mounds of red sculk, darkest at the heart, with curved horn-like spires, common in the Humbler
  Huskland and rarer in the Pallid Grove and Ichor Ponds.
- **The Sifters**, the Sift's own plant-like natives, hostile bands that roam Singer's Meadow and the Lullaby Hills by day
  and night (hurt one and its band joins in):
  - **Seedling**: small and quick; it scurries up, lunges and bites, and now and then catches an arrow and eats it.
  - **Nester**: tall, with a nest on its back; it gallops in on stilt legs, lunges and bites, and sidesteps one blow in four.
  - **Pollinator**: frog-like; it keeps its distance, puffs up its throat and spits pollen globs that burst into sticky,
    slowing yellow goo, and lashes out with its tongue up close.
  - **Sentinel**: bearded and crested; it shakes its head, then looses three homing quills that swing round toward you
    before flying straight, then stands still for a moment.
  - **Sprout**: squid-like, drifting on dangling tendrils and glowing turquoise when roused; its **Life Link** beam makes an
    ally (pollinators first) faster, stronger, tougher and quick to heal until the sprout is hit. With no one to link it
    whips with its tendrils.
  - **Harmonizer** (rare mini-boss with a boss bar): a massive sprout whose roar is a shockwave that calls a band of sifters
    it then strengthens through beams; it slaps with a tentacle and conjures a vortex that drags in anyone on the ground
    (keep jumping) before it slams down.
  - Killing a **Sprout or a Harmonizer enrages** every sifter around it for good: faster, harder-hitting, tougher, with
    glowing purple details, and out for the killer.
- **Scavenger**: the yellowish, cage-bodied sculker of the Humbler Huskland. Its hands ignite and it hurls two soul bolts
  that chase their target and burst into pools of soulsickness; get close and it dashes away backwards in a blur of golden
  afterimages.
- **Sculkers hunt sifters**: stalkers and scavengers attack any sifter they see.
- New drops: **Pollen Globs** (throw them: they stick and burst into slowing goo) and **Sentinel Quills**; spawn eggs for
  all seven; five new guide advancements, from defeating your first sifter to every kind of sifter.
- **The Monarch**, the sculker boss (boss bar). It strides slowly and every melee hit it lands heals it. Up close it
  stomps in a twirl; it roars for two stalkers and two scavengers; its dash strike leaves feathers hanging along its path,
  and its hover loop a ring of eight, that fly at you five seconds later. Once it has lost a quarter of its health its
  spectral **Monarch Echo** joins in (another forms if you kill it first; it fades when the Monarch falls). Drops echo
  shards, soul shards and **Monarch Feathers**.
- **Sculker nests** in the Ravines, under Singer's Meadow, the Humbler Huskland, the Lullaby Hills and the Sifter
  Canyons: a soulshale doorway in the hillside opens on a tunnel down to a dim cavern of dark red sculk, its floor broken
  by ichor pools and sculk spires, where the Monarch waits beside a chest on an obsidian plinth. Stalkers and scavengers
  haunt it. `/locate structure sift_unbound:sculker_nest` finds one.
- **Humbler husks**: the colossal fossil remains of humblers across the Humbler Huskland: rib cages with a spine arching
  over them and a curling tail, great half-buried carapaces broken open in places, and hollow skulls with a jaw of teeth.
- **Sifter Canyons**, a new region of Singer's Meadow cut by deep canyons, with the woven **sifter nests** the sifters live
  in, and sifters everywhere.
- Two more guide advancements: finding a sculker nest, and defeating the Monarch.
- **Guide advancements** that teach each mechanic the first time you meet it: humming and playing the melody, the note
  block machine, chiseled soulshale, ichor and soulsickness, both tides, blub jelly, shearing nuzzles, feeding slabbers,
  the Singer, echo golems (and letting one wake a portal), and visiting every region (26 in all). A new
  `sift_unbound:sift_event` trigger lets datapacks hook the same moments.

### Changed
- **Soul Water is now Ichor**, the Sift's liquid in Dungeons II: thick and slow like lava (it flows 4 blocks instead of 8),
  with bubbles popping on the surface. Existing worlds keep their ichor (the block ID is unchanged).
- Official region names: **Singer's Meadow** (was Sift Meadows), **Ichor Ponds** (was Soul Wetlands) and
  **Humbler Huskland** (was Husklands).
- **Blubs are true to the official ones**: they can't be hurt (only `/kill` and the void get through) or pushed.
- The **Sculk Prowler is now the Stalker**, the official clawed sculker: 30 health, a double claw strike, and a lunge
  from up to 10 blocks away that leaves a trail of souls. Existing worlds keep their stalkers.
- The light-the-portal advancement also counts the note block machine and echo golems.

## [0.2.0] - 2026-11-10

### Added
- **Automatic releases**: every push to `main` that changes the mod (not just docs, tools or tests) is versioned,
  tagged, released on GitHub and uploaded to Modrinth by the new **auto-release** workflow.
- **Modrinth publishing**: releases also upload the jar to [Modrinth](https://modrinth.com/project/w1FbpX4X) (needs
  the `MODRINTH_API_KEY` secret); the manual **modrinth** workflow uploads an existing release.
- **Sift title screen**: the main-menu panorama is a 360° view of the Lullaby Hills at Thrive Tide (shot in game with
  shaders), and the splash texts are Sift ones (*"The Sift!"*, *"Blub!"*, *"Mind the tide!"*…). Both replace Minecraft's
  while the mod is installed.

### Changed
- The repository is now **[MilkdromedaStudios/Sift-Unbound](https://github.com/MilkdromedaStudios/Sift-Unbound)** (was `The-Rift`).
  The mod's homepage, sources, issues and credits links point there.
- Built against **Fabric API 0.166.0+26.3** (still Minecraft Java 26.3 only).
- README and wiki screenshots retaken with shaders (Iris + Complementary Unbound).
- `tools/photoshoot.sh` downloads the Sodium build that Iris asks for, uses Complementary Unbound by default
  (`SHADER=<modrinth slug>` to change it) and forces the OpenGL backend that Iris needs.
- Trailer builder (`tools/make_trailer.py`): a slower, more cinematic teaser. Every shot glides the same way at one
  constant speed, with no zoom-ins or shake, and the end card only credits the music.

## [0.1.0] - 2026-11-09

First public release of **The Sift Unbound** (developed as "The Rift"; mod ID `sift_unbound`, commands `/sift credits` and `/sift tide`), for Minecraft Java **26.3** (Fabric Loader 0.20.1+, Fabric API 0.165.2+26.3, Java 25).

### Added
- **Warden Portal**: the Echo Tuner awakens any complete reinforced-deepslate frame (2×3 up to 23×23, including the 20×6 ancient
  city frame). Portals link the Overworld and the Sift 1:1 and build a return portal when needed.
- **The Sift** dimension with 5 biomes (Sift Meadows, Pallid Grove, Soul Wetlands, Husklands, Lullaby Hills), soul-water seas,
  Pallid trees, ores, lakes, springs and husk boulders.
- **Tides**: a data-driven sky/fog/light timeline (Flow, Endure, Thrive) and `/sift tide`.
- **Soul Water** fluid + bucket, and the **Soulsick** effect (drains health and XP; ignores armour).
- Mobs: **Blub** (soul / meadows / carapace, breedable, bucketable), **Soul Wisp**, **Sculk Prowler**.
- 45 blocks (Sift terrain, Soulshale family, Pallid wood set, plants, Soul Shard ore/block), 8 items, 7 advancements,
  19 sound events, original music, an ancient-city loot entry for the Echo Tuner, and `/sift credits`.
- Automated tests: 9 server GameTests, a dedicated-server smoke test and a client GameTest that travels through a portal and takes screenshots.
