// Zusätzliche Grafiken: Perlen-Erze, Schatztruhe, Planeten-Fundstücke, Planeten-Globen.
const OUT = 'rgba(28,16,10,0.95)';

function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

// Glänzende Kugeln (Mondstein, Eisperle). Koordinaten im 112er-Objektraum, Ursprung Mitte.
export function drawPearls(g, ore) {
  const items = [[-6, 6, 20], [19, -12, 13], [-24, -16, 11], [20, 18, 9]];
  for (const [x, y, r] of items) {
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.arc(x + 2, y + 3.5, r, 0, 7); g.fill();
    const gr = g.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.1, x, y, r);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.35, ore.hi); gr.addColorStop(1, ore.color);
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.strokeStyle = OUT; g.lineWidth = 2.4; g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.ellipse(x - r * 0.35, y - r * 0.4, r * 0.28, r * 0.16, -0.6, 0, 7); g.fill();
  }
}

// Schatztruhe (im 112er-Objektraum gezeichnet)
export function chestSprite() {
  const c = document.createElement('canvas'); c.width = c.height = 112;
  const g = c.getContext('2d');
  g.translate(56, 60); g.lineJoin = 'round';
  // Glanz dahinter
  const gl = g.createRadialGradient(0, 0, 4, 0, 0, 54);
  gl.addColorStop(0, 'rgba(255,230,120,0.75)'); gl.addColorStop(1, 'rgba(255,200,80,0)');
  g.fillStyle = gl; g.fillRect(-56, -60, 112, 112);
  // Kasten
  const wood = g.createLinearGradient(0, -6, 0, 26); wood.addColorStop(0, '#b46a2e'); wood.addColorStop(1, '#7a3e16');
  rr(g, -30, -6, 60, 32, 5); g.fillStyle = wood; g.fill(); g.strokeStyle = OUT; g.lineWidth = 3; g.stroke();
  // Deckel
  g.beginPath(); g.moveTo(-30, -6); g.lineTo(-30, -16); g.quadraticCurveTo(0, -36, 30, -16); g.lineTo(30, -6); g.closePath();
  const lid = g.createLinearGradient(0, -30, 0, -6); lid.addColorStop(0, '#c97a38'); lid.addColorStop(1, '#8a4a1c');
  g.fillStyle = lid; g.fill(); g.stroke();
  // Goldbeschläge
  g.fillStyle = '#ffd23f';
  for (const x of [-24, 18]) { rr(g, x, -24, 6, 50, 2); g.fill(); g.lineWidth = 2; g.stroke(); }
  rr(g, -32, -8, 64, 6, 2); g.fill(); g.stroke();
  rr(g, -7, -10, 14, 14, 3); g.fill(); g.stroke();
  g.fillStyle = '#5a3a00'; g.beginPath(); g.arc(0, -4, 2.2, 0, 7); g.fill(); g.fillRect(-1, -3, 2, 5);
  // Münzen, die herausschauen
  for (const [x, y] of [[-14, -14], [10, -16], [-2, -19]]) {
    g.fillStyle = '#ffe066'; g.beginPath(); g.ellipse(x, y, 5, 3, 0, 0, 7); g.fill(); g.strokeStyle = '#8a5a00'; g.lineWidth = 1.4; g.stroke();
  }
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.beginPath(); g.moveTo(24, -30); g.lineTo(26, -26); g.lineTo(30, -24); g.lineTo(26, -22); g.lineTo(24, -18); g.lineTo(22, -22); g.lineTo(18, -24); g.lineTo(22, -26); g.closePath(); g.fill();
  return c;
}

