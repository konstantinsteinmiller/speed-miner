// The CrazyGames full-release requirements, one rule per case:
//   • audio stays muted for the WHOLE ad: only adFinished / adError restore it, even when our request watchdog gave up
//     before the ad started;
//   • getUser once at init and again only when the auth state changes (getData rides the save hydrate at boot, and a
//     login reloads the game);
//   • no midgame timer of our own: one interstitial request at a dive start, past the first lessons;
//   • setData only when the progress changed (an autosave that only moves `lastSeen` writes nothing);
//   • Esc does nothing in the game.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { Game } from '@/game/miner/game.js'

interface AdCallbacks {
  adStarted?: () => void
  adFinished?: () => void
  adError?: (e: unknown) => void
}

const makeSdk = () => {
  const calls: string[] = []
  let cbs: AdCallbacks | null = null
  let authListener: ((user: unknown) => void) | null = null
  const sdk = {
    environment: 'local',
    init: vi.fn(async () => {}),
    game: {
      gameplayStart: vi.fn(() => { calls.push('start') }),
      gameplayStop: vi.fn(() => { calls.push('stop') }),
      settings: { muteAudio: false }
    },
    user: {
      getUser: vi.fn(async () => ({ username: 'Guest' })),
      addAuthListener: vi.fn((fn: (user: unknown) => void) => { authListener = fn })
    },
    ad: {
      requestAd: vi.fn((_format: string, c: AdCallbacks) => { cbs = c })
    }
  }
  return { sdk, calls, ad: (): AdCallbacks => cbs as AdCallbacks, auth: () => authListener }
}

const loadCg = async (sdk: unknown) => {
  vi.resetModules()
  ;(window as unknown as Record<string, unknown>).CrazyGames = { SDK: sdk }
  const cg = await import('@/use/useCrazyGames')
  const pause = await import('@/use/useGamePause')
  await cg.initCrazyGames()
  expect(cg.isSdkActive.value).toBe(true)
  return { cg, pause }
}

beforeEach(() => {
  window.localStorage.clear()
  vi.stubEnv('VITE_APP_CRAZY_WEB', 'true')
  vi.stubEnv('VITE_APP_CRAZY_GAMES_FULL_RELEASE', 'true')
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
})

describe('CrazyGames: the game stays silent for the whole ad', () => {
  it('holds the audio gate from adStarted until adFinished', async () => {
    const { sdk, ad } = makeSdk()
    const { cg, pause } = await loadCg(sdk)
    const p = cg.showMidgameAd()
    ad().adStarted?.()
    expect(pause.isSdkAdPlaying.value).toBe(true)
    expect(pause.isAudioPaused.value).toBe(true)
    ad().adFinished?.()
    await p
    expect(pause.isSdkAdPlaying.value).toBe(false)
    expect(pause.isAudioPaused.value).toBe(false)
  })

  it('releases it on adError too', async () => {
    const { sdk, ad } = makeSdk()
    const { cg, pause } = await loadCg(sdk)
    const p = cg.showRewardedAd()
    ad().adStarted?.()
    expect(pause.isAudioPaused.value).toBe(true)
    ad().adError?.({ code: 'other' })
    await expect(p).resolves.toBe(false)
    expect(pause.isAudioPaused.value).toBe(false)
  })

  it('mutes again for an ad that starts after the request watchdog gave up, until that ad ends', async () => {
    vi.useFakeTimers()
    const { sdk, calls, ad } = makeSdk()
    const { cg, pause } = await loadCg(sdk)
    cg.startGameplay()
    const p = cg.showMidgameAd()
    await vi.advanceTimersByTimeAsync(13_000) // past the 12 s watchdog: the request is given up
    await p
    expect(pause.isAudioPaused.value).toBe(false)

    ad().adStarted?.() // ...and the SDK starts the ad anyway
    expect(pause.isSdkAdPlaying.value).toBe(true)
    expect(pause.isAudioPaused.value).toBe(true)
    expect(pause.isGamePaused.value).toBe(true)
    cg.stopGameplay() // a menu behind the late ad: held back, no gameplay events during an ad
    expect(calls).toEqual(['start'])

    ad().adFinished?.()
    expect(pause.isAudioPaused.value).toBe(false)
    expect(calls).toEqual(['start', 'stop']) // replayed once the ad is over
  })
})

