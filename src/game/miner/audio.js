// Prozeduraler Sound mit WebAudio – kein Asset-Download nötig.
// Aufbau: sfx → (trocken + Hall) → Kompressor → master → Ausgang; Musik getrennt regelbar.
import { MinerMusic } from './music';
import { SfxPlayer } from './sfx';

const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28];

export class Audio {
  constructor() {
    this.ctx = null; this.master = null; this.muted = false; this.musicOn = true; this.adMuted = false;
    this.musicRoot = 110; this.musicMinor = false; this.vol = 1; this.musicVol = 0.12;
  }

  // Echtzeit: bei der ersten Nutzergeste
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.init(new AC(), true);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  init(ctx, live) {
    this.ctx = ctx;
    const c = ctx;
    this.comp = c.createDynamicsCompressor();
    this.comp.threshold.value = -14; this.comp.knee.value = 10; this.comp.ratio.value = 5;
    this.comp.attack.value = 0.003; this.comp.release.value = 0.2;
    this.master = c.createGain(); this.master.gain.value = 0.75;
    this.comp.connect(this.master); this.master.connect(c.destination);
    this.sfx = c.createGain(); this.sfx.gain.value = 0.9; this.sfx.connect(this.comp);
    // kurzer Hall
    this.verb = c.createConvolver(); this.verb.buffer = this.impulse(1.2, 2.8);
    this.verbSend = c.createGain(); this.verbSend.gain.value = 0.18;
    this.sfx.connect(this.verbSend); this.verbSend.connect(this.verb); this.verb.connect(this.comp);
    this.mus = c.createGain(); this.mus.gain.value = 0.16; this.mus.connect(this.comp);
    this.noise = this.makeNoise();
    this.initDrill();
    // composed loops (music.ts) straight into master: mute, effects volume and the ad gate still apply; the synth
    // music below only plays if the files cannot be loaded. Nothing is fetched until music is on and audible.
    if (live) {
      // music has its own way out, so its slider and the effects slider never move each other
      this.musicOut = c.createGain(); this.musicOut.connect(c.destination);
      this.music = new MinerMusic(c, this.musicOut); this.initMusic(); this.apply();
      // the recorded effects, straight into the compressor (they carry their own room)
      this.samples = new SfxPlayer(c, this.comp); void this.samples.load();
    }
  }

  apply() {
    if (!this.master) return;
    const on = !this.muted && !this.adMuted;
    this.master.gain.setTargetAtTime(on ? 0.75 * this.vol : 0, this.ctx.currentTime, 0.05);
    this.mus.gain.setTargetAtTime(this.musicOn ? 0.16 : 0, this.ctx.currentTime, 0.1);
    this.musicOut?.gain.setTargetAtTime(on ? this.musicVol : 0, this.ctx.currentTime, 0.05);
    this.music?.setEnabled(this.musicOn && on && this.musicVol > 0);
  }
  setMuted(m) { this.muted = m; this.apply(); }
  setVolume(v) { this.vol = Math.max(0, Math.min(1, v)); this.apply(); }
  setMusicVolume(v) { this.musicVol = Math.max(0, Math.min(1, v)); this.apply(); }
  setAdMuted(m) { this.adMuted = m; this.apply(); }
  setMusic(m) { this.musicOn = m; this.apply(); }

  impulse(sec, decay) {
    const rate = this.ctx.sampleRate, len = Math.floor(rate * sec), b = this.ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return b;
  }

