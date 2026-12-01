// Prozedurale Welt: unendlich nach links, rechts und unten. Die Welt besteht aus Blöcken (Chunks) von CH Spalten in einer
// Zeile; ein Block wird erst erzeugt, wenn ihn jemand liest. Jeder Lauf hat einen eigenen Seed, alles ist eine reine
// Funktion von (x, y, Seed): wer nach links oder rechts bohrt, findet immer weiter Erde, Erze, Höhlen und Fundstücke.
import { Town, townTile } from './dwarf.js';
import { SPAWN_X, T, HP_MULT, ZONES, ORE_INDEX, RELICS, PLANETS, POCKETS, zoneIndexAt, hardnessAt } from './config.js';

export const CH = 32;            // Spalten pro Block (Zweierpotenz)
export const CH_SHIFT = 5, CH_MASK = CH - 1;
export const CHEST_RATE = 0.0012; // Anteil Schatztruhen pro Kachel (ab 8 m)
export const TOWN_CHANCE = 0.1;   // the hidden dwarf town is there in about one run in ten (Earth)
export const TIME_RATE = 0.00009;  // a time machine: very rare, from 30 m (worth five chests)

export function hash(x, y, s) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 982451653)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export function vnoise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/**
 * The ore of the rich pocket at (x, y), or -1. A pure function of position and seed: nothing is placed while a run
 * is under way.
 */
export function pocketOre(x, y, zi, s) {
  const P = POCKETS, mix = P.mix[zi];
  if (!mix || y < P.from) return -1;
  const lane = Math.floor((x - SPAWN_X) / P.spacing);
  const b0 = Math.floor(y / P.band);
  for (let b = b0 - 1; b <= b0 + 1; b++) {
    // one of the two lanes beside the shaft always has one; the others now and then
    const near = hash(b, 1, s + 62) < 0.5 ? 0 : -1;
    if (lane !== near && !(hash(lane, b, s + 63) < P.chance)) continue;
    const px = SPAWN_X + lane * P.spacing + P.spacing / 2;
    const py = b * P.band + 2 + Math.floor(hash(lane, b, s + 64) * (P.band - 4));
    const ragged = 0.7 + hash(x, y, s + 65) * 0.6;
    if ((x - px) ** 2 + ((y - py) * 1.15) ** 2 > P.radius * P.radius * ragged) continue;
    return ORE_INDEX[hash(x, y, s + 66) < mix[2] ? mix[1] : mix[0]];
  }
  return -1;
}

// Empirische Quantile, damit "Anteil 4 %" auch wirklich ~4 % der Kacheln ergibt.
const Q = (() => {
  const n = 20000, arr = new Float32Array(n);
  for (let i = 0; i < n; i++) arr[i] = vnoise(i * 0.4137 + 0.5, i * 0.2791 + 7.3, 99);
  arr.sort();
  const arr2 = new Float32Array(n);
  for (let i = 0; i < n; i++) arr2[i] = vnoise(i * 0.1331, i * 0.0917 + 3.1, 41) * 0.65 + vnoise(i * 0.3, i * 0.25, 42) * 0.35;
  arr2.sort();
  return {
    single: p => arr[Math.min(n - 1, Math.max(0, Math.floor((1 - p) * n)))],
    cave: p => arr2[Math.min(n - 1, Math.max(0, Math.floor((1 - p) * n)))],
  };
})();

const ZONE_T = ZONES.map(z => ({
  cave: z.caves > 0 ? Q.cave(z.caves) : 2,
  hard: Q.single(z.hard),
  magma: z.magma > 0 ? Q.single(z.magma) : 2,
  ores: z.ores.map(([id, p]) => [ORE_INDEX[id], Q.single(p * 0.9)]),
}));

export class World {
  constructor(seed, relicsFound = [], planet = PLANETS[0]) {
    this.seed = seed | 0;
    this.planet = planet;
    // Planeten-Erze je Zone (werden vor den normalen Erzen geprüft)
    this.extra = ZONES.map(() => []);
    for (const [zi, id, p] of planet.ores || []) this.extra[zi].push([ORE_INDEX[id], Q.single(p * 0.9)]);
    this.chunks = new Map();
    // tiles changed since the renderer last looked (x, y pairs): its terrain cache repaints just those; `dirtyAll` = everything
    this.dirty = []; this.dirtyAll = false;
    this.town = planet.id === 'earth' && hash(97, 13, this.seed) < TOWN_CHANCE ? new Town() : null;
    this.relics = new Map(); // "x,y" -> relic index
    const found = new Set(relicsFound);
    RELICS.forEach((r, i) => {
      if (found.has(r.id) || r.planet !== planet.id) return;
      const y = Math.floor(r.d[0] + hash(i, 1, this.seed + 500) * (r.d[1] - r.d[0]));
      const x = SPAWN_X - 12 + Math.floor(hash(i, 2, this.seed + 500) * 25); // Fundstücke liegen rund um den Bohrturm
      this.relics.set(x + ',' + y, i);
    });
  }

  /** Cheat / tests: put the dwarf town into this world (blocks are made afresh). */
  addTown() {
    if (this.planet.id !== 'earth' || this.town) return !!this.town;
    this.town = new Town();
    this.chunks.clear();
    this.dirtyAll = true;
    return true;
  }

