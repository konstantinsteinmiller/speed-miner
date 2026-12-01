// STALE (2026-12-01): this bot buys the cheapest upgrade of everything including the pump rig and the core upgrades, never uses the
// drill-first shop arrow, and its target curve predates the early-hook rebalance. It reaches the Moon after 5-10 minutes where
// the players the game is tuned for need about 15. For the first twenty minutes use scripts/sim/economy.mjs (pnpm sim:economy
// --until 500), which tests/miner/hook.test.ts pins. This tool is only still useful for the late game and prestige loops.
// Balancing-Simulation: Bots spielen das echte Spiel (gleiche Welt-, Lauf- und Wirtschaftslogik) im Schnelldurchlauf.
// Misst Rekordtiefe, Upgrades und Lauflängen über die Spielzeit und vergleicht mit der Zielkurve
//   Tiefe(t) = A · ln(1 + t/τ)   (logarithmisch: am Anfang schnell, später langsamer, aber nie Stillstand)
// Aufruf: node tools/balance.mjs [minuten=360] [profil=normal|gut|beide]
import { World } from '../../src/game/miner/world.js';
import { Run } from '../../src/game/miner/run.js';
import { T, UPGRADES, RELICS, MACHINES, CORE_UPGRADES, upgradeCost, FIXED_DT, ZONES, coreDepth, zoneIndexAt, planetFor } from '../../src/game/miner/config.js';
import { newState, stats, buy, buyCore, buyMachine, canBuyMachine, earn, milestones, rigPerMin, prestige } from '../../src/game/miner/state.js';

export const TARGET = { A: 300, tau: 14 };          // Minuten
export const targetDepth = t => TARGET.A * Math.log(1 + t / TARGET.tau);
const OVERHEAD = 11;                                // Sek. pro Lauf außerhalb des Bohrens (Rückholung, Ausbeute, Shop)
const CHECK = [5, 10, 15, 20, 30, 45, 60, 90, 120, 180, 240, 300, 360];

const PROFILES = {
  // sehr guter Spieler: sieht weit, reagiert sofort
  gut: { radius: 6, every: 1, miss: 0 },
  // normaler Spieler: entscheidet ca. 3x pro Sekunde, übersieht jedes 4. Erz, sieht nur 4 Kacheln voraus
  normal: { radius: 4, every: 20, miss: 0.25 },
};

