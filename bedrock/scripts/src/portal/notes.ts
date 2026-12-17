// The note block machine (NoteBlockMachine.java + NoteBlockMixin): eight note blocks near a Warden Portal frame, played
// one after another within 20 seconds, ring out F♯ A C♯ B A E C♯ F♯ (clicks 12 15 19 17 15 10 7 12) and wake the portal.
//
// Bedrock doesn't expose a note block's pitch to scripts, so the script follows it: a note block placed by a player starts
// at 0 (F♯) and each use adds one, as in vanilla. A note block the script hasn't seen (one placed before the add-on, or
// by a structure) is retuned to 0 the first time it is used. Every use shows the note on the action bar. A note sounds
// when used, punched or powered by redstone, and only with air above it.
import { Block, BlockVolume, Dimension, Player, system, Vector3, world } from "@minecraft/server";
import { award } from "../journal";
import { blockAt, every, guard, isAir, overlay, particle, playersNear, sound, tr, typeAt } from "../util";
import { find, isFrame, PORTAL, Shape, shapeCentre, tryLight, FRAME } from "./portal";

export const MELODY = [12, 15, 19, 17, 15, 10, 7, 12];
const NAMES = ["F♯", "G", "G♯", "A", "A♯", "B", "C", "C♯", "D", "D♯", "E", "F"];
const WINDOW = 400;
const SEARCH_RADIUS = 24;
const AWARD_RADIUS = 32;
const MACHINE_RADIUS_SQR = 144;
const NOTE_BLOCK = "minecraft:noteblock";

export const noteName = (n: number) => NAMES[((n % 12) + 12) % 12];
export const melodyText = () => MELODY.map(noteName).join(" ");
export const pitchOf = (note: number) => Math.pow(2, (note - 12) / 12);

// ------------------------------------------------------------------ pitch tracking
const pitchProp = (d: Dimension) => `sift_unbound:notes:${d.id}`;
const pitches = new Map<string, Map<string, number>>();
function table(d: Dimension) {
	let t = pitches.get(d.id);
	if (!t) {
		t = new Map();
		try {
			const v = world.getDynamicProperty(pitchProp(d));
			if (typeof v === "string") for (const [k, n] of Object.entries(JSON.parse(v) as Record<string, number>)) t.set(k, n);
		} catch {
			/* bad data */
		}
		pitches.set(d.id, t);
	}
	return t;
}
const dirty = new Set<Dimension>();
function saveSoon(d: Dimension) {
	if (dirty.has(d)) return;
	dirty.add(d);
	system.runTimeout(() => {
		dirty.delete(d);
		const t = table(d);
		while (t.size > 4000) t.delete(t.keys().next().value as string);
		world.setDynamicProperty(pitchProp(d), JSON.stringify(Object.fromEntries(t)));
	}, 40);
}
const k = (p: Vector3) => `${p.x},${p.y},${p.z}`;

function soundNote(d: Dimension, p: Vector3, note: number) {
	if (!isAir(typeAt(d, { x: p.x, y: p.y + 1, z: p.z }))) return; // a note block needs air above to sound
	onNotePlayed(d, p, note);
}

// ------------------------------------------------------------------ machines
interface Played { p: Vector3; note: number; time: number }
interface Machine { notes: Played[]; x: number; y: number; z: number; last: number }
const machines = new Map<string, Machine[]>();

