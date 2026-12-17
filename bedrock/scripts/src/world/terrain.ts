// The Sift's terrain: climate noise picks one of the six biomes (with the same climate ranges as the Java biome source),
// a height field shaped by continentalness, erosion and weirdness, caves, the surface rule, the bedrock floor, ichor seas
// below sea level and soul shard ore.
import { BlockVolume, Dimension } from "@minecraft/server";
import { hash, perm, Rng } from "../util";
import { Noise } from "./noise";

export const SEA_LEVEL = 52; // ichor fills everything below this
export const MIN_Y = -64;
export const LAVA_LEVEL = -55;

export enum Biome { MEADOWS, CANYONS, GROVE, HUSKLANDS, HILLS, WETLANDS }
export const BIOME_IDS = ["sift_meadows", "sifter_canyons", "pallid_grove", "husklands", "lullaby_hills", "soul_wetlands"];

export interface Climate { t: number; h: number; c: number; e: number; w: number }

const smooth = (a: number, b: number, x: number) => {
	const t = x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a);
	return t * t * (3 - 2 * t);
};

export class SiftTerrain {
	readonly seed: number;
	private temp: Noise;
	private humid: Noise;
	private cont: Noise;
	private eros: Noise;
	private weird: Noise;
	private detail: Noise;
	private rough: Noise;
	private ridge: Noise;
	private marsh: Noise;
	private caveA: Noise;
	private caveB: Noise;
	private cheese: Noise;
	private climateCache = new Map<number, Climate>();