describe('CrazyGames: gameplay events follow the dive, never a menu', () => {
  const loadBracket = async () => {
    const { sdk, calls } = makeSdk()
    window.localStorage.setItem('speed_miner_state', JSON.stringify({ intro_seen: true }))
    const { cg } = await loadCg(sdk)
    const gameplay = await import('@/use/usePortalGameplay')
    const modals = await import('@/use/useModalState')
    const gate = await import('@/use/useModalGameplayGate')
    gate.installModalGameplayGate()
    gameplay.installPortalGameplayBracket()
    return { cg, calls, gameplay, modals }
  }

  it('starts only when a dive starts, stops for a window and at the end, and stays quiet in the workshop', async () => {
    const { calls, gameplay, modals } = await loadBracket()
    gameplay.setDuelActive(false) // the scene boots onto the surface / into the workshop
    gameplay.notifyPortalGameLive()
    await Promise.resolve()
    expect(calls).toEqual([])

    gameplay.setDuelActive(true) // Drill!
    expect(calls).toEqual(['start'])
    const refuel = modals.acquireModalOpen() // the "almost out of fuel" question mid-dive
    await Promise.resolve()
    expect(calls).toEqual(['start', 'stop'])
    refuel()
    await Promise.resolve()
    expect(calls).toEqual(['start', 'stop', 'start'])

    gameplay.setDuelActive(false) // back up: the result card follows
    const result = modals.acquireModalOpen()
    await Promise.resolve()
    result() // collected: into the workshop
    const daily = modals.acquireModalOpen() // a window in the workshop
    await Promise.resolve()
    daily()
    await Promise.resolve()
    expect(calls).toEqual(['start', 'stop', 'start', 'stop'])
  })
})

describe('CrazyGames: user and data calls', () => {
  it('calls getUser once at init and once per auth change, and flushes progress first', async () => {
    const { sdk, auth } = makeSdk()
    const { cg } = await loadCg(sdk)
    expect(sdk.user.getUser).toHaveBeenCalledTimes(1)
    expect(sdk.user.addAuthListener).toHaveBeenCalledTimes(1)
    const flushed = vi.fn()
    cg.onCrazyAuthChange(flushed)
    sdk.user.getUser.mockResolvedValueOnce({ username: 'Miner42' })
    auth()?.({ username: 'Miner42' })
    await vi.waitFor(() => expect(cg.crazyPlayerName.value).toBe('Miner42'))
    expect(flushed).toHaveBeenCalledTimes(1)
    expect(sdk.user.getUser).toHaveBeenCalledTimes(2)
  })

  it('writes the record only when the progress changed, not when the autosave only moves lastSeen', async () => {
    vi.resetModules()
    const gs = await import('@/use/useGameState')
    const spy = vi.spyOn(gs, 'setState')
    const { saveMiner, loadMiner } = await import('@/game/miner/progress')
    // idling in the workshop: only the clocks move (save stamp, town timer, telemetry play time)
    saveMiner({ money: 10, lastSeen: 1000, introT: 5, stats: { playSec: 3, dashes: 1 } })
    saveMiner({ money: 10, lastSeen: 16_000, introT: 20, stats: { playSec: 18, dashes: 1 } })
    saveMiner({ money: 10, lastSeen: 31_000, introT: 35, stats: { playSec: 33, dashes: 1 } })
    expect(spy.mock.calls.filter(([k]) => k === 'miner')).toHaveLength(1)
    // real progress: written, clocks included
    saveMiner({ money: 11, lastSeen: 46_000, introT: 50, stats: { playSec: 48, dashes: 1 } })
    expect(spy.mock.calls.filter(([k]) => k === 'miner')).toHaveLength(2)
    expect(loadMiner()).toEqual({ money: 11, lastSeen: 46_000, introT: 50, stats: { playSec: 48, dashes: 1 } })
    // a counted event in the stats is a change
    saveMiner({ money: 11, lastSeen: 61_000, introT: 65, stats: { playSec: 63, dashes: 2 } })
    expect(spy.mock.calls.filter(([k]) => k === 'miner')).toHaveLength(3)
  })
})

