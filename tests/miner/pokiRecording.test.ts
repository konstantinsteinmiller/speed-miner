import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const read = (file: string): string => readFileSync(path.resolve(__dirname, '../../src', file), 'utf8').replace(/\r\n/g, '\n')
const scene = read('views/MinerScene.vue')
const rule = (selector: string): string => scene.split(`\n${selector}\n`)[1]?.split('\n\n')[0] ?? ''

describe('the playfield in Poki playtest recordings', () => {
  it('hands the game canvas to the recorder', () => {
    expect(scene).toContain('canvas.miner-canvas(ref="canvas" data-rec-layer)')
  })

  it('paints nothing over it in the DOM snapshot', () => {
    expect(rule('.miner-scene')).toContain('position: fixed')
    expect(rule('.miner-scene')).not.toContain('background')
  })

  it('leaves the short-lived controls card out of the slow DOM snapshot', () => {
    expect(read('components/miner/MinerHud.vue')).toContain('ControlsHint(v-if="hud.steerLesson && showSurface" data-poki-playtest-skip="true")')
  })
})
