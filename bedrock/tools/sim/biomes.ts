// Samples the Sift's biome and height fields under Node, for tuning: node out/biomes.js <x0> <z0> <n> <step> > samples.json
import { SiftTerrain } from "../../scripts/src/world/terrain";

const [x0, z0, n, step, seed] = process.argv.slice(2).map(Number);
const t = new SiftTerrain(seed || 12345);
const out: number[][] = [];
const t0 = Date.now();
for (let j = 0; j < n; j++) {
	for (let i = 0; i < n; i++) {
		const x = x0 + i * step, z = z0 + j * step;
		out.push([t.biomeAt(x, z), t.heightAt(x, z)]);
	}
}
console.error(`${n * n} samples in ${Date.now() - t0} ms`);
console.log(JSON.stringify({ n, out }));
