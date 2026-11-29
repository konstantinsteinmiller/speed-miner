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
  g.restore();
  g.strokeStyle = OUT; g.lineWidth = Math.max(1.5, r * 0.06); g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.ellipse(cx - r * 0.35, cy - r * 0.45, r * 0.3, r * 0.15, -0.6, 0, 7); g.fill();
}
