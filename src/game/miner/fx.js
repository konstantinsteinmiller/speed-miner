// Partikel, schwebende Texte, Screenshake. Weltkoordinaten in Kacheln.
import { drawLabel } from './labels.js';
import { Pickups } from './collect.js';
import { art, tintImage } from './art.js';
/** Dull ore colours (coal, iron) would make grey stars: those stay gold. */
const bright = (hex) => { const n = parseInt(String(hex).slice(1), 16); const c = [n >> 16, (n >> 8) & 255, n & 255]; return Number.isFinite(n) && Math.max(...c) - Math.min(...c) > 80; };

/** Warm sparks keep the painted colours; green, blue or white ones (gas, magnet, skin trails) are tinted. */
const warm = (hex) => { const n = parseInt(String(hex).slice(1), 16); const r = n >> 16, gr = (n >> 8) & 255, b = n & 255; return r >= gr && gr > b + 20; };

/** One spark, flying head first: a painted streak that shortens as it cools and ends as an ember fleck. */
const drawSpark = (g, q, x, y, ts, f) => {
  const speed = Math.hypot(q.vx, q.vy);
  const ember = f < 0.3 || q.img < 0.22;
  const key = ember ? 'fx/spark-c' : q.img < 0.65 ? 'fx/spark-a' : 'fx/spark-b';
  const img = art(key) && (warm(q.color) ? art(key) : tintImage(key, q.color, 0.9));
  const long = ts * (0.22 + speed * 0.034) * q.len * (0.5 + f * 0.5);
  g.save();
  g.globalAlpha = Math.min(1, f * 2.2);
  g.translate(x, y);
  g.rotate(Math.atan2(q.vy, q.vx));
  if (img && ember) {
    const w = ts * 0.15 * q.len * (0.6 + f);
    g.drawImage(img, -w / 2, (-w * img.height) / img.width / 2, w, (w * img.height) / img.width);
  } else if (img) {
    // the head sits on the spark's position, the tail trails behind it
    const h = Math.max(ts * 0.065, Math.min(ts * 0.14, (long * img.height) / img.width));
    g.drawImage(img, -long, -h / 2, long, h);
  } else {
    // until the painting is there: a thin tapered chip in the same colours
    const h = Math.max(1.5, ts * 0.028);
    g.fillStyle = q.color;
    g.beginPath(); g.moveTo(h, 0); g.lineTo(0, -h); g.lineTo(-long, 0); g.lineTo(0, h); g.closePath(); g.fill();
  }
  g.restore();
};

/** Places around the rig, in tiles: below it first (free room), then low to the sides. Above it belong the pickup badges and the banners. */
const LABEL_SLOTS = [[0, 2.1], [0, 3.05], [0, 4], [-3.4, 1.15], [3.4, 1.15], [-3.4, 2.4]];

export class FX {
  constructor() {
    this.p = [];       // Partikel
    this.texts = [];   // schwebende Texte
    this.rings = [];   // Druckwellen
    this.pickups = new Pickups();
    this.shakeT = 0; this.shakeA = 0;
    this.flash = 0; this.flashColor = '#fff';
    this.slowmo = 0;
    this.reduced = false; // reduce-motion preference: calmer shake and flash
    this.low = false;     // weak or medium phone (quality.js): no sparks, stars, puffs or smoke
    this.debrisKeep = 1;  // share of the drilling debris that is made: 1 full, 0.25 on a medium phone, 0 on a weak one
  }

