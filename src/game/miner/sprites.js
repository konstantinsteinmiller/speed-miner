// Prozedural gezeichnete Grafik im Stil des Covers: kräftige Konturen, Facetten, Glanzlichter.
// Alles wird einmal beim Start gerendert und gecacht.
import { lazyList, lazyProps } from './lazy.js';
import { ZONES, ORES, RELICS } from './config.js';
import { hash } from './world.js';
import { drawPearls, chestSprite, drawPlanetRelic } from './sprites2.js';

export const S = 64;          // Pixel pro Kachel in Mustern
export const PAT = 512;       // Mustergröße (8 Kacheln), nahtlos
export const OBJ = 112;       // Objekt-Sprites (Erze, Brocken) – größer als eine Kachel
const OUT = 'rgba(28,16,10,0.95)'; // Konturfarbe

function cv(w = S, h = w) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

export function rnd(seed) {
  let i = 0;
  return () => hash(i++, seed, 777);
}

function rgb(hex) { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
export function shade(hex, f) {
  let [r, g, b] = rgb(hex);
  if (f >= 0) { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; }
  else { r *= 1 + f; g *= 1 + f; b *= 1 + f; }
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}
export function mix(a, b, f) {
  const A = rgb(a), B = rgb(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * f).toString(16).padStart(2, '0')).join('');
}
export function rgba(hex, a) { const [r, g, b] = rgb(hex); return `rgba(${r},${g},${b},${a})`; }

export function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

// Zeichnet fn an allen 9 Versätzen, damit das Muster nahtlos kachelt.
function wrap(g, size, fn) {
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
    g.save(); g.translate(dx * size, dy * size); fn(); g.restore();
  }
}

function polyPts(cx, cy, r, n, R, jit = 0.3, squash = 1) {
  const pts = [], a0 = R() * 6.283;
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * 6.283 + (R() - 0.5) * 0.4;
    const rr = r * (1 - jit / 2 + R() * jit);
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * squash]);
  }
  return pts;
}
function pathPts(g, pts) { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); }

// ---------------- Boden- und Wandmuster ----------------
export function groundPattern(z, zi) {
  const c = cv(PAT), g = c.getContext('2d'), R = rnd(zi * 101 + 3);
  g.fillStyle = z.base; g.fillRect(0, 0, PAT, PAT);
  // weiche Flecken
  for (let i = 0; i < 26; i++) {
    const x = R() * PAT, y = R() * PAT, r = 30 + R() * 70, light = R() < 0.5;
    wrap(g, PAT, () => {
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, rgba(light ? z.light : z.dark, 0.35)); gr.addColorStop(1, rgba(light ? z.light : z.dark, 0));
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    });
  }
  // Schichtlinien (Fels/Kern)
  if (z.id === 'rock' || z.id === 'core' || z.id === 'magma') {
    for (let k = 0; k < 7; k++) {
      const y0 = R() * PAT, amp = 4 + R() * 6, ph = R() * 6;
      g.strokeStyle = rgba(z.dark, 0.45); g.lineWidth = 2 + R() * 3;
      wrap(g, PAT, () => {
        g.beginPath();
        for (let x = 0; x <= PAT; x += 8) { const y = y0 + Math.sin(x / PAT * 6.283 * 2 + ph) * amp; x ? g.lineTo(x, y) : g.moveTo(x, y); }
        g.stroke();
      });
    }
  }
  // Sprenkel
  for (let i = 0; i < 900; i++) {
    const x = R() * PAT, y = R() * PAT, r = 0.8 + R() * 2;
    g.fillStyle = R() < 0.55 ? rgba(z.dark, 0.55) : rgba(z.light, 0.5);
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  // Kiesel mit Kontur
  for (let i = 0; i < 60; i++) {
    const x = R() * PAT, y = R() * PAT, r = 3 + R() * 7;
    const pts = polyPts(0, 0, r, 6, R, 0.4, 0.75);
    const col = R() < 0.5 ? z.light : mix(z.base, z.dark, 0.5);
    wrap(g, PAT, () => {
      g.save(); g.translate(x, y);
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.save(); g.translate(1.5, 2.5); pathPts(g, pts); g.fill(); g.restore();
      pathPts(g, pts); g.fillStyle = col; g.fill();
      g.strokeStyle = rgba(z.dark, 0.9); g.lineWidth = 1.6; g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.28)'; g.beginPath(); g.ellipse(-r * 0.3, -r * 0.3, r * 0.4, r * 0.22, -0.5, 0, 7); g.fill();
      g.restore();
    });
  }
  // Zonen-Extras
  if (z.id === 'mushroom') {
    // kleine leuchtende Pilze und Sporen
    for (let i = 0; i < 26; i++) {
      const x = R() * PAT, y = R() * PAT, s = 4 + R() * 6, hue = R() < 0.5 ? '#7dffd2' : '#ffb0f0';
      wrap(g, PAT, () => {
        g.fillStyle = '#d9f5e8'; g.fillRect(x - s * 0.15, y, s * 0.3, s * 0.9);
        g.fillStyle = hue; g.beginPath(); g.ellipse(x, y, s * 0.75, s * 0.45, 0, Math.PI, 0); g.closePath(); g.fill();
        g.strokeStyle = 'rgba(10,30,30,0.8)'; g.lineWidth = 1.4; g.stroke();
        g.fillStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.arc(x - s * 0.25, y - s * 0.2, s * 0.12, 0, 7); g.fill();
      });
    }
    for (let i = 0; i < 80; i++) { g.fillStyle = rgba(z.speck, 0.4 + R() * 0.5); g.beginPath(); g.arc(R() * PAT, R() * PAT, 0.8 + R() * 1.4, 0, 7); g.fill(); }
  }
  if (z.id === 'ice') {
    // Eisrisse und Frostglitzer
    for (let k = 0; k < 14; k++) {
      let x = R() * PAT, y = R() * PAT; const pts = [[x, y]];
      for (let i = 0; i < 4; i++) { x += (R() - 0.5) * 40; y += (R() - 0.5) * 40; pts.push([x, y]); }
      wrap(g, PAT, () => {
        g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 2;
        g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.stroke();
      });
    }
    for (let i = 0; i < 90; i++) { const x = R() * PAT, y = R() * PAT, s = 1 + R() * 2.2; g.fillStyle = 'rgba(255,255,255,' + (0.4 + R() * 0.5) + ')'; g.beginPath(); g.moveTo(x, y - s * 2); g.lineTo(x + s * 0.5, y); g.lineTo(x, y + s * 2); g.lineTo(x - s * 0.5, y); g.fill(); }
  }
  if (z.id === 'fossil') {
    // eingebettete Knochen und Muschelabdrücke
    for (let i = 0; i < 16; i++) {
      const x = R() * PAT, y = R() * PAT, l = 10 + R() * 14, a = R() * 3.14;
      wrap(g, PAT, () => {
        g.save(); g.translate(x, y); g.rotate(a);
        g.fillStyle = '#efe2c0'; g.strokeStyle = 'rgba(60,45,25,0.85)'; g.lineWidth = 1.4;
        g.fillRect(-l / 2, -2, l, 4); g.strokeRect(-l / 2, -2, l, 4);
        for (const sx of [-l / 2, l / 2]) { g.beginPath(); g.arc(sx, -2.5, 3, 0, 7); g.arc(sx, 2.5, 3, 0, 7); g.fill(); g.stroke(); }
        g.restore();
      });
    }
    for (let i = 0; i < 10; i++) {
      const x = R() * PAT, y = R() * PAT, r = 5 + R() * 5;
      wrap(g, PAT, () => {
        g.strokeStyle = 'rgba(70,55,35,0.6)'; g.lineWidth = 1.5; g.beginPath();
        for (let a = 0; a < 12; a += 0.3) { const rr = r * a / 12; a ? g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : g.moveTo(x, y); }
        g.stroke();
      });
    }
  }
  if (z.id === 'meteorrock') {
    // Metallflitter und blaue Glimmer
    for (let i = 0; i < 40; i++) {
      const x = R() * PAT, y = R() * PAT, r = 2 + R() * 4;
      wrap(g, PAT, () => { g.fillStyle = 'rgba(170,190,210,0.55)'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,0.5)'; g.beginPath(); g.arc(x - r * 0.3, y - r * 0.3, r * 0.35, 0, 7); g.fill(); });
    }
    for (let i = 0; i < 70; i++) { g.fillStyle = rgba(z.speck, 0.5 + R() * 0.5); g.fillRect(R() * PAT, R() * PAT, 2, 2); }
  }
  if (z.id === 'crystal' || z.id === 'core') {
    for (let i = 0; i < 70; i++) {
      const x = R() * PAT, y = R() * PAT, s = 1 + R() * 2.5;
      g.fillStyle = rgba(z.speck, 0.5 + R() * 0.5);
      g.beginPath(); g.moveTo(x, y - s * 2); g.lineTo(x + s * 0.6, y); g.lineTo(x, y + s * 2); g.lineTo(x - s * 0.6, y); g.fill();
    }
  }
  if (z.id === 'magma') {
    for (let k = 0; k < 9; k++) {
      let x = R() * PAT, y = R() * PAT;
      const pts = [[x, y]];
      for (let i = 0; i < 6; i++) { x += (R() - 0.5) * 50; y += 10 + R() * 22; pts.push([x, y]); }
      wrap(g, PAT, () => {
        g.lineCap = 'round'; g.lineJoin = 'round';
        g.strokeStyle = 'rgba(255,120,40,0.35)'; g.lineWidth = 7;
        g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.stroke();
        g.strokeStyle = 'rgba(255,190,90,0.8)'; g.lineWidth = 2.2; g.stroke();
      });
    }
  }
  return c;
}