	constructor(seed: number) {
		this.seed = seed;
		const n = (salt: number) => new Noise(hash(seed, salt));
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
	private rawClimate(gx: number, gz: number): Climate {
		const k = (gx & 0xffff) * 65536 + (gz & 0xffff);
		let c = this.climateCache.get(k);
		if (c) return c;
		// a gentle domain warp keeps biome borders from running in straight lines
		const x = gx * 4 + this.marsh.f2(gx * 4, gz * 4 + 7000, 180, 2) * 48, z = gz * 4 + this.marsh.f2(gx * 4 + 7000, gz * 4, 180, 2) * 48;
		c = {
			t: this.temp.f2(x, z, 1200, 2, 0.4),
			h: this.humid.f2(x, z, 1000, 2, 0.4),
			c: this.cont.f2(x, z, 1400, 3, 0.45) + 0.15,
			e: this.eros.f2(x, z, 700, 2),
			w: this.weird.f2(x, z, 650, 2, 0.4) * 1.6,
		};
		if (this.climateCache.size > 20000) this.climateCache.clear();
		this.climateCache.set(k, c);
		return c;
	}

	climate(x: number, z: number): Climate {
		const gx = Math.floor(x / 4), gz = Math.floor(z / 4);
		const fx = (x - gx * 4) / 4, fz = (z - gz * 4) / 4;
		const a = this.rawClimate(gx, gz), b = this.rawClimate(gx + 1, gz), c = this.rawClimate(gx, gz + 1), d = this.rawClimate(gx + 1, gz + 1);
		const l = (k: keyof Climate) => {
			const top = a[k] + (b[k] - a[k]) * fx;
			const bot = c[k] + (d[k] - c[k]) * fx;
			return top + (bot - top) * fz;
		};
		return { t: l("t"), h: l("h"), c: l("c"), e: l("e"), w: l("w") };
	}

	/** The biome for a climate, following the Java multi-noise parameter ranges. */
	static biomeOf(cl: Climate): Biome {
		if (cl.c < -0.2) return Biome.WETLANDS;
		if (cl.t >= 0.2) return cl.h < 0 ? Biome.HUSKLANDS : Biome.HILLS;
		if (cl.h >= 0.1) return Biome.GROVE;
		return cl.w > 0.45 ? Biome.CANYONS : Biome.MEADOWS;
	}

	biomeAt(x: number, z: number): Biome {
		return SiftTerrain.biomeOf(this.climate(Math.floor(x), Math.floor(z)));
	}

	/** Height of the top solid block of a column (before caves and features). */
	heightFor(x: number, z: number, cl: Climate): number {
		let land = 61 + cl.c * 11;
		let amp = 4 + (1 - (cl.e + 1) / 2) * 13;
		const hill = smooth(0.1, 0.3, cl.t) * smooth(-0.1, 0.1, cl.h) * smooth(-0.05, 0.2, cl.c);
		land += hill * 9;
		amp += hill * 16;
		let hgt = land + this.detail.f2(x, z, 140, 4) * amp + this.rough.f2(x, z, 22, 2) * 1.6;
		// Sifter canyons: ridged noise cuts steep gorges through raised mesas
		const cw = smooth(0.35, 0.55, cl.w) * (1 - smooth(0.1, 0.3, cl.t)) * (1 - smooth(0.0, 0.2, cl.h)) * smooth(-0.25, -0.1, cl.c);
		if (cw > 0) {
			const r = 1 - Math.abs(this.ridge.n2(x / 75, z / 75));
			const cut = smooth(0.78, 0.93, r);
			hgt += cw * 7 - cw * cut * 32;
			if (cw > 0.4) hgt = Math.max(hgt, SEA_LEVEL + 2);
		}
		// Soul wetlands: shallow ichor marshes with low islets
		const ww = 1 - smooth(-0.38, -0.16, cl.c);
		if (ww > 0) {
			const wet = 48 + (cl.c + 0.2) * 14 + this.marsh.f2(x, z, 48, 3) * 3 + Math.max(0, this.marsh.f2(x + 3000, z, 28, 2)) * 7;
			hgt = hgt * (1 - ww) + wet * ww;
		}
		return Math.floor(Math.max(MIN_Y + 10, Math.min(300, hgt)));
	}

	heightAt(x: number, z: number): number {
		x = Math.floor(x);
		z = Math.floor(z);
		return this.heightFor(x, z, this.climate(x, z));
	}

	/**
	 * Writes one chunk's terrain. A generator: it yields between columns so the work spreads over ticks. The bedrock
	 * marker at the chunk's corner is written last: a chunk without it is (re)generated from scratch.
	 */
	*generate(d: Dimension, cx: number, cz: number): Generator<void, void, void> {
		const x0 = cx * 16, z0 = cz * 16;
		const rng = new Rng(hash(this.seed, cx, cz, 77));
		const heights = new Int16Array(256);
		const biomes = new Uint8Array(256);
		let minH = 999, maxH = -999;
		for (let i = 0; i < 256; i++) {
			const x = x0 + (i & 15), z = z0 + (i >> 4);
			const cl = this.climate(x, z);
			heights[i] = this.heightFor(x, z, cl);
			biomes[i] = SiftTerrain.biomeOf(cl);
			minH = Math.min(minH, heights[i]);
			maxH = Math.max(maxH, heights[i]);
		}
		yield;

		// caves: noise sampled on a 4x8x4 grid and interpolated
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
		// the bulk underground, in boxes of at most 32768 blocks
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
			const biome = biomes[i] as Biome;
			// the column of soulshale above the bulk fill
			if (h - 4 > bulkTop) d.fillBlocks(new BlockVolume({ x, y: bulkTop + 1, z }, { x, y: h - 4, z }), soulshale);
			// surface: sand in the husklands, sculk in the lullaby hills, grass (soil underwater) elsewhere
			const under = biome === Biome.HUSKLANDS ? sand : biome === Biome.HILLS ? sculk : soil;
			const top = biome === Biome.HUSKLANDS ? sand : biome === Biome.HILLS ? sculk : h < SEA_LEVEL - 1 ? soil : grass;
			d.fillBlocks(new BlockVolume({ x, y: h - 3, z }, { x, y: h - 1, z }), under);
			d.setBlockPermutation({ x, y: h, z }, top);
			if (h < SEA_LEVEL - 1) d.fillBlocks(new BlockVolume({ x, y: h + 1, z }, { x, y: SEA_LEVEL - 1, z }), ichor);
			// bedrock floor, thinning out over five blocks
			for (let y = MIN_Y + 1; y <= MIN_Y + 4; y++) if (rng.next() < (MIN_Y + 5 - y) / 5) d.setBlockPermutation({ x, y, z }, bedrock);

			// caves: bilinear in x/z per grid level, then linear in y
			const gx = lx >> 2, gz = lz >> 2, fx = (lx & 3) / 4, fz = (lz & 3) / 4;
			for (let gy = 0; gy < ny; gy++) {
				for (let k = 0; k < 3; k++) {
					const v00 = grid[((gx * 5 + gz) * ny + gy) * 3 + k], v10 = grid[(((gx + 1) * 5 + gz) * ny + gy) * 3 + k];
					const v01 = grid[((gx * 5 + gz + 1) * ny + gy) * 3 + k], v11 = grid[(((gx + 1) * 5 + gz + 1) * ny + gy) * 3 + k];
					const a = v00 + (v10 - v00) * fx, b = v01 + (v11 - v01) * fx;
					col[gy * 3 + k] = a + (b - a) * fz;
				}
			}
			let inRun = false, runStart = 0;
			const caveTop = h < SEA_LEVEL + 1 ? h - 6 : h; // never breach the sea floor; on land, tunnels may open at the surface
			for (let y = MIN_Y + 5; y <= caveTop + 1; y++) {
				let carve = false;
				if (y <= caveTop) {
					const gy = Math.floor((y - gy0) / 8), f = (y - gy0 - gy * 8) / 8;
					const o = gy * 3, p = o + 3;
					const a = col[o] + (col[p] - col[o]) * f, b = col[o + 1] + (col[p + 1] - col[o + 1]) * f;
					const ch = col[o + 2] + (col[p + 2] - col[o + 2]) * f;
					const depth = h - y;
					const tunnel = a * a + b * b < (depth < 6 ? 0.0035 : 0.011);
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

		// soul shard ore: 14 veins of up to 6, between y -48 and 80 (trapezoid), only in soulshale
		for (let v = 0; v < 14; v++) {
			const ox = x0 + rng.int(16), oz = z0 + rng.int(16);
			const oy = Math.round(-48 + ((rng.next() + rng.next()) / 2) * 128);
			let p = { x: ox, y: oy, z: oz };
			for (let n = 0; n < 6; n++) {
				try {
					const b = d.getBlock(p);
					if (b?.typeId === "sift_unbound:soulshale") b.setPermutation(perm("soul_shard_ore"));
				} catch {
					/* outside the chunk's loaded area */
				}
				p = { x: p.x + rng.int(3) - 1, y: p.y + rng.int(3) - 1, z: p.z + rng.int(3) - 1 };
				if (p.x < x0 || p.x > x0 + 15 || p.z < z0 || p.z > z0 + 15) break;
			}
		}
		// the floor itself; the corner block doubles as the "terrain done" marker
		d.fillBlocks(new BlockVolume({ x: x0, y: MIN_Y, z: z0 }, { x: x0 + 15, y: MIN_Y, z: z0 + 15 }), bedrock);
	}
}