  /** A cartoon pop where something was taken out of the rock: a cloud puff and a few spinning stars. */
  burst(x, y, color, n = 6, puff = true) {
    if (this.reduced || this.low) return;
    n = Math.min(8, Math.ceil(n * 0.6));
    // at most a handful of stars in the air at once: a vein of ten tiles must not bury the rig
    if (this.p.filter(q => q.kind === 'star').length > 14) n = Math.min(n, 1);
    if (puff) this.p.push({ x, y, vx: 0, vy: 0, life: 0.28, t: 0, size: 0.5, color: '#fff6dc', grav: 0, kind: 'puff', rot: 0, vr: 0 });
    for (let i = 0; i < n; i++) {
      if (this.p.length > 500) this.p.shift();
      const a = (i / n) * 6.283 + Math.random() * 0.5, s = 3.2 + Math.random() * 3;
      this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1, life: 0.45 + Math.random() * 0.2, t: 0, size: 0.09 + Math.random() * 0.07, color: i % 2 && bright(color) ? color : '#fff2b8', grav: 7, kind: 'star', rot: Math.random() * 6, vr: (Math.random() - 0.5) * 10 });
    }
  }

  shake(a, t = 0.25) { if (this.reduced) a *= 0.2; this.shakeA = Math.max(this.shakeA, a); this.shakeT = Math.max(this.shakeT, t); }

  debris(x, y, color, n, speed = 4, opts = {}) {
    if (this.debrisKeep < 1) { let k = 0; for (let i = 0; i < n; i++) if (Math.random() < this.debrisKeep) k++; n = k; }
    for (let i = 0; i < n; i++) {
      if (this.p.length > 700) this.p.shift();
      const a = opts.dir != null ? opts.dir + (Math.random() - 0.5) * (opts.spread || 2.2) : Math.random() * Math.PI * 2;
      const s = speed * (0.35 + Math.random() * 0.9);
      this.p.push({
        x: x + (Math.random() - 0.5) * 0.6, y: y + (Math.random() - 0.5) * 0.6,
        vx: Math.cos(a) * s, vy: Math.sin(a) * s - (opts.up || 1.5),
        life: 0.5 + Math.random() * 0.6, t: 0, size: (opts.size || 0.13) * (0.6 + Math.random() * 0.9),
        color, grav: opts.grav ?? 16, glow: !!opts.glow, kind: opts.kind || 'chunk', rot: Math.random() * 6, vr: (Math.random() - 0.5) * 12,
      });
    }
  }

  sparks(x, y, n, color = '#ffd27a', dir = null) {
    if (this.low) return;
    for (let i = 0; i < n; i++) {
      const a = dir != null ? dir + (Math.random() - 0.5) * 2.4 : Math.random() * 6.283;
      const s = 5 + Math.random() * 8;
      this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 2, life: 0.25 + Math.random() * 0.3, t: 0, size: 0.06, color, grav: 16, glow: true, kind: 'spark', rot: 0, vr: 0, img: Math.random(), len: 0.6 + Math.random() * 0.7 });
    }
  }

  smoke(x, y, n = 1, color = 'rgba(200,200,210,', up = 1.2, size = 0.25) {
    if (this.low) return;
    for (let i = 0; i < n; i++) {
      this.p.push({ x: x + (Math.random() - 0.5) * 0.3, y, vx: (Math.random() - 0.5) * 0.8, vy: -up * (0.6 + Math.random() * 0.6), life: 0.9 + Math.random() * 0.6, t: 0, size: size * (0.7 + Math.random() * 0.6), color, grav: -0.3, kind: 'smoke', rot: 0, vr: 0 });
    }
  }

  /** A floating label. `opts`: life (s), icon (image or canvas), burst (rays behind a big find). */
  text(x, y, str, color = '#fff', size = 0.55, opts = {}) {
    const label = { x, y, str, color, size, t: 0, life: (opts.life || 1.1) + 0.2, vy: opts.vy ?? -1.5, icon: opts.icon || null, burst: !!opts.burst, tilt: (Math.random() - 0.5) * 0.28, slot: -1 };
    // anything said close to the rig gets a place of its own around it (never on the rig, never on another label)
    const a = this.pickups.anchor;
    if (Math.abs(x - a.x) < 5 && Math.abs(y - a.y) < 5) {
      const used = new Set(this.texts.filter(o => o.slot >= 0).map(o => o.slot));
      let slot = LABEL_SLOTS.findIndex((_, i) => !used.has(i));
      if (slot < 0) {
        const oldest = this.texts.filter(o => o.slot >= 0).reduce((p, q) => (q.t > p.t ? q : p));
        slot = oldest.slot;
        this.texts.splice(this.texts.indexOf(oldest), 1);
      }
      label.slot = slot;
    }
    this.texts.push(label);
    if (this.texts.length > 24) this.texts.shift();
  }

  ring(x, y, r, color = 'rgba(255,220,150,') { this.rings.push({ x, y, r, t: 0, life: 0.45, color }); }

  update(dt) {
    for (let i = this.p.length - 1; i >= 0; i--) {
      const q = this.p[i];
      q.t += dt;
      if (q.t >= q.life) { this.p.splice(i, 1); continue; }
      q.vy += q.grav * dt;
      q.vx *= Math.pow(q.kind === 'smoke' ? 0.4 : 0.85, dt);
      q.x += q.vx * dt; q.y += q.vy * dt; q.rot += q.vr * dt;
    }
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.t += dt; t.y += t.vy * dt; t.vy *= Math.pow(0.15, dt);
      if (t.t >= t.life) this.texts.splice(i, 1);
    }
    for (let i = this.rings.length - 1; i >= 0; i--) { const r = this.rings[i]; r.t += dt; if (r.t >= r.life) this.rings.splice(i, 1); }
    if (this.shakeT > 0) { this.shakeT -= dt; if (this.shakeT <= 0) this.shakeA = 0; }
    this.pickups.update(dt);
    this.flash = Math.max(0, this.flash - dt * 2.5);
    this.slowmo = Math.max(0, this.slowmo - dt);
  }

  shakeOffset() {
    if (this.shakeT <= 0) return [0, 0];
    const a = this.shakeA * Math.min(1, this.shakeT * 4);
    return [(Math.random() - 0.5) * 2 * a, (Math.random() - 0.5) * 2 * a];
  }

  /** `front` false: rubble and steam (behind the rig); true: sparks, stars, puffs and rings (over it). */
  draw(g, tx, ty, ts, front = true) {
    for (const q of this.p) {
      const isFront = q.kind === 'spark' || q.kind === 'star' || q.kind === 'puff';
      if (isFront !== front) continue;
      const f = 1 - q.t / q.life;
      const x = tx(q.x), y = ty(q.y), s = q.size * ts;
      if (q.kind === 'smoke') {
        g.globalAlpha = f * 0.18;
        g.fillStyle = q.color + '1)';
        g.beginPath(); g.arc(x, y, s * (1.5 - f * 0.5), 0, 7); g.fill();
      } else if (q.kind === 'spark') {
        drawSpark(g, q, x, y, ts, f);
      } else if (q.kind === 'puff' && art('fx/puff')) {
        const img = art('fx/puff'), r = s * (0.7 + (1 - f) * 1.3);
        g.globalAlpha = f * 0.9;
        g.drawImage(img, x - r, y - (r * img.height) / img.width, r * 2, (r * 2 * img.height) / img.width);
      } else if (q.kind === 'star' && art('fx/star')) {
        // the painted star; every other one takes the colour of what was found
        const img = q.color === '#fff2b8' ? art('fx/star') : tintImage('fx/star', q.color, 0.85);
        const r = s * 1.25 * (0.65 + f * 0.5);
        g.globalAlpha = Math.min(1, f * 1.8);
        g.save(); g.translate(x, y); g.rotate(q.rot); g.drawImage(img, -r, -r, r * 2, r * 2); g.restore();
      } else if (q.kind === 'puff') {
        const r = s * (0.4 + (1 - f) * 0.9);
        g.globalAlpha = f * 0.85;
        g.fillStyle = q.color;
        g.beginPath();
        for (let i = 0; i < 7; i++) { const a = i * 0.9, cx = x + Math.cos(a) * r * 0.7, cy = y + Math.sin(a) * r * 0.7; g.moveTo(cx + r * 0.45, cy); g.arc(cx, cy, r * 0.45 * f + 1, 0, 7); }
        g.fill();
      } else if (q.kind === 'star') {
        g.globalAlpha = Math.min(1, f * 1.8);
        g.save(); g.translate(x, y); g.rotate(q.rot);
        g.beginPath();
        for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283 - 1.5708, r = (i % 2 ? 0.45 : 1) * s; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
        g.closePath();
        g.fillStyle = q.color; g.strokeStyle = '#3b2416'; g.lineWidth = Math.max(1, s * 0.22);
        g.stroke(); g.fill();
        g.restore();
      } else {
        // a pebble, not a square: a rounded five-sided chip with an inked rim
        g.globalAlpha = Math.min(1, f * 2);
        g.save(); g.translate(x, y); g.rotate(q.rot);
        const r = s * 0.52;
        g.beginPath();
        g.moveTo(r, 0); g.quadraticCurveTo(r * 0.8, r, 0, r * 0.8); g.quadraticCurveTo(-r, r * 0.7, -r * 0.85, -r * 0.1); g.quadraticCurveTo(-r * 0.6, -r, r * 0.2, -r * 0.8); g.closePath();
        g.fillStyle = q.color; g.fill();
        g.strokeStyle = 'rgba(45,25,12,0.65)'; g.lineWidth = Math.max(1, s * 0.12); g.stroke();
        g.restore();
      }
    }
    if (!front) { g.globalAlpha = 1; return; }
    g.globalAlpha = 1;
    for (const r of this.rings) {
      const f = r.t / r.life;
      g.strokeStyle = r.color + (1 - f) * 0.8 + ')';
      g.lineWidth = ts * 0.25 * (1 - f) + 1;
      g.beginPath(); g.arc(tx(r.x), ty(r.y), ts * r.r * (0.3 + f * 0.9), 0, 7); g.stroke();
    }
  }

  drawTexts(g, tx, ty, ts) {
    const a = this.pickups.anchor;
    for (const t of this.texts) {
      if (t.slot < 0) { drawLabel(g, t, tx(t.x), ty(t.y), ts, this.reduced); continue; }
      const [dx, dy] = LABEL_SLOTS[t.slot];
      drawLabel(g, t, tx(a.x + dx), ty(a.y + dy - Math.min(0.25, t.t * 0.18)), ts, this.reduced, 1, true);
    }
  }
}