export function wallPattern(z, zi) {
  const c = cv(PAT), g = c.getContext('2d'), R = rnd(zi * 211 + 9);
  g.fillStyle = z.bg; g.fillRect(0, 0, PAT, PAT);
  for (let i = 0; i < 22; i++) {
    const x = R() * PAT, y = R() * PAT, r = 40 + R() * 90, light = R() < 0.45;
    wrap(g, PAT, () => {
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, light ? rgba(z.base, 0.22) : 'rgba(0,0,0,0.3)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    });
  }
  for (let i = 0; i < 40; i++) {
    const x = R() * PAT, y = R() * PAT, r = 4 + R() * 9;
    const pts = polyPts(0, 0, r, 6, R, 0.4, 0.7);
    wrap(g, PAT, () => {
      g.save(); g.translate(x, y); pathPts(g, pts);
      g.fillStyle = rgba(z.base, 0.28); g.fill(); g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1.5; g.stroke(); g.restore();
    });
  }
  for (let i = 0; i < 500; i++) { g.fillStyle = R() < 0.5 ? 'rgba(0,0,0,0.35)' : rgba(z.light, 0.12); g.fillRect(R() * PAT, R() * PAT, 2, 2); }
  return c;
}

function bedrockPattern() {
  const z = { base: '#2a2630', light: '#4a4452', dark: '#141118', id: 'bed' };
  const c = cv(PAT), g = c.getContext('2d'), R = rnd(4040);
  g.fillStyle = z.base; g.fillRect(0, 0, PAT, PAT);
  for (let i = 0; i < 55; i++) {
    const x = R() * PAT, y = R() * PAT, r = 14 + R() * 26;
    const pts = polyPts(0, 0, r, 7, R, 0.35, 0.8);
    wrap(g, PAT, () => {
      g.save(); g.translate(x, y); pathPts(g, pts);
      g.fillStyle = mix(z.base, z.light, R() * 0.6); g.fill(); g.strokeStyle = z.dark; g.lineWidth = 3; g.stroke(); g.restore();
    });
  }
  return c;
}

function lavaPattern() {
  const c = cv(256), g = c.getContext('2d'), R = rnd(5151);
  g.fillStyle = '#f2641c'; g.fillRect(0, 0, 256, 256);
  // nahtlose helle/dunkle Flecken (kein linearer Verlauf, der an der Kachelkante springt)
  for (let i = 0; i < 14; i++) {
    const x = R() * 256, y = R() * 256, rr = 30 + R() * 50, hot = R() < 0.6;
    wrap(g, 256, () => {
      const rg = g.createRadialGradient(x, y, 0, x, y, rr);
      rg.addColorStop(0, hot ? 'rgba(255,196,60,0.85)' : 'rgba(200,40,10,0.6)'); rg.addColorStop(1, hot ? 'rgba(255,196,60,0)' : 'rgba(200,40,10,0)');
      g.fillStyle = rg; g.fillRect(x - rr, y - rr, rr * 2, rr * 2);
    });
  }
  for (let i = 0; i < 16; i++) {
    const x = R() * 256, y = R() * 256, r = 14 + R() * 24;
    const pts = polyPts(0, 0, r, 7, R, 0.35, 0.8);
    wrap(g, 256, () => {
      g.save(); g.translate(x, y); pathPts(g, pts);
      g.fillStyle = 'rgba(90,20,8,0.8)'; g.fill(); g.strokeStyle = 'rgba(255,214,90,0.95)'; g.lineWidth = 3.5; g.stroke(); g.restore();
    });
  }
  for (let i = 0; i < 40; i++) { const x = R() * 256, y = R() * 256; g.fillStyle = 'rgba(255,250,200,0.85)'; g.beginPath(); g.arc(x, y, 1 + R() * 2.5, 0, 7); g.fill(); }
  return c;
}

// ---------------- Erze ----------------
// Facettierter Brocken: Grundpolygon + helle Oberseite + Kontur
function chunk(g, x, y, r, base, hi, R, rot = 0) {
  const pts = polyPts(x, y, r, 6 + Math.floor(R() * 2), R, 0.35, 0.85);
  g.save();
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.save(); g.translate(2, 3.5); pathPts(g, pts); g.fill(); g.restore();
  pathPts(g, pts); g.fillStyle = shade(base, -0.15); g.fill();
  // obere Facette
  const cx = x - r * 0.12, cy = y - r * 0.18;
  const top = pts.map(([px, py]) => [cx + (px - x) * 0.62, cy + (py - y) * 0.55]);
  pathPts(g, top); g.fillStyle = base; g.fill();
  // Facettenkanten
  g.strokeStyle = rgba(hi, 0.55); g.lineWidth = 1.5;
  for (let i = 0; i < pts.length; i += 2) { g.beginPath(); g.moveTo(top[i][0], top[i][1]); g.lineTo(pts[i][0], pts[i][1]); g.stroke(); }
  // Glanz
  g.fillStyle = rgba(hi, 0.9);
  g.beginPath(); g.moveTo(top[0][0], top[0][1]);
  g.lineTo(cx - r * 0.25, cy - r * 0.2); g.lineTo(top[1 % top.length][0], top[1 % top.length][1]); g.closePath(); g.fill();
  g.beginPath(); g.ellipse(cx - r * 0.2, cy - r * 0.15, r * 0.22, r * 0.12, -0.6, 0, 7); g.fill();
  pathPts(g, pts); g.strokeStyle = OUT; g.lineWidth = 2.6; g.lineJoin = 'round'; g.stroke();
  g.restore();
}

// Prismen-Kristall (Amethyst, Smaragd)
function prism(g, x, y, h, w, ang, base, hi) {
  g.save(); g.translate(x, y); g.rotate(ang);
  const top = -h, sh = -h + w * 0.9;
  // Schatten
  g.fillStyle = 'rgba(0,0,0,0.3)';
  g.beginPath(); g.moveTo(-w + 3, 3); g.lineTo(-w + 3, sh + 3); g.lineTo(3, top + 3); g.lineTo(w + 3, sh + 3); g.lineTo(w + 3, 3); g.closePath(); g.fill();
  // linke Fläche
  g.beginPath(); g.moveTo(-w, 0); g.lineTo(-w, sh); g.lineTo(0, top); g.lineTo(0, 0); g.closePath();
  g.fillStyle = shade(base, 0.15); g.fill();
  // rechte Fläche
  g.beginPath(); g.moveTo(0, 0); g.lineTo(0, top); g.lineTo(w, sh); g.lineTo(w, 0); g.closePath();
  g.fillStyle = shade(base, -0.25); g.fill();
  // Spitze-Facetten
  g.beginPath(); g.moveTo(-w, sh); g.lineTo(0, top); g.lineTo(-w * 0.2, sh + w * 0.2); g.closePath(); g.fillStyle = rgba(hi, 0.85); g.fill();
  // Glanzstreifen
  g.fillStyle = 'rgba(255,255,255,0.55)';
  g.beginPath(); g.moveTo(-w * 0.75, -h * 0.15); g.lineTo(-w * 0.75, sh + 2); g.lineTo(-w * 0.5, sh); g.lineTo(-w * 0.5, -h * 0.2); g.closePath(); g.fill();
  // Kontur
  g.beginPath(); g.moveTo(-w, 0); g.lineTo(-w, sh); g.lineTo(0, top); g.lineTo(w, sh); g.lineTo(w, 0); g.closePath();
  g.strokeStyle = OUT; g.lineWidth = 2.4; g.lineJoin = 'round'; g.stroke();
  g.beginPath(); g.moveTo(0, 0); g.lineTo(0, top); g.strokeStyle = 'rgba(28,16,10,0.4)'; g.lineWidth = 1.2; g.stroke();
  g.restore();
}

// Brillant-Schliff (Rubin, Diamant, Kernkristall)
function brilliant(g, x, y, r, base, hi, ang = 0) {
  g.save(); g.translate(x, y); g.rotate(ang);
  const crownY = -r * 0.35, tableW = r * 0.5, girdleY = -r * 0.05;
  const P = {
    tl: [-tableW, -r * 0.75], tr: [tableW, -r * 0.75],
    gl: [-r, crownY], gr: [r, crownY], bot: [0, r],
  };
  g.fillStyle = 'rgba(0,0,0,0.3)';
  g.beginPath(); g.moveTo(P.tl[0] + 3, P.tl[1] + 4); g.lineTo(P.tr[0] + 3, P.tr[1] + 4); g.lineTo(P.gr[0] + 3, P.gr[1] + 4); g.lineTo(3, r + 4); g.lineTo(P.gl[0] + 3, P.gl[1] + 4); g.closePath(); g.fill();
  const face = (pts, col) => { g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.closePath(); g.fillStyle = col; g.fill(); };
  // Krone
  face([P.tl, P.tr, P.gr, P.gl], shade(base, 0.1));
  face([P.tl, P.tr, [r * 0.3, crownY], [-r * 0.3, crownY]], shade(base, 0.35));
  face([P.gl, P.tl, [-r * 0.3, crownY]], rgba(hi, 0.9));
  face([P.tr, P.gr, [r * 0.3, crownY]], shade(base, -0.1));
  // Pavillon
  face([P.gl, [-r * 0.3, crownY], P.bot], shade(base, -0.05));
  face([[-r * 0.3, crownY], [r * 0.3, crownY], P.bot], shade(base, -0.25));
  face([[r * 0.3, crownY], P.gr, P.bot], shade(base, -0.45));
  // Glanz
  g.fillStyle = 'rgba(255,255,255,0.8)';
  g.beginPath(); g.moveTo(-tableW * 0.6, -r * 0.68); g.lineTo(-tableW * 0.1, -r * 0.68); g.lineTo(-tableW * 0.45, -r * 0.45); g.closePath(); g.fill();
  // Konturen
  g.strokeStyle = 'rgba(28,16,10,0.35)'; g.lineWidth = 1.2;
  g.beginPath(); g.moveTo(P.gl[0], P.gl[1]); g.lineTo(P.gr[0], P.gr[1]);
  g.moveTo(-r * 0.3, crownY); g.lineTo(0, r); g.lineTo(r * 0.3, crownY); g.stroke();
  g.beginPath(); g.moveTo(P.tl[0], P.tl[1]); g.lineTo(P.tr[0], P.tr[1]); g.lineTo(P.gr[0], P.gr[1]); g.lineTo(0, r); g.lineTo(P.gl[0], P.gl[1]); g.closePath();
  g.strokeStyle = OUT; g.lineWidth = 2.6; g.lineJoin = 'round'; g.stroke();
  g.restore();
}

function sparkle(g, x, y, r, col = '#ffffff') {
  g.fillStyle = col;
  g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r * 0.2, y - r * 0.2); g.lineTo(x + r, y); g.lineTo(x + r * 0.2, y + r * 0.2);
  g.lineTo(x, y + r); g.lineTo(x - r * 0.2, y + r * 0.2); g.lineTo(x - r, y); g.lineTo(x - r * 0.2, y - r * 0.2); g.closePath(); g.fill();
}

export function drawOre(g, ore, cx, cy, size, seed) {
  const R = rnd(seed), k = size / OBJ;
  g.save(); g.translate(cx, cy); g.scale(k, k);
  const id = ore.id;
  if (ore.shape === 'pearl') {
    drawPearls(g, ore);
  } else if (ore.shape === 'opal') {
    // schillernde, abgerundete Opal-Kiesel
    const items = [[0, 4, 24], [-22, -10, 15], [20, -14, 13]];
    for (const [x, y, r] of items) {
      const pts = polyPts(x, y, r, 9, R, 0.18, 0.85);
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.save(); g.translate(2, 3.5); pathPts(g, pts); g.fill(); g.restore();
      pathPts(g, pts);
      const gr = g.createLinearGradient(x - r, y - r, x + r, y + r);
      gr.addColorStop(0, '#ffd6f4'); gr.addColorStop(0.3, '#c8f4ff'); gr.addColorStop(0.55, '#d8ffd0'); gr.addColorStop(0.8, '#ffe9b8'); gr.addColorStop(1, '#e2c8ff');
      g.fillStyle = gr; g.fill();
      g.save(); pathPts(g, pts); g.clip();
      for (let i = 0; i < 5; i++) { g.fillStyle = ['rgba(255,80,200,0.35)', 'rgba(60,200,255,0.35)', 'rgba(120,255,120,0.3)'][i % 3]; g.beginPath(); g.arc(x + (R() - 0.5) * r * 1.4, y + (R() - 0.5) * r * 1.2, r * (0.2 + R() * 0.2), 0, 7); g.fill(); }
      g.restore();
      g.fillStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); g.ellipse(x - r * 0.3, y - r * 0.35, r * 0.3, r * 0.15, -0.5, 0, 7); g.fill();
      pathPts(g, pts); g.strokeStyle = OUT; g.lineWidth = 2.6; g.lineJoin = 'round'; g.stroke();
    }
    sparkle(g, 14, -24, 7);
  } else if (ore.shape === 'prism') {
    const n = 4 + Math.floor(R() * 2);
    const items = [];
    for (let i = 0; i < n; i++) items.push([(R() - 0.5) * 50, 18 + R() * 16, 26 + R() * 26, 8 + R() * 4, (R() - 0.5) * 0.9]);
    items.sort((a, b) => b[2] - a[2]);
    // Sockel
    chunk(g, 0, 22, 26, mix(ore.color, '#3a3048', 0.6), '#9a8ac0', R);
    for (const [x, y, h, w, a] of items) prism(g, x, y, h, w, a, ore.color, ore.hi);
    sparkle(g, -14, -26, 7);
  } else if (ore.shape === 'gem') {
    const n = id === 'corestone' ? 2 : 3;
    const items = [];
    for (let i = 0; i < n; i++) items.push([(R() - 0.5) * 46, (R() - 0.5) * 30 + 4, 16 + R() * 8, (R() - 0.5) * 0.6]);
    items.sort((a, b) => a[2] - b[2]);
    if (id === 'corestone') items[items.length - 1][2] = 26;
    for (const [x, y, r, a] of items) brilliant(g, x, y, r, ore.color, ore.hi, a);
    sparkle(g, 16, -22, 8); sparkle(g, -20, 8, 5);
  } else {
    const n = 3 + Math.floor(R() * 2);
    const items = [];
    const ring = R() * 6.283;
    for (let i = 0; i < n; i++) {
      const a = ring + (i / n) * 6.283, d = i === 0 ? 0 : 20 + R() * 8;
      items.push([Math.cos(a) * d, Math.sin(a) * d * 0.85, (i === 0 ? 19 : 13) + R() * 6 + (ore.shape === 'chunk' ? 2 : 0)]);
    }
    items.sort((a, b) => a[1] - b[1]);
    for (const [x, y, r] of items) chunk(g, x, y, r, ore.color, ore.hi, R);
    if (id === 'gold' || id === 'silver' || id === 'platinum' || id === 'jade') sparkle(g, 12, -18, 7);
  }
  g.restore();
}

