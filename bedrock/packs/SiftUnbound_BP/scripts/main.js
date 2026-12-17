import { system } from "@minecraft/server";
const noop = {};
system.beforeEvents.startup.subscribe((e) => {
  for (const id of ["echo_tuner", "glow_food", "ichor_bucket", "blub_bucket"]) e.itemComponentRegistry.registerCustomComponent("sift_unbound:" + id, noop);
  for (const id of ["grass","falling","ore","plant","strippable","leaves","sapling","slab","fence_gate","door","trapdoor","button","pressure_plate","portal"]) e.blockComponentRegistry.registerCustomComponent("sift_unbound:" + id, noop);
  console.warn("[sift] registered");
});
