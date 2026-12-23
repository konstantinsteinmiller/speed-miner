import { describe, expect, it } from 'vitest'
// @ts-expect-error plain JS engine modules
import { BIOMES, ORE_INDEX, PLANETS, RELICS, SETS, ZONES, biomeFor, planetFor } from '@/game/miner/config'
// @ts-expect-error plain JS engine modules
import { drawPlanetRelic } from '@/game/miner/sprites2'
// @ts-expect-error plain JS engine modules
import { SHEETS } from '../../scripts/art/miner/sheets.mjs'
// @ts-expect-error plain JS engine modules
import { surfaceArt } from '@/game/miner/artTiers'
// @ts-expect-error plain JS engine modules
import { hasArt } from '@/game/miner/art'
import en from '@/i18n/locales/en'

type Planet = { id: string; biome: string; gravity: number; ores: [number, string, number][]; color: string[] }
type Biome = { id: string; sky: string[]; hills: string[][]; grass: string[]; tree: string; earth?: boolean; sky2?: string }
type Relic = { id: string; set: string; planet: string; d: [number, number] }
const miner = (en as unknown as { miner: Record<string, Record<string, string>> }).miner
const FAR = ['titan', 'sylva', 'prisma', 'volta', 'umbra']

describe('planets', () => {
  it('runs ten worlds, the second cycle after Pyra, and Earth again after Umbra', () => {
    expect((PLANETS as Planet[]).map((p) => p.id)).toEqual(['earth', 'moon', 'mars', 'europa', 'pyra', ...FAR])
    expect(planetFor(10).id).toBe('earth')
    expect(biomeFor(10).id).toBe('desert') // the next round of Earth is another landscape
  })

  it('keeps the difficulty and value curve on the prestige count, not on the world', () => {
    for (let p = 1; p < 15; p++) {
      expect(planetFor(p).hpMult).toBeGreaterThan(planetFor(p - 1).hpMult)
      expect(planetFor(p).valueMult).toBeGreaterThan(planetFor(p - 1).valueMult)
    }
  })

  it('gives every world a biome, a set of three relics, its own ores and every name', () => {
    for (const p of PLANETS as Planet[]) {
      expect((BIOMES as Biome[]).some((b) => b.id === p.biome), p.id).toBe(true)
      expect(miner.planet[p.id], p.id).toBeTruthy()
      for (const [zi, ore] of p.ores) {
        expect(ZONES[zi], `${p.id} zone ${zi}`).toBeTruthy()
        expect(ORE_INDEX[ore], ore).toBeGreaterThanOrEqual(0)
        expect(miner.names[ore], ore).toBeTruthy()
      }
      if (p.id === 'earth') continue
      const own = (RELICS as Relic[]).filter((r) => r.planet === p.id)
      expect(own.map((r) => r.d[0]), p.id).toEqual([150, 450, 750])
      expect(SETS).toContain(p.id)
      expect(miner.set[p.id], p.id).toBeTruthy()
      for (const r of own) expect(miner.names[r.id], r.id).toBeTruthy()
    }
  })

  it('draws a fallback for every far-world relic until its painting lands', () => {
    const calls: string[] = []
    const g = new Proxy({}, { get: (_, k) => (k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => { calls.push(String(k)) }), set: () => true })
    for (const r of (RELICS as Relic[]).filter((x) => FAR.includes(x.planet))) {
      calls.length = 0
      expect(drawPlanetRelic(g, r.id), r.id).toBe(true)
      expect(calls.length, r.id).toBeGreaterThan(3)
    }
  })

  it('gives the far worlds their own sky (no Earth in it) and a painted surface, globe and postcard to paint', () => {
    const ids = new Set((SHEETS as { id: string }[]).map((s) => s.id))
    for (const id of FAR) {
      const b = (BIOMES as Biome[]).find((x) => x.id === id)!
      expect(b.earth, id).toBe(false)
      expect(b.sky2, id).toBeTruthy()
      for (const part of ['sky', 'hills-far', 'hills-near', 'grass']) expect(ids.has(`${id}-${part}`), `${id}-${part}`).toBe(true)
      expect(ids.has(`${id}peek`), `${id}peek`).toBe(true)
    }
    const grid = (id: string) => (SHEETS as { id: string; rows: (string | null)[][] }[]).find((s) => s.id === id)!.rows.flat().filter(Boolean)
    expect(grid('planets2')).toEqual(FAR)
    for (const p of (PLANETS as Planet[]).filter((x) => FAR.includes(x.id))) for (const [, ore] of p.ores) expect(grid('ores-d')).toContain(ore)
    expect(grid('relics-d')).toEqual((RELICS as Relic[]).filter((r) => FAR.includes(r.planet)).map((r) => r.id))
  })

  it('ships every world its painted globe, postcard and surface, and fetches only that world\'s surface', () => {
    for (let p = 1; p < (PLANETS as Planet[]).length; p++) {
      const id = (PLANETS as Planet[])[p].id
      expect(hasArt(`planet/${id}`), id).toBe(true)
      expect(hasArt(`planet/${id}peek`), `${id}peek`).toBe(true)
      const keys: string[] = surfaceArt({ prestige: p, machine: 'driller' })
      for (const part of ['sky', 'hills-far', 'hills-near', 'grass']) expect(keys, `${id}-${part}`).toContain(`surface/${id}-${part}`)
      expect(keys.filter((k) => /^surface\/\w+-(sky|grass)$/.test(k)).every((k) => k.startsWith(`surface/${id}-`)), id).toBe(true)
    }
  })
})