function oreSprite(oi, variant) {
  const c = cv(OBJ), g = c.getContext('2d');
  drawOre(g, ORES[oi], OBJ / 2, OBJ / 2, OBJ, oi * 31 + variant * 7 + 5);
  return c;
}

function boulderSprite(zi, variant) {
  const z = ZONES[zi];
  const c = cv(OBJ), g = c.getContext('2d'), R = rnd(zi * 50 + variant + 900);
  const base = mix(mix(z.dark, '#8a93a3', 0.55), z.base, 0.15);
  const cx = OBJ / 2, cy = OBJ / 2 + 2, r = OBJ * 0.42;
  const pts = polyPts(cx, cy, r, 9, R, 0.22, 0.92);
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.save(); g.translate(3, 5); pathPts(g, pts); g.fill(); g.restore();
  pathPts(g, pts);
  const gr = g.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  gr.addColorStop(0, shade(base, 0.3)); gr.addColorStop(1, shade(base, -0.35));
  g.fillStyle = gr; g.fill();
  // Facetten
  g.save(); pathPts(g, pts); g.clip();
  for (let i = 0; i < 6; i++) {
    const a = R() * 6.283, d = r * (0.2 + R() * 0.5);
    const fx = cx + Math.cos(a) * d, fy = cy + Math.sin(a) * d;
    const f = polyPts(fx, fy, r * (0.25 + R() * 0.2), 5, R, 0.4);
    pathPts(g, f); g.fillStyle = R() < 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.14)'; g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1.5; g.stroke();
  }
  // Glanzkante oben links
  g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = 4;
  g.beginPath(); g.arc(cx - r * 0.1, cy - r * 0.05, r * 0.82, Math.PI * 1.05, Math.PI * 1.55); g.stroke();
  // Risse
  g.strokeStyle = 'rgba(20,15,15,0.5)'; g.lineWidth = 2;
  g.beginPath(); let x = cx + (R() - 0.5) * r, y = cy - r * 0.6; g.moveTo(x, y);
  for (let i = 0; i < 4; i++) { x += (R() - 0.5) * 18; y += r * 0.3; g.lineTo(x, y); } g.stroke();
  g.restore();
  pathPts(g, pts); g.strokeStyle = OUT; g.lineWidth = 3.2; g.lineJoin = 'round'; g.stroke();
  return c;
}

