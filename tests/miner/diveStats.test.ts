import { describe, expect, it } from 'vitest'
// @ts-expect-error plain JS engine modules
import { World } from '@/game/miner/world.js'
// @ts-expect-error plain JS engine modules
import { Run } from '@/game/miner/run.js'
// @ts-expect-error plain JS engine modules
import { FIXED_DT, SPAWN_X, ZONES, planetFor } from '@/game/miner/config.js'
// @ts-expect-error plain JS engine modules
import { newState, stats } from '@/game/miner/state.js'
import {
  countBucket, createDiveStats, depthBand, inputBucket, layerKey, oreBucket, runClass, sideOf, timeBucket,
  // @ts-expect-error plain JS engine modules
} from '@/game/miner/diveStats.js'

const rig = () => {
  const ev: string[] = []
  const ds = createDiveStats((c: string, w: string, a: string) => ev.push(`${c} ${w} ${a}`), 'earth')
  const s = newState()
  const run = new Run(new World(3, [], planetFor(0)), { ...stats(s), fuelMax: 600 }, {})
  return { ev, ds, run }
}

describe('dive analytics labels', () => {
  it('are short, free of the characters Poki rejects and coarse', () => {
    const all = [timeBucket(3), timeBucket(300), inputBucket(0.2), inputBucket(60), oreBucket(0), oreBucket(1), countBucket(0), countBucket(99),
      runClass(1), runClass(2), runClass(50), depthBand(0), depthBand(133), depthBand(900), sideOf(2), sideOf(SPAWN_X), sideOf(40), layerKey('earth', 1)]
    for (const l of all) expect(l).toMatch(/^[a-z0-9+\-.]+$/i)
    expect(depthBand(133)).toBe('125-150m')
    expect(sideOf(SPAWN_X + 0.5)).toBe('c')
    expect(sideOf(2)).toBe('l')
    expect(sideOf(30)).toBe('r')
  })
})

describe('dive analytics recorder', () => {
  it('times each layer, tallies its ore and says how the dive ended', () => {
    const { ev, ds, run } = rig()
    ds.start(run, 1)
    let guard = 0
    while (run.depth < 130 && guard++ < 60 * 200) {
      run.step(FIXED_DT, null)
      ds.step(FIXED_DT)
      if (guard === 30) ds.input()
    }
    ds.end('fuel')
    const zones = ev.filter((e) => e.startsWith('zone '))
    expect(zones).toEqual(['zone earth-topsoil entered', 'zone earth-rock entered'])
    expect(ev.some((e) => e.startsWith('zonetime earth-topsoil '))).toBe(true)
    expect(ev.some((e) => e.startsWith('zonetime earth-rock '))).toBe(true)
    expect(ev).toContain('zoneend earth-rock fuel')
    expect(ev.filter((e) => e.startsWith('firstinput'))).toEqual(['firstinput u1s run1'])
    expect(ds.session.deaths).toBe(1)
    expect(ds.session.peak).toBe('earth-rock')
  })

  it('counts ore picked up against the ore that came into sight, and never more than all of it', () => {
    const { ev, ds, run } = rig()
    ds.start(run, 2)
    for (let i = 0; i < 60 * 8; i++) { run.step(FIXED_DT, null); ds.step(FIXED_DT); if (i % 3 === 0) ds.collected(Math.max(0, run.y)) }
    ds.end('manual')
    const ore = ev.find((e) => e.startsWith('zoneore earth-topsoil'))
    expect(ore).toBeTruthy()
    expect(ore).toMatch(/85\+$/) // far more pickups were claimed than ore was in sight: capped at the top bucket
  })

  it('reports a dive that never got a steering input as `none`', () => {
    const { ev, ds, run } = rig()
    ds.start(run, 5)
    for (let i = 0; i < 120; i++) { run.step(FIXED_DT, null); ds.step(FIXED_DT) }
    ds.end('manual')
    expect(ev).toContain('firstinput none run4-10')
  })

  it('reports where a quit happened, once with the partial layer, and the session totals', () => {
    const { ev, ds, run } = rig()
    ds.start(run, 1)
    for (let i = 0; i < 60 * 3; i++) { run.step(FIXED_DT, null); ds.step(FIXED_DT) }
    ds.quit('hidden', 'drill', '30s')
    expect(ev.some((e) => /^quit earth-topsoil \d+-\d+m-c$/.test(e))).toBe(true)
    expect(ev).toContain('zoneend earth-topsoil quit')
    expect(ev).toContain('quitvia hidden 30s')
    expect(ev).toContain('peak earth-topsoil session')
    expect(ev).toContain('sessionend dives 1')
    expect(ev).toContain('sessionend deaths 0')
  })

  it('reports a quit on a screen without a position', () => {
    const { ev, ds } = rig()
    ds.quit('closed', 'shop', '0s')
    expect(ev).toContain('quit shop idle')
    expect(ev).toContain('sessionend dives 0')
  })

  it('knows every layer', () => {
    for (let i = 0; i < ZONES.length; i++) expect(layerKey('moon', i)).toBe(`moon-${ZONES[i].id}`)
  })
})
