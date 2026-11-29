// Feinabstimmung nach dem Zonen-Umbau: Härte tiefer Zonen, Kanisterhäufigkeit, Fundstück-Bonus.
// Bewertet Abstand zur Log-Zielkurve und bestraft Läufe über 105 s.
import { ZONES } from '../../src/game/miner/config.js';
import * as C from '../../src/game/miner/config.js';
import { fit } from './balance.mjs';

const baseHp = ZONES.map(z => z.hp), baseFuel = ZONES.map(z => z.fuel);
function apply(v) {
  ZONES.forEach((z, i) => { z.hp = baseHp[i] * (i >= 4 ? Math.pow(v.deepHp, (i - 3) / 5) : 1); z.fuel = baseFuel[i] * (i >= 2 ? v.fuelMul : 1); });
}
function score(f) {
  let e = 0, n = 0, maxRun = 0;
  for (const r of f.normal.rows) {
    if (r.best == null) continue;
    let d = Math.log(r.best / r.target);
    if (r.min <= 10 && d > 0) d = Math.max(0, d - Math.log(1.25));
    e += d * d; n++; maxRun = Math.max(maxRun, r.run);
  }
  return Math.sqrt(e / n) + Math.max(0, maxRun - 105) / 100;
}
const res = [];
for (const [deepHp, fuelMul] of [[1.5, 0.5], [1.6, 0.55], [1.55, 0.45]]) {
  const v = { deepHp, fuelMul };
  apply(v);
  const f = fit(360, 4), s = score(f), r = f.normal.rows;
  const maxRun = Math.max(...r.filter(x => x.run != null).map(x => x.run));
  console.log(`err ${s.toFixed(3)} deepHp ${deepHp} fuel x${fuelMul} | ` + [5, 30, 60, 120, 180, 240, 360].map(m => { const x = r.find(y => y.min === m); return x.best == null ? `${m}:–` : `${m}:${x.best}(${((x.best - x.target) / x.target * 100).toFixed(0)}%)`; }).join(' ') + ` | maxLauf ${maxRun}s | Kern ${f.normal.core ?? '—'}`);
  res.push({ v, s });
}
res.sort((a, b) => a.s - b.s);
console.log('BESTE', JSON.stringify(res[0].v), res[0].s.toFixed(3));