export function onNotePlayed(d: Dimension, pos: Vector3, note: number) {
	const now = system.currentTick;
	let list = machines.get(d.id);
	if (!list) machines.set(d.id, (list = []));
	for (let i = list.length - 1; i >= 0; i--) if (now - list[i].last > WINDOW) list.splice(i, 1);
	const dist = (m: Machine) => (pos.x - m.x) ** 2 + (pos.y - m.y) ** 2 + (pos.z - m.z) ** 2;
	let m = list.filter((m) => dist(m) <= MACHINE_RADIUS_SQR).sort((a, b) => dist(a) - dist(b))[0];
	if (!m) {
		m = { notes: [], x: pos.x, y: pos.y, z: pos.z, last: now };
		list.push(m);
	}
	m.notes = m.notes.filter((n) => now - n.time <= WINDOW && !(n.p.x === pos.x && n.p.y === pos.y && n.p.z === pos.z));
	m.notes.push({ p: { ...pos }, note, time: now });
	while (m.notes.length > MELODY.length) m.notes.shift();
	m.x = m.notes.reduce((s, n) => s + n.p.x, 0) / m.notes.length;
	m.y = m.notes.reduce((s, n) => s + n.p.y, 0) / m.notes.length;
	m.z = m.notes.reduce((s, n) => s + n.p.z, 0) / m.notes.length;
	m.last = now;
	const progress = progressOf(m.notes);
	if (progress === 0) return;
	particle(d, "minecraft:sculk_soul_particle", { x: pos.x + 0.5, y: pos.y + 1.3, z: pos.z + 0.5 });
	if (progress === MELODY.length) {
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
function progressOf(list: Played[]) {
	for (let n = Math.min(list.length, MELODY.length); n > 0; n--) {
		let ok = true;
		for (let i = 0; i < n && ok; i++) ok = list[list.length - n + i].note === MELODY[i];
		if (ok) return n;
	}
	return 0;
}
function centreOf(ps: Vector3[]): Vector3 {
	const n = ps.length;
	return {
		x: Math.trunc(ps.reduce((s, p) => s + p.x, 0) / n),
		y: Math.trunc(ps.reduce((s, p) => s + p.y, 0) / n),
		z: Math.trunc(ps.reduce((s, p) => s + p.z, 0) / n),
	};
}

const SIX = [{ x: 0, y: -1, z: 0 }, { x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: -1 }, { x: 0, y: 0, z: 1 }, { x: -1, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }];
function findDormant(d: Dimension, c: Vector3): { start: Vector3; shape: Shape } | undefined {
	let frames: Vector3[] = [];
	try {
		const vol = d.getBlocks(new BlockVolume({ x: c.x - SEARCH_RADIUS, y: c.y - 8, z: c.z - SEARCH_RADIUS }, { x: c.x + SEARCH_RADIUS, y: c.y + 12, z: c.z + SEARCH_RADIUS }),
			{ includeTypes: [FRAME] }, true);
		for (const p of vol.getBlockLocationIterator()) frames.push({ x: p.x, y: p.y, z: p.z });
	} catch {
		frames = [];
	}
	const d2 = (p: Vector3) => (p.x - c.x) ** 2 + (p.y - c.y) ** 2 + (p.z - c.z) ** 2;
	frames.sort((a, b) => d2(a) - d2(b));
	let tries = 0;
	for (const f of frames) {
		for (const s of SIX) {
			const start = { x: f.x + s.x, y: f.y + s.y, z: f.z + s.z };
			if (isFrame(typeAt(d, start))) continue;
			const shape = find(d, start);
			if (shape && typeAt(d, shape.bottomLeft) !== PORTAL) return { start, shape };
		}
		if (++tries > 48) break;
	}
	return undefined;
}
function wakeNearestPortal(d: Dimension, noteBlocks: Vector3[]): boolean {
	const found = findDormant(d, centreOf(noteBlocks));
	if (!found || !tryLight(d, found.start)) return false;
	celebrate(d, noteBlocks, found.shape);
	return true;
}
/** Echo golems: wakes the nearest dormant Warden Portal around a point. */
export function wakePortalNear(d: Dimension, p: Vector3): boolean {
	if (!wakeNearestPortal(d, [p])) return false;
	for (const pl of playersNear(d, p, AWARD_RADIUS)) {
		award(pl, "golem_portal");
		award(pl, "light_portal");
	}
	return true;
}
export function dormantPortalNear(d: Dimension, p: Vector3): boolean {
	return !!findDormant(d, p);
}
function celebrate(d: Dimension, noteBlocks: Vector3[], s: Shape) {
	const mid = shapeCentre(s);
	sound(d, "sift_unbound.block.sift_portal.activate", mid, 1, 1);
	for (const p of noteBlocks) for (let i = 0; i < 6; i++) particle(d, "minecraft:sculk_soul_particle", { x: p.x + 0.5 + (Math.random() - 0.5) * 0.4, y: p.y + 1.2 + Math.random() * 0.6, z: p.z + 0.5 + (Math.random() - 0.5) * 0.4 });
	for (let i = 0; i < 60; i++) {
		particle(d, "minecraft:sculk_soul_particle", { x: mid.x + 0.5 + (Math.random() - 0.5) * s.width, y: mid.y + 0.5 + (Math.random() - 0.5) * s.height, z: mid.z + 0.5 + (Math.random() - 0.5) * 2 });
	}
	for (const pl of playersNear(d, mid, 64)) overlay(pl, tr("message.sift_unbound.portal.machine"));
}

// ------------------------------------------------------------------ humming (Echo Tuner, Singer, Echo Golem)
interface Hum { d: Dimension; at: () => Vector3 | undefined; note: number; tick: number }
const hums: Hum[] = [];
/** Eight harp notes, one every 6 ticks, with note particles. `at` may follow a moving entity. */
export function hum(d: Dimension, at: Vector3 | (() => Vector3 | undefined)) {
	const now = system.currentTick;
	const f = typeof at === "function" ? at : () => at;
	MELODY.forEach((note, i) => hums.push({ d, at: f, note, tick: now + 1 + i * 6 }));
}

/** A player used a note block: one step up in pitch (an unknown one is retuned to F♯), shown and played. */
export function useNoteBlock(p: Player, b: Block) {
	const d = b.dimension, pos = b.location, t = table(d);
	let note = t.get(k(pos));
	if (note === undefined) {
		// unknown pitch: retune to F♯ (a fresh note block is 0)
		b.setType("minecraft:air");
		b.setType(NOTE_BLOCK);
		note = 0;
	} else note = (note + 1) % 25;
	t.set(k(pos), note);
	saveSoon(d);
	overlay(p, { rawtext: [{ text: `§b♪ ${noteName(note)} §7(${note})` }] });
	soundNote(d, pos, note);
}

// ------------------------------------------------------------------ events
const powered = new Map<string, boolean>();
export function initNotes() {
	every(1, "notes.hum", () => {
		const now = system.currentTick;
		for (let i = hums.length - 1; i >= 0; i--) {
			const h = hums[i];
			if (h.tick > now) continue;
			hums.splice(i, 1);
			const at = h.at();
			if (!at) continue;
			sound(h.d, "note.harp", at, 1, pitchOf(h.note));
			particle(h.d, "minecraft:note_particle", { x: at.x, y: at.y + 1.6, z: at.z });
		}
	});
	world.afterEvents.playerPlaceBlock.subscribe(guard("notes.place", (ev) => {
		if (ev.block.typeId !== NOTE_BLOCK) return;
		table(ev.dimension).set(k(ev.block.location), 0);
		saveSoon(ev.dimension);
	}));
	world.afterEvents.playerBreakBlock.subscribe(guard("notes.break", (ev) => {
		if (ev.brokenBlockPermutation.type.id !== NOTE_BLOCK) return;
		table(ev.dimension).delete(k(ev.block.location));
		saveSoon(ev.dimension);
	}));
	// using a note block: vanilla raises the pitch by one (sneaking with an item in hand places it instead)
	world.afterEvents.playerInteractWithBlock.subscribe(guard("notes.use", (ev) => {
		if (!ev.isFirstEvent || ev.block.typeId !== NOTE_BLOCK || (ev.player.isSneaking && ev.beforeItemStack)) return;
		useNoteBlock(ev.player, ev.block);
	}));
	// punching it plays it
	world.afterEvents.entityHitBlock.subscribe(guard("notes.hit", (ev) => {
		const b = ev.hitBlock;
		if (b.typeId !== NOTE_BLOCK || !(ev.damagingEntity instanceof Player)) return;
		const note = table(b.dimension).get(k(b.location));
		if (note !== undefined) soundNote(b.dimension, b.location, note);
		else overlay(ev.damagingEntity, { rawtext: [{ text: "§7♪ ?" }] });
	}));
	// redstone: a note plays when a known note block becomes powered
	every(1, "notes.redstone", () => {
		for (const [dimId, t] of pitches) {
			let d: Dimension;
			try {
				d = world.getDimension(dimId);
			} catch {
				continue;
			}
			const players = d.getPlayers();
			if (!players.length) continue;
			for (const [key, note] of t) {
				const [x, y, z] = key.split(",").map(Number);
				if (!players.some((p) => Math.abs(p.location.x - x) < 96 && Math.abs(p.location.z - z) < 96)) continue;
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

/** For the Echo Tuner: lights the frame around a block, if there is one. */
export { tryLight };
