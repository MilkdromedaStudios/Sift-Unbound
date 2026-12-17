// Seeded gradient noise (improved Perlin) in two and three dimensions, with fractal sums.
import { Rng } from "../util";

const G3 = [
	[1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0], [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1],
	[0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1], [1, 1, 0], [0, -1, 1], [-1, 1, 0], [0, -1, -1],
];

const S = Math.SQRT1_2;
// eight unit gradients around the circle
const G2X = [1, -1, 0, 0, S, -S, S, -S];
const G2Z = [0, 0, 1, -1, S, S, -S, -S];
const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

export class Noise {
	private p = new Uint8Array(512);
	private ox: number;
	private oy: number;
	private oz: number;

	constructor(seed: number) {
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
	n3(x: number, y: number, z: number): number {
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
		const B = p[xi + 1] + yi, BA = p[B] + zi, BB = p[B + 1] + zi;
		const g = (h: number, dx: number, dy: number, dz: number) => {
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
	n2(x: number, z: number): number {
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
	f2(x: number, z: number, scale: number, octaves: number, gain = 0.5): number {
		let sum = 0, amp = 1, norm = 0, f = 1 / scale;
		for (let o = 0; o < octaves; o++) {
			sum += this.n2(x * f, z * f) * amp;
			norm += amp;
			amp *= gain;
			f *= 2;
		}
		return (sum / norm) * 1.6;
	}

	f3(x: number, y: number, z: number, scale: number, octaves: number, gain = 0.5): number {
		let sum = 0, amp = 1, norm = 0, f = 1 / scale;
		for (let o = 0; o < octaves; o++) {
			sum += this.n3(x * f, y * f, z * f) * amp;
			norm += amp;
			amp *= gain;
			f *= 2;
		}
		return (sum / norm) * 1.6;
	}
}
