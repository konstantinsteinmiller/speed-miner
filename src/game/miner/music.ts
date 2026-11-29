/**
 * Speed Miner soundtrack: which loops ship, and the player that runs them inside the engine's AudioContext.
 *
 * ┌──────────────────────────────────────────────────────────────────────────────────────────────────────────┐
 * │  THE PICK — swap variations here. Each id is a 60 s seamless loop from scripts/music/miner (listen to all  │
 * │  six in scripts/music/miner/report/index.html). Install a different pick with                             │
 * │      node scripts/music/miner/install.mjs play-b deep-c                                                    │
 * │  which copies the two OGGs into public/audio/music/ and rewrites this constant (only these two ship).      │
 * └──────────────────────────────────────────────────────────────────────────────────────────────────────────┘
 */
import { prependBaseUrl } from '@/utils/function'
import { ZONES } from './config.js'

export const MUSIC_PICK = { play: 'play-b', deep: 'deep-c' } as const

/** The deep track takes over from this depth (the magma layer, ZONES[5].start in config.js) and hands back on the surface. */
export const DEEP_FROM_M = 500
/** Music bus level under the effects: the loops are mastered to −16 LUFS; measured in Chrome this puts the music about 10 dB under the loud effects (pickup + break, ~−19 dB RMS / −8 dB peak). */
export const MUSIC_GAIN = 0.6
/** Equal-power cross-fade between the two loops, seconds. */
export const CROSSFADE_S = 2.4

export const musicUrl = (id: string): string => `audio/music/${id}.ogg`

type Kind = 'play' | 'deep'
interface Track { buf: AudioBuffer | null; src: AudioBufferSourceNode | null; gain: GainNode; offset: number; startedAt: number }

/**
 * Two looping tracks with a cross-fade. Never delays startup: nothing is fetched until music is first enabled (the
 * engine creates its AudioContext at the first gesture, i.e. after the loader, and enables music only while it is on,
 * unmuted and not gated by an ad / hidden tab), and the deep track only once the gameplay track is playing. Each loop plays from an AudioBufferSourceNode with `loop = true` (sample-accurate wrap,
 * no seam), and keeps its position while it is faded out, paused (music off, ad, hidden tab) or waiting.
 *
 * `failed` turns true if the files cannot be fetched or decoded (old browser without Vorbis); the engine then falls
 * back to its synthesised music.
 */
export class MinerMusic {
  failed = false
  private readonly ctx: BaseAudioContext
  private readonly bus: GainNode
  private readonly tracks: Record<Kind, Track>
  private want: Kind = 'play'
  private enabled = false
  private started = false
  private disposed = false
  private readonly urls: Record<Kind, string>

  constructor (ctx: BaseAudioContext, out: AudioNode, urls?: Partial<Record<Kind, string>>, private readonly fetcher: (url: string) => Promise<ArrayBuffer> = defaultFetch) {
    this.ctx = ctx
    this.bus = ctx.createGain()
    this.bus.gain.value = MUSIC_GAIN
    this.bus.connect(out)
    const mk = (): Track => { const gain = ctx.createGain(); gain.gain.value = 0; gain.connect(this.bus); return { buf: null, src: null, gain, offset: 0, startedAt: 0 } }
    this.tracks = { play: mk(), deep: mk() }
    this.urls = { play: urls?.play ?? musicUrl(MUSIC_PICK.play), deep: urls?.deep ?? musicUrl(MUSIC_PICK.deep) }
  }

  /** The files are in charge of the music (the synth stays silent) unless they failed. */
  get active (): boolean { return !this.failed }
  /** Test/debug: what is audible. */
  get state (): { want: Kind; enabled: boolean; play: boolean; deep: boolean } {
    return { want: this.want, enabled: this.enabled, play: !!this.tracks.play.src, deep: !!this.tracks.deep.src }
  }

  /** Fetch + decode lazily: the gameplay loop first, then (idle) the deep one. */
  start (): void {
    if (this.started || this.disposed) return
    this.started = true
    void this.load('play').then((ok) => {
      if (!ok) return
      this.apply(0.6)
      idle(() => { void this.load('deep').then((ok2) => { if (ok2) this.apply(CROSSFADE_S) }) })
    })
  }

