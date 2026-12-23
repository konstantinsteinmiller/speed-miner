// Ein Bohrlauf: Bewegung, Kollision, Abbau, Ladung, Sprit. Ohne DOM/Canvas, damit es headless testbar ist.
import { T, ZONES, ORES, RELICS, SPAWN_X, COMBO_WINDOW, COMBO_STEP, COMBO_MAX,
  FUEL_CAN, GAS, MAGMA_FUEL_COST, BOULDER_DRAIN, ORE_INDEX, hardnessAt, zoneIndexAt } from './config.js';
const ORE_IDX = id => ORE_INDEX[id];

const H = 0.78, EPS = 1e-4, REACH_Y = 0.36, REACH_X = 0.22;
const HARD_DRAIN = 1.5, HARD_DRAIN_MAX = 2.5;   // hartes Gestein: bis zu 3,5-facher Spritverbrauch

export class Run {
  constructor(world, stats, hooks = {}) {
    this.world = world;
    this.st = stats;          // { power, speed, fuelMax, cargoMax, valueMult }
    this.h = hooks;
    this.x = SPAWN_X + 0.5;
    this.y = -0.9;
    this.vx = 0; this.vy = 0;
    this.fuel = stats.fuelMax;
    this.cargo = [];          // { ore, value }
    this.cargoValue = 0;
    this.relics = [];         // Indizes
    this.relicValue = 0;
    this.maxDepth = 0;
    this.combo = 0; this.comboT = 0; this.bestCombo = 0;
    this.time = 0;
    this.drilling = 0;        // 0..1 Intensität für Effekte
    this.drillDir = 0;        // -1 links, 0 unten, 1 rechts
    this.falling = false; this.freeDist = 0;
    this.stepLoad = 0; this.drainMult = 1;
    this.ended = false; this.endReason = null; this.endTimer = -1;
    this.path = [{ x: this.x, y: this.y }];
    this.fuelWarned = false;
    // Gerät: Breite und Spezialfähigkeiten (Magnet, Laser, Sprengung)
    this.m = stats.machine || {};
    this.W = this.m.w || 0.78;
    this.gravity = stats.gravity || 1;
    this.magnetT = 0; this.blastT = 0;
    this.aim = 0;             // tilt of the rig (radians, + = tip to the right): the renderer and the laser share it
    this.laser = null;        // { len } while a laser head fires: how far from the rig's middle the beam ends (tiles)
    this.bonusValue = 0;      // Schatztruhen
    this.shardsFound = 0;
  }

  get depth() { return Math.max(0, this.y + H / 2); }
  get cargoFull() { return this.cargo.length >= this.st.cargoMax; }

  end(reason, delay = 0) {
    if (this.ended || this.endTimer >= 0) return;
    if (delay > 0) { this.endTimer = delay; this.endReason = reason; return; }
    this.ended = true; this.endReason = reason;
    this.h.onEnd && this.h.onEnd(reason);
  }

