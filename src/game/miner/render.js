// Zeichnet Welt, Oberfläche, Bohrer, Effekte und Licht – im Stil des Covers.
import { fmtMoney, SPAWN_X, T, ZONES, ORES, RELICS, BIOMES, PLANETS, SKINS, MACHINES, zoneIndexAt } from './config.js';

// the other worlds' landscapes: a green bush only grows on one of them that has flowers (Sylva's jungle)
const OFFWORLD = new Set(PLANETS.filter((p) => p.id !== 'earth').map((p) => p.biome));
import { hash } from './world.js';
import { buildSprites, groundPattern, wallPattern, drawRelicIcon, S, shade, mix, roundRect } from './sprites.js';
import { drawSkinPattern, spawnTrail } from './skinfx.js';
import { drawLaser } from './laserfx.js';
import { art, drawFit } from './art.js';
import { uiFont } from './labels.js';
import { Rope } from './rope.js';
import { warmTownArt } from './dwarf.js';
import { lazyList, lazyProps } from './lazy.js';
import { AT, drawPaintedGrass, drawPaintedHills, drawPaintedPumpjack, drawPaintedSky, drawRopeAndWheel, drawTower } from './paintedSurface.js';
import { TerrainCache } from './terrainCache.js';
import { applyPaint, drawPaintedRig, headTips, paintedGround, rigReady } from './paintedSprites.js';

// Ursprüngliche Zonenfarben (Planeten färben sie um)
const ZONE_BASE = ZONES.map(z => ({ base: z.base, light: z.light, dark: z.dark, bg: z.bg }));

const BIT_TIERS = ['#c9d2dc', '#e0a060', '#f5c542', '#ff6a78', '#9ff0ff', '#ffe066'];
const BODY_TIERS = ['#ffc12e', '#ff9a1f', '#ff5a4a', '#33c3ff', '#b46dff'];
const OUTLINE = 'rgba(28,16,10,0.92)';
// camera easing rate (1/s; the old 0.0005-per-second factor) and the fall speed above which its trail is led away
const CAM_RATE = -Math.log(0.0005), CAM_LEAD_FROM = 16;
const ALL_PARTS = { screw: 1, collar: 1, arm: 1, tracks: 1, tank: 1, cab: 1, dome: 1 };
const only = (...k) => Object.fromEntries(k.map(x => [x, 1]));

// Material einer Kachel für die Füllung: Bodenzone (0..4), 5 = Grundgestein
const M_BED = 5;

// Canvas-Schrift: Latein/Kyrillisch behalten den Spielstil, alle anderen Schriften (Arabisch, CJK, Thai, Devanagari, Griechisch)
// nehmen den Sprach-Stack aus localeDirection (--app-font-stack), sonst fehlen Glyphen oder Wörter mischen zwei Schriften.
const LATIN_SIGN = "'Baloo 2', system-ui";
let signKey = null, signFam = LATIN_SIGN;
function signFont() {
  const root = document.documentElement, key = root.getAttribute('lang') + '|' + root.getAttribute('data-script');
  if (key !== signKey) {
    signKey = key;
    const script = root.getAttribute('data-script') || 'latin';
    const stack = getComputedStyle(root).getPropertyValue('--app-font-stack').trim();
    signFam = !['latin', 'latin-ext', 'cyrillic'].includes(script) && stack ? stack : LATIN_SIGN;
  }
  return signFam;
}

const MUSHROOM_ZONE = ZONES.findIndex((z) => z.id === 'mushroom');
function renderZone(x, y) {
  return zoneIndexAt(y + Math.sin(x * 0.55) * 2.2 + Math.sin(x * 1.7 + 1) * 1.2);
}

function shadowSprites() {
  const mk = (fn) => { const c = document.createElement('canvas'); c.width = S; c.height = S; fn(c.getContext('2d')); return c; };
  const sh = (dir) => mk(g => {
    let gr;
    if (dir === 'top') gr = g.createLinearGradient(0, 0, 0, S * 0.55);
    if (dir === 'bottom') gr = g.createLinearGradient(0, S, 0, S * 0.7);
    if (dir === 'left') gr = g.createLinearGradient(0, 0, S * 0.45, 0);
    if (dir === 'right') gr = g.createLinearGradient(S, 0, S * 0.55, 0);
    gr.addColorStop(0, 'rgba(0,0,0,0.62)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
  });
  return { top: sh('top'), bottom: sh('bottom'), left: sh('left'), right: sh('right') };
}

function grassSprite(cols = BIOMES[0].grass) {
  const W = 128, H = 48, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const wave = x => 22 + Math.sin(x / W * Math.PI * 4) * 3 + Math.sin(x / W * Math.PI * 10) * 1.5;
  g.beginPath(); g.moveTo(0, 8);
  for (let x = 0; x <= W; x += 4) g.lineTo(x, wave(x));
  g.lineTo(W, 8); g.closePath();
  const gr = g.createLinearGradient(0, 8, 0, 26); gr.addColorStop(0, cols[0]); gr.addColorStop(1, cols[1]);
  g.fillStyle = gr; g.fill();
  g.strokeStyle = cols[2]; g.lineWidth = 3;
  g.beginPath(); for (let x = 0; x <= W; x += 4) x ? g.lineTo(x, wave(x)) : g.moveTo(x, wave(x)); g.stroke();
  for (let i = 0; i < 26; i++) {
    const x = (i / 26) * W + 2, h = 7 + ((i * 37) % 9);
    g.fillStyle = i % 3 ? cols[3] : cols[4];
    g.beginPath(); g.moveTo(x - 3.5, 11); g.quadraticCurveTo(x - 1, 11 - h * 0.6, x + 1.5, 11 - h); g.quadraticCurveTo(x + 1, 11 - h * 0.4, x + 3.5, 11); g.fill();
  }
  g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(0, 9, W, 3);
  return c;
}

function pebbleSprites(zi, zone = ZONES[zi]) {
  const z = zone, out = [];
  for (let v = 0; v < 4; v++) {
    const c = document.createElement('canvas'); c.width = c.height = 24;
    const g = c.getContext('2d');
    const n = 6, pts = [];
    for (let i = 0; i < n; i++) { const a = i / n * 6.283 + v, r = 6 + hash(i, v, zi + 60) * 4; pts.push([12 + Math.cos(a) * r, 12 + Math.sin(a) * r * 0.8]); }
    g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
    g.fillStyle = v % 2 ? z.light : mix(z.base, z.light, 0.4); g.fill();
    g.strokeStyle = OUTLINE; g.lineWidth = 2; g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.3)'; g.beginPath(); g.ellipse(10, 9, 3, 1.6, -0.5, 0, 7); g.fill();
    out.push(c);
  }
  return out;
}

/** One tile as a path: a plain rectangle when buried on all sides, else with the rounded corners a/b/c/d (top-left, top-right, bottom-right, bottom-left). */
const addCell = (p, X, Y, DW, a, b, c, d) => {
  // most tiles are buried on all sides: a plain rectangle, a fraction of the path work
  if (!(a || b || c || d)) { p.rect(X, Y, DW, DW); return; }
  p.moveTo(X + a, Y);
  p.lineTo(X + DW - b, Y); if (b) p.arcTo(X + DW, Y, X + DW, Y + b, b);
  p.lineTo(X + DW, Y + DW - c); if (c) p.arcTo(X + DW, Y + DW, X + DW - c, Y + DW, c);
  p.lineTo(X + d, Y + DW); if (d) p.arcTo(X, Y + DW, X, Y + DW - d, d);
  p.lineTo(X, Y + a); if (a) p.arcTo(X, Y, X + a, Y, a);
  p.closePath();
};

export class Renderer {
  constructor(canvas) {
    this.c = canvas;
    this.patScale = new WeakMap();
    this.g = canvas.getContext('2d');
    this.sp = applyPaint(buildSprites());
    this.shadow = shadowSprites();
    this.grass = grassSprite();
    this.pebbles = lazyList(ZONES.length, (i) => pebbleSprites(i));
    const g = this.g;
    this.makePatterns();
    lazyProps(this, { patBed: () => g.createPattern(this.sp.bedrock, 'repeat'), patLava: () => g.createPattern(this.sp.lava, 'repeat') });
    this.patGrass = g.createPattern(this.grass, 'repeat-x');
    this.light = document.createElement('canvas');
    // the ground, painted once and scrolled (terrainCache.js); `?tcache=0` paints it straight onto the screen every frame (measuring only)
    this.tcache = new URLSearchParams(location.search).get('tcache') === '0' ? null : new TerrainCache((g, x0, y0, x1, y1, ox, oy, ts) => this.paintStatic(this.paintWorld, g, x0, y0, x1, y1, ox, oy, ts, 1));
    this.lg = this.light.getContext('2d');
    this.camX = SPAWN_X + 0.5; this.camY = -2;
    this.ts = 48;
    this.time = 0;
    this.tier = 0; this.lightK = 0.5; // quality tier (quality.js): 0 = full look
    this.clouds = Array.from({ length: 7 }, (_, i) => ({ x: i / 7 + Math.random() * 0.1, y: Math.random(), s: 0.7 + Math.random() * 0.7, v: 0.003 + Math.random() * 0.004 }));
    this.drillAng = 0;
    this.glows = [];
    this.ox = 0; this.oy = 0;
    this.biome = BIOMES[0];
    this.iconCache = new Map();
    this.relicIcons = new Map();
  }

  // Planet: Gesteinsfarben in Richtung des Planetenfarbtons verschieben und Grafiken neu erzeugen
  setPlanet(planet) {
    this.planet = planet;
    if (this.planetId === planet.id) return;
    this.planetId = planet.id;
    ZONES.forEach((z, i) => {
      const b = ZONE_BASE[i];
      for (const k of ['base', 'light', 'dark', 'bg']) z[k] = planet.tint ? mix(b[k], planet.tint, planet.tintAmt) : b[k];
    });
    this.sp = applyPaint(buildSprites());
    this.makePatterns();
    if (this.tcache) this.tcache.invalidate();
    if (planet.tint) ZONES.forEach((_, i) => {
      const ground = paintedGround(i, planet.tint, planet.tintAmt);
      if (!ground) return;
      this.sp.ground[i] = ground;
      this.sp.wall[i] = paintedGround(i, planet.tint, planet.tintAmt, 0.62);
      this.patGround[i] = this.pattern(ground);
      this.patWall[i] = this.pattern(this.sp.wall[i]);
    });
    this.pebbles = lazyList(ZONES.length, (i) => pebbleSprites(i));
    this.iconCache.clear();
    this.biomeSet = false;
    if (this.biome) this.setBiome(this.biome);
  }

  // Landschaft der aktuellen Bohrstelle: Himmel, Hügel, Bodendecke und oberste Erdschicht
  setBiome(b) {
    if (!b || (this.biomeSet && this.biome.id === b.id)) return;
    this.biomeSet = true;
    this.biome = b;
    if (this.tcache) this.tcache.invalidate(); // (the top soil's texture changes with the biome)
    const g = this.g;
    this.grass = grassSprite(b.grass);
    this.patGrass = g.createPattern(this.grass, 'repeat-x');
    const z0 = { ...ZONES[0], ...(b.topsoil || {}) };
    const tint = b.topsoil ? b.topsoil.base : null;
    // (lazily: at boot the paintings are still on their way, and a code-drawn texture nobody sees costs seconds)
    lazyProps(this.sp.ground, { 0: () => paintedGround(0, tint, tint ? 0.6 : 0) || groundPattern(z0, 0) });
    lazyProps(this.sp.wall, { 0: () => paintedGround(0, tint, tint ? 0.6 : 0, 0.62) || wallPattern(z0, 0) });
    lazyProps(this.patGround, { 0: () => this.pattern(this.sp.ground[0]) });
    lazyProps(this.patWall, { 0: () => this.pattern(this.sp.wall[0]) });
    this.pebbles[0] = pebbleSprites(0, z0);
  }

  resize(w, h, dpr) {
    // (set again after every resize: a canvas size change resets the context)
    // Unsichtbares/0-großes iframe: alte Größe behalten, sonst würde ts = 0
    if (!(w > 0 && h > 0)) return false;
    this.W = Math.round(w * dpr); this.H = Math.round(h * dpr);
    this.c.width = this.W; this.c.height = this.H;
    this.g.imageSmoothingQuality = this.smoothing();
    // NO inline size on the canvas: CSS stretches it over the scene. A pixel size set here would be what the next
    // resize measures, and the game would keep its first size for good.
    this.light.width = Math.ceil(this.W * this.lightK); this.light.height = Math.ceil(this.H * this.lightK);
    // whole pixels: the terrain cache copies tiles 1:1, and a tile edge never lands between two pixels (up to half a pixel off the old size)
    this.baseTs = Math.max(1, Math.floor(Math.min(this.H / 10, this.W / 9)));
    if (this.tcache) this.tcache.invalidate();
    this.ts = this.baseTs * (this.zoom || 1);
    this.vig = null;
    return true;
  }

  /** Resampling quality of every drawImage: 'high' (bicubic) is the costliest setting there is, and paid on every painted sprite every frame. */
  smoothing() { return this.tier >= 2 ? 'low' : this.tier >= 1 ? 'medium' : 'high'; }

  /** Tier 1+: no glows, twinkles or vignette, and the darkness layer at a quarter of the size (it is a soft gradient anyway). */
  setTier(t) {
    this.tier = t;
    this.lightK = t >= 1 ? 0.25 : 0.5;
    this.g.imageSmoothingQuality = this.smoothing();
    if (this.W > 0) { this.light.width = Math.ceil(this.W * this.lightK); this.light.height = Math.ceil(this.H * this.lightK); }
  }

  get ready() { return this.W > 0 && this.H > 0 && this.ts > 0; }