describe('CrazyGames: midgame ads at a dive start, never on our own timer', () => {
  const provider = {
    name: 'mock',
    isReady: ref(true),
    isRewardedReady: ref(true),
    isInterstitialReady: ref(true),
    isAdsBlocked: ref(false),
    init: vi.fn(async () => {}),
    showRewardedAd: vi.fn(async () => true),
    showMidgameAd: vi.fn(async () => {})
  }
  const loadAds = async () => {
    vi.resetModules()
    vi.doMock('@/platforms/resolveAdProvider', () => ({ resolveAdProvider: () => provider }))
    vi.doMock('@/use/useSound', () => ({ forceStopMusic: vi.fn(), resumeMusicAfterAd: vi.fn(), useMusic: () => ({}) }))
    vi.doMock('@/use/useAssets', () => ({ suspendAllAudio: vi.fn(), resumeAllAudio: vi.fn(), killOneShotSfx: vi.fn() }))
    provider.showMidgameAd.mockClear()
    const m = await import('@/use/useBreakInterstitial')
    m.resetBreakInterstitial()
    return m
  }
  afterEach(() => {
    vi.doUnmock('@/platforms/resolveAdProvider')
    vi.doUnmock('@/use/useSound')
    vi.doUnmock('@/use/useAssets')
  })

  it('runs no cadence clock on the full release, and the result break stays empty', async () => {
    const m = await loadAds()
    for (let i = 0; i < 6000; i++) m.tickBreakInterstitial(0.1)
    expect(m.__breakAdElapsed()).toBe(0)
    await m.playResultInterstitial()
    expect(provider.showMidgameAd).not.toHaveBeenCalled()
  })

  it('requests one interstitial when a dive is started, and leaves the pacing to the SDK', async () => {
    const m = await loadAds()
    expect(m.DIVE_ADS_ENABLED).toBe(true)
    await m.playDiveInterstitial()
    await m.playDiveInterstitial()
    expect(provider.showMidgameAd).toHaveBeenCalledTimes(2)
  })

  it('is off on every other build', async () => {
    vi.stubEnv('VITE_APP_CRAZY_WEB', '')
    vi.stubEnv('VITE_APP_CRAZY_GAMES_FULL_RELEASE', '')
    const m = await loadAds()
    expect(m.DIVE_ADS_ENABLED).toBe(false)
    await m.playDiveInterstitial()
    expect(provider.showMidgameAd).not.toHaveBeenCalled()
  })
})

describe('the dive waits for the portal break', () => {
  const fake = (state: Record<string, unknown>, diveBreak: (() => Promise<void>) | null) => Object.assign(Object.create(Game.prototype), {
    mode: 'shop', held: false, preview: 0, diveAdPending: false, state,
    audio: { unlock: vi.fn() },
    host: { isPaused: () => false, diveBreak },
    beginRun: vi.fn()
  })

  it('starts the first dives at once: no ad during the first lessons', () => {
    const brk = vi.fn(async () => {})
    for (const state of [{ runs: 0, tut: 0 }, { runs: 1, tut: 1 }, { runs: 4, tut: 0 }]) {
      const g = fake(state, brk)
      g.startRun()
      expect(g.beginRun).toHaveBeenCalledOnce()
    }
    expect(brk).not.toHaveBeenCalled()
  })

  it('plays the break first, then dives; a second press while it runs changes nothing', async () => {
    let release!: () => void
    const brk = vi.fn(() => new Promise<void>((r) => { release = r }))
    const g = fake({ runs: 3, tut: 1 }, brk)
    g.startRun()
    g.startRun()
    await Promise.resolve()
    expect(brk).toHaveBeenCalledOnce()
    expect(g.beginRun).not.toHaveBeenCalled()
    release()
    await vi.waitFor(() => expect(g.beginRun).toHaveBeenCalledOnce())
  })

  it('still dives when the ad fails', async () => {
    const g = fake({ runs: 3, tut: 1 }, vi.fn(async () => { throw new Error('no fill') }))
    g.startRun()
    await vi.waitFor(() => expect(g.beginRun).toHaveBeenCalledOnce())
  })
})

describe('CrazyGames: Esc is left to the browser', () => {
  it('closes no window on the CrazyGames build', async () => {
    vi.resetModules()
    const esc = await import('@/use/useEscapeStack')
    expect(esc.ESC_CLOSES_WINDOWS).toBe(false)
    const handler = vi.fn()
    const off = esc.pushEscape(handler)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(handler).not.toHaveBeenCalled()
    off()
  })

  it('still closes the top window elsewhere', async () => {
    vi.stubEnv('VITE_APP_CRAZY_WEB', '')
    vi.resetModules()
    const esc = await import('@/use/useEscapeStack')
    const handler = vi.fn()
    const off = esc.pushEscape(handler)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(handler).toHaveBeenCalledOnce()
    off()
  })
})
