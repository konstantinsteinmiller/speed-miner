// Skin-Muster (auf der Kabine) und Spur-Effekte beim Bohren.
// Die Muster werden im Kabinen-Rechteck (-19,-36, 40x25) gezeichnet; der Aufrufer hat bereits darauf zugeschnitten.

const X0 = -19, Y0 = -36, CW = 40, CH = 25;

function hsl(h, s, l, a = 1) { return `hsla(${h},${s}%,${l}%,${a})`; }

export function drawSkinPattern(g, pattern, time) {
  switch (pattern) {
    case 'stripes': // zwei Rennstreifen
      g.fillStyle = 'rgba(255,255,255,0.95)';
      for (const x of [-15, -9]) { g.beginPath(); g.moveTo(x, Y0); g.lineTo(x + 4, Y0); g.lineTo(x + 1, Y0 + CH); g.lineTo(x - 3, Y0 + CH); g.closePath(); g.fill(); }
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(X0, -20, CW, 1.5);
      break;
    case 'waves':
      g.strokeStyle = 'rgba(200,240,255,0.75)'; g.lineWidth = 2;
      for (let k = 0; k < 3; k++) {
        const yy = -31 + k * 6, off = (time * 12 + k * 7) % 12;
        g.beginPath();
        for (let x = X0 - 12; x <= X0 + CW + 12; x += 2) { const y = yy + Math.sin((x + off) * 0.5) * 1.6; x === X0 - 12 ? g.moveTo(x, y) : g.lineTo(x, y); }
        g.stroke();
      }
      break;
    case 'dots':
      for (const [x, y, r] of [[-14, -30, 3], [-7, -24, 2.2], [-12, -18, 2.6], [12, -31, 2], [16, -22, 2.8], [2, -32, 1.6]]) {
        g.fillStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.95)'; g.beginPath(); g.arc(x - r * 0.35, y - r * 0.35, r * 0.35, 0, 7); g.fill();
      }
      break;
    case 'frost': { // Eiskristalle
      g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 1.3; g.lineCap = 'round';
      for (const [cx, cy, r] of [[-12, -28, 5], [-6, -19, 3.5], [-15, -20, 2.5]]) {
        for (let i = 0; i < 6; i++) {
          const a = i / 6 * Math.PI * 2;
          g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); g.stroke();
          g.beginPath(); g.moveTo(cx + Math.cos(a) * r * 0.55, cy + Math.sin(a) * r * 0.55);
          g.lineTo(cx + Math.cos(a + 0.5) * r * 0.8, cy + Math.sin(a + 0.5) * r * 0.8); g.stroke();
        }
      }
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(X0, Y0, CW, 4);
      break;
    }
    case 'stars': case 'galaxy': {
      if (pattern === 'galaxy') {
        const gr = g.createRadialGradient(-6, -26, 1, 0, -24, 26);
        gr.addColorStop(0, 'rgba(255,120,220,0.65)'); gr.addColorStop(0.45, 'rgba(110,80,255,0.55)'); gr.addColorStop(1, 'rgba(10,6,40,0)');
        g.fillStyle = gr; g.fillRect(X0, Y0, CW, CH);
      }
      for (let i = 0; i < 14; i++) {
        const x = X0 + ((i * 37) % CW), y = Y0 + ((i * 53) % CH), tw = 0.5 + 0.5 * Math.sin(time * 4 + i * 1.7);
        g.fillStyle = `rgba(255,255,255,${0.35 + tw * 0.65})`;
        const r = i % 4 === 0 ? 1.6 : 0.9;
        g.beginPath(); g.moveTo(x, y - r * 2); g.lineTo(x + r * 0.5, y); g.lineTo(x, y + r * 2); g.lineTo(x - r * 0.5, y); g.closePath(); g.fill();
        g.beginPath(); g.moveTo(x - r * 2, y); g.lineTo(x, y + r * 0.5); g.lineTo(x + r * 2, y); g.lineTo(x, y - r * 0.5); g.closePath(); g.fill();
      }
      break;
    }
    case 'cracks': { // glühende Lava-Risse
      const pulse = 0.65 + 0.35 * Math.sin(time * 5);
      g.lineCap = 'round'; g.lineJoin = 'round';
      const paths = [[[-19, -30], [-12, -27], [-8, -31], [0, -26], [6, -29], [12, -24], [21, -27]], [[-14, -36], [-11, -30]], [[4, -36], [2, -29]], [[-6, -12], [-4, -18], [2, -16], [8, -20]]];
      for (const [col, w] of [[`rgba(255,120,30,${0.5 * pulse})`, 5], [`rgba(255,220,120,${pulse})`, 1.8]]) {
        g.strokeStyle = col; g.lineWidth = w;
        for (const p of paths) { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }
      }
      break;
    }
    case 'shine': case 'chrome': { // wandernder Glanzstreifen
      if (pattern === 'chrome') {
        const gr = g.createLinearGradient(0, Y0, 0, Y0 + CH);
        gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.35, '#aab4c0'); gr.addColorStop(0.5, '#eef2f6'); gr.addColorStop(0.75, '#7a8494'); gr.addColorStop(1, '#c9d2dc');
        g.fillStyle = gr; g.fillRect(X0, Y0, CW, CH);
      }
      const p = ((time * 0.6) % 1.6) - 0.3;
      const sx = X0 + p * CW;
      g.fillStyle = 'rgba(255,255,255,0.75)';
      g.beginPath(); g.moveTo(sx, Y0); g.lineTo(sx + 7, Y0); g.lineTo(sx - 5, Y0 + CH); g.lineTo(sx - 12, Y0 + CH); g.closePath(); g.fill();
      break;
    }
    case 'neon': {
      const pulse = 0.6 + 0.4 * Math.sin(time * 6);
      g.strokeStyle = `rgba(255,79,216,${pulse})`; g.lineWidth = 2.4;
      g.strokeRect(X0 + 2.5, Y0 + 2.5, CW - 5, CH - 5);
      g.strokeStyle = `rgba(80,240,255,${pulse})`; g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(X0 + 4, -24); g.lineTo(X0 + CW - 4, -24); g.stroke();
      break;
    }
    case 'carbon':
      for (let y = Y0; y < Y0 + CH; y += 4) for (let x = X0; x < X0 + CW; x += 4) {
        g.fillStyle = ((x + y) / 4) % 2 === 0 ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.25)';
        g.fillRect(x, y, 4, 4);
      }
      g.fillStyle = 'rgba(255,59,59,0.85)'; g.fillRect(X0, -22, CW, 2.5);
      break;
    case 'facets':
      for (const [pts, a] of [[[-19, -36], [-4, -36], [-12, -24]], [[-4, -36], [10, -36], [3, -26]], [[10, -36], [21, -36], [21, -26]], [[-19, -24], [-6, -20], [-19, -12]], [[8, -22], [21, -18], [16, -11]]].map((p, i) => [p, i % 2 ? 0.45 : 0.2])) {
        g.fillStyle = `rgba(255,255,255,${a})`; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill();
      }
      g.fillStyle = 'rgba(255,255,255,' + (0.5 + 0.5 * Math.sin(time * 5)) + ')';
      g.beginPath(); g.moveTo(14, -33); g.lineTo(15, -30); g.lineTo(18, -29); g.lineTo(15, -28); g.lineTo(14, -25); g.lineTo(13, -28); g.lineTo(10, -29); g.lineTo(13, -30); g.closePath(); g.fill();
      break;
    case 'camo':
      for (const [x, y, rx, ry, c] of [[-13, -30, 6, 4, '#3a4a24'], [4, -27, 7, 3.5, '#8a8a52'], [14, -32, 5, 3, '#2a3018'], [-6, -18, 6, 3, '#8a8a52'], [12, -18, 5, 3.5, '#3a4a24']]) {
        g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0.4, 0, 7); g.fill();
      }
      break;
    case 'rainbow':
      for (let i = 0; i < 7; i++) {
        g.fillStyle = hsl((time * 90 + i * 50) % 360, 90, 60, 0.85);
        g.fillRect(X0, Y0 + i * (CH / 7), CW, CH / 7 + 0.5);
      }
      break;
  }
}