  makeNoise() {
    const len = this.ctx.sampleRate * 2, b = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = w * 0.5 + last * 3; }
    return b;
  }

  // ---------- Bohrgeräusch (Dauerton) ----------
  initDrill() {
    const c = this.ctx;
    const src = c.createBufferSource(); src.buffer = this.noise; src.loop = true;
    this.drillFilter = c.createBiquadFilter(); this.drillFilter.type = 'bandpass'; this.drillFilter.frequency.value = 600; this.drillFilter.Q.value = 1.4;
    // Rattern: Amplitudenmodulation ~22 Hz
    this.grind = c.createGain(); this.grind.gain.value = 0.6;
    const lfo = c.createOscillator(); lfo.frequency.value = 22;
    const lfoAmt = c.createGain(); lfoAmt.gain.value = 0.4;
    lfo.connect(lfoAmt); lfoAmt.connect(this.grind.gain);
    this.drillGain = c.createGain(); this.drillGain.gain.value = 0;
    src.connect(this.drillFilter); this.drillFilter.connect(this.grind); this.grind.connect(this.drillGain); this.drillGain.connect(this.sfx);
    src.start(); lfo.start();
    this.lfo = lfo;
    // Motor: zwei leicht verstimmte Sägezähne
    this.motorGain = c.createGain(); this.motorGain.gain.value = 0;
    const mf = c.createBiquadFilter(); mf.type = 'lowpass'; mf.frequency.value = 320; mf.Q.value = 2;
    this.motors = [0, 7].map(det => { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 52; o.detune.value = det; o.connect(mf); o.start(); return o; });
    mf.connect(this.motorGain); this.motorGain.connect(this.sfx);
  }

  /** Plays a recorded effect if it is there. */
  rec(name, opts) { return !!this.samples?.play(name, opts); }

  drill(active, intensity, hard) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (this.samples?.drill(active, intensity)) {
      this.drillGain.gain.setTargetAtTime(0, t, 0.05); this.motorGain.gain.setTargetAtTime(0, t, 0.05);
      return;
    }
    this.drillGain.gain.setTargetAtTime(active ? 0.025 + intensity * 0.1 : 0, t, 0.05);
    this.drillFilter.frequency.setTargetAtTime(420 + Math.min(1, hard) * 900 + intensity * 500, t, 0.05);
    this.lfo.frequency.setTargetAtTime(16 + intensity * 14, t, 0.1);
    this.motorGain.gain.setTargetAtTime(active ? 0.055 : 0, t, 0.12);
    for (const o of this.motors) o.frequency.setTargetAtTime(48 + intensity * 26, t, 0.1);
  }

  // ---------- Bausteine ----------
  env(node, t, a, peak, d) {
    node.gain.setValueAtTime(0.0001, t);
    node.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    node.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }

  tone(freq, dur = 0.12, type = 'sine', vol = 0.25, when = 0, slide = 0, dest = null) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + when;
    const o = c.createOscillator(), gn = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
    this.env(gn, t, 0.004, vol, dur);
    o.connect(gn); gn.connect(dest || this.sfx); o.start(t); o.stop(t + dur + 0.05);
  }

  // Glocke: Grundton + unharmonische Teiltöne
  bell(freq, vol = 0.2, when = 0, dur = 0.5) {
    this.tone(freq, dur, 'sine', vol, when);
    this.tone(freq * 2.76, dur * 0.5, 'sine', vol * 0.35, when);
    this.tone(freq * 5.4, dur * 0.25, 'sine', vol * 0.15, when);
  }

  burst(dur = 0.2, freq = 800, vol = 0.3, type = 'lowpass', when = 0, endFreq = 0.3, q = 0.8) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + when;
    const s = c.createBufferSource(); s.buffer = this.noise; s.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = c.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, freq * endFreq), t + dur);
    const gn = c.createGain(); this.env(gn, t, 0.003, vol, dur);
    s.connect(f); f.connect(gn); gn.connect(this.sfx); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }

  // ---------- Effekte ----------
  break(hard) {
    if (this.rec(hard > 0.6 ? 'break-hard' : 'break-soft', { rate: 0.9 + Math.random() * 0.2, gain: 0.8 })) return;
    this.burst(0.07 + hard * 0.06, 700 + Math.random() * 500 + hard * 700, 0.4 + hard * 0.2, 'lowpass', 0, 0.35);
    this.tone(130 - hard * 40, 0.09, 'sine', 0.4, 0, 0.5);
    if (hard > 0.6) this.tone(1800 + Math.random() * 400, 0.06, 'square', 0.04);
  }
  pickup(combo, value) {
    const st = PENTA[Math.min(PENTA.length - 1, Math.max(0, combo - 1))];
    if (this.rec('pickup', { rate: Math.pow(2, st / 24) })) { if (value > 400) this.rec('milestone', { gain: 0.5, when: 0.06 }); return; }
    const f = 784 * Math.pow(2, st / 12);
    this.bell(f, 0.42, 0, 0.35);
    this.tone(f * 1.5, 0.12, 'triangle', 0.18, 0.04);
    if (value > 400) { [1, 1.25, 1.5, 2].forEach((m, i) => this.tone(f * m * 2, 0.15, 'sine', 0.1, 0.06 + i * 0.04)); }
  }
  swap() { if (this.rec('swap')) return; this.tone(520, 0.07, 'triangle', 0.12); this.bell(880, 0.12, 0.06, 0.25); }
  full() { if (this.rec('cargo-full')) return; this.tone(260, 0.1, 'square', 0.1); this.tone(200, 0.14, 'square', 0.1, 0.09); }
  fuel() { if (this.rec('fuel')) return; [0, 0.07, 0.14].forEach((w, i) => this.tone(300 + i * 140, 0.1, 'sine', 0.22, w, 1.8)); this.bell(1320, 0.1, 0.22, 0.3); }
  fuelLow() { if (this.rec('fuel-low')) return; this.tone(880, 0.1, 'square', 0.07); this.tone(660, 0.14, 'square', 0.07, 0.14); }
  explode() { if (this.rec('explode')) return;
    this.burst(0.9, 2200, 0.6, 'lowpass', 0, 0.05);
    this.tone(85, 0.6, 'sine', 0.6, 0, 0.35);
    for (let i = 0; i < 8; i++) this.burst(0.05, 3000 + Math.random() * 2000, 0.12, 'bandpass', 0.08 + Math.random() * 0.4, 0.5, 2);
  }
  sizzle() { if (this.rec('sizzle')) return; this.burst(0.45, 5000, 0.35, 'highpass', 0, 0.8); this.burst(0.3, 2500, 0.2, 'bandpass', 0.1, 1.2, 3); }
  land() { if (this.rec('land')) return; this.tone(75, 0.25, 'sine', 0.45, 0, 0.5); this.burst(0.3, 600, 0.3, 'lowpass', 0.01, 0.2); }
  relic() {
    if (this.rec('relic')) return;
    [523, 659, 784, 1047].forEach((f, i) => { this.tone(f, 0.3, 'triangle', 0.16, i * 0.08); this.tone(f * 2, 0.2, 'sine', 0.05, i * 0.08); });
    this.bell(1568, 0.16, 0.34, 0.8);
    for (let i = 0; i < 6; i++) this.tone(2000 + Math.random() * 1500, 0.08, 'sine', 0.04, 0.4 + i * 0.05);
  }
  zone() {
    // Bläserartiger Akkord + Lauf
    if (this.rec('zone')) return;
    const c = this.ctx; if (!c) return;
    const t = c.currentTime;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(400, t); f.frequency.linearRampToValueAtTime(2200, t + 0.25); f.connect(this.sfx);
    [392, 494, 587].forEach(fr => { const o = c.createOscillator(), gn = c.createGain(); o.type = 'sawtooth'; o.frequency.value = fr; this.env(gn, t, 0.08, 0.07, 1.1); o.connect(gn); gn.connect(f); o.start(t); o.stop(t + 1.3); });
    [784, 988, 1175, 1568].forEach((fr, i) => this.tone(fr, 0.3, 'triangle', 0.1, 0.1 + i * 0.08));
  }
  coin(i = 0) { if (this.rec('coin', { rate: 1 + (i % 5) * 0.045 })) return; const f = 1900 + (i % 5) * 120; this.tone(f, 0.05, 'square', 0.06); this.tone(f * 1.5, 0.08, 'sine', 0.12, 0.02); }
  buy() { if (this.rec('buy')) return;
    this.burst(0.04, 4000, 0.15, 'highpass', 0, 1);
    this.bell(1047, 0.16, 0.02, 0.3); this.bell(1319, 0.14, 0.08, 0.35); this.bell(1568, 0.14, 0.14, 0.45);
    this.tone(110, 0.12, 'sine', 0.2, 0, 0.6);
  }
  deny() { if (this.rec('deny')) return; this.tone(200, 0.12, 'square', 0.07); this.tone(150, 0.16, 'square', 0.07, 0.1); }
  click() { if (this.rec('click')) return; this.tone(1400, 0.04, 'triangle', 0.2); this.burst(0.025, 3000, 0.12, 'highpass'); }
  start() {
    if (this.rec('start')) return;
    const c = this.ctx; if (!c) return;
    const t = c.currentTime;
    const o = c.createOscillator(), f = c.createBiquadFilter(), gn = c.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(45, t); o.frequency.exponentialRampToValueAtTime(140, t + 0.35); o.frequency.exponentialRampToValueAtTime(70, t + 0.7);
    f.type = 'lowpass'; f.frequency.value = 700; f.Q.value = 4;
    this.env(gn, t, 0.03, 0.22, 0.75);
    o.connect(f); f.connect(gn); gn.connect(this.sfx); o.start(t); o.stop(t + 0.85);
    this.burst(0.35, 900, 0.2, 'lowpass', 0.02, 0.3);
  }
  whoosh() {
    if (this.rec('winch')) return;
    this.burst(1.3, 600, 0.6, 'bandpass', 0, 5, 1.5);
    for (let i = 0; i < 10; i++) this.tone(900, 0.02, 'square', 0.06, 0.1 + i * 0.09);
  }
  jet() { this.rec('jet', { rate: 0.92 + Math.random() * 0.16, gain: 0.8 }); }
  dwarf() { if (!this.rec('dwarf', { rate: 0.85 + Math.random() * 0.4, gain: 0.7 })) this.tone(520 + Math.random() * 200, 0.14, 'triangle', 0.1, 0, 1.4); }
  rush() { if (!this.rec('rush')) { this.explode(); this.whoosh(); } }
  town() { if (!this.rec('town')) this.zone(); }
  milestone() { if (this.rec('milestone')) return; [659, 784, 988, 1319].forEach((f, i) => this.bell(f, 0.13, i * 0.07, 0.3)); }

  // ---------- Musik: Akkordfolge mit Arpeggio, Bass und leisen Hi-Hats ----------
  initMusic() {
    this.musicStep = 0; this.musicNext = 0;
    const tick = () => {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const c = this.ctx;
      while (this.musicNext < c.currentTime + 0.3) {
        if (this.musicNext < c.currentTime) this.musicNext = c.currentTime + 0.05;
        this.musicBeat(this.musicStep, this.musicNext);
        this.musicNext += 0.19; this.musicStep++;
      }
    };
    setInterval(tick, 100);
  }

  musicBeat(step, t) {
    if (!this.musicOn || this.music?.active) return; // the composed loops are playing (synth = fallback only)
    const c = this.ctx;
    // Akkordfolge (Stufen in Halbtönen): Dur I–V–vi–IV bzw. Moll i–VI–III–VII
    const prog = this.musicMinor ? [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5]] : [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]];
    const bar = Math.floor(step / 16) % 4, i = step % 16;
    const chord = prog[bar];
    const root = this.musicRoot;
    // Arpeggio
    const arpIdx = [0, 1, 2, 1, 0, 2, 1, 2][i % 8];
    const oct = i % 8 >= 4 ? 2 : 1;
    const f = root * 2 * oct * Math.pow(2, chord[arpIdx] / 12);
    const o = c.createOscillator(), gn = c.createGain(), fl = c.createBiquadFilter();
    o.type = 'triangle'; o.frequency.value = f; fl.type = 'lowpass'; fl.frequency.value = 2200;
    gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(0.11, t + 0.01); gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(fl); fl.connect(gn); gn.connect(this.mus); o.start(t); o.stop(t + 0.35);
    // Bass auf 1 und 9
    if (i === 0 || i === 8) {
      const b = c.createOscillator(), bg = c.createGain();
      b.type = 'sine'; b.frequency.value = root / 2 * Math.pow(2, chord[0] / 12);
      bg.gain.setValueAtTime(0.0001, t); bg.gain.exponentialRampToValueAtTime(0.32, t + 0.02); bg.gain.exponentialRampToValueAtTime(0.0001, t + 1.3);
      b.connect(bg); bg.connect(this.mus); b.start(t); b.stop(t + 1.4);
    }
    // weicher Akkord-Pad zu Taktbeginn
    if (i === 0) {
      for (const st of chord) {
        const p = c.createOscillator(), pg = c.createGain(), pf = c.createBiquadFilter();
        p.type = 'sawtooth'; p.frequency.value = root * Math.pow(2, st / 12); pf.type = 'lowpass'; pf.frequency.value = 700;
        pg.gain.setValueAtTime(0.0001, t); pg.gain.exponentialRampToValueAtTime(0.025, t + 0.6); pg.gain.exponentialRampToValueAtTime(0.0001, t + 3);
        p.connect(pf); pf.connect(pg); pg.connect(this.mus); p.start(t); p.stop(t + 3.1);
      }
    }
    // Hi-Hat auf den Off-Beats
    if (i % 4 === 2) {
      const s = c.createBufferSource(); s.buffer = this.noise;
      const hf = c.createBiquadFilter(); hf.type = 'highpass'; hf.frequency.value = 7000;
      const hg = c.createGain(); hg.gain.setValueAtTime(0.05, t); hg.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
      s.connect(hf); hf.connect(hg); hg.connect(this.mus); s.start(t, Math.random()); s.stop(t + 0.06);
    }
  }

  // Tiefere Zonen: andere Grundtonart und ab den Kristallhöhlen Moll
  setMusicRoot(hz, zoneIndex = 0) { this.musicRoot = hz; this.musicMinor = zoneIndex >= 2 && zoneIndex <= 3; this.music?.setZone(zoneIndex); }

  // Test: Effekt offline rendern und Pegel messen (nur für die Qualitätsprüfung)
  static async measure(name, args = []) {
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const ctx = new OAC(2, 44100 * 2.5, 44100);
    const a = new Audio();
    a.init(ctx, false);
    a.master.gain.value = 0.75; a.mus.gain.value = 0;
    if (name === 'drill') a.drill(true, 0.8, 0.8); else if (name === 'music') { a.musicOn = true; a.mus.gain.value = 0.16; for (let s = 0; s < 12; s++) a.musicBeat(s, 0.05 + s * 0.19); } else a[name](...args);
    const buf = await ctx.startRendering();
    let peak = 0, sum = 0, last = 0;
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > peak) peak = v; sum += v * v; if (v > 0.001) last = i; }
    return { name, peak: +peak.toFixed(3), rms: +Math.sqrt(sum / d.length).toFixed(4), dur: +(last / 44100).toFixed(2) };
  }
}