function fuelSprite() {
  const c = cv(OBJ), g = c.getContext('2d');
  g.translate(OBJ / 2, OBJ / 2 + 4); g.rotate(-0.16);
  const w = 42, h = 50;
  g.fillStyle = 'rgba(0,0,0,0.35)'; roundRect(g, -w / 2 + 4, -h / 2 + 5, w, h, 9); g.fill();
  const gr = g.createLinearGradient(-w / 2, 0, w / 2, 0);
  gr.addColorStop(0, '#ff7a5c'); gr.addColorStop(0.35, '#f0382a'); gr.addColorStop(1, '#a8160e');
  roundRect(g, -w / 2, -h / 2, w, h, 9); g.fillStyle = gr; g.fill();
  g.strokeStyle = OUT; g.lineWidth = 3; g.stroke();
  // Prägung X
  g.strokeStyle = 'rgba(110,10,5,0.75)'; g.lineWidth = 4; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-10, -8); g.lineTo(10, 14); g.moveTo(10, -8); g.lineTo(-10, 14); g.stroke();
  // Griff + Deckel
  g.fillStyle = '#c21f14'; roundRect(g, -w / 2 + 4, -h / 2 - 9, 20, 10, 4); g.fill(); g.strokeStyle = OUT; g.lineWidth = 2.5; g.stroke();
  g.fillStyle = '#ffd23f'; roundRect(g, 6, -h / 2 - 10, 11, 11, 3); g.fill(); g.stroke();
  // Glanz
  g.fillStyle = 'rgba(255,255,255,0.55)'; roundRect(g, -w / 2 + 5, -h / 2 + 5, 6, h - 14, 3); g.fill();
  return c;
}