// Planeten-Fundstücke (Ursprung Mitte, Größe ~40)
export function drawPlanetRelic(g, id) {
  const O = (w = 2.5) => { g.strokeStyle = OUT; g.lineWidth = w; g.stroke(); };
  switch (id) {
    case 'flag':
      g.strokeStyle = OUT; g.lineWidth = 3; g.beginPath(); g.moveTo(-10, 16); g.lineTo(-10, -16); g.stroke();
      g.beginPath(); g.rect(-10, -16, 24, 14); g.fillStyle = '#e8eef8'; g.fill(); O(2);
      g.fillStyle = '#2f6bff'; g.fillRect(-10, -16, 9, 7); g.fillStyle = '#ff4a4a'; for (let i = 0; i < 3; i++) g.fillRect(-1, -14 + i * 4, 15, 1.6);
      g.fillStyle = '#9aa0b4'; g.beginPath(); g.ellipse(-10, 16, 9, 3, 0, 0, 7); g.fill();
      break;
    case 'probe':
      g.fillStyle = '#5a8cff'; g.fillRect(-20, -5, 12, 10); g.fillRect(8, -5, 12, 10);
      g.strokeStyle = OUT; g.lineWidth = 2; g.strokeRect(-20, -5, 12, 10); g.strokeRect(8, -5, 12, 10);
      g.beginPath(); g.arc(0, 0, 8, 0, 7); g.fillStyle = '#ffd23f'; g.fill(); O(2.2);
      g.beginPath(); g.moveTo(0, -8); g.lineTo(0, -16); g.stroke(); g.fillStyle = '#ff4a4a'; g.beginPath(); g.arc(0, -17, 2.5, 0, 7); g.fill();
      break;
    case 'helmet':
      g.beginPath(); g.arc(0, 0, 15, 0, 7); g.fillStyle = '#f2f4f8'; g.fill(); O();
      g.beginPath(); g.ellipse(0, 1, 10, 8, 0, 0, 7);
      { const gr = g.createLinearGradient(-10, -8, 10, 8); gr.addColorStop(0, '#ffd88a'); gr.addColorStop(1, '#c87a1a'); g.fillStyle = gr; } g.fill(); O(2);
      g.fillStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.ellipse(-4, -3, 3, 1.6, -0.5, 0, 7); g.fill();
      break;
    case 'rover':
      g.beginPath(); g.arc(0, 0, 15, 0, 7); g.fillStyle = '#3a3846'; g.fill(); O();
      g.beginPath(); g.arc(0, 0, 9, 0, 7); g.fillStyle = '#c9d2dc'; g.fill(); O(2);
      for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; g.beginPath(); g.moveTo(Math.cos(a) * 3, Math.sin(a) * 3); g.lineTo(Math.cos(a) * 9, Math.sin(a) * 9); g.strokeStyle = '#6a7080'; g.lineWidth = 1.6; g.stroke(); }
      g.fillStyle = '#ff6a3a'; g.beginPath(); g.arc(0, 0, 3, 0, 7); g.fill();
      break;
    case 'marsfossil':
      g.beginPath(); g.ellipse(0, 0, 15, 12, 0, 0, 7); g.fillStyle = '#c87a58'; g.fill(); O();
      g.strokeStyle = '#6e2c18'; g.lineWidth = 2;
      g.beginPath(); for (let a = 0; a < 10; a += 0.25) { const r = 0.9 * a; const x = Math.cos(a) * r, y = Math.sin(a) * r * 0.8; a ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
      for (const [x, y] of [[-10, 6], [9, -6]]) { g.beginPath(); g.arc(x, y, 2, 0, 7); g.stroke(); }
      break;
    case 'redgeode':
      g.beginPath(); g.arc(0, 0, 16, 0, 7); g.fillStyle = '#8a3a20'; g.fill(); O();
      g.beginPath(); g.arc(0, 0, 11, 0, 7); g.fillStyle = '#ff6a3a'; g.fill();
      for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; g.beginPath(); g.moveTo(Math.cos(a) * 11, Math.sin(a) * 11); g.lineTo(Math.cos(a + 0.3) * 4, Math.sin(a + 0.3) * 4); g.strokeStyle = '#ffd0b8'; g.lineWidth = 1.5; g.stroke(); }
      break;
    case 'shell':
      g.beginPath(); g.moveTo(0, 14); g.lineTo(-16, -4); g.quadraticCurveTo(0, -20, 16, -4); g.closePath();
      g.fillStyle = '#ffd8e8'; g.fill(); O();
      g.strokeStyle = '#c87a9a'; g.lineWidth = 1.6;
      for (const x of [-10, -5, 0, 5, 10]) { g.beginPath(); g.moveTo(0, 14); g.lineTo(x, -10 + Math.abs(x) * 0.4); g.stroke(); }
      break;
    case 'fishfossil':
      g.beginPath(); g.ellipse(0, 0, 17, 13, 0, 0, 7); g.fillStyle = '#9fc8e0'; g.fill(); O();
      g.strokeStyle = '#3e6a8a'; g.lineWidth = 1.8;
      g.beginPath(); g.moveTo(-10, 0); g.lineTo(8, 0); g.moveTo(8, 0); g.lineTo(13, -5); g.moveTo(8, 0); g.lineTo(13, 5); g.stroke();
      for (let x = -6; x <= 4; x += 3) { g.beginPath(); g.moveTo(x, -5); g.lineTo(x, 5); g.stroke(); }
      g.beginPath(); g.arc(-11, -1, 2, 0, 7); g.stroke();
      break;
    case 'aurora': {
      g.beginPath(); g.arc(0, 0, 15, 0, 7);
      const gr = g.createLinearGradient(-15, -15, 15, 15); gr.addColorStop(0, '#5affc8'); gr.addColorStop(0.5, '#5a8cff'); gr.addColorStop(1, '#d05aff');
      g.fillStyle = gr; g.fill(); O();
      g.fillStyle = 'rgba(255,255,255,0.75)'; g.beginPath(); g.ellipse(-5, -6, 4, 2.2, -0.6, 0, 7); g.fill();
      break;
    }
    case 'emberorb': {
      g.beginPath(); g.arc(0, 0, 15, 0, 7);
      const gr = g.createRadialGradient(-4, -4, 2, 0, 0, 15); gr.addColorStop(0, '#fff2a0'); gr.addColorStop(0.5, '#ff8a1f'); gr.addColorStop(1, '#a8200a');
      g.fillStyle = gr; g.fill(); O();
      g.strokeStyle = 'rgba(80,10,0,0.7)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-8, 4); g.lineTo(-2, 0); g.lineTo(4, 6); g.lineTo(9, 2); g.stroke();
      break;
    }
    case 'obsidian':
      g.beginPath(); g.moveTo(0, -17); g.lineTo(12, -4); g.lineTo(8, 16); g.lineTo(-8, 16); g.lineTo(-12, -4); g.closePath();
      g.fillStyle = '#1e1a2a'; g.fill(); O();
      g.fillStyle = 'rgba(160,140,255,0.5)'; g.beginPath(); g.moveTo(0, -17); g.lineTo(-12, -4); g.lineTo(-4, 2); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(3, -8); g.lineTo(5, 10); g.stroke();
      break;
    case 'planetcore': {
      g.beginPath(); g.arc(0, 0, 16, 0, 7); g.fillStyle = '#5a1a0a'; g.fill(); O();
      g.beginPath(); g.arc(0, 0, 11, 0, 7); g.fillStyle = '#ff5a1a'; g.fill();
      const gr = g.createRadialGradient(0, 0, 1, 0, 0, 7); gr.addColorStop(0, '#fffbe0'); gr.addColorStop(1, '#ffc04a');
      g.beginPath(); g.arc(0, 0, 6, 0, 7); g.fillStyle = gr; g.fill();
      break;
    }
    case 'lander': {
      // a landing probe under its striped parachute
      g.strokeStyle = OUT; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-14, -6); g.lineTo(-5, 8); g.moveTo(14, -6); g.lineTo(5, 8); g.moveTo(0, -6); g.lineTo(0, 8); g.stroke();
      g.beginPath(); g.moveTo(-16, -6); g.quadraticCurveTo(0, -26, 16, -6); g.closePath(); g.fillStyle = '#f2a93b'; g.fill(); O(2);
      g.fillStyle = '#fff3d0'; g.beginPath(); g.moveTo(-5, -6); g.quadraticCurveTo(0, -19, 5, -6); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(-8, 8); g.lineTo(8, 8); g.lineTo(5, 17); g.lineTo(-5, 17); g.closePath(); g.fillStyle = '#c9d2dc'; g.fill(); O(2);
      break;
    }
    case 'ringstone':
      g.beginPath(); g.ellipse(0, 2, 15, 11, -0.3, 0, 7); g.fillStyle = '#f4ead2'; g.fill(); O();
      g.strokeStyle = '#d8a85a'; g.lineWidth = 2.4; g.beginPath(); g.ellipse(0, 2, 19, 5, -0.3, 0, 7); g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.ellipse(-5, -3, 4, 2, -0.5, 0, 7); g.fill();
      break;
    case 'lakelily':
      g.fillStyle = '#1e3a4a'; g.beginPath(); g.ellipse(0, 10, 17, 5, 0, 0, 7); g.fill(); O(2);
      for (const a of [-1.1, -0.4, 0.4, 1.1]) { g.save(); g.rotate(a * 0.5); g.beginPath(); g.ellipse(0, -2, 5, 12, 0, 0, 7); g.fillStyle = '#ffcf7a'; g.fill(); O(1.8); g.restore() }
      g.beginPath(); g.arc(0, 4, 4, 0, 7); g.fillStyle = '#fff3c0'; g.fill();
      break;
    case 'seedpod':
      g.beginPath(); g.ellipse(0, 2, 11, 16, 0, 0, 7); g.fillStyle = '#2f8a4a'; g.fill(); O();
      g.fillStyle = '#a6ff6a'; for (const [x, y] of [[-4, -6], [4, -1], [-3, 6], [3, 10]]) { g.beginPath(); g.arc(x, y, 2.6, 0, 7); g.fill() }
      g.strokeStyle = OUT; g.lineWidth = 2.2; g.beginPath(); g.moveTo(0, -14); g.quadraticCurveTo(4, -20, 9, -19); g.stroke();
      break;
    case 'beetle':
      g.beginPath(); g.ellipse(0, 3, 12, 14, 0, 0, 7); g.fillStyle = '#1fae6a'; g.fill(); O();
      g.strokeStyle = OUT; g.lineWidth = 1.8; g.beginPath(); g.moveTo(0, -11); g.lineTo(0, 17); g.stroke();
      g.beginPath(); g.arc(0, -13, 6, 0, 7); g.fillStyle = '#0e5a34'; g.fill(); O(2);
      g.fillStyle = 'rgba(200,255,220,0.7)'; g.beginPath(); g.ellipse(-5, -1, 2.5, 6, 0.2, 0, 7); g.fill();
      break;
    case 'idol':
      g.beginPath(); g.moveTo(-10, 17); g.lineTo(-11, -8); g.quadraticCurveTo(0, -20, 11, -8); g.lineTo(10, 17); g.closePath(); g.fillStyle = '#8a8a78'; g.fill(); O();
      g.fillStyle = OUT; g.fillRect(-6, -6, 4, 3); g.fillRect(2, -6, 4, 3); g.fillRect(-4, 3, 8, 2.5);
      g.fillStyle = '#5aa84a'; g.beginPath(); g.ellipse(-6, 13, 6, 3, 0, 0, 7); g.ellipse(7, -11, 5, 2.6, 0.4, 0, 7); g.fill();
      break;
    case 'prism': {
      g.beginPath(); g.moveTo(0, -16); g.lineTo(15, 13); g.lineTo(-15, 13); g.closePath(); g.fillStyle = '#e8f8ff'; g.fill(); O();
      const cols = ['#ff5a5a', '#ffb02e', '#ffe23a', '#5ae06a', '#3fa8ff', '#7a5cff'];
      cols.forEach((c, i) => { g.strokeStyle = c; g.lineWidth = 2; g.beginPath(); g.moveTo(6, 0); g.lineTo(19, -4 + i * 2.4); g.stroke() });
      break;
    }
    case 'crystalegg':
      g.beginPath(); g.ellipse(0, 2, 12, 16, 0, 0, 7);
      { const gr = g.createLinearGradient(-12, -14, 12, 16); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.5, '#bfeaff'); gr.addColorStop(1, '#7ab8e8'); g.fillStyle = gr; } g.fill(); O();
      g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-8, -4); g.lineTo(0, 2); g.lineTo(8, -6); g.moveTo(0, 2); g.lineTo(2, 14); g.stroke();
      break;
    case 'chime':
      g.strokeStyle = OUT; g.lineWidth = 2; g.beginPath(); g.moveTo(-14, -14); g.lineTo(14, -14); g.stroke();
      for (const [x, h] of [[-10, 18], [-3, 26], [4, 22], [11, 15]]) { g.beginPath(); g.moveTo(x, -14); g.lineTo(x, -10); g.stroke(); g.beginPath(); g.moveTo(x - 2.4, -10); g.lineTo(x + 2.4, -10); g.lineTo(x, -10 + h); g.closePath(); g.fillStyle = '#c8f6ff'; g.fill(); O(1.6) }
      break;
    case 'coil':
      g.fillStyle = '#5a4a3a'; g.fillRect(-9, 10, 18, 7); g.strokeStyle = OUT; g.lineWidth = 2; g.strokeRect(-9, 10, 18, 7);
      g.fillStyle = '#c87a3a'; g.fillRect(-5, -6, 10, 16); g.strokeRect(-5, -6, 10, 16);
      g.strokeStyle = '#ffd08a'; g.lineWidth = 1.4; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(-5, -4 + i * 3); g.lineTo(5, -3 + i * 3); g.stroke() }
      g.beginPath(); g.arc(0, -11, 6, 0, 7); g.fillStyle = '#c9d2dc'; g.fill(); O(2);
      g.strokeStyle = '#ffe23a'; g.lineWidth = 2; g.beginPath(); g.moveTo(5, -14); g.lineTo(11, -18); g.lineTo(9, -13); g.lineTo(16, -16); g.stroke();
      break;
    case 'thunderegg':
      g.beginPath(); g.arc(0, 0, 15, 0, 7); g.fillStyle = '#4a3a6a'; g.fill(); O();
      g.beginPath(); g.arc(0, 0, 9, 0, 7); g.fillStyle = '#2a1a50'; g.fill();
      g.strokeStyle = '#ffe23a'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(-2, -8); g.lineTo(3, -1); g.lineTo(-2, 1); g.lineTo(3, 8); g.stroke();
      break;
    case 'battery':
      g.beginPath(); g.rect(-9, -13, 18, 29); g.fillStyle = '#3a3a52'; g.fill(); O();
      g.fillStyle = '#c9d2dc'; g.fillRect(-4, -17, 8, 4);
      g.fillStyle = '#7a5cff'; g.fillRect(-6, -2, 12, 15);
      g.strokeStyle = '#ffe23a'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(1, -10); g.lineTo(-3, -1); g.lineTo(2, -1); g.lineTo(-2, 9); g.stroke();
      break;
    case 'starmap':
      g.beginPath(); g.arc(0, 0, 16, 0, 7); g.fillStyle = '#c9a24a'; g.fill(); O();
      g.beginPath(); g.arc(0, 0, 12, 0, 7); g.fillStyle = '#1a2444'; g.fill();
      g.strokeStyle = '#ffe9a0'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-7, 4); g.lineTo(-2, -5); g.lineTo(5, -2); g.lineTo(7, 6); g.stroke();
      g.fillStyle = '#fff6d0'; for (const [x, y] of [[-7, 4], [-2, -5], [5, -2], [7, 6]]) { g.beginPath(); g.arc(x, y, 1.6, 0, 7); g.fill() }
      break;
    case 'voidlantern':
      g.strokeStyle = OUT; g.lineWidth = 2; g.beginPath(); g.arc(0, -15, 4, Math.PI, 0); g.stroke();
      g.beginPath(); g.rect(-9, -12, 18, 26); g.fillStyle = '#2a3a5e'; g.fill(); O();
      g.beginPath(); g.ellipse(0, 1, 6, 9, 0, 0, 7);
      { const gr = g.createRadialGradient(0, 1, 1, 0, 1, 9); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.4, '#5af0e6'); gr.addColorStop(1, '#3a2a8a'); g.fillStyle = gr; } g.fill();
      break;
    case 'tablet':
      g.beginPath(); g.moveTo(-12, 16); g.lineTo(-12, -10); g.quadraticCurveTo(0, -20, 12, -10); g.lineTo(12, 16); g.closePath(); g.fillStyle = '#34486e'; g.fill(); O();
      g.strokeStyle = '#3fd8d0'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(-6, -6); g.lineTo(-2, -2); g.lineTo(-6, 2); g.moveTo(2, -7); g.lineTo(6, -7); g.lineTo(4, -2); g.moveTo(-6, 8); g.lineTo(6, 8); g.moveTo(0, 4); g.lineTo(0, 12); g.stroke();
      break;
    default: return false;
  }
  return true;
}