  step(dt, input) {
    if (this.ended) return;
    this.time += dt;
    if (this.endTimer >= 0) {
      this.endTimer -= dt;
      if (this.endTimer <= 0) { this.endTimer = -1; const r = this.endReason; this.endReason = null; this.end(r); }
    }
    const st = this.st;
    const depth = this.depth;
    const zi = zoneIndexAt(depth);
    const zone = ZONES[zi];

    // Sprit
    if (this.y > 0) {
      // Verbrauch steigt beim Bohren durch hartes Gestein (drainMult, im letzten Schritt gemessen)
      this.fuel -= dt * (zone.heat || 1) * this.drainMult;
      if (!this.fuelWarned && this.fuel < st.fuelMax * 0.2) { this.fuelWarned = true; this.h.onFuelLow && this.h.onFuelLow(); }
      if (this.fuel <= 0) { this.fuel = 0; this.end('fuel'); return; }
    }

    // Combo-Timer
    if (this.combo > 0) { this.comboT -= dt; if (this.comboT <= 0) this.combo = 0; }

    // Lenkung
    let s = 0;
    if (input) {
      if (input.axis) s = input.axis;
      else if (input.target != null) s = Math.max(-1, Math.min(1, (input.target - this.x) * 1.8));
      if (Math.abs(s) < 0.04) s = 0;
    }
    const hs = st.speed * 0.9;
    this.vx += (s * hs - this.vx) * Math.min(1, dt * 12);

    // Abwärts: Überlegene Bohrkraft gibt Tempo-Bonus
    const ratio = st.power / hardnessAt(depth + 1);
    const boost = 1 + 0.5 * Math.min(1, Math.max(0, (ratio - 3) / 6));
    const desired = st.speed * boost;
    const below = this.blockedBelow();
    if (!below) {
      // Erst nach über einer Kachel freiem Raum (Höhle) richtig fallen
      this.freeDist += this.vy * dt;
      // the cap holds back gravity only, never the drill's own speed: strong heads clear the tile ahead before the rig
      // touches it, so a boosted drill is "falling" most of the time, and a cap on its own speed ate every boost
      if (this.freeDist > 1.1) this.vy = Math.max(desired, Math.min(this.vy + 26 * this.gravity * dt, 16 * (0.55 + 0.45 * this.gravity)));
      else this.vy = desired;
      this.falling = this.freeDist > 1.1;
    } else {
      if (this.falling && this.freeDist > 3.5 && this.vy > desired + 3) this.h.onLand && this.h.onLand(this.vy, this.freeDist);
      this.falling = false;
      this.freeDist = 0;
      this.vy = desired;
    }

    this.drilling *= Math.pow(0.0001, dt);
    this.drillDir = 0;
    this.stepLoad = 0;
    this.stepBoulder = false;
    // moveX/moveY test only the tile row they end in: stacked boosts on a late engine pass a tile a step, so the move is
    // cut into pieces of under half a tile (the damage of every piece scales with its share of dt)
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(this.vx), Math.abs(this.vy)) * dt / 0.45));
    for (let k = 0; k < n; k++) {
      this.moveX(this.vx * dt / n, dt / n);
      this.moveY(this.vy * dt / n, dt / n);
    }
    // Last = Sekunden, die die härteste gerade gebohrte Kachel braucht. Weiches Material kostet nichts extra.
    const hd = HARD_DRAIN * (this.m.hardDrain ?? 1);
    const load = (1 + Math.min(HARD_DRAIN_MAX, Math.max(0, (this.stepLoad - 0.35) * hd))) * (this.stepBoulder ? BOULDER_DRAIN : 1);
    this.drainMult += (load - this.drainMult) * Math.min(1, dt * 8);

    this.tilt(dt);
    if (this.y > 0) this.abilities(dt);
    const d = this.depth;
    if (d > this.maxDepth) this.maxDepth = d;
    const lp = this.path[this.path.length - 1];
    if (Math.hypot(lp.x - this.x, lp.y - this.y) > 0.4) this.path.push({ x: this.x, y: this.y });
  }

  /** The rig leans into where it is steering, and lies nearly flat while it bores sideways. */
  tilt(dt) {
    let target = Math.max(-0.45, Math.min(0.45, this.vx / Math.max(1, this.st.speed) * 0.45));
    if (this.drillDir && Math.abs(this.vx) > 0.5) target = this.drillDir * 1.2;
    this.aim += (target - this.aim) * Math.min(1, dt * 10);
  }

  /**
   * The laser leaves the head along the rig's tilt and burns the first solid tile past the one the head touches
   * (straight down: the same tiles as a beam down the column).
   */
  fireLaser(dt, reach) {
    const sx = Math.sin(this.aim), sy = Math.cos(this.aim);
    const near = H / 2 + REACH_Y;
    const touch = [Math.floor(this.x + sx * near), Math.floor(this.y + sy * near)];
    const far = near + 1 + reach;
    for (let t = near; t <= far; t += 0.1) {
      const c = Math.floor(this.x + sx * t), r = Math.floor(this.y + sy * t);
      if ((c === touch[0] && r === touch[1]) || r < 0) continue;
      if (this.world.type(c, r) === T.EMPTY) continue;
      this.laser = { len: t + 0.85 }; // deep into the tile it is burning
      this.damage(c, r, dt, 0.8);
      return;
    }
    this.laser = { len: far }; // nothing in reach: the beam is still shown
  }

  // Spezialfähigkeiten der Geräte
  abilities(dt) {
    const m = this.m;
    // Laser: trägt das erste feste Gestein in Strahlrichtung ab
    if (m.laser) this.fireLaser(dt, m.laser);
    // Magnet: zieht Erze und Kanister im Umkreis heran
    if (m.magnet) {
      this.magnetT -= dt;
      if (this.magnetT <= 0) {
        this.magnetT = 0.14;
        const R = m.magnet, cx = this.x, cy = this.y + 0.2;
        let best = null, bd = R * R;
        for (let y = Math.floor(cy - R); y <= Math.ceil(cy + R); y++) {
          if (y < 0) continue;
          for (let x = Math.floor(cx - R); x <= Math.ceil(cx + R); x++) {
            const k = this.world.type(x, y);
            if (k !== T.ORE && k !== T.FUEL) continue;
            const dd = (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2;
            if (dd < bd) { bd = dd; best = [x, y]; }
          }
        }
        if (best) { this.h.onMagnet && this.h.onMagnet(best[0], best[1]); this.breakTile(best[0], best[1], true); }
      }
    }
    // Sprengbohrer: sprengt regelmäßig das Gestein rundherum frei
    if (m.blast) {
      this.blastT += dt;
      if (this.blastT >= m.blast) { this.blastT = 0; this.explode(Math.floor(this.x), Math.floor(this.y + H / 2 + 0.6), 2.3, 'blast'); }
    }
  }

  blockedBelow() {
    const r = Math.floor(this.y + H / 2 + 0.02);
    const c0 = Math.floor(this.x - this.W / 2 + EPS), c1 = Math.floor(this.x + this.W / 2 - EPS);
    for (let c = c0; c <= c1; c++) if (this.world.solid(c, r)) return true;
    return false;
  }

  moveX(dx, dt) {
    if (Math.abs(dx) < 1e-6) return;
    const W = this.W;
    const c = dx > 0 ? Math.floor(this.x + W / 2 + dx) : Math.floor(this.x - W / 2 + dx);
    const r0 = Math.floor(this.y - H / 2 + EPS), r1 = Math.floor(this.y + H / 2 - EPS);
    const ca = dx > 0 ? Math.floor(this.x + W / 2 + dx + REACH_X) : Math.floor(this.x - W / 2 + dx - REACH_X);
    if (ca !== c) { const rr = Math.floor(this.y); if (rr >= 0 && this.world.solid(ca, rr)) this.damage(ca, rr, dt, 0.85); }
    let hit = false;
    for (let r = r0; r <= r1; r++) {
      if (r < 0) continue;
      if (this.world.solid(c, r)) { hit = true; this.damage(c, r, dt, 0.85); }
    }
    if (hit) {
      this.x = dx > 0 ? c - W / 2 - EPS : c + 1 + W / 2 + EPS;
      this.drillDir = dx > 0 ? 1 : -1;
    } else this.x += dx;
  }

  moveY(dy, dt) {
    if (dy <= 0) { this.y += dy; return; }
    const W = this.W;
    const r = Math.floor(this.y + H / 2 + dy);
    const c0 = Math.floor(this.x - W / 2 + EPS), c1 = Math.floor(this.x + W / 2 - EPS);
    // Die Bohrspitze ragt unter den Körper: dort schon vorab abtragen
    const ra = Math.floor(this.y + H / 2 + dy + REACH_Y);
    if (ra !== r && ra >= 0) {
      // breite Geräte tragen über ihre ganze Breite vorab ab
      const a0 = W > 1 ? c0 : Math.floor(this.x), a1 = W > 1 ? c1 : a0;
      for (let ca = a0; ca <= a1; ca++) if (this.world.solid(ca, ra)) this.damage(ca, ra, dt, 1);
    }
    let hit = false;
    if (r >= 0) for (let c = c0; c <= c1; c++) {
      if (this.world.solid(c, r)) { hit = true; this.damage(c, r, dt, 1); }
    }
    if (hit) this.y = r - H / 2 - EPS;
    else this.y += dy;
  }

  damage(x, y, dt, mult) {
    const w = this.world;
    const t = w.type(x, y);
    if (t === T.HARD) this.stepBoulder = true;
    w.addHp(x, y, -this.st.power * dt * mult);
    const hard = w.maxHp(x, y) / Math.max(0.001, this.st.power);
    if (hard > this.stepLoad) this.stepLoad = hard;
    this.drilling = Math.max(this.drilling, Math.min(1, 0.35 + hard * 0.9));
    this.h.onDrill && this.h.onDrill(x, y, t, w.zone(x, y), hard);
    if (w.hp(x, y) <= 0) this.breakTile(x, y);
  }

  breakTile(x, y, byBlast = false, burnt = false) {
    const w = this.world;
    const t = w.type(x, y), oi = w.ore(x, y), zi = w.zone(x, y);
    if (t === T.EMPTY) return;
    this.world.clear(x, y);
    this.h.onBreak && this.h.onBreak(x, y, t, zi, oi, byBlast);
    switch (t) {
      case T.ORE: if (!burnt) this.collectOre(oi, x, y); break;
      case T.FUEL: {
        const add = this.st.fuelMax * FUEL_CAN;
        this.fuel = Math.min(this.st.fuelMax, this.fuel + add);
        if (this.fuel > this.st.fuelMax * 0.2) this.fuelWarned = false;
        this.h.onFuel && this.h.onFuel(x, y, add);
        break;
      }
      case T.MAGMA:
        this.fuel -= MAGMA_FUEL_COST;
        this.h.onMagma && this.h.onMagma(x, y);
        break;
      case T.GAS:
        if (!byBlast) this.fuel -= Math.max(GAS.minSeconds, this.st.fuelMax * GAS.fuelShare);
        this.explode(x, y, 2.6);
        break;
      case T.TIME: {
        const best = ZONES[zi].ores[ZONES[zi].ores.length - 1][0];
        const v = ORES[ORE_IDX(best)].value * 12 * 5 * this.st.valueMult; // five treasure chests
        this.bonusValue += v;
        this.h.onTimeMachine && this.h.onTimeMachine(x, y, v);
        break;
      }
      case T.JACKPOT: {
        const v = this.jackpot || 0;
        this.bonusValue += v;
        this.h.onJackpot && this.h.onJackpot(x, y, v);
        break;
      }
      case T.CHEST: {
        // Schatztruhe: Münzen im Wert des besten Erzes der Zone, manchmal Kernsplitter
        const z = ZONES[zi], bestOre = z.ores[z.ores.length - 1][0];
        const v = ORES[ORE_IDX(bestOre)].value * 12 * this.st.valueMult;
        this.bonusValue += v;
        const sh = Math.random() < 0.3 ? 1 + (Math.random() < 0.3 ? 1 : 0) : 0;
        this.shardsFound += sh;
        this.h.onChest && this.h.onChest(x, y, v, sh);
        break;
      }
      case T.RELIC: {
        this.relics.push(oi);
        const v = RELICS[oi].value * this.st.valueMult;
        this.relicValue += v;
        this.h.onRelic && this.h.onRelic(oi, x, y, v);
        break;
      }
    }
  }

  explode(cx, cy, rad, kind = 'gas') {
    this.h.onExplode && this.h.onExplode(cx, cy, rad, kind);
    const r = Math.ceil(rad);
    for (let y = cy - r; y <= cy + r; y++) {
      if (y < 0) continue;
      for (let x = cx - r; x <= cx + r; x++) {
        if ((x - cx) ** 2 + (y - cy) ** 2 > rad * rad) continue;
        // a gas blast burns the ore it reaches; the blast head's own charges keep it
        this.breakTile(x, y, true, kind === 'gas');
      }
    }
  }

  collectOre(oi, x, y) {
    if (this.comboT > 0) this.combo = Math.min(COMBO_MAX, this.combo + 1); else this.combo = 1;
    this.comboT = COMBO_WINDOW;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    const v = ORES[oi].value * this.st.valueMult * (1 + COMBO_STEP * (this.combo - 1));
    if (this.cargoFull) {
      // Voll: wertvolleres Erz verdrängt das billigste
      let mi = 0;
      for (let i = 1; i < this.cargo.length; i++) if (this.cargo[i].value < this.cargo[mi].value) mi = i;
      const old = this.cargo[mi];
      if (v <= old.value) { this.h.onCargoFull && this.h.onCargoFull(x, y, oi); return; }
      this.cargo[mi] = { ore: oi, value: v };
      this.cargoValue += v - old.value;
      this.h.onSwap && this.h.onSwap(old.ore, oi, x, y, v - old.value);
      return;
    }
    this.cargo.push({ ore: oi, value: v });
    this.cargoValue += v;
    this.h.onCollect && this.h.onCollect(oi, x, y, v, this.combo);
    if (this.cargoFull) this.h.onCargoFull && this.h.onCargoFull(x, y, -1);
  }
}