function makeBot(p, seed) {
  let tick = 0, target = null, rnd = seed;
  const R = () => ((rnd = (rnd * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  return (run) => {
    if (tick++ % p.every) return target == null ? null : { target };
    const w = run.world, cx = Math.floor(run.x), cy = Math.floor(run.y + 0.5);
    let best = null, bd = 1e9;
    for (let dy = 1; dy <= p.radius; dy++) for (let dx = -p.radius; dx <= p.radius; dx++) {
      const t = w.type(cx + dx, cy + dy);
      if ((t === T.ORE || t === T.FUEL || t === T.RELIC) && R() >= p.miss) {
        const d = Math.abs(dx) * 1.3 + dy;
        if (d < bd) { bd = d; best = cx + dx + 0.5; }
      }
    }
    const below = w.type(cx, cy + 1);
    if (best == null && (below === T.HARD || below === T.MAGMA)) best = w.type(cx - 1, cy + 1) === T.HARD ? cx + 1.5 : cx - 0.5;
    target = best == null ? Math.floor(run.x) + 0.5 : best;
    return { target };
  };
}

function shop(s, log) {
  // Gerät zuerst (großes Ziel), dann Kern-Upgrades, dann das jeweils günstigste Upgrade
  for (const m of MACHINES) if (canBuyMachine(s, m.id)) { buyMachine(s, m.id); log && log(m.id); }
  for (;;) { const u = CORE_UPGRADES.filter(u => (s.core[u.id] || 0) < u.max).sort((a, b) => a.cost(s.core[a.id] || 0) - b.cost(s.core[b.id] || 0))[0]; if (!u || !buyCore(s, u.id)) break; }
  let n = 0;
  for (;;) {
    let bestU = null, bc = Infinity;
    for (const u of UPGRADES) {
      const L = s.levels[u.id];
      if (L >= u.max) continue;
      const c = upgradeCost(u, L) * (u.id === 'rig' ? 1.6 : 1);
      if (c < bc) { bc = c; bestU = u; }
    }
    if (!bestU || !buy(s, bestU.id)) break;
    n++;
  }
  return n;
}

export function simulate(minutes = 360, profile = 'normal', seed = 1) {
  const p = PROFILES[profile];
  const s = newState();
  let clock = 0, runs = 0, upgrades = 0, ci = 0, prestiges = 0;
  const rows = [], runLens = [], buyTimes = [];
  const zoneAt = {};
  const machineAt = [], planetAt = [];
  let coreAt = null;
  while (clock < minutes * 60 && runs < 5000) {
    const world = new World(seed * 100000 + runs, s.relics, planetFor(s.prestige));
    const run = new Run(world, stats(s), {});
    const bot = makeBot(p, seed * 7919 + runs);
    let t = 0;
    while (!run.ended && t < 900) { run.step(FIXED_DT, bot(run)); t += FIXED_DT; }
    runs++;
    runLens.push(t);
    earn(s, run.cargoValue + run.relicValue + run.bonusValue);
    s.shards += run.shardsFound;
    for (const m of milestones(s, run.maxDepth)) earn(s, m.bonus);
    for (const ri of run.relics) if (!s.relics.includes(RELICS[ri].id)) s.relics.push(RELICS[ri].id);
    s.best = Math.max(s.best, run.maxDepth);
    earn(s, rigPerMin(s) * (t + OVERHEAD) / 60);
    clock += t + OVERHEAD;
    const z = zoneIndexAt(s.best);
    for (let i = 0; i <= z; i++) if (zoneAt[i] == null) zoneAt[i] = clock / 60;
    if (s.best >= coreDepth(s.prestige) && coreAt == null) coreAt = clock / 60;
    const bought = shop(s, id => machineAt.push([id, +(clock / 60).toFixed(0), s.prestige]));
    for (let i = 0; i < bought; i++) buyTimes.push(clock / 60);
    upgrades += bought;
    while (ci < CHECK.length && clock / 60 >= CHECK[ci]) {
      const m = CHECK[ci], prev = ci ? CHECK[ci - 1] : 0;
      const inWin = runLens.slice(-30);
      rows.push({
        min: m, best: Math.round(s.best), target: Math.round(targetDepth(m)),
        upgrades, perWindow: buyTimes.filter(x => x > prev && x <= m).length,
        avgRun: Math.round(inWin.reduce((a, b) => a + b, 0) / inWin.length),
        levels: { ...s.levels }, prestige: s.prestige,
      });
      ci++;
    }
    if (s.coreReached || s.best >= coreDepth(s.prestige)) { s.coreReached = true; prestige(s); prestiges++; planetAt.push([planetFor(s.prestige).id, +(clock / 60).toFixed(0)]); }
  }
  return { rows, zoneAt, coreAt, runs, prestiges, machineAt, planetAt };
}

function report(profile, minutes) {
  const r = simulate(minutes, profile);
  console.log(`\n=== Profil: ${profile} ===  (Läufe: ${r.runs}, Erdkern erreicht nach: ${r.coreAt ? r.coreAt.toFixed(0) + ' Min' : '—'})`);
  console.log('Min   Rekord  Ziel   Abw.   Upgr.  +Upgr/Abschn.  Ø Lauf(s)  Stufen[Bohr Mot Tank Lade Pumpe]');
  for (const x of r.rows) {
    const dev = ((x.best - x.target) / x.target * 100).toFixed(0) + '%';
    const L = x.levels;
    console.log(`${String(x.min).padStart(3)}  ${String(x.best).padStart(6)}  ${String(x.target).padStart(5)}  ${dev.padStart(5)}  ${String(x.upgrades).padStart(5)}  ${String(x.perWindow).padStart(13)}  ${String(x.avgRun).padStart(9)}   [${L.drill} ${L.engine} ${L.tank} ${L.cargo} ${L.rig}]${x.prestige ? ' P' + x.prestige : ''}`);
  }
  console.log('Zonen erreicht (Min):', Object.entries(r.zoneAt).map(([z, m]) => ZONES[z].id + ' ' + m.toFixed(0)).join(', '));
  return r;
}

if (process.argv[1] && process.argv[1].endsWith('balance.mjs') && process.argv[2] !== 'fit') {
  const minutes = +(process.argv[2] || 360);
  const which = process.argv[3] || 'beide';
  for (const p of which === 'beide' ? ['gut', 'normal'] : [which]) report(p, minutes);
}

// Mittelwert über mehrere Welten (Seeds), damit Zufall das Bild nicht verzerrt.
export function fit(minutes = 360, seeds = 5) {
  const out = {};
  for (const prof of ['gut', 'normal']) {
    const acc = CHECK.map(() => ({ best: 0, up: 0, run: 0, n: 0 }));
    let core = [];
    for (let sd = 1; sd <= seeds; sd++) {
      const r = simulate(minutes, prof, sd);
      r.rows.forEach((x, i) => { if (x.prestige) return; acc[i].best += x.best; acc[i].up += x.upgrades; acc[i].run += x.avgRun; acc[i].n++; });
      if (r.coreAt) core.push(r.coreAt);
    }
    out[prof] = { rows: CHECK.map((m, i) => ({ min: m, best: acc[i].n ? Math.round(acc[i].best / acc[i].n) : null, up: acc[i].n ? Math.round(acc[i].up / acc[i].n) : null, run: acc[i].n ? Math.round(acc[i].run / acc[i].n) : null, target: Math.round(targetDepth(m)) })), core: core.length ? Math.round(core.reduce((a, b) => a + b, 0) / core.length) : null, coreN: core.length };
  }
  return out;
}

if (process.argv[1] && process.argv[1].endsWith('balance.mjs') && process.argv[2] === 'fit') {
  const f = fit(+(process.argv[3] || 360), +(process.argv[4] || 5));
  for (const [p, r] of Object.entries(f)) {
    console.log(`\n${p}: Erdkern Ø ${r.core ?? '—'} Min (${r.coreN}/5 Welten)`);
    console.log(r.rows.map(x => `${x.min}m:${x.best}/${x.target}(${x.best == null ? '' : ((x.best - x.target) / x.target * 100).toFixed(0) + '%'}) U${x.up} L${x.run}s`).join('  '));
  }
}
