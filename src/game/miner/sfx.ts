// ─── Recorded sound effects ────────────────────────────────────────────────
//
// The effects picked in the SFX lab (scripts/sfx/miner), one file each in public/audio/sfx/miner. They are fetched
// after the first user gesture, never before; until one has arrived (or if it cannot load) `play` says no and the
// caller's synthesised sound is used instead.

import { prependBaseUrl } from '@/utils/function'

export const SFX_NAMES = [
  'drill-loop', 'break-soft', 'break-hard', 'pickup', 'swap', 'cargo-full', 'fuel', 'fuel-low', 'explode', 'sizzle', 'land',
  'relic', 'zone', 'coin', 'buy', 'deny', 'click', 'start', 'winch', 'milestone', 'jet', 'dwarf', 'rush', 'town'
] as const
export type SfxName = (typeof SFX_NAMES)[number]

/** The shortest time between two starts of the same effect (s): a vein of ten tiles is one sound, not ten. */
const GAP: Partial<Record<SfxName, number>> = { 'break-soft': 0.07, 'break-hard': 0.09, coin: 0.04, jet: 0.3, dwarf: 0.22, sizzle: 0.25, explode: 0.12 }

export class SfxPlayer {
  private buffers = new Map<SfxName, AudioBuffer>()
  private last = new Map<SfxName, number>()
  private loop: { src: AudioBufferSourceNode; gain: GainNode } | null = null

  constructor(private ctx: AudioContext, private out: AudioNode) {}

  async load(): Promise<void> {
    await Promise.all(SFX_NAMES.map(async (name) => {
      try {
        const res = await fetch(prependBaseUrl(`audio/sfx/miner/${name}.ogg`), { priority: 'low' })
        if (res.ok) this.buffers.set(name, await this.ctx.decodeAudioData(await res.arrayBuffer()))
      } catch { /* the synth stands in */ }
    }))
  }

  has(name: SfxName): boolean { return this.buffers.has(name) }

  /** True when this call is taken care of (played, or skipped because the same effect only just started). */
  play(name: SfxName, { rate = 1, gain = 1, when = 0 } = {}): boolean {
    const buffer = this.buffers.get(name)
    if (!buffer) return false
    const at = this.ctx.currentTime + when
    if (at - (this.last.get(name) ?? -9) < (GAP[name] ?? 0)) return true
    this.last.set(name, at)
    const src = this.ctx.createBufferSource()
    src.buffer = buffer
    src.playbackRate.value = rate
    const g = this.ctx.createGain()
    g.gain.value = gain
    src.connect(g)
    g.connect(this.out)
    src.start(at)
    return true
  }

  /** The drill's loop: runs all the time, silent while not boring; `intensity` 0..1 raises level and pitch. */
  drill(active: boolean, intensity: number): boolean {
    const buffer = this.buffers.get('drill-loop')
    if (!buffer) return false
    if (!this.loop) {
      if (!active) return true
      const src = this.ctx.createBufferSource()
      src.buffer = buffer
      src.loop = true
      const gain = this.ctx.createGain()
      gain.gain.value = 0
      src.connect(gain)
      gain.connect(this.out)
      src.start()
      this.loop = { src, gain }
    }
    const t = this.ctx.currentTime
    this.loop.gain.gain.setTargetAtTime(active ? 0.28 + intensity * 0.42 : 0, t, 0.06)
    this.loop.src.playbackRate.setTargetAtTime(0.88 + intensity * 0.28, t, 0.1)
    return true
  }
}
