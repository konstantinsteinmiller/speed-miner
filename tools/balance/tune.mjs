// Probiert Balancing-Varianten aus (ohne Dateien zu ändern) und bewertet die Abweichung zur Log-Zielkurve.
import { UPGRADES, ORES } from '../../src/game/miner/config.js';
import { fit } from './balance.mjs';

const U = Object.fromEntries(UPGRADES.map(u => [u.id, u]));
const baseOre = ORES.map(o => o.value);
const orig = { drillG: U.drill.growth, engineV: U.engine.value, tankV: U.tank.value };

function apply(v) {
  U.drill.growth = v.drillG;
  U.engine.value = L => 3.0 + v.engA * Math.log(1 + L / v.engB);
  U.tank.value = L => 22 + v.tankA * Math.log(1 + L / v.tankB);
  ORES.forEach((o, i) => { o.value = Math.round(baseOre[i] * (i >= 6 ? v.deepMult : 1)); });
}

function score(f) {
  // Fehler im Log-Raum; frühe Überschreitung bis +25 % ist erwünscht (Einstieg), wird nicht bestraft
  let e = 0, n = 0;
  for (const r of f.normal.rows) {
    if (r.best == null) continue;
    let d = Math.log(r.best / r.target);
    if (r.min <= 10 && d > 0) d = Math.max(0, d - Math.log(1.25));
    e += d * d; n++;
  }
  return Math.sqrt(e / n);
}

const variants = [];
for (const engA of [2.4, 3.0]) for (const tankA of [26, 30]) for (const drillG of [1.55, 1.58]) for (const deepMult of [1, 1.4])
  variants.push({ engA, engB: engA === 3.0 ? 3 : 4, tankA, tankB: tankA === 26 ? 2.5 : 4, drillG, deepMult });

const results = [];
for (const v of variants) {
  apply(v);
  const f = fit(360, 4);
  const s = score(f);
  results.push({ v, s, f });
  const r = f.normal.rows;
  console.log(`err ${s.toFixed(3)}  eng ${v.engA}/${v.engB} tank ${v.tankA}/${v.tankB} drillG ${v.drillG} deep x${v.deepMult} | ` +
    [5, 15, 60, 180, 360].map(m => { const x = r.find(y => y.min === m); return `${m}:${x.best}(${((x.best - x.target) / x.target * 100).toFixed(0)}%)`; }).join(' ') + ` | Lauf@360 ${r[r.length - 1].run}s | Kern ${f.normal.core ?? '—'}`);
}
results.sort((a, b) => a.s - b.s);
console.log('\nBESTE:', JSON.stringify(results[0].v), 'err', results[0].s.toFixed(3));
