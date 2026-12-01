import { describe, expect, it } from 'vitest'
import { createUiBridge, hud, resetScreens } from '@/game/miner/host'

describe('the wallet waits for the haul card', () => {
  it('holds booked coins back until the card is collected and clears them with the scene', () => {
    const ui = createUiBridge()
    ui.holdMoney(1234)
    expect(hud.moneyHeld).toBe(1234)
    ui.holdMoney(0)
    expect(hud.moneyHeld).toBe(0)
    ui.holdMoney(50)
    resetScreens()
    expect(hud.moneyHeld).toBe(0)
  })
})