  get viewW() { return this.W / this.ts; }
  get viewH() { return this.H / this.ts; }

  /** Ease the view towards `target` (1 = normal, below 1 = further out), keeping the point (x, y) where it is. */
  setZoom(target, x, y, dt) {
    const from = this.zoom || 1;
    const next = Math.abs(target - from) < 0.002 ? target : from + (target - from) * (1 - Math.pow(0.02, dt));
    if (next === from || !this.baseTs) return;
    const sx = (x - this.camX) * this.ts, sy = (y - this.camY) * this.ts;
    this.zoom = next;
    this.ts = this.baseTs * next;
    this.camX = x - sx / this.ts;
    this.camY = y - sy / this.ts;
  }

  /**
   * Eases the camera onto (x, y). `vy` is the rig's fall speed: the easing trails a steady fall by vy / CAM_RATE tiles,
   * which a stacked-boost dive turns into most of the screen, so the lag above a CAM_LEAD_FROM dive is led away.
   */
  follow(x, y, anchorY, dt, snap = false, vy = 0) {
    const vw = this.viewW;
    const tx = x - vw / 2; // the world has no side limits: the camera follows freely
    const ty = y - this.viewH * anchorY + (snap ? 0 : Math.max(0, vy - CAM_LEAD_FROM) / CAM_RATE);
    if (!Number.isFinite(tx) || !Number.isFinite(ty)) return;
    const k = snap ? 1 : 1 - Math.exp(-CAM_RATE * dt);
    this.camX += (tx - this.camX) * k;
    this.camY += (ty - this.camY) * k;
    if (!Number.isFinite(this.camX) || !Number.isFinite(this.camY)) { this.camX = tx; this.camY = ty; }
  }

  pattern(c) {
    const p = this.g.createPattern(c, 'repeat');
    this.patScale.set(p, c.pxPerTile || S);
    return p;
  }

  /** The ground's fill patterns, each made when its zone first comes into view. */
  makePatterns() {
    this.patGround = lazyList(ZONES.length, (i) => this.pattern(this.sp.ground[i]));
    this.patWall = lazyList(ZONES.length, (i) => this.pattern(this.sp.wall[i]));
  }

  /** Lay newly arrived paintings over the sprites that exist (cheap enough to happen during a run). */
  applyArt() {
    applyPaint(this.sp);
    const planet = this.planet;
    if (planet && planet.tint) ZONES.forEach((_, i) => {
      const ground = paintedGround(i, planet.tint, planet.tintAmt);
      if (!ground) return;
      this.sp.ground[i] = ground;
      this.sp.wall[i] = paintedGround(i, planet.tint, planet.tintAmt, 0.62);
    });
    this.makePatterns();
    if (this.tcache) this.tcache.invalidate();
    this.biomeSet = false;
    if (this.biome) this.setBiome(this.biome);
    this.iconCache.clear();
  }

  /** Rebuild the sprite set once more paintings have loaded. */
  refreshArt() {
    const planet = this.planet, biome = this.biome;
    this.planetId = null;
    this.biomeSet = false;
    if (planet) this.setPlanet(planet);
    if (biome) this.setBiome(biome);
  }

  setPat(p, ox, oy, dx = 0, dy = 0) {
    // a painted texture says how many of its pixels make one tile; the code-drawn ones use S
    const k = this.ts / (this.patScale.get(p) || S);
    p.setTransform(new DOMMatrix([k, 0, 0, k, ox + dx, oy + dy]));
    return p;
  }

  draw(game, dt) {
    if (!this.ready) return;
    this.time += dt;
    const g = this.g, ts = this.ts, fx = game.fx;
    const [sx, sy] = fx.shakeOffset();
    const ox = Math.round(-this.camX * ts + sx * ts * 0.05), oy = Math.round(-this.camY * ts + sy * ts * 0.05);
    const tx = x => x * ts + ox, ty = y => y * ts + oy;
    this.ox = ox; this.oy = oy;
    this.glows.length = 0;

    const camDepth = this.camY + this.viewH * 0.4;
    const zi = zoneIndexAt(Math.max(0, camDepth));
    const zone = ZONES[zi];

    // the village's pictures are readied one per frame, long before the break-in
    if (this.warming) this.warming = warmTownArt(g, 24 * ts);
    if (this.camY < 1) this.drawSky(g, ty);
    else { g.fillStyle = zone.bg; g.fillRect(0, 0, this.W, this.H); }

    if (this.camY < 1) this.drawSurfaceBack(game, g, tx, ty, ts);
    this.drawTerrain(game.world, g, tx, ty, ts);
    if (game.world.town && this.camY + this.viewH > game.world.town.box.y0 - 1) game.world.town.draw(g, game.world, tx, ty, ts, this.time, this.baseTs || ts);
    if (this.camY < 1) this.drawSurfaceFront(game, g, tx, ty, ts);

    if (game.mode === 'return' && game.returnPath) this.drawCable(game, g, tx, ty, ts);
    if (game.mode === 'surface' || game.mode === 'shop' || game.mode === 'results') this.drawRigCable(game, g, tx, ty, ts);
    if (game.mode === 'drill' && game.run) this.drawRunCable(game, g, tx, ty, ts);

    fx.draw(g, tx, ty, ts, false);
    this.drawDrill(game, g, tx, ty, ts, dt);
    fx.draw(g, tx, ty, ts, true);

    this.drawLight(game, g, tx, ty, ts, camDepth);
    this.drawGlows(g);
    fx.pickups.anchor = game.drillPos;
    fx.drawTexts(g, tx, ty, ts);
    if (game.rushLeft > 0) this.drawRush(g, game);
    fx.pickups.draw(g, tx, ty, ts, fmtMoney, fx.reduced);
    this.drawRadar(game, g, tx, ty, ts);

    if (camDepth > 3) { g.fillStyle = zone.tint; g.fillRect(0, 0, this.W, this.H); }
    this.drawVignette(g, Math.min(1, Math.max(0, camDepth / 30)));
    if (fx.flash > 0) { g.globalAlpha = fx.flash * (fx.reduced ? 0.15 : 0.6); g.fillStyle = fx.flashColor; g.fillRect(0, 0, this.W, this.H); g.globalAlpha = 1; }
  }

  // ---------------- Himmel & Oberfläche ----------------
  drawSky(g, ty) {
    const W = this.W, horizon = ty(0), ts = this.ts;
    const B = this.biome;
    const gr = g.createLinearGradient(0, horizon - ts * 9, 0, horizon);
    gr.addColorStop(0, B.sky[0]); gr.addColorStop(0.55, B.sky[1]); gr.addColorStop(1, B.sky[2]);
    g.fillStyle = gr; g.fillRect(0, 0, W, Math.max(0, horizon) + 2);
    const painted = drawPaintedSky(this, g, horizon);
    const sxp = W * 0.84, syp = horizon - ts * 6.6;
    if (B.sun && !painted) {
      const sg = g.createRadialGradient(sxp, syp, 0, sxp, syp, ts * 3.2);
      sg.addColorStop(0, 'rgba(255,253,230,1)'); sg.addColorStop(0.16, 'rgba(255,244,180,1)'); sg.addColorStop(0.19, 'rgba(255,240,170,0.55)'); sg.addColorStop(1, 'rgba(255,230,160,0)');
      g.fillStyle = sg; g.fillRect(sxp - ts * 3.2, syp - ts * 3.2, ts * 6.4, ts * 6.4);
    } else if (!B.sun && !painted) {
      // Mond: Sterne und die Erde am Himmel
      for (let i = 0; i < 90; i++) { const x = hash(i, 1, 404) * W, y = hash(i, 2, 404) * Math.max(0, horizon - ts * 1.5); g.fillStyle = `rgba(255,255,255,${0.35 + hash(i, 3, 404) * 0.65 * (0.7 + 0.3 * Math.sin(this.time * 2 + i))})`; g.fillRect(x, y, 2, 2); }
      if (B.earth !== false) { // the Earth seen from the first worlds; the far worlds have their own sky (sky2)
        const er = ts * 0.9;
        const sxp2 = W * 0.68, syp2 = horizon - ts * 5.2;
        const eg = g.createRadialGradient(sxp2 - er * 0.3, syp2 - er * 0.3, er * 0.1, sxp2, syp2, er);
        eg.addColorStop(0, '#9fd8ff'); eg.addColorStop(0.6, '#2f7fd6'); eg.addColorStop(1, '#174a8a');
        g.fillStyle = eg; g.beginPath(); g.arc(sxp2, syp2, er, 0, 7); g.fill();
        g.fillStyle = '#4fb04a'; g.beginPath(); g.ellipse(sxp2 - er * 0.25, syp2 - er * 0.1, er * 0.35, er * 0.22, 0.6, 0, 7); g.ellipse(sxp2 + er * 0.35, syp2 + er * 0.3, er * 0.2, er * 0.3, -0.4, 0, 7); g.fill();
        g.strokeStyle = 'rgba(160,210,255,0.6)'; g.lineWidth = Math.max(2, ts * 0.05); g.beginPath(); g.arc(sxp2, syp2, er * 1.05, 0, 7); g.stroke();
      }
    }
    if (!painted) this.drawSkyExtras(g, B, W, horizon, ts)
    if (B.sun && this.tier < 1) for (const c of this.clouds) { // (no clouds on weak devices)
      c.x += c.v * 0.016; if (c.x > 1.15) c.x = -0.25;
      this.drawCloud(g, c.x * W, horizon - ts * (4.2 + c.y * 4.5), ts * 0.55 * c.s);
    }
    if (drawPaintedHills(this, g, horizon)) return;
    const layer = (f, top, bottom, amp, base, seed, outline) => {
      const off = this.camX * ts * f;
      g.beginPath(); g.moveTo(0, horizon);
      for (let x = 0; x <= W + 16; x += 16) {
        const wx = (x + off) / ts;
        const h = (Math.sin(wx * 0.33 + seed) * 0.55 + Math.sin(wx * 0.11 + seed * 2) * 0.8 + Math.sin(wx * 0.9 + seed) * 0.1) * amp;
        g.lineTo(x, horizon - ts * (base + h));
      }
      g.lineTo(W, horizon); g.closePath();
      const lg = g.createLinearGradient(0, horizon - ts * (base + amp * 1.5), 0, horizon);
      lg.addColorStop(0, top); lg.addColorStop(1, bottom);
      g.fillStyle = lg; g.fill();
      if (outline) { g.strokeStyle = outline; g.lineWidth = Math.max(1.5, ts * 0.04); g.stroke(); }
    };
    const H = B.hills;
    layer(0.12, H[0][0], H[0][1], 1.6, 3.4, 1, null);
    layer(0.25, H[1][0], H[1][1], 1.0, 1.9, 4, null);
    if (B.trees) this.drawTrees(g, horizon, ts, 0.38, 1.25, B.trees[0], 0.8, B.tree);
    layer(0.45, H[2][0], H[2][1], 0.45, 0.75, 9, B.hillLine);
    if (B.trees) this.drawTrees(g, horizon, ts, 0.6, 0.6, B.trees[1], 1.15, B.tree);
  }

  drawCloud(g, cx, cy, r) {
    const cloud = art('surface/cloud');
    if (cloud) { drawFit(g, cloud, cx, cy, r * 4.2, r * 2.6); return; }
    const blobs = [[0, 0, 1], [0.95, -0.35, 0.85], [1.8, 0, 0.8], [0.9, 0.2, 0.9], [-0.7, 0.15, 0.65], [2.5, 0.2, 0.55]];
    g.fillStyle = 'rgba(160,190,225,0.55)';
    g.beginPath(); for (const [x, y, s] of blobs) { g.moveTo(cx + x * r + s * r, cy + y * r + r * 0.18); g.arc(cx + x * r, cy + y * r + r * 0.18, s * r, 0, 7); } g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath(); for (const [x, y, s] of blobs) { g.moveTo(cx + x * r + s * r, cy + y * r); g.arc(cx + x * r, cy + y * r, s * r, 0, 7); } g.fill();
  }