  /** The scripted find: a town right where `box` says, written over the rock without refilling anything dug elsewhere. */
  plantTown(box) {
    if (this.planet.id !== 'earth') return false;
    this.town = new Town(box);
    this.dirtyAll = true;
    for (let y = box.y0; y < box.y1; y++) for (let x = box.x0; x < box.x1; x++) {
      const c = this.chunk(x, y), i = x & CH_MASK, k = townTile(x, y, box);
      const m = k === T.EMPTY ? 0 : hardnessAt(y) * (this.planet.hpMult || 1) * (HP_MULT[k] || 1);
      c.t[i] = k; c.hp[i] = m; c.max[i] = m;
    }
    return true;
  }

  touch(x, y) { if (this.dirty.length > 512) this.dirtyAll = true; else this.dirty.push(x, y); }

  /** Lay one tile of kind `k` (the "so close" treasure). */
  setTile(x, y, k) {
    this.touch(x, y);
    const c = this.chunk(x, y), i = x & CH_MASK;
    const m = k === T.EMPTY ? 0 : hardnessAt(y) * (this.planet.hpMult || 1) * (HP_MULT[k] || 1);
    c.t[i] = k; c.hp[i] = m; c.max[i] = m;
  }

  /** Block (CH Spalten) der Zeile y, der Spalte x enthält. */
  chunk(x, y) {
    const cx = x >> CH_SHIFT, key = y * 65536 + cx + 32768;
    let c = this.chunks.get(key);
    if (!c) { c = this.gen(cx, y); this.chunks.set(key, c); }
    return c;
  }

  /** Wurde der Block schon erzeugt? (Radar/Anzeige dürfen ihn nicht erzwingen.) */
  generated(x, y) { return this.chunks.has(y * 65536 + (x >> CH_SHIFT) + 32768); }

  type(x, y) {
    if (y < 0) return T.EMPTY;
    return this.chunk(x, y).t[x & CH_MASK];
  }

  solid(x, y) { return this.type(x, y) !== T.EMPTY; }
  ore(x, y) { return this.chunk(x, y).ore[x & CH_MASK]; }
  zone(x, y) { return this.chunk(x, y).zone[x & CH_MASK]; }
  maxHp(x, y) { return this.chunk(x, y).max[x & CH_MASK]; }
  hp(x, y) { return this.chunk(x, y).hp[x & CH_MASK]; }
  addHp(x, y, d) { const c = this.chunk(x, y), i = x & CH_MASK; c.hp[i] += d; return c.hp[i]; }

  gen(cx, y) {
    const W = CH, s = this.seed, x0 = cx * CH;
    const t = new Uint8Array(W), ore = new Uint8Array(W), hp = new Float32Array(W), max = new Float32Array(W), zone = new Uint8Array(W);
    const baseHp = hardnessAt(y) * (this.planet.hpMult || 1);
    for (let i = 0; i < W; i++) {
      const x = x0 + i;
      // Zonenübergang leicht verzahnt
      const zi = zoneIndexAt(y + (hash(x, y, s + 7) - 0.5) * 8);
      zone[i] = zi;
      const Z = ZONES[zi], ZT = ZONE_T[zi];
      let k = T.SOLID;
      {
        const nearSpawn = y < 6 && Math.abs(x - SPAWN_X) < 3;
        const caveN = vnoise(x * 0.1331, y * 0.0917, s + 1) * 0.65 + vnoise(x * 0.3, y * 0.25, s + 2) * 0.35;
        if (y > 14 && caveN > ZT.cave) k = T.EMPTY;
        else if (!nearSpawn) {
          const rel = this.relics.get(x + ',' + y);
          const rich = this.planet.id === 'earth' ? pocketOre(x, y, zi, s) : -1;
          if (rel !== undefined) { k = T.RELIC; ore[i] = rel; }
          else if (rich >= 0) { k = T.ORE; ore[i] = rich; }
          else if (vnoise(x * 0.31, y * 0.31, s + 3) > ZT.hard && y > 3) k = T.HARD;
          else if (vnoise(x * 0.27, y * 0.27, s + 4) > ZT.magma) k = T.MAGMA;
          else {
            // Startbonus: in den ersten Metern mehr Erz, damit der erste Lauf sofort belohnt
            const bonus = y < 30 ? (1 - y / 30) * 0.09 : 0;
            const list = this.extra[zi].length ? this.extra[zi].concat(ZT.ores) : ZT.ores;
            for (let li = 0; li < list.length; li++) { // not `i`: that is this tile's slot in `ore`
              const [oi, th] = list[li];
              if (vnoise(x * 0.43 + oi * 13.7, y * 0.43 + oi * 5.1, s + 10 + oi) > th - bonus) { k = T.ORE; ore[i] = oi; break; }
            }
            if (k === T.SOLID && y > 4) {
              const h = hash(x, y, s + 50);
              if (h < Z.fuel) k = T.FUEL;
              else if (h < Z.fuel + Z.gas) k = T.GAS;
              else if (y > 8 && h < Z.fuel + Z.gas + CHEST_RATE) k = T.CHEST;
              else if (y > 30 && h < Z.fuel + Z.gas + CHEST_RATE + TIME_RATE) k = T.TIME;
            }
          }
        }
      }
      // the hidden dwarf town (Earth only) overrides whatever the noise made there
      if (this.town) { const tk = townTile(x, y, this.town.box); if (tk !== null) k = tk; }
      t[i] = k;
      const m = k === T.EMPTY ? 0 : baseHp * (HP_MULT[k] || 1);
      hp[i] = m; max[i] = m;
    }
    return { t, ore, hp, max, zone };
  }

  clear(x, y) {
    this.touch(x, y);
    const c = this.chunk(x, y), i = x & CH_MASK;
    c.t[i] = T.EMPTY; c.hp[i] = 0;
  }
}