  /** Zone change: deep from DEEP_FROM_M, back to the gameplay loop above it. */
  setDepthZone (zoneStartM: number): void { this.setDeep(zoneStartM >= DEEP_FROM_M) }
  /** The engine reports zone indices (ZONES in config.js); 0 = surface / workshop. */
  setZone (zoneIndex: number): void { this.setDepthZone(ZONES[zoneIndex]?.start ?? 0) }
  setDeep (deep: boolean): void {
    const k: Kind = deep ? 'deep' : 'play'
    if (k === this.want) return
    this.want = k
    this.apply(CROSSFADE_S)
  }

  /** Music toggle, mute and the ad / hidden-tab gate: false pauses both loops (positions kept). */
  setEnabled (on: boolean): void {
    if (on && !this.started) this.start() // the first time music is on and audible: fetch lazily
    if (on === this.enabled) return
    this.enabled = on
    this.apply(on ? 0.5 : 0.08)
  }

  dispose (): void {
    this.disposed = true
    for (const k of ['play', 'deep'] as Kind[]) this.stop(k)
    try { this.bus.disconnect() } catch { /* gone */ }
  }

  // ─── internals ─────────────────────────────────────────────────────────────

  private async load (k: Kind): Promise<boolean> {
    try {
      const bytes = await this.fetcher(this.urls[k])
      if (this.disposed) return false
      this.tracks[k].buf = await this.ctx.decodeAudioData(bytes)
      return !this.disposed
    } catch {
      if (k === 'play') this.failed = true // without the gameplay loop there is no file music at all
      return false
    }
  }

  /** Make the audible state match (want, enabled): fade the wanted loop in, everything else out. */
  private apply (fade: number): void {
    if (this.disposed) return
    // if the wanted loop is not decoded yet, keep whatever is playing (or the gameplay loop) until it is
    const target: Kind | null = !this.enabled ? null : this.tracks[this.want].buf ? this.want : this.tracks.play.buf ? 'play' : null
    const now = this.ctx.currentTime
    for (const k of ['play', 'deep'] as Kind[]) {
      const t = this.tracks[k]
      if (k === target) {
        if (!t.src) this.begin(k)
        rampEqualPower(t.gain.gain, now, fade, true)
      } else if (t.src) {
        rampEqualPower(t.gain.gain, now, fade, false)
        const src = t.src
        setTimeout(() => { if (this.tracks[k].src === src && k !== this.currentTarget()) this.stop(k) }, (fade + 0.1) * 1000)
      }
    }
  }

  private currentTarget (): Kind | null { return !this.enabled ? null : this.tracks[this.want].buf ? this.want : this.tracks.play.buf ? 'play' : null }

  private begin (k: Kind): void {
    const t = this.tracks[k]
    if (!t.buf) return
    const src = this.ctx.createBufferSource()
    src.buffer = t.buf
    src.loop = true
    src.connect(t.gain)
    const at = t.offset % t.buf.duration
    src.start(0, at)
    t.src = src
    t.startedAt = this.ctx.currentTime - at
  }

  private stop (k: Kind): void {
    const t = this.tracks[k]
    if (!t.src) return
    if (t.buf) t.offset = (this.ctx.currentTime - t.startedAt) % t.buf.duration
    try { t.src.stop() } catch { /* never started */ }
    try { t.src.disconnect() } catch { /* gone */ }
    t.src = null
  }
}

/** Equal-power fade of a gain param from its current value (cos/sin curves, no zipper). */
function rampEqualPower (p: AudioParam, now: number, secs: number, up: boolean): void {
  const from = p.value
  const to = up ? 1 : 0
  p.cancelScheduledValues(now)
  if (secs <= 0.01 || Math.abs(from - to) < 1e-4) { p.setValueAtTime(to, now); return }
  const n = 48; const curve = new Float32Array(n)
  // equal power around the current value: map progress through a quarter sine
  for (let i = 0; i < n; i++) {
    const x = i / (n - 1)
    const w = up ? Math.sin((x * Math.PI) / 2) : Math.cos((x * Math.PI) / 2)
    curve[i] = up ? from + (to - from) * w : to + (from - to) * w
  }
  try { p.setValueCurveAtTime(curve, now, secs) } catch { p.linearRampToValueAtTime(to, now + secs) }
}

const defaultFetch = async (url: string): Promise<ArrayBuffer> => {
  // music may arrive late: it never competes with anything on screen
  const res = await fetch(prependBaseUrl(url), { priority: 'low' })
  if (!res.ok) throw new Error(`music ${res.status}`)
  return res.arrayBuffer()
}

const idle = (fn: () => void): void => {
  const ric = (globalThis as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback
  if (ric) ric(fn, { timeout: 4000 }); else setTimeout(fn, 1500)
}
