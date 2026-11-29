import { existsSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { DEEP_FROM_M, MUSIC_PICK, MinerMusic, musicUrl } from '@/game/miner/music'
import { ZONES } from '@/game/miner/config.js'

const PUBLIC_MUSIC = join(__dirname, '..', '..', 'public', 'audio', 'music')

// A minimal Web Audio stand-in: enough to see which loops are running and where their gains are heading.
function fakeCtx () {
  const sources: { started: boolean; stopped: boolean; loop: boolean; buffer: unknown; offset: number }[] = []
  const param = () => ({ value: 0, cancelScheduledValues: vi.fn(), setValueAtTime (v: number) { this.value = v }, setValueCurveAtTime (c: Float32Array) { this.value = c[c.length - 1]! }, linearRampToValueAtTime (v: number) { this.value = v } })
  const ctx = {
    currentTime: 0,
    createGain: () => ({ gain: param(), connect: vi.fn(), disconnect: vi.fn() }),
    createBufferSource: () => {
      const s = { started: false, stopped: false, loop: false, buffer: null as unknown, offset: 0, connect: vi.fn(), disconnect: vi.fn(), start (_t: number, off: number) { s.started = true; s.offset = off }, stop () { s.stopped = true } }
      sources.push(s)
      return s
    },
    decodeAudioData: async (b: ArrayBuffer) => ({ duration: 60, tag: new TextDecoder().decode(b) })
  }
  return { ctx: ctx as unknown as BaseAudioContext, sources }
}
const flush = async () => { for (let i = 0; i < 6; i++) await new Promise((r) => setTimeout(r, 0)) }

describe('miner music', () => {
  it('ships exactly the two picked loops in public/ (the other variations stay in the report)', () => {
    const files = readdirSync(PUBLIC_MUSIC).filter((f) => f.endsWith('.ogg')).sort()
    expect(files).toEqual([`${MUSIC_PICK.deep}.ogg`, `${MUSIC_PICK.play}.ogg`].sort())
    for (const f of files) expect(statSync(join(PUBLIC_MUSIC, f)).size).toBeGreaterThan(200_000)
    expect(existsSync(join(PUBLIC_MUSIC, musicUrl(MUSIC_PICK.play).split('/').pop()!))).toBe(true)
  })

  it('switches to the deep loop from the magma layer down', () => {
    const magma = ZONES.findIndex((z) => z.id === 'magma')
    expect(ZONES[magma]!.start).toBe(DEEP_FROM_M)
    expect(ZONES[magma - 1]!.start).toBeLessThan(DEEP_FROM_M)
  })

  it('fetches nothing until music is enabled, then plays the gameplay loop, cross-fades to deep and back, and pauses on the gate', async () => {
    const { ctx, sources } = fakeCtx()
    const fetched: string[] = []
    const m = new MinerMusic(ctx, {} as AudioNode, { play: 'p.ogg', deep: 'd.ogg' }, async (u) => { fetched.push(u); return new TextEncoder().encode(u).buffer as ArrayBuffer })
    await flush()
    expect(fetched).toEqual([])
    vi.useFakeTimers()
    m.setEnabled(true)
    await vi.advanceTimersByTimeAsync(10)
    expect(fetched[0]).toBe('p.ogg')
    expect(m.state.play).toBe(true)
    expect(sources[0]!.loop).toBe(true)
    await vi.advanceTimersByTimeAsync(2000) // idle → the deep loop is fetched second
    expect(fetched).toEqual(['p.ogg', 'd.ogg'])
    m.setZone(ZONES.findIndex((z) => z.id === 'magma'))
    expect(m.state.deep).toBe(true)
    await vi.advanceTimersByTimeAsync(3000) // after the cross-fade the gameplay loop is stopped (position kept)
    expect(m.state.play).toBe(false)
    m.setZone(0)
    expect(m.state.play).toBe(true)
    m.setEnabled(false) // music off / ad / hidden tab
    await vi.advanceTimersByTimeAsync(500)
    expect(m.state.play).toBe(false)
    expect(m.state.deep).toBe(false)
    expect(m.active).toBe(true)
    vi.useRealTimers()
  })

  it('reports failure (so the synth music takes over) when the loop cannot be loaded', async () => {
    const { ctx } = fakeCtx()
    const m = new MinerMusic(ctx, {} as AudioNode, { play: 'x', deep: 'y' }, async () => { throw new Error('404') })
    m.setEnabled(true)
    await flush()
    expect(m.active).toBe(false)
  })
})
