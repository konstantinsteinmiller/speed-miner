// Balancing-Simulation: Bot spielt Läufe, kauft Upgrades, wir messen Tempo des Fortschritts.
// Aufruf: node tools/sim.mjs [runs]
import { World } from '../../src/game/miner/world.js';
import { Run } from '../../src/game/miner/run.js';
import { T, UPGRADES, upgradeCost, FIXED_DT, ZONES, zoneIndexAt } from '../../src/game/miner/config.js';
import { newState, stats, buy, earn, milestones, rigPerMin } from '../../src/game/miner/state.js';

const N = +(process.argv[2] || 120);
const s = newState();
let clock = 0;
const SHOP_OVERHEAD = 12; // Sekunden für Ergebnis/Shop/Rückholung je Lauf
const zoneTimes = {};

function bot(run) {
  // Zielspalte: nächstes Erz in 2..6 Reihen unter dem Bohrer, Granit/Magma direkt darunter meiden
  const w = run.world, cx = Math.floor(run.x), cy = Math.floor(run.y + 0.5);
  let best = null, bd = 1e9;
  for (let dy = 1; dy <= 6; dy++) for (let dx = -5; dx <= 5; dx++) {
    const t = w.type(cx + dx, cy + dy);
    if (t === T.ORE || t === T.FUEL || t === T.RELIC) {
      const d = Math.abs(dx) * 1.3 + dy;
      if (d < bd) { bd = d; best = cx + dx + 0.5; }
    }
  }
  const below = w.type(cx, cy + 1);
  if (best == null && (below === T.HARD || below === T.MAGMA)) {
    best = w.type(cx - 1, cy + 1) === T.HARD ? cx + 1.5 : cx - 0.5;
  }
  return best == null ? { target: Math.floor(run.x) + 0.5 } : { target: best };
}

const prio = ['drill', 'engine', 'tank', 'cargo', 'rig'];
function shop() {
  // kaufe immer das günstigste Upgrade (typisches Spielerverhalten)
  for (;;) {
    let bestU = null, bc = Infinity;
    for (const u of UPGRADES) {
      const L = s.levels[u.id];
      if (L >= u.max) continue;
      const c = upgradeCost(u, L) * (u.id === 'rig' ? 1.6 : 1);
      if (c < bc) { bc = c; bestU = u; }
    }
    if (!bestU || !buy(s, bestU.id)) break;
  }
}

console.log('run  time(min) depth  best  earned   money  lv[drill eng tank cargo rig]  rig/min');
for (let i = 0; i < N; i++) {
  const world = new World(1000 + i, s.relics);
  const st = stats(s);
  const run = new Run(world, st, {});
  let t = 0;
  while (!run.ended && t < 600) { run.step(FIXED_DT, bot(run)); t += FIXED_DT; }
  const income = run.cargoValue + run.relicValue;
  earn(s, income);
  for (const m of milestones(s, run.maxDepth)) earn(s, m.bonus);
  s.best = Math.max(s.best, run.maxDepth);
  const rig = rigPerMin(s) * (t + SHOP_OVERHEAD) / 60;
  earn(s, rig);
  clock += t + SHOP_OVERHEAD;
  const z = zoneIndexAt(s.best);
  if (zoneTimes[z] == null) zoneTimes[z] = clock / 60;
  shop();
  if (i < 30 || i % 5 === 0) {
    const L = s.levels;
    console.log(String(i + 1).padStart(3), (clock / 60).toFixed(1).padStart(8), run.maxDepth.toFixed(0).padStart(6), s.best.toFixed(0).padStart(5),
      Math.round(income).toString().padStart(8), Math.round(s.money).toString().padStart(7),
      `  [${L.drill} ${L.engine} ${L.tank} ${L.cargo} ${L.rig}]`, run.endReason, Math.round(rigPerMin(s)), 't=' + t.toFixed(0));
  }
}
console.log('Zone erreicht nach Minuten:', Object.entries(zoneTimes).map(([z, m]) => ZONES[z].id + ' ' + m.toFixed(1)).join(', '));