function gasSprite() {
  const c = cv(OBJ), g = c.getContext('2d'), R = rnd(77);
  const bubbles = [];
  for (let i = 0; i < 7; i++) bubbles.push([OBJ / 2 + (R() - 0.5) * 56, OBJ / 2 + (R() - 0.5) * 50, 8 + R() * 12]);
  bubbles.sort((a, b) => a[2] - b[2]);
  for (const [x, y, r] of bubbles) {
    const gr = g.createRadialGradient(x - r * 0.35, y - r * 0.35, 1, x, y, r);
    gr.addColorStop(0, '#f4ffc2'); gr.addColorStop(0.5, '#a6ee4a'); gr.addColorStop(1, '#4f9a1c');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.strokeStyle = '#1f4a0a'; g.lineWidth = 2.4; g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.8)'; g.beginPath(); g.ellipse(x - r * 0.35, y - r * 0.4, r * 0.28, r * 0.16, -0.6, 0, 7); g.fill();
  }
  return c;
}

export function drawRelicIcon(g, id, cx, cy, size) {
  const k = size / 40;
  g.save(); g.translate(cx, cy); g.scale(k, k);
  g.lineJoin = 'round'; g.lineCap = 'round';
  const O = (w = 2.5) => { g.strokeStyle = 'rgba(20,12,4,0.9)'; g.lineWidth = w; g.stroke(); };
  switch (id) {
    case 'ammonite': {
      g.beginPath(); g.arc(0, 0, 15, 0, 7); g.fillStyle = '#e9cfa0'; g.fill(); O();
      g.beginPath();
      for (let a = 0; a < 15; a += 0.2) { const r = 1.2 * Math.exp(a * 0.17); const x = Math.cos(a) * r, y = Math.sin(a) * r; a ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.strokeStyle = '#8a6a3a'; g.lineWidth = 2; g.stroke();
      break;
    }
    case 'coin':
      g.beginPath(); g.arc(0, 0, 15, 0, 7); g.fillStyle = '#f2b632'; g.fill(); O();
      g.beginPath(); g.arc(0, 0, 10.5, 0, 7); g.strokeStyle = '#a8761a'; g.lineWidth = 2; g.stroke();
      g.fillStyle = '#a8761a'; g.font = 'bold 14px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$', 0, 1);
      g.fillStyle = 'rgba(255,255,255,0.6)'; g.beginPath(); g.ellipse(-6, -7, 4, 2, -0.6, 0, 7); g.fill();
      break;
    case 'tooth':
      g.beginPath(); g.moveTo(-8, -14); g.quadraticCurveTo(0, -18, 8, -14); g.quadraticCurveTo(6, 6, 0, 17); g.quadraticCurveTo(-6, 6, -8, -14);
      g.fillStyle = '#f4ecd8'; g.fill(); O();
      g.beginPath(); g.moveTo(-3, -10); g.quadraticCurveTo(-1, 2, 0, 10); g.strokeStyle = 'rgba(0,0,0,0.18)'; g.lineWidth = 2; g.stroke();
      break;
    case 'gear': {
      g.beginPath();
      for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, r = i % 2 ? 11 : 16; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      g.closePath(); g.fillStyle = '#b0623a'; g.fill(); O();
      g.beginPath(); g.arc(0, 0, 4.5, 0, 7); g.fillStyle = '#3a2010'; g.fill();
      break;
    }
    case 'trilobite':
      g.beginPath(); g.ellipse(0, 0, 11, 16, 0, 0, 7); g.fillStyle = '#9c8a72'; g.fill(); O();
      for (let i = -10; i <= 12; i += 4) { g.beginPath(); g.moveTo(-10, i); g.lineTo(10, i); g.strokeStyle = 'rgba(40,30,20,0.6)'; g.lineWidth = 1.5; g.stroke(); }
      g.beginPath(); g.moveTo(0, -16); g.lineTo(0, 16); g.stroke();
      break;
    case 'amber':
      g.beginPath(); g.moveTo(0, -17); g.quadraticCurveTo(14, 0, 9, 10); g.quadraticCurveTo(0, 18, -9, 10); g.quadraticCurveTo(-14, 0, 0, -17);
      g.fillStyle = '#f59b1b'; g.fill(); O();
      g.fillStyle = '#5a2c05'; g.beginPath(); g.ellipse(0, 3, 3, 1.8, 0.5, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,240,200,0.7)'; g.beginPath(); g.ellipse(-4, -6, 2.5, 5, 0.4, 0, 7); g.fill();
      break;
    case 'geode':
      g.beginPath(); g.arc(0, 0, 16, 0, 7); g.fillStyle = '#6e6a66'; g.fill(); O();
      g.beginPath(); g.arc(0, 0, 11, 0, 7); g.fillStyle = '#7b4bd6'; g.fill();
      for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; g.beginPath(); g.moveTo(Math.cos(a) * 11, Math.sin(a) * 11); g.lineTo(Math.cos(a + 0.3) * 4, Math.sin(a + 0.3) * 4); g.strokeStyle = '#d8c2ff'; g.lineWidth = 1.5; g.stroke(); }
      break;
    case 'watch':
      g.beginPath(); g.arc(0, 3, 14, 0, 7); g.fillStyle = '#f2c240'; g.fill(); O();
      g.beginPath(); g.arc(0, 3, 10, 0, 7); g.fillStyle = '#fff8e0'; g.fill();
      g.beginPath(); g.moveTo(0, 3); g.lineTo(0, -4); g.moveTo(0, 3); g.lineTo(5, 5); g.strokeStyle = '#333'; g.lineWidth = 1.8; g.stroke();
      g.beginPath(); g.arc(0, -13, 3.5, 0, 7); g.strokeStyle = '#f2c240'; g.lineWidth = 2.5; g.stroke();
      break;
    case 'meteor':
      g.beginPath();
      for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, r = 13 + Math.sin(i * 2.7) * 3; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      g.closePath(); g.fillStyle = '#4a4a55'; g.fill(); O();
      g.fillStyle = '#2a2a33'; [[-4, -3, 3], [5, 2, 2.5], [-2, 6, 2]].forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); });
      g.fillStyle = '#7fdcff'; g.fillRect(3, -8, 3, 3);
      break;
    case 'tusk':
      g.beginPath(); g.moveTo(-14, 12); g.quadraticCurveTo(-12, -12, 14, -14); g.quadraticCurveTo(-4, -4, -8, 14); g.closePath();
      g.fillStyle = '#efe4c8'; g.fill(); O();
      break;
    case 'starshard':
      g.beginPath();
      for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283 - 1.5708, r = i % 2 ? 7 : 17; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      g.closePath(); g.fillStyle = '#ffe680'; g.fill(); O();
      g.fillStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.arc(-2, -4, 3, 0, 7); g.fill();
      break;
    case 'heart':
      g.beginPath(); g.moveTo(0, 15); g.bezierCurveTo(-20, 0, -12, -18, 0, -7); g.bezierCurveTo(12, -18, 20, 0, 0, 15);
      g.fillStyle = '#ff6a3a'; g.fill(); O();
      g.fillStyle = 'rgba(255,240,150,0.8)'; g.beginPath(); g.arc(-6, -5, 3.5, 0, 7); g.fill();
      break;
    case 'fern':
      g.beginPath(); g.ellipse(0, 0, 13, 17, 0, 0, 7); g.fillStyle = '#b9a88a'; g.fill(); O();
      g.strokeStyle = '#5a6b3a'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 13); g.lineTo(0, -13); g.stroke();
      for (let i = -10; i <= 8; i += 4) { g.beginPath(); g.moveTo(0, i); g.quadraticCurveTo(5, i - 3, 9 - Math.abs(i) * 0.3, i - 5); g.moveTo(0, i); g.quadraticCurveTo(-5, i - 3, -9 + Math.abs(i) * 0.3, i - 5); g.stroke(); }
      break;
    case 'sharktooth':
      g.beginPath(); g.moveTo(-12, 12); g.lineTo(0, -16); g.lineTo(12, 12); g.quadraticCurveTo(0, 6, -12, 12);
      g.fillStyle = '#7a8a96'; g.fill(); O();
      g.fillStyle = '#4a5560'; g.beginPath(); g.moveTo(-12, 12); g.quadraticCurveTo(0, 6, 12, 12); g.lineTo(9, 15); g.lineTo(-9, 15); g.closePath(); g.fill(); O(2);
      g.strokeStyle = 'rgba(255,255,255,0.4)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-4, 4); g.lineTo(0, -10); g.stroke();
      break;
    case 'ring':
      g.beginPath(); g.arc(0, 4, 12, 0, 7); g.lineWidth = 6.5; g.strokeStyle = 'rgba(20,12,4,0.9)'; g.stroke();
      g.lineWidth = 4; g.strokeStyle = '#f2c240'; g.stroke();
      g.beginPath(); g.moveTo(-6, -8); g.lineTo(0, -16); g.lineTo(6, -8); g.lineTo(0, -4); g.closePath(); g.fillStyle = '#ff4a6a'; g.fill(); O(2);
      g.fillStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.arc(-2, -10, 1.6, 0, 7); g.fill();
      break;
    case 'key':
      g.beginPath(); g.arc(-8, -6, 7.5, 0, 7); g.fillStyle = '#d9a640'; g.fill(); O();
      g.beginPath(); g.arc(-8, -6, 3, 0, 7); g.fillStyle = '#5a3a10'; g.fill();
      g.fillStyle = '#d9a640'; g.beginPath(); g.rect(-3, -8, 20, 5); g.fill(); O(2.2);
      g.beginPath(); g.rect(10, -3, 3, 6); g.rect(15, -3, 3, 4); g.fill(); O(1.8);
      break;
    case 'goblet':
      g.beginPath(); g.moveTo(-11, -14); g.lineTo(11, -14); g.quadraticCurveTo(11, 2, 2, 4); g.lineTo(2, 10); g.lineTo(9, 15); g.lineTo(-9, 15); g.lineTo(-2, 10); g.lineTo(-2, 4); g.quadraticCurveTo(-11, 2, -11, -14);
      g.fillStyle = '#f2c240'; g.fill(); O();
      g.fillStyle = '#3aa0ff'; g.beginPath(); g.arc(0, -6, 3, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(-8, -12, 3, 9);
      break;
    case 'pickaxe':
      g.save(); g.rotate(-0.6);
      g.fillStyle = '#9a6a3a'; g.fillRect(-2.5, -6, 5, 24); g.strokeStyle = 'rgba(20,12,4,0.9)'; g.lineWidth = 2.2; g.strokeRect(-2.5, -6, 5, 24);
      g.beginPath(); g.moveTo(-17, -4); g.quadraticCurveTo(0, -16, 17, -4); g.quadraticCurveTo(0, -10, -17, -4); g.fillStyle = '#b8c2cc'; g.fill(); O(2.2);
      g.restore();
      break;
    case 'compass':
      g.beginPath(); g.arc(0, 0, 15, 0, 7); g.fillStyle = '#c98a3a'; g.fill(); O();
      g.beginPath(); g.arc(0, 0, 11, 0, 7); g.fillStyle = '#fff6e0'; g.fill();
      g.beginPath(); g.moveTo(0, -9); g.lineTo(3, 0); g.lineTo(-3, 0); g.closePath(); g.fillStyle = '#e8352b'; g.fill();
      g.beginPath(); g.moveTo(0, 9); g.lineTo(3, 0); g.lineTo(-3, 0); g.closePath(); g.fillStyle = '#3a4a5a'; g.fill();
      g.fillStyle = '#333'; g.beginPath(); g.arc(0, 0, 1.6, 0, 7); g.fill();
      break;
    case 'lantern':
      g.fillStyle = '#3a3846'; g.beginPath(); g.rect(-9, -12, 18, 4); g.rect(-9, 10, 18, 4); g.fill();
      g.beginPath(); g.rect(-7, -8, 14, 18); g.fillStyle = '#ffd86a'; g.fill(); O(2.2);
      g.fillStyle = '#ff9a1f'; g.beginPath(); g.ellipse(0, 3, 3, 5, 0, 0, 7); g.fill();
      g.strokeStyle = 'rgba(20,12,4,0.9)'; g.lineWidth = 2.2; g.beginPath(); g.arc(0, -14, 5, Math.PI, 0); g.stroke();
      g.beginPath(); g.rect(-9, -12, 18, 4); g.rect(-9, 10, 18, 4); g.stroke();
      break;
    case 'radio':
      g.beginPath(); g.rect(-15, -9, 30, 21); g.fillStyle = '#b0623a'; g.fill(); O();
      g.beginPath(); g.arc(-6, 2, 6, 0, 7); g.fillStyle = '#3a2a1a'; g.fill();
      g.fillStyle = '#ffd23f'; g.fillRect(3, -4, 9, 4); g.fillStyle = '#efe4c8'; g.beginPath(); g.arc(7, 6, 2.5, 0, 7); g.fill();
      g.strokeStyle = 'rgba(20,12,4,0.9)'; g.lineWidth = 2; g.beginPath(); g.moveTo(8, -9); g.lineTo(14, -17); g.stroke();
      break;
    case 'moonrock':
      g.beginPath();
      for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283, r = 14 + Math.sin(i * 3.1) * 2.5; g.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.9); }
      g.closePath(); g.fillStyle = '#b8bccb'; g.fill(); O();
      g.fillStyle = '#8a8e9e'; [[-5, -3, 3.5], [5, 4, 2.6], [3, -7, 2]].forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); });
      g.fillStyle = 'rgba(255,255,255,0.6)'; g.beginPath(); g.arc(-8, -8, 2, 0, 7); g.fill();
      break;
    case 'robot':
      g.beginPath(); g.rect(-11, -6, 22, 18); g.fillStyle = '#9fb2c4'; g.fill(); O();
      g.beginPath(); g.rect(-8, -16, 16, 11); g.fillStyle = '#c9d6e2'; g.fill(); O(2.2);
      g.fillStyle = '#2fd6ff'; g.beginPath(); g.arc(-3.5, -10.5, 2, 0, 7); g.arc(3.5, -10.5, 2, 0, 7); g.fill();
      g.fillStyle = '#e8352b'; g.fillRect(-4, 1, 8, 4);
      g.strokeStyle = 'rgba(20,12,4,0.9)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -16); g.lineTo(0, -20); g.stroke();
      g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(0, -21, 2, 0, 7); g.fill();
      break;
    case 'crown':
      g.beginPath(); g.moveTo(-15, 10); g.lineTo(-15, -8); g.lineTo(-7, 0); g.lineTo(0, -14); g.lineTo(7, 0); g.lineTo(15, -8); g.lineTo(15, 10); g.closePath();
      g.fillStyle = '#f2c240'; g.fill(); O();
      g.fillStyle = '#e8352b'; g.beginPath(); g.arc(0, 4, 3, 0, 7); g.fill();
      g.fillStyle = '#3aa0ff'; g.beginPath(); g.arc(-8, 5, 2.2, 0, 7); g.arc(8, 5, 2.2, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(-13, -4, 2.5, 12);
      break;
    default: drawPlanetRelic(g, id);
  }
  g.restore();
}