// Spur-Effekte: werden am Bohrer erzeugt, solange gebohrt wird.
export function spawnTrail(fx, trail, x, y, dt, time) {
  if (!trail || Math.random() > dt * 22) return;
  const jx = (Math.random() - 0.5) * 0.8;
  switch (trail) {
    case 'speed': fx.sparks(x + jx, y - 0.6, 1, '#ffffff', -Math.PI / 2); break;
    case 'bubble': fx.smoke(x + jx, y - 0.2, 1, 'rgba(190,240,255,', 1.4, 0.12); break;
    case 'snow': fx.debris(x + jx, y - 0.4, '#ffffff', 1, 1.5, { size: 0.09, grav: 1.5, up: 0.5, kind: 'chunk' }); break;
    case 'star': fx.sparks(x + jx, y - 0.4, 1, '#ffe680', -Math.PI / 2); break;
    case 'flame': fx.debris(x + jx, y - 0.1, Math.random() < 0.5 ? '#ff7a1a' : '#ffd04a', 1, 1.6, { size: 0.12, grav: -3, up: 1, glow: true }); break;
    case 'sparkle': fx.sparks(x + jx, y - 0.3, 1, '#fff3a6'); break;
    case 'neon': fx.sparks(x + jx, y - 0.3, 1, Math.random() < 0.5 ? '#ff4fd8' : '#50f0ff'); break;
    case 'rainbow': fx.debris(x + jx, y - 0.2, hsl((time * 200) % 360, 90, 60), 1, 1.4, { size: 0.11, grav: -1, up: 0.6, glow: true }); break;
  }
}