// Planet als Kugel (für Reise-Anzeige und Ziel-Leiste)
export function drawPlanetGlobe(g, planet, cx, cy, r) {
  const [a, b] = planet.color;
  const gr = g.createRadialGradient(cx - r * 0.35, cy - r * 0.35, r * 0.1, cx, cy, r);
  gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.25, a); gr.addColorStop(1, b);
  g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
  g.save(); g.beginPath(); g.arc(cx, cy, r, 0, 7); g.clip();
  if (planet.id === 'earth') { g.fillStyle = '#4fb04a'; g.beginPath(); g.ellipse(cx - r * 0.3, cy - r * 0.1, r * 0.4, r * 0.25, 0.5, 0, 7); g.ellipse(cx + r * 0.35, cy + r * 0.35, r * 0.25, r * 0.35, -0.4, 0, 7); g.fill(); }
  if (planet.id === 'moon') { g.fillStyle = 'rgba(80,84,100,0.45)'; for (const [x, y, s] of [[-0.3, -0.2, 0.22], [0.3, 0.25, 0.16], [0.1, -0.45, 0.1], [-0.35, 0.4, 0.12]]) { g.beginPath(); g.arc(cx + x * r, cy + y * r, s * r, 0, 7); g.fill(); } }
  if (planet.id === 'mars') { g.fillStyle = 'rgba(120,30,10,0.4)'; g.fillRect(cx - r, cy - r * 0.1, r * 2, r * 0.18); g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(cx, cy - r * 0.92, r * 0.35, r * 0.12, 0, 0, 7); g.fill(); }
  if (planet.id === 'europa') { g.strokeStyle = 'rgba(160,80,40,0.55)'; g.lineWidth = Math.max(1, r * 0.05); for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(cx - r, cy - r + i * r * 0.5); g.quadraticCurveTo(cx, cy - r * 0.6 + i * r * 0.45, cx + r, cy - r * 0.8 + i * r * 0.5); g.stroke(); } }
  if (planet.id === 'pyra') { g.strokeStyle = '#ffd04a'; g.lineWidth = Math.max(1, r * 0.06); for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(cx - r * 0.8 + i * r * 0.4, cy - r); g.lineTo(cx - r * 0.6 + i * r * 0.45, cy); g.lineTo(cx - r * 0.9 + i * r * 0.5, cy + r); g.stroke(); } }
  if (planet.id === 'titan') { g.fillStyle = 'rgba(255,220,150,0.35)'; for (let i = 0; i < 3; i++) g.fillRect(cx - r, cy - r * 0.6 + i * r * 0.5, r * 2, r * 0.16); }
  if (planet.id === 'sylva') { g.fillStyle = '#1e7a3e'; g.beginPath(); g.ellipse(cx - r * 0.25, cy + r * 0.1, r * 0.45, r * 0.3, 0.4, 0, 7); g.ellipse(cx + r * 0.4, cy - r * 0.4, r * 0.25, r * 0.18, -0.3, 0, 7); g.fill(); g.fillStyle = 'rgba(166,255,106,0.8)'; for (const [x, y] of [[-0.3, 0.05], [0.45, -0.4], [0.1, 0.5]]) { g.beginPath(); g.arc(cx + x * r, cy + y * r, r * 0.06, 0, 7); g.fill(); } }
  if (planet.id === 'prisma') { g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = Math.max(1, r * 0.05); for (const a of [0.4, 1.4, 2.5]) { g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); g.stroke(); } }
  if (planet.id === 'volta') { g.strokeStyle = '#ffe23a'; g.lineWidth = Math.max(1, r * 0.07); g.beginPath(); g.moveTo(cx - r * 0.2, cy - r); g.lineTo(cx + r * 0.1, cy - r * 0.2); g.lineTo(cx - r * 0.15, cy - r * 0.1); g.lineTo(cx + r * 0.2, cy + r * 0.8); g.stroke(); }
  if (planet.id === 'umbra') { g.fillStyle = 'rgba(63,216,208,0.5)'; g.beginPath(); g.ellipse(cx + r * 0.2, cy + r * 0.1, r * 0.6, r * 0.22, -0.5, 0, 7); g.fill(); g.fillStyle = '#ffffff'; for (const [x, y] of [[-0.4, -0.3], [0.3, -0.5], [-0.1, 0.5], [0.5, 0.3]]) g.fillRect(cx + x * r, cy + y * r, Math.max(1, r * 0.05), Math.max(1, r * 0.05)); }
  g.restore();
  if (planet.id === 'titan') { g.strokeStyle = 'rgba(255,230,170,0.85)'; g.lineWidth = Math.max(1.5, r * 0.08); g.beginPath(); g.ellipse(cx, cy, r * 1.12, r * 0.28, -0.25, 0.15, Math.PI - 0.15); g.stroke(); }
  g.strokeStyle = OUT; g.lineWidth = Math.max(1.5, r * 0.06); g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.ellipse(cx - r * 0.35, cy - r * 0.45, r * 0.3, r * 0.15, -0.6, 0, 7); g.fill();
}