function relicSprite(ri) {
  const c = cv(OBJ), g = c.getContext('2d');
  const gr = g.createRadialGradient(OBJ / 2, OBJ / 2, 4, OBJ / 2, OBJ / 2, OBJ / 2);
  gr.addColorStop(0, 'rgba(255,236,150,0.9)'); gr.addColorStop(0.55, 'rgba(255,200,80,0.35)'); gr.addColorStop(1, 'rgba(255,200,80,0)');
  g.fillStyle = gr; g.fillRect(0, 0, OBJ, OBJ);
  drawRelicIcon(g, RELICS[ri].id, OBJ / 2, OBJ / 2, 62);
  sparkle(g, OBJ / 2 + 24, OBJ / 2 - 24, 8);
  return c;
}

function crackSprites() {
  const out = [];
  for (let stage = 1; stage <= 3; stage++) {
    const c = cv(), g = c.getContext('2d'), R = rnd(stage * 17);
    g.lineCap = 'round'; g.lineJoin = 'round';
    const branches = 2 + stage * 2;
    const lines = [];
    for (let b = 0; b < branches; b++) {
      let x = S / 2 + (R() - 0.5) * 8, y = S / 2 + (R() - 0.5) * 8;
      const a = R() * 6.283, len = 10 + stage * 8, pts = [[x, y]];
      for (let i = 0; i < 4; i++) { x += Math.cos(a + (R() - 0.5)) * len / 4; y += Math.sin(a + (R() - 0.5)) * len / 4; pts.push([x, y]); }
      lines.push(pts);
    }
    for (const [col, w, off] of [['rgba(255,255,255,0.35)', 3.5, 1.2], ['rgba(20,10,5,0.8)', 2.4, 0]]) {
      g.strokeStyle = col; g.lineWidth = w;
      for (const pts of lines) { g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(a + off, b + off) : g.moveTo(a + off, b + off))); g.stroke(); }
    }
    out.push(c);
  }
  return out;
}

export function buildSprites() {
  const V = 3;
  // nothing is painted here: each sprite is drawn the first time it is read (see lazy.js)
  const sp = {
    ground: lazyList(ZONES.length, (i) => groundPattern(ZONES[i], i)),
    wall: lazyList(ZONES.length, (i) => wallPattern(ZONES[i], i)),
    ore: lazyList(ORES.length, (oi) => Array.from({ length: V }, (_, v) => oreSprite(oi, v))),
    boulder: lazyList(ZONES.length, (zi) => Array.from({ length: V }, (_, v) => boulderSprite(zi, v))),
    relic: lazyList(RELICS.length, (i) => relicSprite(i)),
    // Erz-Icons fürs HUD (aus denselben Zeichenfunktionen)
    oreIcon: lazyList(ORES.length, (i) => {
      const c = cv(56), g = c.getContext('2d');
      drawOre(g, ORES[i], 28, 30, 62, i * 31 + 5);
      return c;
    }),
  };
  return lazyProps(sp, { bedrock: bedrockPattern, lava: lavaPattern, cracks: crackSprites, fuel: fuelSprite, gas: gasSprite, chest: chestSprite });
}
