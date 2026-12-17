// Particles and lingering clouds the Java mod gets from DustParticleOptions and AreaEffectCloud.
import { Dimension, Entity, MolangVariableMap, Vector3 } from "@minecraft/server";
import { dist2, every, guard, valid } from "./util";

const maps = new Map<string, MolangVariableMap>();
function vars(hex: number, still: boolean) {
	const k = `${hex}:${still}`;
	let m = maps.get(k);
	if (!m) {
		m = new MolangVariableMap();
		m.setColorRGB("variable.color", { red: ((hex >> 16) & 255) / 255, green: ((hex >> 8) & 255) / 255, blue: (hex & 255) / 255 });
		m.setFloat("variable.still", still ? 1 : 0);
		maps.set(k, m);
	}
	return m;
}

/** One coloured dust mote (Java DustParticleOptions). `still` motes stay where they are put. */
export function dust(d: Dimension, at: Vector3, hex: number, still = false) {
	try {
		d.spawnParticle("sift_unbound:dust", at, vars(hex, still));
	} catch {
		/* unloaded */
	}
}
export function dustBurst(d: Dimension, at: Vector3, hex: number, count: number, sx: number, sy: number, sz: number) {
	for (let i = 0; i < count; i++) {
		dust(d, { x: at.x + (Math.random() * 2 - 1) * sx, y: at.y + (Math.random() * 2 - 1) * sy, z: at.z + (Math.random() * 2 - 1) * sz }, hex);
	}
}
export function drip(d: Dimension, at: Vector3, hex: number) {
	try {
		d.spawnParticle("sift_unbound:drip", at, vars(hex, false));
	} catch {
		/* unloaded */
	}
}
/** A line of still dust between two points, a mote every `spacing` blocks (Java's link and bind beams). */
export function beam(d: Dimension, from: Vector3, to: Vector3, hex: number, spacing = 0.5) {
	const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
	const n = Math.max(1, Math.floor(Math.sqrt(dx * dx + dy * dy + dz * dz) / spacing));
	for (let i = 0; i <= n; i++) dust(d, { x: from.x + (dx * i) / n, y: from.y + (dy * i) / n, z: from.z + (dz * i) / n }, hex, true);
}
export function ring(d: Dimension, c: Vector3, r: number, n: number, hex: number) {
	for (let i = 0; i < n; i++) {
		const a = (i / n) * Math.PI * 2;
		dust(d, { x: c.x + Math.cos(a) * r, y: c.y, z: c.z + Math.sin(a) * r }, hex, true);
	}
}

// ------------------------------------------------------------------ area effect clouds
export interface Cloud {
	d: Dimension;
	at: Vector3;
	radius: number;
	/** radius lost per tick */
	shrink: number;
	/** ticks left */
	life: number;
	hex: number;
	/** the vanilla particle drifting through it, if any */
	particle?: string;
	/** called for each living entity inside, at most once per `every` ticks per entity */
	apply: (e: Entity) => void;
	every: number;
	/** never applied to this one (the thrower) */
	owner?: string;
	last?: Map<string, number>;
}
const clouds: Cloud[] = [];
export function addCloud(c: Cloud) {
	c.last = new Map();
	clouds.push(c);
}
let tick = 0;
export function initClouds() {
	every(5, "clouds", () => {
		tick += 5;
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
			for (let k = 0; k < motes; k++) {
				const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * c.radius;
				const p = { x: c.at.x + Math.cos(a) * r, y: c.at.y + 0.1, z: c.at.z + Math.sin(a) * r };
				if (c.particle && k % 3 === 0) {
					try {
						c.d.spawnParticle(c.particle, p);
					} catch {
						/* unloaded */
					}
				} else dust(c.d, p, c.hex, true);
			}
			let inside: Entity[] = [];
			try {
				inside = c.d.getEntities({ location: c.at, maxDistance: c.radius + 1.5, excludeTypes: ["minecraft:item", "minecraft:xp_orb"] });
			} catch {
				continue;
			}
			for (const e of inside) {
				if (!valid(e) || e.id === c.owner) continue;
				const l = e.location;
				if (Math.abs(l.y - c.at.y) > 2 || dist2({ x: l.x, y: c.at.y, z: l.z }, c.at) > c.radius * c.radius) continue;
				const t = c.last!.get(e.id);
				if (t !== undefined && tick - t < c.every) continue;
				c.last!.set(e.id, tick);
				guard("cloud", c.apply)(e);
			}
		}
	});
}