  /** The far worlds' sky objects, drawn while their painted sky is missing (a painting carries its own). */
  drawSkyExtras(g, B, W, horizon, ts) {
    if (B.sky2 === 'jupiter') {
      const jx = W * 0.72, jy = horizon - ts * 5.6, jr = ts * 2.6;
      const jg = g.createLinearGradient(0, jy - jr, 0, jy + jr);
      ['#e8c9a0', '#c98a5a', '#f2dcc0', '#b8744a', '#e8c9a0', '#c98a5a'].forEach((c, i, a) => jg.addColorStop(i / (a.length - 1), c));
      g.fillStyle = jg; g.beginPath(); g.arc(jx, jy, jr, 0, 7); g.fill();
      g.fillStyle = 'rgba(190,80,50,0.7)'; g.beginPath(); g.ellipse(jx + jr * 0.3, jy + jr * 0.25, jr * 0.22, jr * 0.12, 0, 0, 7); g.fill();
      g.fillStyle = 'rgba(0,0,20,0.35)'; g.beginPath(); g.arc(jx + jr * 0.35, jy + jr * 0.1, jr, 0, 7); g.arc(jx, jy, jr, 0, 7, true); g.fill();
      for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(255,255,255,' + (0.3 + hash(i, 7, 505) * 0.6) + ')'; g.fillRect(hash(i, 1, 505) * W, hash(i, 2, 505) * Math.max(0, horizon - ts * 2), 2, 2); }
    }
    if (B.sky2 === 'redsun') {
      const rx = W * 0.75, ry = horizon - ts * 3.6, rr2 = ts * 3.2;
      const rg = g.createRadialGradient(rx, ry, rr2 * 0.2, rx, ry, rr2 * 1.8);
      rg.addColorStop(0, 'rgba(255,140,60,1)'); rg.addColorStop(0.5, 'rgba(255,80,20,0.9)'); rg.addColorStop(0.56, 'rgba(255,60,10,0.35)'); rg.addColorStop(1, 'rgba(255,40,0,0)');
      g.fillStyle = rg; g.fillRect(rx - rr2 * 1.8, ry - rr2 * 1.8, rr2 * 3.6, rr2 * 3.6);
    }
    if (B.sky2 === 'saturn') {
      // a ringed giant low over the haze
      const sx = W * 0.7, sy = horizon - ts * 5.4, sr = ts * 2.2
      g.strokeStyle = 'rgba(255,228,170,0.55)'; g.lineWidth = ts * 0.35
      g.beginPath(); g.ellipse(sx, sy, sr * 2, sr * 0.42, -0.18, Math.PI * 0.98, Math.PI * 2.02); g.stroke()
      const sg = g.createLinearGradient(0, sy - sr, 0, sy + sr)
      ;['#f6dca0', '#d8a860', '#f0cc88', '#c08a48'].forEach((c, i, l) => sg.addColorStop(i / (l.length - 1), c))
      g.fillStyle = sg; g.beginPath(); g.arc(sx, sy, sr, 0, 7); g.fill()
      g.beginPath(); g.ellipse(sx, sy, sr * 2, sr * 0.42, -0.18, -0.02, Math.PI * 1.02); g.stroke()
    }
    if (B.sky2 === 'twinmoons') {
      for (const [fx, fy, fr, c] of [[0.66, 6.2, 1.1, '#e8fff0'], [0.8, 4.6, 0.6, '#c8ffd8']]) {
        const x = W * fx, y = horizon - ts * fy, r = ts * fr
        const mg = g.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r)
        mg.addColorStop(0, '#ffffff'); mg.addColorStop(1, c)
        g.fillStyle = mg; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill()
      }
    }
    if (B.sky2 === 'aurora' || B.sky2 === 'nebula') {
      // soft ribbons of light: a rainbow aurora over the crystal world, a teal-violet nebula over the dark one
      const cols = B.sky2 === 'aurora' ? ['rgba(120,255,220,0.22)', 'rgba(140,180,255,0.2)', 'rgba(255,240,160,0.16)'] : ['rgba(63,216,208,0.2)', 'rgba(122,92,255,0.22)', 'rgba(63,216,208,0.12)']
      cols.forEach((c, i) => {
        g.fillStyle = c; g.beginPath()
        const y0 = horizon - ts * (7.5 - i * 1.2)
        g.moveTo(0, y0)
        for (let x = 0; x <= W + 20; x += 20) g.lineTo(x, y0 + Math.sin(x / (ts * 3) + i * 2 + this.time * 0.15) * ts * 0.8)
        for (let x = W + 20; x >= 0; x -= 20) g.lineTo(x, y0 + ts * 1.4 + Math.sin(x / (ts * 2.4) + i) * ts * 0.6)
        g.closePath(); g.fill()
      })
      for (let i = 0; i < 70; i++) { g.fillStyle = 'rgba(255,255,255,' + (0.3 + hash(i, 7, 606) * 0.6) + ')'; g.fillRect(hash(i, 1, 606) * W, hash(i, 2, 606) * Math.max(0, horizon - ts * 2), 2, 2) }
    }
    if (B.sky2 === 'storm') {
      // a lightning bolt now and then, far off
      const t = this.time % 4.3
      if (t < 0.18) {
        const x0 = W * (0.3 + hash(Math.floor(this.time / 4.3), 1, 707) * 0.5)
        g.strokeStyle = 'rgba(255,240,150,' + (1 - t / 0.18) + ')'; g.lineWidth = Math.max(2, ts * 0.08)
        g.beginPath(); g.moveTo(x0, horizon - ts * 9)
        for (let k = 1; k <= 5; k++) g.lineTo(x0 + (hash(k, 3, Math.floor(this.time / 4.3)) - 0.5) * ts * 1.6, horizon - ts * (9 - k * 1.3))
        g.stroke()
      }
    }
  }

  drawTrees(g, horizon, ts, f, base, col, scale, style = 'round') {
    const off = this.camX * ts * f;
    const spacing = ts * 2.6 * scale;
    const start = Math.floor(off / spacing) - 1;
    for (let i = start; i < start + this.W / spacing + 3; i++) {
      if (hash(i, 3, Math.round(scale * 10)) < 0.45) continue;
      const x = i * spacing - off + hash(i, 4, 1) * spacing * 0.5;
      const s = ts * (0.55 + hash(i, 5, 2) * 0.35) * scale;
      const y = horizon - ts * base * (0.6 + hash(i, 6, 3) * 0.5);
      if (style !== 'round') { this.drawTreeStyle(g, x, y, s, col, style); continue; }
      g.fillStyle = '#6b4a2a'; g.fillRect(x - s * 0.1, y, s * 0.2, s * 0.9);
      g.fillStyle = shade(col, -0.2);
      g.beginPath(); g.arc(x, y - s * 0.1, s * 0.62, 0, 7); g.moveTo(x - s * 0.45 + s * 0.45, y + s * 0.15); g.arc(x - s * 0.45, y + s * 0.15, s * 0.45, 0, 7);
      g.moveTo(x + s * 0.9, y + s * 0.15); g.arc(x + s * 0.45, y + s * 0.15, s * 0.45, 0, 7); g.fill();
      g.fillStyle = col;
      g.beginPath(); g.arc(x - s * 0.05, y - s * 0.18, s * 0.5, 0, 7); g.moveTo(x - s * 0.06, y + s * 0.05); g.arc(x - s * 0.42, y + s * 0.05, s * 0.36, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.15)'; g.beginPath(); g.arc(x - s * 0.2, y - s * 0.35, s * 0.2, 0, 7); g.fill();
    }
  }

  /** A painting standing on the ground line: `w` tiles wide, centred on `cx`. */
  stand(g, key, cx, w, tx, ty, ts) {
    const img = art(key);
    if (!img) return null;
    const W = w * ts, H = W * img.height / img.width;
    const r = { x: tx(cx) - W / 2, y: ty(0.05) - H, w: W, h: H };
    g.drawImage(img, r.x, r.y, r.w, r.h);
    return r;
  }

  /** The things that stand on the ground and never move: workshop with its sign, barrels, sign post, bush and the tower's body. */
  drawStaticProps(game, g, tx, ty, ts, hasRig) {
    const hx = SPAWN_X - 7.4, hw = 4.8;
    const shop = this.stand(g, 'surface/workshop2', hx + hw / 2, hw + 0.9, tx, ty, ts);
    if (shop) this.drawSignText(game, g, shop.x + shop.w * AT.workshop.x, shop.y + shop.h * AT.workshop.y, shop.w * AT.workshop.w, ts);
    this.stand(g, 'surface/barrels', hx + hw + 0.8, 1.5, tx, ty, ts);
    if (!hasRig) this.stand(g, 'surface/sign', SPAWN_X + 6.2, 1.5, tx, ty, ts);
    if (!OFFWORLD.has(this.biome.id) || this.biome.flowers) this.stand(g, 'surface/bush', SPAWN_X + 8.4, 1.9, tx, ty, ts); // nothing grows on bare worlds
    drawTower(this, g, tx, ty, ts, 'body');
  }

  drawPaintedSurface(game, g, tx, ty, ts) {
    this.runs = game.state.runs;
    const hasRig = game.state.levels.rig > 0;
    if (Number.isInteger(ts)) {
      // painted once per size / language / art state, then one 1:1 copy a frame (the tower alone is a 1016x1948 painting)
      const bx0 = Math.floor(SPAWN_X - 8.5), by0 = -8, bw = 20, bh = 9; // tiles; the tower is the tallest thing (6.4)
      const have = ['workshop2', 'derrick2', 'barrels', 'sign', 'bush', 'wheel'].map((k) => (art('surface/' + k) ? 1 : 0)).join('');
      const key = [ts, game.t('workshop'), this.biome.id, hasRig ? 1 : 0, have, this.smoothing()].join('|');
      let P = this.props;
      if (!P || P.key !== key) {
        if (!P) { const c = document.createElement('canvas'); P = this.props = { c, g: c.getContext('2d'), key: '' }; }
        P.c.width = bw * ts; P.c.height = bh * ts; // (also clears it)
        P.g.imageSmoothingQuality = this.smoothing();
        this.drawStaticProps(game, P.g, (x) => (x - bx0) * ts, (y) => (y - by0) * ts, ts, hasRig);
        P.key = key;
      }
      g.drawImage(P.c, tx(bx0), ty(by0));
    } else this.drawStaticProps(game, g, tx, ty, ts, hasRig); // (mid zoom: painted straight, as before)
    if (hasRig && this.tier < 1) this.drawPumpjack(g, tx(SPAWN_X + 4.8), ty(0), ts, game.state.levels.rig); // (gone on weak devices)
    drawTower(this, g, tx, ty, ts, 'flag');
  }

  drawSignText(game, g, cx, cy, maxW, ts) {
    const fam = signFont(), label = game.t('workshop').toLocaleUpperCase(document.documentElement.lang || undefined);
    let fsz = ts * 0.55; // fills the board; shrinks only when a long word needs it
    g.font = `900 ${fsz}px ${fam}`;
    const mw = g.measureText(label).width;
    if (mw > maxW) { fsz *= maxW / mw; g.font = `900 ${fsz}px ${fam}`; }
    g.fillStyle = '#3d2a00'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(label, cx, cy);
  }

  drawSurfaceBack(game, g, tx, ty, ts) {
    if (art('surface/workshop2') && art('surface/derrick2')) return this.drawPaintedSurface(game, g, tx, ty, ts);
    const lw = Math.max(2, ts * 0.05);
    g.lineJoin = 'round'; g.lineCap = 'butt';
    // Werkstatt
    const hx = SPAWN_X - 7.4, hw = 4.8, hh = 2.7;
    const X = tx(hx), Y = ty(-hh), Wd = hw * ts, Hd = hh * ts;
    const wall = g.createLinearGradient(X, 0, X + Wd, 0); wall.addColorStop(0, '#d96a45'); wall.addColorStop(1, '#b44d2e');
    g.fillStyle = wall; g.fillRect(X, Y, Wd, Hd);
    g.fillStyle = 'rgba(0,0,0,0.12)'; for (let i = 1; i < 7; i++) g.fillRect(X, Y + i * Hd / 7, Wd, Math.max(1, ts * 0.03));
    g.strokeStyle = OUTLINE; g.lineWidth = lw; g.strokeRect(X, Y, Wd, Hd);
    g.beginPath(); g.moveTo(X - ts * 0.35, Y + ts * 0.05); g.lineTo(X + Wd / 2, Y - ts * 1.15); g.lineTo(X + Wd + ts * 0.35, Y + ts * 0.05); g.closePath();
    const roof = g.createLinearGradient(0, Y - ts, 0, Y); roof.addColorStop(0, '#5a5670'); roof.addColorStop(1, '#3a3748');
    g.fillStyle = roof; g.fill(); g.stroke();
    const gx = X + Wd * 0.1, gy = Y + Hd * 0.34, gw = Wd * 0.5, gh = Hd * 0.66;
    g.fillStyle = '#3a3846'; g.fillRect(gx, gy, gw, gh);
    g.fillStyle = '#55526a'; for (let i = 0; i < 6; i++) g.fillRect(gx, gy + i * gh / 6, gw, gh / 12);
    g.strokeRect(gx, gy, gw, gh);
    const wx = X + Wd * 0.68, wy = Y + Hd * 0.38, ww = Wd * 0.22, wh = Hd * 0.26;
    const glass = g.createLinearGradient(wx, wy, wx + ww, wy + wh); glass.addColorStop(0, '#c8f1ff'); glass.addColorStop(1, '#5db4e6');
    g.fillStyle = glass; g.fillRect(wx, wy, ww, wh); g.strokeRect(wx, wy, ww, wh);
    g.beginPath(); g.moveTo(wx + ww / 2, wy); g.lineTo(wx + ww / 2, wy + wh); g.stroke();
    g.fillStyle = '#ffc12e'; roundRect(g, X + Wd * 0.16, Y - ts * 0.2, Wd * 0.68, ts * 0.64, ts * 0.12); g.fill(); g.stroke();
    // Schrift an die Schildbreite anpassen (lange Wörter in manchen Sprachen)
    const fam = signFont(), label = game.t('workshop').toLocaleUpperCase(document.documentElement.lang || undefined), maxW = Wd * 0.6;
    let fsz = ts * 0.38;
    g.font = `900 ${fsz}px ${fam}`;
    const mw = g.measureText(label).width;
    if (mw > maxW) { fsz *= maxW / mw; g.font = `900 ${fsz}px ${fam}`; }
    g.fillStyle = '#3d2a00'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(label, X + Wd / 2, Y + ts * 0.13);
    this.drawBarrel(g, tx(hx + hw + 0.4), ty(0), ts * 0.62, '#33a0ff');
    this.drawBarrel(g, tx(hx + hw + 1.05), ty(0), ts * 0.52, '#ff5a4a');

    // Förderturm-Pumpe
    const px = SPAWN_X + 4.8;
    const lvl = game.state.levels.rig;
    if (lvl > 0) this.drawPumpjack(g, tx(px), ty(0), ts, lvl);
    else {
      const bx = tx(px + 1.4), by = ty(-1.5);
      g.fillStyle = '#7a5530'; g.fillRect(bx - ts * 0.06, by, ts * 0.12, ts * 1.5); g.strokeStyle = OUTLINE; g.lineWidth = lw * 0.7; g.strokeRect(bx - ts * 0.06, by, ts * 0.12, ts * 1.5);
      g.fillStyle = '#ffc12e'; g.beginPath(); g.moveTo(bx, by - ts * 0.7); g.lineTo(bx + ts * 0.66, by + ts * 0.38); g.lineTo(bx - ts * 0.66, by + ts * 0.38); g.closePath(); g.fill();
      g.lineWidth = lw; g.stroke();
      g.fillStyle = '#3d2a00'; g.font = `900 ${ts * 0.52}px ${uiFont()}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', bx, by + ts * 0.02);
    }

    // Bohrturm
    const rx = tx(SPAWN_X + 0.5), base = ty(-0.05), top = ty(-5.3);
    g.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const f = i / 5, f2 = (i + 1) / 5;
      const y1 = base + (top - base) * f, y2 = base + (top - base) * f2;
      const w1 = ts * (1.45 - 1.1 * f), w2 = ts * (1.45 - 1.1 * f2);
      for (const [col, w] of [[OUTLINE, ts * 0.1], ['#9aa0b4', ts * 0.05]]) {
        g.strokeStyle = col; g.lineWidth = w;
        g.beginPath(); g.moveTo(rx - w1, y1); g.lineTo(rx + w1, y1); g.moveTo(rx - w1, y1); g.lineTo(rx + w2, y2); g.moveTo(rx + w1, y1); g.lineTo(rx - w2, y2); g.stroke();
      }
    }
    for (const [x0, x1] of [[rx - ts * 1.45, rx - ts * 0.35], [rx + ts * 1.45, rx + ts * 0.35]]) {
      g.strokeStyle = OUTLINE; g.lineWidth = ts * 0.2; g.beginPath(); g.moveTo(x0, base); g.lineTo(x1, top); g.stroke();
      g.strokeStyle = '#7d8296'; g.lineWidth = ts * 0.12; g.beginPath(); g.moveTo(x0, base); g.lineTo(x1, top); g.stroke();
    }
    g.lineCap = 'butt';
    g.fillStyle = '#5a5e70'; roundRect(g, rx - ts * 1.8, base - ts * 0.18, ts * 3.6, ts * 0.26, ts * 0.06); g.fill();
    g.strokeStyle = OUTLINE; g.lineWidth = lw; g.stroke();
    g.fillStyle = '#ffc12e'; roundRect(g, rx - ts * 0.6, top - ts * 0.4, ts * 1.2, ts * 0.5, ts * 0.1); g.fill(); g.stroke();
    g.fillStyle = '#2a2833'; g.beginPath(); g.arc(rx, top - ts * 0.15, ts * 0.15, 0, 7); g.fill();
    const fl = Math.sin(this.time * 4) * ts * 0.08;
    g.lineWidth = Math.max(2, ts * 0.04); g.beginPath(); g.moveTo(rx, top - ts * 0.4); g.lineTo(rx, top - ts * 1.2); g.stroke();
    g.fillStyle = '#ff4a4a'; g.beginPath(); g.moveTo(rx, top - ts * 1.2); g.lineTo(rx + ts * 0.6, top - ts * 1.03 + fl); g.lineTo(rx, top - ts * 0.85); g.closePath(); g.fill(); g.stroke();
  }

  drawBarrel(g, x, y, s, col) {
    const w = s * 0.8, h = s;
    const gr = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0); gr.addColorStop(0, shade(col, 0.3)); gr.addColorStop(1, shade(col, -0.35));
    g.fillStyle = gr; roundRect(g, x - w / 2, y - h, w, h, s * 0.12); g.fill();
    g.strokeStyle = OUTLINE; g.lineWidth = Math.max(2, s * 0.08); g.stroke();
    g.beginPath(); g.moveTo(x - w / 2, y - h * 0.3); g.lineTo(x + w / 2, y - h * 0.3); g.moveTo(x - w / 2, y - h * 0.7); g.lineTo(x + w / 2, y - h * 0.7); g.stroke();
  }

  drawPumpjack(g, X, Y, ts, lvl) {
    if (drawPaintedPumpjack(this, g, X, Y, ts, lvl, uiFont(), this.runs)) return;
    const sp = 1.2 + Math.min(3, lvl * 0.15);
    const a = Math.sin(this.time * sp) * 0.3;
    const lw = Math.max(2, ts * 0.05);
    g.lineJoin = 'round';
    g.fillStyle = '#4a4758'; roundRect(g, X - ts * 0.1, Y - ts * 0.32, ts * 3.2, ts * 0.32, ts * 0.06); g.fill(); g.strokeStyle = OUTLINE; g.lineWidth = lw; g.stroke();
    const pvx = X + ts * 1.5, pvy = Y - ts * 2.05;
    for (const [col, w] of [[OUTLINE, ts * 0.2], ['#7d8296', ts * 0.11]]) {
      g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round';
      g.beginPath(); g.moveTo(X + ts * 0.85, Y - ts * 0.32); g.lineTo(pvx, pvy); g.lineTo(X + ts * 2.15, Y - ts * 0.32); g.stroke();
    }
    g.lineCap = 'butt';
    g.save(); g.translate(pvx, pvy); g.rotate(a);
    g.fillStyle = '#ff9a1f'; roundRect(g, -ts * 1.6, -ts * 0.15, ts * 2.7, ts * 0.3, ts * 0.08); g.fill(); g.strokeStyle = OUTLINE; g.lineWidth = lw; g.stroke();
    g.fillStyle = '#ffc12e'; g.beginPath(); g.moveTo(-ts * 1.55, -ts * 0.4); g.quadraticCurveTo(-ts * 2.05, 0, -ts * 1.55, ts * 0.4); g.lineTo(-ts * 1.4, 0); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = OUTLINE; g.beginPath(); g.arc(0, 0, ts * 0.09, 0, 7); g.fill();
    g.restore();
    g.fillStyle = '#3a3748'; g.beginPath(); g.arc(X + ts * 2.6, Y - ts * 0.78, ts * 0.44, 0, 7); g.fill(); g.strokeStyle = OUTLINE; g.lineWidth = lw; g.stroke();
    g.strokeStyle = '#ff9a1f'; g.lineWidth = ts * 0.07;
    g.beginPath(); g.moveTo(X + ts * 2.6, Y - ts * 0.78); g.lineTo(X + ts * 2.6 + Math.cos(this.time * sp * 2) * ts * 0.36, Y - ts * 0.78 + Math.sin(this.time * sp * 2) * ts * 0.36); g.stroke();
    this.drawBarrel(g, X - ts * 0.55, Y, ts * 0.85, '#33c3ff');
    g.fillStyle = '#05314d'; g.font = `900 ${ts * 0.3}px ${uiFont()}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(lvl, X - ts * 0.55, Y - ts * 0.42);
  }

  drawSurfaceFront(game, g, tx, ty, ts) {
    if (drawPaintedGrass(this, game, g, tx, ty, ts)) return;
    const x0 = Math.floor(this.camX) - 2, x1 = Math.ceil(this.camX + this.viewW) + 1;
    const open = x => game.world.type(x, 0) === T.EMPTY;
    const gy = ty(0) - ts * 0.17;
    this.patGrass.setTransform(new DOMMatrix([ts / 64, 0, 0, ts / 64, this.ox, gy]));
    g.fillStyle = this.patGrass;
    for (let x = x0; x <= x1; x++) {
      if (open(x)) continue;
      g.fillRect(Math.floor(tx(x)), gy, Math.ceil(ts) + 1, ts * 0.72);
    }
    for (let x = x0; x <= x1; x++) {
      if (!this.biome.flowers || open(x) || hash(x, 1, 21) < 0.7 || Math.abs(x - SPAWN_X) < 2) continue;
      const fxp = tx(x + 0.2 + hash(x, 2, 21) * 0.6), fyp = gy;
      g.strokeStyle = '#2f7a1f'; g.lineWidth = Math.max(1.5, ts * 0.03); g.beginPath(); g.moveTo(fxp, fyp + ts * 0.1); g.lineTo(fxp, fyp - ts * 0.12); g.stroke();
      g.fillStyle = ['#ffffff', '#ffd23f', '#ff7ab0'][Math.floor(hash(x, 3, 21) * 3)];
      g.beginPath();
      for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283, px = fxp + Math.cos(a) * ts * 0.05, py = fyp - ts * 0.14 + Math.sin(a) * ts * 0.05; g.moveTo(px + ts * 0.045, py); g.arc(px, py, ts * 0.045, 0, 7); }
      g.fill();
      g.fillStyle = '#ff9a1f'; g.beginPath(); g.arc(fxp, fyp - ts * 0.14, ts * 0.03, 0, 7); g.fill();
    }
  }

  // ---------------- Gelände ----------------
  drawTerrain(world, g, tx, ty, ts) {
    const y0 = Math.max(0, Math.floor(this.camY)), y1 = Math.ceil(this.camY + this.viewH);
    const x0 = Math.floor(this.camX) - 1, x1 = Math.ceil(this.camX + this.viewW);
    const D = ts, t = this.time;
    const type = (x, y) => (y < 0 ? T.EMPTY : world.type(x, y));
    const solid = (x, y) => type(x, y) !== T.EMPTY;
    const ox = this.ox, oy = this.oy;

    // 1+2+crumbs) the ground: from the cache when it can serve this size (whole-pixel tiles), else painted straight onto the screen
    this.paintWorld = world;
    if (this.tcache) this.tcache.quality = this.smoothing();
    if (this.tcache && this.tcache.ensure(world, ts, Math.ceil(this.viewW) + 5, Math.ceil(this.viewH) + 4, x0 - 1, y0, x1 + 1, y1)) {
      this.tcache.blit(g, x0 - 1, y0, x1 + 1, y1, ox, oy);
    } else {
      world.dirty.length = 0; world.dirtyAll = false;
      this.paintStatic(world, g, x0, y0, x1, y1, ox, oy, ts, 0);
    }

    // Lava-Becken: eine zusammenhängende Form wie bei den Tunneln – Außenecken gerundet,
    // Innenecken ausgerundet, Kruste nur auf den echten Rändern (so treffen sich die Linien an jeder Ecke).
    // is there any lava near the view at all? (a flat scan of the blocks: the shapes below cost ~3000 tile lookups a frame)
    let magmaSeen = false;
    for (let y = Math.max(0, y0 - 2); y <= y1 + 2 && !magmaSeen; y++) {
      let ch = null, chx = NaN;
      for (let x = x0 - 2; x <= x1 + 2; x++) {
        if ((x >> 5) !== chx) { chx = x >> 5; ch = world.chunk(x, y); }
        if (ch.t[x & 31] === T.MAGMA) { magmaSeen = true; break; }
      }
    }
    const lava = new Path2D(), lavaEdge = new Path2D();
    let anyLava = false;
    const lr = ts * 0.3;
    const isM = (x, y) => type(x, y) === T.MAGMA;
    // Füllecke in einer festen Nicht-Lava-Kachel, die zwischen drei Lava-Kacheln liegt
    const lfil = (ex, ey, dx, dy) => ey >= 0 && !isM(ex, ey) && solid(ex, ey) && isM(ex + dx, ey) && isM(ex, ey + dy) && isM(ex + dx, ey + dy);
    for (let y = y0 - 1; magmaSeen && y <= y1 + 1; y++) for (let x = x0 - 1; x <= x1 + 1; x++) {
      const X = tx(x), Y = ty(y);
      if (!isM(x, y)) {
        if (y < 0) continue;
        for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          if (!lfil(x, y, dx, dy)) continue;
          const cx = dx < 0 ? X : X + D, cy = dy < 0 ? Y : Y + D;
          const ax = cx - dx * lr, by = cy - dy * lr;
          lava.moveTo(cx, cy); lava.lineTo(ax, cy); lava.arcTo(cx, cy, cx, by, lr); lava.closePath();
          lavaEdge.moveTo(ax, cy); lavaEdge.arcTo(cx, cy, cx, by, lr);
        }
        continue;
      }
      anyLava = true;
      const eT = !isM(x, y - 1), eB = !isM(x, y + 1), eL = !isM(x - 1, y), eR = !isM(x + 1, y);
      const rTL = eT && eL ? lr : 0, rTR = eT && eR ? lr : 0, rBR = eB && eR ? lr : 0, rBL = eB && eL ? lr : 0;
      addCell(lava, X - 0.4, Y - 0.4, D + 0.8, rTL, rTR, rBR, rBL);
      if (eT) { const p = rTL || (lfil(x, y - 1, -1, 1) ? lr : 0), q = rTR || (lfil(x, y - 1, 1, 1) ? lr : 0); lavaEdge.moveTo(X + p, Y); lavaEdge.lineTo(X + D - q, Y); }
      if (eB) { const p = rBL || (lfil(x, y + 1, -1, -1) ? lr : 0), q = rBR || (lfil(x, y + 1, 1, -1) ? lr : 0); lavaEdge.moveTo(X + p, Y + D); lavaEdge.lineTo(X + D - q, Y + D); }
      if (eL) { const p = rTL || (lfil(x - 1, y, 1, -1) ? lr : 0), q = rBL || (lfil(x - 1, y, 1, 1) ? lr : 0); lavaEdge.moveTo(X, Y + p); lavaEdge.lineTo(X, Y + D - q); }
      if (eR) { const p = rTR || (lfil(x + 1, y, -1, -1) ? lr : 0), q = rBR || (lfil(x + 1, y, -1, 1) ? lr : 0); lavaEdge.moveTo(X + D, Y + p); lavaEdge.lineTo(X + D, Y + D - q); }
      if (rTL) { lavaEdge.moveTo(X, Y + rTL); lavaEdge.arcTo(X, Y, X + rTL, Y, rTL); }
      if (rTR) { lavaEdge.moveTo(X + D - rTR, Y); lavaEdge.arcTo(X + D, Y, X + D, Y + rTR, rTR); }
      if (rBR) { lavaEdge.moveTo(X + D, Y + D - rBR); lavaEdge.arcTo(X + D, Y + D, X + D - rBR, Y + D, rBR); }
      if (rBL) { lavaEdge.moveTo(X + rBL, Y + D); lavaEdge.arcTo(X, Y + D, X, Y + D - rBL, rBL); }
    }
    if (anyLava) {
      g.fillStyle = this.setPat(this.patLava, ox, oy, Math.sin(t * 0.5) * ts * 0.3, t * ts * 0.12);
      g.fill(lava);
      g.lineCap = 'round'; g.lineJoin = 'round';
      g.strokeStyle = 'rgba(255,200,90,0.55)'; g.lineWidth = Math.max(4, ts * 0.2); g.stroke(lavaEdge);
      g.strokeStyle = '#2a0c05'; g.lineWidth = Math.max(2, ts * 0.08); g.stroke(lavaEdge);
      g.lineCap = 'butt';
    }

    // 3) Objekte im Gestein
    const sp = this.sp;
    for (let y = y0; y <= y1; y++) {
      let ch = null, chx = NaN; // (a row of the world is made of 32-wide blocks: one lookup per block, not three per tile)
      for (let x = x0; x <= x1; x++) {
        if ((x >> 5) !== chx) { chx = x >> 5; ch = world.chunk(x, y); }
        const ci = x & 31;
        const k = ch.t[ci];
        if (k === T.EMPTY) {
          // the Mushroom Caves hold drifting teal spore lights in their open air (the painted rock has no mushrooms of its own)
          if (hash(x, y, 21) < 0.05 && renderZone(x, y) === MUSHROOM_ZONE) this.glows.push([x + 0.5 + Math.sin(t * 0.6 + x) * 0.25, y + 0.5 + Math.cos(t * 0.5 + y * 1.3) * 0.25, 1.5, 'rgba(110,255,200,', 0.26 + Math.sin(t * 1.7 + x * 2.1 + y) * 0.1]);
          continue;
        }
        const mx = ch.max[ci];
        const dmg = mx > 0 ? Math.max(0, 1 - ch.hp[ci] / mx) : 0;
        if (k === T.TOWN) continue; // the town paints its own buildings
        if (k === T.SOLID) { if (dmg > 0) this.drawCracks(g, dmg, x, y, tx, ty, ts, 'earth'); continue; }
        const cx = tx(x + 0.5), cy = ty(y + 0.5);
        const j = dmg > 0 ? (Math.random() - 0.5) * ts * 0.06 * (0.5 + dmg) : 0;
        const v = (hash(x, y, 1) * 3) | 0;
        let img = null, size = ts * 1.32;
        switch (k) {
          case T.ORE: {
            img = sp.ore[world.ore(x, y)][v];
            const o = ORES[world.ore(x, y)];
            if (o.glow) this.glows.push([x + 0.5, y + 0.5, 1.6, hexRgba(o.glow), 0.38 + Math.sin(t * 3 + x * 2 + y) * 0.1]);
            break;
          }
          case T.HARD: img = sp.boulder[renderZone(x, y)][v]; size = ts * 1.15; break;
          case T.TIME: img = art('block/timemachine') || sp.chest; size = ts * (1.45 + Math.sin(t * 5) * 0.08); this.glows.push([x + 0.5, y + 0.5, 3, 'rgba(110,235,255,', 0.75 + Math.sin(t * 6) * 0.2]); break;
          case T.JACKPOT:
            img = art('load/gem') || sp.chest; size = ts * (1.7 + Math.sin(t * 6) * 0.1);
            this.glows.push([x + 0.5, y + 0.5, 3.6, 'rgba(255,240,150,', 0.8 + Math.sin(t * 7) * 0.2]);
            this.drawTwinkle(g, cx + Math.sin(t * 2.3) * ts * 0.7, cy - ts * 0.5, ts * (0.22 + 0.12 * Math.sin(t * 9)));
            this.drawTwinkle(g, cx - Math.cos(t * 3.1) * ts * 0.6, cy + ts * 0.4, ts * (0.18 + 0.1 * Math.cos(t * 8)));
            break;
          case T.CHEST: img = sp.chest; size = ts * 1.25; this.glows.push([x + 0.5, y + 0.5, 1.8, 'rgba(255,210,90,', 0.5 + Math.sin(t * 4 + x) * 0.12]); break;
          case T.FUEL: img = sp.fuel; size = ts * 1.05; this.glows.push([x + 0.5, y + 0.5, 1.2, 'rgba(255,90,60,', 0.25]); break;
          case T.GAS: img = sp.gas; size = ts * 1.1; this.glows.push([x + 0.5, y + 0.5, 1.5, 'rgba(170,255,90,', 0.32 + Math.sin(t * 3 + x) * 0.08]); break;
          case T.MAGMA: {
            const edge = world.type(x - 1, y) !== T.MAGMA || world.type(x + 1, y) !== T.MAGMA || world.type(x, y - 1) !== T.MAGMA || world.type(x, y + 1) !== T.MAGMA;
            if (edge && ((x + y) & 1) === 0) this.glows.push([x + 0.5, y + 0.5, 1.7, 'rgba(255,120,30,', 0.55 + Math.sin(t * 2.3 + x * 1.7 + y) * 0.12]);
            break;
          }
          case T.RELIC: img = sp.relic[world.ore(x, y)]; size = ts * 1.35 * (1 + Math.sin(t * 3) * 0.04); this.glows.push([x + 0.5, y + 0.5, 2.4, 'rgba(255,215,110,', 0.6 + Math.sin(t * 4) * 0.15]); break;
        }
        if (img) g.drawImage(img, cx - size / 2 + j, cy - size / 2 + j, size, size);
        if (k === T.ORE) {
          const tw = (t * 0.8 + hash(x, y, 9) * 10) % 3;
          if (tw < 0.4) this.drawTwinkle(g, cx + ts * (hash(x, y, 10) - 0.5) * 0.6, cy + ts * (hash(x, y, 11) - 0.5) * 0.6, ts * 0.26 * Math.sin(tw / 0.4 * Math.PI));
        }
        if (dmg > 0) this.drawCracks(g, dmg, x, y, tx, ty, ts, k === T.HARD ? 'stone' : 'gem');
      }
    }
  }

  /**
   * The ground that only changes when a tile is dug: tunnel walls, cave-edge shadows, rock fills, inked edges, crumbs. Paints the tiles of
   * the box [bx0..bx1] x [by0..by1] and a ring of `ring` tiles round it, with tile (0, 0) at (ox, oy). Called for the cache's strips
   * (ring 1: a neighbour's edge and shadow spill a pixel or two over the border) and, with ring 0, for the direct fallback.
   */
  paintStatic(world, g, bx0, by0, bx1, by1, ox, oy, ts, ring) {
    const y0 = Math.max(0, by0 - ring), y1 = by1 + ring, x0 = bx0 - ring, x1 = bx1 + ring;
    const tx = x => x * ts + ox, ty = y => y * ts + oy;
    const D = ts, r = ts * 0.34;
    const type = (x, y) => (y < 0 ? T.EMPTY : world.type(x, y));
    const solid = (x, y) => type(x, y) !== T.EMPTY;
    const mat = (x, y) => renderZone(x, y);

    // 1) Tunnelwände (leere Kacheln) je Zone + Umgebungsverdeckung
    const wallPaths = []; // by zone, only for the zones with open tiles on screen
    const empties = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (solid(x, y)) continue;
      empties.push(x, y);
      (wallPaths[renderZone(x, y)] ??= new Path2D()).rect(Math.floor(tx(x)), Math.floor(ty(y)), Math.ceil(D) + 1, Math.ceil(D) + 1);
    }
    // (asking for a zone's texture is what makes it: asked for all nine, the first frame drew eight textures in code that
    // nothing used, on a phone the longest freeze of the whole start)
    wallPaths.forEach((p, i) => { g.fillStyle = this.setPat(this.patWall[i], ox, oy); g.fill(p); });
    const sh = this.shadow;
    for (let i = 0; i < empties.length; i += 2) {
      const x = empties[i], y = empties[i + 1], X = Math.floor(tx(x)), Y = Math.floor(ty(y)), DD = Math.ceil(D) + 1;
      if (y > 0 && solid(x, y - 1)) g.drawImage(sh.top, X, Y, DD, DD);
      if (solid(x - 1, y)) g.drawImage(sh.left, X, Y, DD, DD);
      if (solid(x + 1, y)) g.drawImage(sh.right, X, Y, DD, DD);
      if (solid(x, y + 1)) g.drawImage(sh.bottom, X, Y, DD, DD);
    }

    // 2) Festes Material: abgerundete Außenecken, ausgerundete Innenecken
    const paths = new Map();
    const P = (m) => { let p = paths.get(m); if (!p) { p = new Path2D(); paths.set(m, p); } return p; };
    const under = new Path2D();
    const edges = new Path2D();
    const hiEdges = new Path2D();
    const crumbs = [];
    const filletAt = (ex, ey, dx, dy) => ey >= 0 && !solid(ex, ey) && solid(ex + dx, ey) && solid(ex, ey + dy) && solid(ex + dx, ey + dy);

    for (let y = y0; y <= y1; y++) for (let x = x0 - 1; x <= x1 + 1; x++) {
      const k = type(x, y);
      const X = tx(x), Y = ty(y);
      if (k === T.EMPTY) {
        for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          if (!filletAt(x, y, dx, dy)) continue;
          const cx = dx < 0 ? X : X + D, cy = dy < 0 ? Y : Y + D;
          const ax = cx - dx * r, by = cy - dy * r;
          const fp = (p) => { p.moveTo(cx, cy); p.lineTo(ax, cy); p.arcTo(cx, cy, cx, by, r); p.closePath(); };
          fp(P(mat(x, y + dy))); fp(under);
          edges.moveTo(ax, cy); edges.arcTo(cx, cy, cx, by, r);
        }
        continue;
      }
      const eT = !solid(x, y - 1) && y > 0, eB = !solid(x, y + 1), eL = !solid(x - 1, y), eR = !solid(x + 1, y);
      const rTL = eT && eL ? r : 0, rTR = eT && eR ? r : 0, rBR = eB && eR ? r : 0, rBL = eB && eL ? r : 0;
      const m = mat(x, y);
      addCell(P(m), X, Y, D, rTL, rTR, rBR, rBL);
      addCell(under, X - 0.6, Y - 0.6, D + 1.2, rTL, rTR, rBR, rBL);
      if (eT) {
        const a = rTL || (filletAt(x - 1, y - 1, 1, 1) ? 0 : 0) || (filletAt(x, y - 1, -1, 1) ? r : 0);
        const b = rTR || (filletAt(x, y - 1, 1, 1) ? r : 0);
        edges.moveTo(X + a, Y); edges.lineTo(X + D - b, Y);
        hiEdges.moveTo(X + a + 3, Y + ts * 0.075); hiEdges.lineTo(X + D - b - 3, Y + ts * 0.075);
        if (m <= 4) crumbs.push(x, y, 0, m);
      }
      if (eB) {
        const a = rBL || (filletAt(x, y + 1, -1, -1) ? r : 0), b = rBR || (filletAt(x, y + 1, 1, -1) ? r : 0);
        edges.moveTo(X + a, Y + D); edges.lineTo(X + D - b, Y + D);
        if (m <= 4) crumbs.push(x, y, 2, m);
      }
      if (eL) {
        const a = y === 0 ? 0 : rTL || (filletAt(x - 1, y, 1, -1) ? r : 0), b = rBL || (filletAt(x - 1, y, 1, 1) ? r : 0);
        edges.moveTo(X, Y + a); edges.lineTo(X, Y + D - b);
        if (m <= 4) crumbs.push(x, y, 3, m);
      }
      if (eR) {
        const a = y === 0 ? 0 : rTR || (filletAt(x + 1, y, -1, -1) ? r : 0), b = rBR || (filletAt(x + 1, y, -1, 1) ? r : 0);
        edges.moveTo(X + D, Y + a); edges.lineTo(X + D, Y + D - b);
        if (m <= 4) crumbs.push(x, y, 1, m);
      }
      if (rTL) { edges.moveTo(X, Y + rTL); edges.arcTo(X, Y, X + rTL, Y, rTL); }
      if (rTR) { edges.moveTo(X + D - rTR, Y); edges.arcTo(X + D, Y, X + D, Y + rTR, rTR); }
      if (rBR) { edges.moveTo(X + D, Y + D - rBR); edges.arcTo(X + D, Y + D, X + D - rBR, Y + D, rBR); }
      if (rBL) { edges.moveTo(X + rBL, Y + D); edges.arcTo(X, Y + D, X, Y + D - rBL, rBL); }
    }

    g.fillStyle = '#20140c'; g.fill(under);
    for (const [m, p] of paths) {
      if (m === M_BED) g.fillStyle = this.setPat(this.patBed, ox, oy);
      else g.fillStyle = this.setPat(this.patGround[m], ox, oy);
      g.fill(p);
    }
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = 'rgba(255,240,210,0.3)'; g.lineWidth = Math.max(2, ts * 0.07); g.stroke(hiEdges);
    g.strokeStyle = OUTLINE; g.lineWidth = Math.max(2, ts * 0.065); g.stroke(edges);
    g.lineCap = 'butt';

    // Bröckelkante
    const pebSize = ts * 0.3;
    for (let i = 0; i < crumbs.length; i += 4) {
      const x = crumbs[i], y = crumbs[i + 1], side = crumbs[i + 2], m = crumbs[i + 3];
      const n = hash(x, y * 4 + side, 31) < 0.5 ? 2 : 1;
      for (let j = 0; j < n; j++) {
        const f = 0.25 + hash(x * 3 + j, y, side + 40) * 0.5;
        let px, py;
        if (side === 0) { px = x + f; py = y + 0.03; }
        else if (side === 2) { px = x + f; py = y + 0.97; }
        else if (side === 3) { px = x + 0.03; py = y + f; }
        else { px = x + 0.97; py = y + f; }
        const img = this.pebbles[m][(hash(x, y, side * 7 + j) * 4) | 0];
        const s = pebSize * (0.7 + hash(x, y, side + j + 90) * 0.6);
        g.drawImage(img, tx(px) - s / 2, ty(py) - s / 2, s, s);
      }
    }
  }

  /** The cracks of a worn tile: painted per material family (earth / stone / gem), each tile mirrored by its own hash so a wall does not repeat. */
  drawCracks(g, f, x, y, tx, ty, ts, family = 'earth') {
    const stage = f < 0.33 ? 0 : f < 0.66 ? 1 : 2;
    const img = art(`crack/${family}-${stage + 1}`);
    if (!img) { g.drawImage(this.sp.cracks[stage], tx(x), ty(y), ts, ts); return; }
    const h = hash(x, y, 5), flipX = h < 0.5, flipY = (h * 7) % 1 < 0.5;
    if (!flipX && !flipY) { drawFit(g, img, tx(x + 0.5), ty(y + 0.5), ts, ts); return; }
    g.save();
    g.translate(tx(x + 0.5), ty(y + 0.5));
    g.scale(flipX ? -1 : 1, flipY ? -1 : 1);
    drawFit(g, img, 0, 0, ts, ts);
    g.restore();
  }

  drawTwinkle(g, x, y, r) {
    if (this.tier >= 1) return;
    if (r <= 0) return;
    g.save(); g.globalCompositeOperation = 'lighter';
    g.fillStyle = 'rgba(255,255,255,0.95)';
    g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r * 0.16, y - r * 0.16); g.lineTo(x + r, y); g.lineTo(x + r * 0.16, y + r * 0.16);
    g.lineTo(x, y + r); g.lineTo(x - r * 0.16, y + r * 0.16); g.lineTo(x - r, y); g.lineTo(x - r * 0.16, y - r * 0.16); g.closePath(); g.fill();
    g.restore();
  }

  /** Where the rope is tied: the tip of the capsule's antenna, which swings with the rig's tilt (tiles). */
  rigTip(game) {
    const d = game.drillPos;
    const painted = rigReady(game.state.machine || 'driller');
    const len = painted ? (57 * 1.32) / 44 : 1.1; // antenna tip: 57 rig units up, the painted rig drawn 1.32×
    return { x: d.x - Math.sin(this.drillAng) * len, y: d.y - Math.cos(this.drillAng) * len };
  }

  /** The last dash: streaks racing past and a hot vignette. */
  drawRush(g, game) {
    const W = this.W, H = this.H, t = this.time;
    const fade = Math.min(1, game.rushLeft / 0.6);
    g.save();
    g.globalAlpha = 0.85 * fade;
    g.lineCap = 'round';
    for (let i = 0; i < 34; i++) {
      const x = hash(i, 3, 77) * W;
      const speed = 1.6 + hash(i, 5, 77) * 2.2;
      const y = H - ((t * H * speed + hash(i, 4, 77) * H) % (H * 1.3));
      const len = H * (0.06 + hash(i, 6, 77) * 0.14);
      g.strokeStyle = i % 3 ? 'rgba(255,255,255,0.45)' : 'rgba(255,190,60,0.75)';
      g.lineWidth = Math.max(2, W * 0.0016 * (1 + hash(i, 7, 77) * 2));
      g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + len); g.stroke();
    }
    const v = g.createRadialGradient(W / 2, H * 0.4, Math.min(W, H) * 0.3, W / 2, H * 0.45, Math.max(W, H) * 0.72);
    v.addColorStop(0, 'rgba(255,90,20,0)');
    v.addColorStop(1, `rgba(255,80,10,${0.42 + 0.14 * Math.sin(t * 14)})`);
    g.globalAlpha = fade;
    g.fillStyle = v;
    g.fillRect(0, 0, W, H);
    g.restore();
  }

  /** The simulated rope from the pulley to the antenna (tiles); made afresh for every run. */
  ropePoints(game, reeling) {
    const tip = this.rigTip(game);
    const top = { x: SPAWN_X + 0.5, y: 0.05 - AT.derrick.height * (1 - AT.derrick.wheelY) };
    if (!this.rope || this.ropeRun !== game.run) {
      this.rope = new Rope(top);
      this.ropeRun = game.run;
      this.ropeAcc = 0;
      this.ropeLast = this.time;
    }
    const rope = this.rope;
    const solid = (x, y) => y >= 0 && game.world.type(x, y) !== T.EMPTY;
    this.ropeAcc += Math.min(0.05, this.time - this.ropeLast);
    this.ropeLast = this.time;
    rope.feed(tip, reeling);
    // the crossing check is the costly part (60 points squared): once per frame, not once per physics step
    // A slow frame does not catch up on every step it missed: each one would make the next frame slower still. The rope
    // then swings a little slower than real time, and still ends at the antenna (the constraints pin it there).
    const most = this.tier >= 1 ? 2 : 3;
    let steps = 0;
    while (this.ropeAcc >= 1 / 90 && steps < most) { rope.step(1 / 90, tip, solid, false); this.ropeAcc -= 1 / 90; steps++; }
    if (steps === most) this.ropeAcc = Math.min(this.ropeAcc, 1 / 90);
    if (steps) rope.untangle(tip, solid);
    const out = this.ropePts || (this.ropePts = []);
    const n = rope.p.length;
    for (let i = 0; i < n; i++) out[i] = rope.p[i];
    out[n] = tip; out.length = n + 1;
    return out;
  }

  /** The rope on every quality tier: a dive without it reads as the rig having come loose. */
  drawRunCable(game, g, tx, ty, ts) {
    this.drawRope(g, tx, ty, ts, this.ropePoints(game, false));
  }

  drawRigCable(game, g, tx, ty, ts) {
    const d = game.drillPos;
    if (drawRopeAndWheel(this, g, tx, ty, ts, [this.rigTip(game)])) return;
    g.strokeStyle = OUTLINE; g.lineWidth = Math.max(2, ts * 0.06);
    g.beginPath(); g.moveTo(tx(SPAWN_X + 0.5), ty(-5.15)); g.lineTo(tx(d.x + 0.05), ty(d.y - 0.82)); g.stroke();
  }

  drawCable(game, g, tx, ty, ts) {
    if (!game.returnPath || !game.run) return;
    this.drawRope(g, tx, ty, ts, this.ropePoints(game, true));
  }

  /** The painted rope and pulley, or a plain line while their pictures are not loaded yet. */
  drawRope(g, tx, ty, ts, points) {
    if (drawRopeAndWheel(this, g, tx, ty, ts, points)) return;
    g.strokeStyle = OUTLINE; g.lineWidth = Math.max(2, ts * 0.07); g.lineJoin = 'round';
    g.beginPath(); g.moveTo(tx(points[0].x), ty(points[0].y));
    for (const p of points) g.lineTo(tx(p.x), ty(p.y));
    g.stroke();
  }

  // ---------------- Bohrer ----------------
  // Aufbau wie auf dem Cover: Kabine mit Glaskuppel und Arm, darunter Raupenketten,
  // darunter Kragen mit Warnstreifen und die Schraube. Einheit: 44 = eine Kachel.
  drawDrill(game, g, tx, ty, ts, dt) {
    const d = game.drillPos, run = game.run;
    const L = game.state.levels;
    const metal = BIT_TIERS[Math.min(BIT_TIERS.length - 1, Math.floor(L.drill / 5))];
    const skin = SKINS.find(k => k.id === game.state.skin);
    const body = (skin && skin.body) || BODY_TIERS[Math.min(BODY_TIERS.length - 1, Math.floor(L.engine / 4))];
    // while boring the run keeps the tilt (the laser burns along it); afterwards the rig straightens up here
    if (run && game.mode === 'drill') this.drillAng = run.aim;
    else this.drillAng += (0 - this.drillAng) * Math.min(1, dt * 10);
    const drilling = run && game.mode === 'drill' ? run.drilling : 0;
    const jit = drilling * ts * 0.03;
    const X = tx(d.x) + (Math.random() - 0.5) * jit, Y = ty(d.y) + (Math.random() - 0.5) * jit;
    const spinning = game.mode === 'drill';
    // the turn is added up step by step: `time * rate` jumps to a random frame whenever the rate wobbles
    this.spinPhase = (this.spinPhase || 0) + dt * (spinning ? 12 + drilling * 16 : 0.8);
    const spin = this.spinPhase;
    const roll = game.mode === 'drill' || game.mode === 'return' ? this.time * 30 : 0;

    const machine = game.state.machine || 'driller';
    g.save(); g.translate(X, Y); g.rotate(-this.drillAng); g.scale(ts / 44, ts / 44);
    if (rigReady(machine)) {
      g.scale(1.32, 1.32); // the painted parts are compact: this fills the same space the drawn rig did
      // steering fires the vent on the side it is heading for: the blast shoves the cabin back the other way, so the
      // borehead tips into the direction of travel
      const vx = run && game.mode === 'drill' ? run.vx : 0;
      const vent = Math.abs(vx) > 0.6 ? (vx > 0 ? 1 : -1) : 0;
      drawPaintedRig(g, { machine, body: (skin && skin.body) || null, spin, turning: spinning, vent, thrust: vent ? Math.min(1, Math.abs(vx) / Math.max(1, run.st.speed) + 0.35) : 0, time: this.time });
    } else {
      this.skinDraw = skin || null;
      this.drawMachine(g, machine, metal, body, L, spinning, spin, drilling, roll);
      this.skinDraw = null;
    }
    g.restore();
    this.tips = this.drillTips(game);
    // (a laser head has no bits grinding the rock: no glint and no sparks at its muzzle)
    if (spinning && drilling > 0.15 && !game.fx.reduced && !run?.m.laser) this.drawBite(g, tx, ty, ts, drilling);
    if (skin && skin.glow) this.glows.push([d.x, d.y - 0.3, 2.2, hexRgba(skin.glow), 0.45]);
    if (skin && skin.trail && game.mode === 'drill') spawnTrail(game.fx, skin.trail, d.x, d.y, dt, this.time);
    if (run && game.mode === 'drill' && run.laser) drawLaser(this, game, g, tx, ty, ts);
    g.lineCap = 'butt';

    // Auspuffqualm
    if ((game.mode === 'drill' || game.mode === 'surface' || game.mode === 'shop') && Math.random() < dt * (game.mode === 'drill' ? 14 : 3)) {
      const a = -this.drillAng, lx = 14.5 / 44, ly = -44 / 44;
      const ex = d.x + Math.cos(a) * lx - Math.sin(a) * ly, ey = d.y + Math.sin(a) * lx + Math.cos(a) * ly;
      game.fx.smoke(ex, ey, 1, game.mode === 'drill' ? 'rgba(90,90,100,' : 'rgba(225,225,235,', 0.8, 0.2);
    }
  }


  /** The points of the machine's bits in the world (tiles), following the rig's tilt: sparks start exactly there. */
  drillTips(game) {
    const d = game.drillPos, machine = game.state.machine || 'driller';
    const painted = rigReady(machine);
    const k = (painted ? 1.32 : 1) / 44, c = Math.cos(this.drillAng), n = Math.sin(this.drillAng);
    return (painted ? headTips(machine) : [[0, 40]]).map(([x, y]) => ({ x: d.x + (x * c + y * n) * k, y: d.y + (y * c - x * n) * k }));
  }

  /** Where the bits grind into the rock: a small painted glint with a faint warm spot at each tip, flickering. */
  drawBite(g, tx, ty, ts, drilling) {
    const k = Math.min(1, drilling), img = art('fx/glint');
    for (const tip of this.tips) {
      const x = tx(tip.x), y = ty(tip.y);
      const r = ts * (0.08 + 0.05 * k) * (0.7 + Math.random() * 0.5);
      g.save();
      const glow = g.createRadialGradient(x, y, 0, x, y, r * 1.7);
      glow.addColorStop(0, 'rgba(255,214,120,0.45)');
      glow.addColorStop(1, 'rgba(255,150,40,0)');
      g.fillStyle = glow;
      g.beginPath(); g.arc(x, y, r * 1.7, 0, 7); g.fill();
      if (img) {
        g.translate(x, y); g.rotate((Math.random() - 0.5) * 0.9);
        g.globalAlpha = 0.85;
        g.drawImage(img, -r, (-r * img.height) / img.width, r * 2, (r * 2 * img.height) / img.width);
      }
      g.restore();
    }
  }

  // Bohrer-Grafik (Einheit 44 = eine Kachel, Ursprung = Mitte des Bohrers)
  drawDrillShape(g, metal, body, L, spinning, spin, drilling, roll, P = ALL_PARTS) {
    g.lineJoin = 'round'; g.lineCap = 'round';
    const SK = this.skinDraw || {};
    const AC = SK.accent || ['#ffd23f', '#2a2833'];
    const O = (w = 2.6) => { g.strokeStyle = OUTLINE; g.lineWidth = w; g.stroke(); };
    const bodyGrad = (y0, y1) => {
      const gr = g.createLinearGradient(0, y0, 0, y1);
      gr.addColorStop(0, shade(body, 0.4)); gr.addColorStop(0.45, body); gr.addColorStop(1, shade(body, -0.28));
      return gr;
    };

    if (P.screw) {
    // --- Schraube ---
    const top = 13, tip = 47, half = 18;
    const cone = () => { g.beginPath(); g.moveTo(-half, top); g.lineTo(half, top); g.lineTo(2.2, tip - 2); g.quadraticCurveTo(0, tip + 1.2, -2.2, tip - 2); g.closePath(); };
    g.save(); cone();
    const mg = g.createLinearGradient(-half, 0, half, 0);
    mg.addColorStop(0, shade(metal, -0.5)); mg.addColorStop(0.28, shade(metal, 0.5)); mg.addColorStop(0.55, metal); mg.addColorStop(1, shade(metal, -0.6));
    g.fillStyle = mg; g.fill(); g.clip();
    const step = 8.5, off = (spin * 14) % step;
    for (let yy = top - step * 2 + off; yy < tip + step; yy += step) {
      g.beginPath(); g.moveTo(-half - 2, yy); g.lineTo(half + 2, yy + 6.5); g.lineTo(half + 2, yy + 10); g.lineTo(-half - 2, yy + 3.5); g.closePath();
      g.fillStyle = 'rgba(20,15,25,0.45)'; g.fill();
      g.beginPath(); g.moveTo(-half - 2, yy - 1.2); g.lineTo(half + 2, yy + 5.3); g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 1.4; g.stroke();
    }
    g.restore();
    cone(); O(2.8);
    if (drilling > 0.2) { g.fillStyle = 'rgba(255,220,140,' + (drilling * 0.6) + ')'; g.beginPath(); g.arc(0, tip - 2, 4.5, 0, 7); g.fill(); }
    }

    if (P.collar) {
    // --- Kragen mit Warnstreifen ---
    g.save(); roundRect(g, -22, 2, 44, 12, 4); g.clip();
    g.fillStyle = AC[0]; g.fillRect(-22, 2, 44, 12);
    g.fillStyle = AC[1];
    const so = spinning ? (spin * 6) % 11 : 0;
    for (let i = -44; i < 44; i += 11) { g.beginPath(); g.moveTo(i + so, 14); g.lineTo(i + 5.5 + so, 2); g.lineTo(i + 11 + so, 2); g.lineTo(i + 5.5 + so, 14); g.closePath(); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(-22, 2, 44, 3);
    g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(-22, 11, 44, 3);
    g.restore();
    roundRect(g, -22, 2, 44, 12, 4); O();
    }

    if (P.arm) {
    // --- Arm (hinter der Kabine) ---
    const arm = (x0, y0, x1, y1, w) => {
      g.strokeStyle = OUTLINE; g.lineWidth = w + 5; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
      g.strokeStyle = shade(body, -0.05); g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = w * 0.3; g.beginPath(); g.moveTo(x0 - w * 0.2, y0 - w * 0.2); g.lineTo(x1 - w * 0.2, y1 - w * 0.2); g.stroke();
    };
    arm(-10, -24, -19, -44, 7.5);
    arm(-19, -44, -4, -51, 6);
    g.strokeStyle = '#8a8fa0'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(-6, -27); g.lineTo(-15, -42); g.stroke();
    for (const [jx, jy] of [[-19, -44], [-4, -51]]) { g.fillStyle = '#3a3846'; g.beginPath(); g.arc(jx, jy, 3.6, 0, 7); g.fill(); O(1.8); }
    g.fillStyle = '#5a5e70'; g.beginPath(); g.moveTo(-4, -51); g.lineTo(3, -47); g.lineTo(1, -42); g.lineTo(-5, -45); g.closePath(); g.fill(); O(2);
    }

    if (P.tracks) {
    // --- Raupenketten ---
    roundRect(g, -25, -12, 50, 16, 8);
    g.fillStyle = '#2b2a35'; g.fill(); O(2.8);
    g.save(); roundRect(g, -25, -12, 50, 16, 8); g.clip();
    g.fillStyle = '#4a4858';
    const tr = roll % 6;
    for (let x = -32; x < 32; x += 6) { g.fillRect(x + tr, -12, 3, 3); g.fillRect(x - tr + 3, 1, 3, 3); }
    g.restore();
    for (const wx of [-15.5, -5.2, 5.2, 15.5]) {
      g.fillStyle = SK.accent ? AC[0] : '#ffc12e'; g.beginPath(); g.arc(wx, -4, 4.6, 0, 7); g.fill(); O(1.8);
      g.fillStyle = '#7a5200'; g.beginPath(); g.arc(wx, -4, 1.7, 0, 7); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 1.2; g.beginPath(); g.arc(wx, -4, 3.2, Math.PI * 1.1, Math.PI * 1.6); g.stroke();
    }
    }

    if (P.tank) {
    // --- Seitentank (wächst mit Stufe) ---
    const tk = 0.75 + Math.min(1, L.tank / 20) * 0.45;
    const tg = g.createLinearGradient(-27, 0, -19, 0); tg.addColorStop(0, '#f2f4f8'); tg.addColorStop(1, '#9aa3b4');
    g.fillStyle = tg; roundRect(g, -27, -13 - 20 * tk, 9, 20 * tk, 4); g.fill(); O(2);
    g.fillStyle = '#ff4a4a'; g.fillRect(-26, -13 - 20 * tk + 4, 7, 3.5);
    }

    if (P.cab) {
    // --- Kabine ---
    g.fillStyle = bodyGrad(-36, -11); roundRect(g, -19, -36, 40, 25, 8); g.fill(); O(2.8);
    g.save(); roundRect(g, -19, -36, 40, 25, 8); g.clip();
    if (SK.pattern) drawSkinPattern(g, SK.pattern, this.time);
    g.fillStyle = AC[1]; g.fillRect(-19, -17, 40, 6);
    g.fillStyle = AC[0];
    for (let i = -24; i < 26; i += 7) { g.beginPath(); g.moveTo(i, -11); g.lineTo(i + 3.5, -17); g.lineTo(i + 7, -17); g.lineTo(i + 3.5, -11); g.closePath(); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,0.38)'; roundRect(g, -16, -34, 24, 3.5, 1.8); g.fill();
    g.restore();
    roundRect(g, -19, -36, 40, 25, 8); O(2.8);
    // Laderaum-Klappe (wächst mit Stufe)
    const cg = Math.min(1, L.cargo / 20);
    if (!SK.pattern) { // Laderaum-Klappe nur ohne Skin-Muster (sonst verdeckt sie das Muster)
    g.fillStyle = shade(body, -0.28); roundRect(g, -15, -30, 9 + cg * 4, 9, 2); g.fill();
    g.strokeStyle = 'rgba(60,30,0,0.6)'; g.lineWidth = 1.3; g.stroke();
    }
    // Scheinwerfer vorn
    g.fillStyle = '#fff6c0'; roundRect(g, 15, -21, 5, 4, 1.5); g.fill(); O(1.5);
    // Auspuff + Lampenmast
    g.fillStyle = '#4a4758'; roundRect(g, 12, -43, 5, 9, 1.5); g.fill(); O(1.8);
    g.strokeStyle = OUTLINE; g.lineWidth = 2; g.beginPath(); g.moveTo(-3, -36); g.lineTo(-3, -42); g.stroke();
    for (const lx of [-6, 0]) {
      g.fillStyle = '#ffc12e'; g.beginPath(); g.arc(lx, -44, 2.8, 0, 7); g.fill(); O(1.5);
      if (spinning) { g.fillStyle = 'rgba(255,240,150,' + (0.45 + Math.sin(this.time * 10 + lx) * 0.3) + ')'; g.beginPath(); g.arc(lx, -44, 4.5, 0, 7); g.fill(); }
    }
    }

    if (P.dome) {
    // --- Glaskuppel mit Fahrer ---
    const cx = 7, cy = -26, cr = 11.5;
    g.fillStyle = '#163a5c'; g.beginPath(); g.arc(cx, cy, cr, 0, 7); g.fill();
    const glass = g.createRadialGradient(cx - 4, cy - 5, 1, cx, cy, cr);
    glass.addColorStop(0, '#d6f6ff'); glass.addColorStop(0.45, '#5cc4f2'); glass.addColorStop(1, '#1c6aa6');
    g.fillStyle = glass; g.beginPath(); g.arc(cx, cy, cr - 1.4, 0, 7); g.fill();
    g.save(); g.beginPath(); g.arc(cx, cy, cr - 1.4, 0, 7); g.clip();
    g.fillStyle = '#ffb020'; g.fillRect(cx - 7, cy + 6.5, 15, 6);
    g.fillStyle = '#f4c49a'; g.beginPath(); g.arc(cx, cy + 2.5, 4.8, 0, 7); g.fill();
    g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(cx, cy + 0.8, 5.6, Math.PI, 0); g.closePath(); g.fill();
    g.fillRect(cx - 6.2, cy + 0.2, 12.4, 1.7);
    g.strokeStyle = OUTLINE; g.lineWidth = 1.2; g.beginPath(); g.arc(cx, cy + 0.8, 5.6, Math.PI, 0); g.stroke();
    g.fillStyle = '#2a1a10'; g.beginPath(); g.arc(cx - 1.7, cy + 3, 0.85, 0, 7); g.moveTo(cx + 2.55, cy + 3); g.arc(cx + 1.7, cy + 3, 0.85, 0, 7); g.fill();
    g.strokeStyle = '#2a1a10'; g.lineWidth = 0.9; g.beginPath(); g.arc(cx, cy + 4.2, 1.6, 0.2, Math.PI - 0.2); g.stroke();
    g.restore();
    g.fillStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); g.ellipse(cx - 4.5, cy - 5.5, 3.8, 2, -0.7, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.4)'; g.beginPath(); g.arc(cx + 5.5, cy + 4.5, 1.5, 0, 7); g.fill();
    g.beginPath(); g.arc(cx, cy, cr, 0, 7); O(2.8);
    }

  }

  // Bergbau-Geräte: setzen die Bauteile neu zusammen und ergänzen eigene Aufbauten
  drawMachine(g, mid, metal, body, L, spinning, spin, drilling, roll) {
    const D = (P) => this.drawDrillShape(g, metal, body, L, spinning, spin, drilling, roll, P);
    const at = (x, y, sx, sy, P) => { g.save(); g.translate(x, y); g.scale(sx, sy); D(P); g.restore(); };
    const OUT = (w = 2.4) => { g.strokeStyle = OUTLINE; g.lineWidth = w; g.stroke(); };
    switch (mid) {
      case 'tunnel': // zwei Schrauben, breite Ketten
        at(-17, 0, 1, 1, only('screw')); at(17, 0, 1, 1, only('screw'));
        at(0, 0, 1.75, 1, only('collar', 'tracks'));
        D(only('arm', 'tank', 'cab', 'dome'));
        return;
      case 'crusher': // drei Schrauben, sehr breit, große Kabine
        at(-30, 2, 1.05, 1.05, only('screw')); at(30, 2, 1.05, 1.05, only('screw')); at(0, 4, 1.25, 1.2, only('screw'));
        at(0, 0, 2.7, 1.05, only('collar', 'tracks'));
        at(0, -2, 1.3, 1.3, only('tank', 'cab', 'dome'));
        // goldene Schaufeln an den Seiten
        for (const sx of [-1, 1]) {
          g.beginPath(); g.moveTo(sx * 62, -4); g.lineTo(sx * 74, 6); g.lineTo(sx * 66, 20); g.lineTo(sx * 56, 10); g.closePath();
          g.fillStyle = '#ffd23f'; g.fill(); OUT(2.4);
        }
        return;
      case 'magnet': { // Hufeisenmagnet statt Arm
        D({ ...ALL_PARTS, arm: 0 });
        g.save(); g.translate(-6, -50);
        g.lineCap = 'butt';
        g.strokeStyle = OUTLINE; g.lineWidth = 13; g.beginPath(); g.arc(0, 0, 11, Math.PI, 0); g.stroke();
        g.strokeStyle = '#e83a3a'; g.lineWidth = 9; g.beginPath(); g.arc(0, 0, 11, Math.PI, 0); g.stroke();
        for (const sx of [-11, 11]) { g.fillStyle = '#d8dee8'; g.fillRect(sx - 4.5, 0, 9, 8); g.strokeStyle = OUTLINE; g.lineWidth = 2; g.strokeRect(sx - 4.5, 0, 9, 8); }
        if (spinning) {
          g.strokeStyle = 'rgba(120,200,255,' + (0.4 + 0.3 * Math.sin(this.time * 8)) + ')'; g.lineWidth = 1.8;
          for (let k = 1; k <= 3; k++) { g.beginPath(); g.arc(0, 8, 8 + k * 5 + (this.time * 12) % 5, 0.2, Math.PI - 0.2); g.stroke(); }
        }
        g.restore();
        g.lineCap = 'round';
        return;
      }
      case 'laser': { // Emitter mit Kristall statt Schraube
        D({ ...ALL_PARTS, screw: 0 });
        g.beginPath(); g.moveTo(-13, 13); g.lineTo(13, 13); g.lineTo(6, 30); g.lineTo(-6, 30); g.closePath();
        const mg = g.createLinearGradient(-13, 0, 13, 0); mg.addColorStop(0, shade(metal, -0.5)); mg.addColorStop(0.35, shade(metal, 0.5)); mg.addColorStop(1, shade(metal, -0.6));
        g.fillStyle = mg; g.fill(); OUT(2.6);
        g.beginPath(); g.moveTo(-5, 30); g.lineTo(5, 30); g.lineTo(0, 40); g.closePath();
        g.fillStyle = '#7ff6ff'; g.fill(); OUT(2);
        const pulse = spinning ? 0.6 + 0.4 * Math.sin(this.time * 20) : 0.3;
        g.fillStyle = 'rgba(160,250,255,' + pulse + ')'; g.beginPath(); g.arc(0, 36, 6, 0, 7); g.fill();
        for (const yy of [18, 24]) { g.strokeStyle = 'rgba(120,240,255,0.8)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-10 + (yy - 13) * 0.4, yy); g.lineTo(10 - (yy - 13) * 0.4, yy); g.stroke(); }
        return;
      }
      case 'blaster': { // Sprengladungen an den Seiten
        D(ALL_PARTS);
        for (const sx of [-1, 1]) {
          const bx = sx * 30, by = -16;
          g.fillStyle = '#2a2833'; g.beginPath(); g.arc(bx, by, 8, 0, 7); g.fill(); OUT(2.2);
          g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.arc(bx - 2.5, by - 3, 2.2, 0, 7); g.fill();
          g.strokeStyle = '#c9a26a'; g.lineWidth = 2; g.beginPath(); g.moveTo(bx, by - 8); g.quadraticCurveTo(bx + sx * 4, by - 14, bx + sx * 2, by - 17); g.stroke();
          if (spinning) { g.fillStyle = 'rgba(255,200,80,' + (0.5 + 0.5 * Math.sin(this.time * 25 + sx)) + ')'; g.beginPath(); g.arc(bx + sx * 2, by - 17, 2.8, 0, 7); g.fill(); }
        }
        return;
      }
      default:
        D(ALL_PARTS);
    }
  }

  // Vorschaubild einer Lackierung (für die Werkstatt)
  drillIcon(skinId, levels, machineId = 'driller', closeup = false) {
    const skin = SKINS.find(k => k.id === skinId);
    const L = levels || { drill: 0, engine: 0, tank: 0, cargo: 0 };
    const metal = BIT_TIERS[Math.min(BIT_TIERS.length - 1, Math.floor(L.drill / 5))];
    const body = (skin && skin.body) || BODY_TIERS[Math.min(BODY_TIERS.length - 1, Math.floor(L.engine / 4))];
    const key = (closeup ? 'C' : '') + machineId + '|' + skinId + '|' + metal + '|' + body + '|' + Math.min(20, L.tank) + '|' + Math.min(20, L.cargo);
    let url = this.iconCache.get(key);
    if (!url) {
      const c = document.createElement('canvas'); c.width = 160; c.height = 140;
      const g = c.getContext('2d');
      const wide = closeup ? 2.3 : machineId === 'crusher' ? 0.8 : machineId === 'tunnel' ? 1.08 : 1.3;
      if (closeup) { g.translate(78, 92); g.scale(wide, wide); } else { g.translate(80, 74); g.scale(wide, wide); }
      if (rigReady(machineId)) g.scale(1.3, 1.3);
      if (rigReady(machineId)) drawPaintedRig(g, { machine: machineId, body: (skin && skin.body) || null, spin: 0, turning: false, vent: 0, time: 0 });
      else {
        this.skinDraw = skin || null;
        this.drawMachine(g, machineId, metal, body, L, false, 0, 0, 0);
        this.skinDraw = null;
      }
      url = c.toDataURL();
      this.iconCache.set(key, url);
    }
    return url;
  }

  // Bäume je Landschaft: Kaktus, Tanne, kahler Baum
  drawTreeStyle(g, x, y, s, col, style) {
    g.lineJoin = 'round';
    if (style === 'cactus') {
      g.fillStyle = col; g.strokeStyle = 'rgba(30,60,20,0.8)'; g.lineWidth = Math.max(1.5, s * 0.06);
      roundRect(g, x - s * 0.13, y - s * 0.75, s * 0.26, s * 1.6, s * 0.12); g.fill(); g.stroke();
      roundRect(g, x - s * 0.5, y - s * 0.35, s * 0.2, s * 0.55, s * 0.1); g.fill(); g.stroke();
      roundRect(g, x + s * 0.3, y - s * 0.55, s * 0.2, s * 0.6, s * 0.1); g.fill(); g.stroke();
      g.fillRect(x - s * 0.4, y + s * 0.05, s * 0.3, s * 0.14); g.fillRect(x + s * 0.12, y - s * 0.05, s * 0.25, s * 0.14);
    } else if (style === 'pine') {
      g.fillStyle = '#5a3e26'; g.fillRect(x - s * 0.08, y + s * 0.4, s * 0.16, s * 0.5);
      for (let k = 0; k < 3; k++) {
        const yy = y - s * 0.55 + k * s * 0.35, w = s * (0.35 + k * 0.15);
        g.fillStyle = k % 2 ? col : shade(col, 0.1);
        g.beginPath(); g.moveTo(x, yy - s * 0.35); g.lineTo(x + w, yy + s * 0.2); g.lineTo(x - w, yy + s * 0.2); g.closePath(); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); g.moveTo(x, yy - s * 0.35); g.lineTo(x + w * 0.4, yy - s * 0.1); g.lineTo(x - w * 0.4, yy - s * 0.1); g.closePath(); g.fill();
      }
    } else if (style === 'rock') {
      g.fillStyle = col; g.strokeStyle = 'rgba(30,10,5,0.7)'; g.lineWidth = Math.max(1.5, s * 0.06);
      g.beginPath(); g.moveTo(x - s * 0.6, y + s * 0.9); g.lineTo(x - s * 0.4, y + s * 0.1); g.lineTo(x - s * 0.05, y - s * 0.25); g.lineTo(x + s * 0.35, y + s * 0.05); g.lineTo(x + s * 0.6, y + s * 0.9); g.closePath(); g.fill(); g.stroke();
    } else if (style === 'ice') {
      g.fillStyle = col; g.strokeStyle = 'rgba(40,80,120,0.7)'; g.lineWidth = Math.max(1.5, s * 0.05);
      for (const [dx, h] of [[-0.25, 1.1], [0.05, 1.5], [0.32, 0.9]]) { g.beginPath(); g.moveTo(x + (dx - 0.14) * s, y + s * 0.9); g.lineTo(x + dx * s, y + s * (0.9 - h)); g.lineTo(x + (dx + 0.14) * s, y + s * 0.9); g.closePath(); g.fill(); g.stroke(); }
      g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(x + 0.0 * s, y - s * 0.4, s * 0.04, s * 0.9);
    } else if (style === 'fern') {
      // the jungle world: a curled alien frond with a glowing bud
      g.strokeStyle = col; g.lineCap = 'round'; g.lineWidth = s * 0.12;
      g.beginPath(); g.moveTo(x, y + s * 0.9); g.quadraticCurveTo(x - s * 0.1, y - s * 0.2, x + s * 0.25, y - s * 0.55); g.stroke();
      g.fillStyle = col;
      for (const [dx, dy, a] of [[-0.35, 0.2, -0.6], [0.3, 0, 0.6], [-0.3, -0.25, -0.9], [0.32, -0.42, 0.9]]) { g.beginPath(); g.ellipse(x + dx * s, y + dy * s, s * 0.32, s * 0.11, a, 0, 7); g.fill(); }
      g.fillStyle = '#a6ff6a'; g.beginPath(); g.arc(x + s * 0.25, y - s * 0.6, s * 0.1, 0, 7); g.fill();
      g.lineCap = 'butt';
    } else if (style === 'dead') {
      g.strokeStyle = col; g.lineCap = 'round';
      g.lineWidth = s * 0.14; g.beginPath(); g.moveTo(x, y + s * 0.9); g.lineTo(x, y - s * 0.3); g.stroke();
      g.lineWidth = s * 0.08; g.beginPath(); g.moveTo(x, y); g.lineTo(x - s * 0.35, y - s * 0.4); g.moveTo(x, y - s * 0.15); g.lineTo(x + s * 0.4, y - s * 0.5); g.moveTo(x - s * 0.2, y - s * 0.2); g.lineTo(x - s * 0.25, y - s * 0.55); g.stroke();
      g.lineCap = 'butt';
    }
  }

  // Fundstück-Radar: Pfeil am Bildschirmrand zeigt auf nahe Fundstücke
  drawRadar(game, g, tx, ty, ts) {
    if (game.mode !== 'drill' || !game.world || !game.world.relics) return;
    const range = game.radarRange || 8, d = game.drillPos;
    for (const [key, ri] of game.world.relics) {
      const [rx, ry] = key.split(',').map(Number);
      const dist = Math.hypot(rx + 0.5 - d.x, ry + 0.5 - d.y);
      if (dist > range) continue;
      if (game.world.generated(rx, ry) && game.world.type(rx, ry) !== T.RELIC) continue;
      const sx = tx(rx + 0.5), sy = ty(ry + 0.5);
      const m = ts * 0.7;
      const onScreen = sx > m && sx < this.W - m && sy > m && sy < this.H - m;
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 6);
      if (onScreen) {
        g.strokeStyle = 'rgba(255,215,90,' + (0.5 + pulse * 0.5) + ')'; g.lineWidth = Math.max(2, ts * 0.06);
        g.beginPath(); g.arc(sx, sy, ts * (0.75 + pulse * 0.15), 0, 7); g.stroke();
        continue;
      }
      const cx = this.W / 2, cy = this.H / 2, ang = Math.atan2(sy - cy, sx - cx);
      // oben Platz für die Anzeigen (Geld, Tiefe, Sprit) lassen
      const ex = Math.max(m, Math.min(this.W - m, sx)), ey = Math.max(ts * 2.2, Math.min(this.H - ts * 1.2, sy));
      g.save(); g.translate(ex, ey);
      g.fillStyle = 'rgba(20,14,34,0.75)'; g.beginPath(); g.arc(0, 0, ts * 0.42, 0, 7); g.fill();
      g.strokeStyle = 'rgba(255,215,90,' + (0.6 + pulse * 0.4) + ')'; g.lineWidth = Math.max(2, ts * 0.05); g.stroke();
      let icon = this.relicIcons.get(ri);
      if (!icon) { icon = document.createElement('canvas'); icon.width = icon.height = 64; drawRelicIcon(icon.getContext('2d'), RELICS[ri].id, 32, 32, 50); this.relicIcons.set(ri, icon); }
      g.drawImage(icon, -ts * 0.3, -ts * 0.3, ts * 0.6, ts * 0.6);
      g.rotate(ang);
      g.fillStyle = '#ffd23f'; g.beginPath(); g.moveTo(ts * 0.62, 0); g.lineTo(ts * 0.44, -ts * 0.14); g.lineTo(ts * 0.44, ts * 0.14); g.closePath(); g.fill();
      g.restore();
      g.fillStyle = '#ffe680'; g.font = `900 ${ts * 0.26}px ${uiFont()}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(Math.round(dist) + ' m', ex, ey + ts * 0.58);
    }
  }

  // ---------------- Licht ----------------
  drawLight(game, g, tx, ty, ts, camDepth) {
    const dark = Math.min(1, Math.max(0, (camDepth - 3) / 25)) * (0.28 + 0.34 * Math.min(1, camDepth / 520)) * (game.zoneDark ?? 1);
    if (dark <= 0.01) return;
    const l = this.lg, k = this.lightK;
    l.globalCompositeOperation = 'source-over';
    l.clearRect(0, 0, this.light.width, this.light.height);
    l.fillStyle = `rgba(3,2,8,${dark})`;
    l.fillRect(0, 0, this.light.width, this.light.height);
    l.globalCompositeOperation = 'destination-out';
    const d = game.drillPos;
    const cx = tx(d.x) * k, cy = ty(d.y) * k;
    const R = ts * k * 6;
    const gr = l.createRadialGradient(cx, cy, R * 0.15, cx, cy, R);
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.75)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    l.fillStyle = gr; l.beginPath(); l.arc(cx, cy, R, 0, 7); l.fill();
    const hole = glowSprite('rgba(0,0,0,');
    for (const [x, y, r, col, a2] of this.glows) {
      const gx = tx(x) * k, gy = ty(y) * k, rr = r * ts * k;
      l.globalAlpha = Math.min(1, a2 * 1.7);
      l.drawImage(hole, gx - rr, gy - rr, rr * 2, rr * 2);
    }
    l.globalAlpha = 1;
    for (const p of game.fx.p) if (p.glow) { const gx = tx(p.x) * k, gy = ty(p.y) * k; l.fillStyle = 'rgba(0,0,0,0.6)'; l.fillRect(gx - 3, gy - 3, 6, 6); }
    g.drawImage(this.light, 0, 0, this.W, this.H);
  }

  drawGlows(g) {
    if (!this.glows.length || this.tier >= 1) return; // (the light layer still punches its holes from the same list)
    g.save(); g.globalCompositeOperation = 'lighter';
    const ts = this.ts, ox = this.ox, oy = this.oy;
    for (const [x, y, r, col, a] of this.glows) {
      const gx = x * ts + ox, gy = y * ts + oy, rr = r * ts;
      if (gx + rr < 0 || gy + rr < 0 || gx - rr > this.W || gy - rr > this.H) continue;
      g.globalAlpha = Math.min(1, a * 0.5);
      g.drawImage(glowSprite(col), gx - rr, gy - rr, rr * 2, rr * 2);
    }
    g.restore();
  }

  drawVignette(g, f) {
    if (this.tier >= 1) return;
    if (!this.vig || this.vig.w !== this.W || this.vig.h !== this.H) {
      const c = document.createElement('canvas'); c.width = this.W; c.height = this.H;
      const x = c.getContext('2d');
      const gr = x.createRadialGradient(this.W / 2, this.H / 2, Math.min(this.W, this.H) * 0.35, this.W / 2, this.H / 2, Math.max(this.W, this.H) * 0.75);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.55)');
      x.fillStyle = gr; x.fillRect(0, 0, this.W, this.H);
      this.vig = { c, w: this.W, h: this.H };
    }
    g.globalAlpha = 0.3 + f * 0.7;
    g.drawImage(this.vig.c, 0, 0);
    g.globalAlpha = 1;
  }
}

const glowCache = new Map();
function glowSprite(col) {
  let c = glowCache.get(col);
  if (!c) {
    c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, col + '1)'); gr.addColorStop(0.45, col + '0.45)'); gr.addColorStop(1, col + '0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    glowCache.set(col, c);
  }
  return c;
}

function hexRgba(hex) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},`;
}
