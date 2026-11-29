// ─── The laser head's beam ──────────────────────────────────────────────────
//
// Painted parts (fx/laser-beam, -muzzle, -hit) laid along the rig's tilt: from the hole in the head's pipe to where
// the run says the beam ends. Without the paintings it is drawn with plain strokes.

import { art } from './art.js';

/** The painted beam's middle (its ends are left out), repeated mirrored so it has no seam, and flowing outwards. */
const paintedBeam = (g, img, len, thick, flow) => {
  const sx = img.width * 0.14, sw = img.width * 0.72;
  const w = (sw * thick) / img.height;
  g.save();
  g.beginPath(); g.rect(0, -thick, len, thick * 2); g.clip();
  for (let i = -2, x = (flow % (w * 2)) - w * 2; x < len; i++, x += w) {
    g.save();
    g.translate(x + w / 2, 0);
    if (i & 1) g.scale(-1, 1);
    g.drawImage(img, sx, 0, sw, img.height, -w / 2 - 0.5, -thick / 2, w + 1, thick);
    g.restore();
  }
  g.restore();
};

/** A painted burst at (x, y); `foot` says how much of its height lies behind the point (0.5 = centred). */
const burst = (g, img, x, y, size, turn, foot = 0.5) => {
  g.save();
  g.translate(x, y); g.rotate(turn);
  const h = (size * img.height) / img.width;
  g.drawImage(img, -size / 2, -h * (1 - foot), size, h);
  g.restore();
};

export function drawLaser(r, game, g, tx, ty, ts) {
  const d = game.drillPos, muzzle = r.tips?.[0];
  if (!muzzle) return;
  const a = r.drillAng, sx = Math.sin(a), sy = Math.cos(a);
  const reach = Math.max(game.run.laser.len, Math.hypot(muzzle.x - d.x, muzzle.y - d.y) + 0.35);
  const end = { x: d.x + sx * reach, y: d.y + sy * reach };
  const x0 = tx(muzzle.x), y0 = ty(muzzle.y), x1 = tx(end.x), y1 = ty(end.y);
  const len = Math.hypot(x1 - x0, y1 - y0);
  const t = r.time, still = game.fx.reduced;
  const pulse = still ? 1 : 1 + Math.sin(t * 34) * 0.09;
  const beam = art('fx/laser-beam'), mouth = art('fx/laser-muzzle'), hit = art('fx/laser-hit');

  g.save();
  g.translate(x0, y0);
  g.rotate(Math.atan2(y1 - y0, x1 - x0)); // +x now runs down the beam
  g.lineCap = 'round';
  g.strokeStyle = 'rgba(90,230,255,0.22)'; g.lineWidth = ts * 0.44 * pulse; // the light it throws
  g.beginPath(); g.moveTo(0, 0); g.lineTo(len, 0); g.stroke();
  if (beam) paintedBeam(g, beam, len, ts * 0.3 * pulse, still ? 0 : t * ts * 7);
  else {
    g.strokeStyle = 'rgba(90,230,255,0.8)'; g.lineWidth = ts * 0.18 * pulse;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(len, 0); g.stroke();
    g.strokeStyle = '#eaffff'; g.lineWidth = ts * 0.07;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(len, 0); g.stroke();
  }
  g.restore();

  if (mouth) burst(g, mouth, x0, y0, ts * 0.32 * pulse, still ? 0 : t * 5);
  if (hit) burst(g, hit, x1, y1, ts * 0.82 * (still ? 1 : 1 + Math.sin(t * 23) * 0.14), -a + (still ? 0 : Math.sin(t * 17) * 0.1), 0.15); // its flat side on the rock, the splash back up the beam
  r.glows.push([end.x, end.y, 1.4, 'rgba(120,230,255,', 0.6]);
}
