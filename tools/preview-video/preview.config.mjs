/**
 * Speed Miner preview clips (module contract: CONTRACT.md).
 *
 *   pnpm preview:video        10 s + 30 s (success, fail; portrait, landscape), then the CrazyGames pair
 *   pnpm preview:video:cg     only the CrazyGames upload (18 s: 1920x1080, 1080x1620, 1080x1920)
 *
 * Sizes: 10 s in HD (1280x720, 720x1280), 30 s and CrazyGames in Full HD, plus 1080x1620.
 *   node tools/preview-video/record.mjs --formats 10s --scenarios success --only-setup
 *
 * Output: preview-videos/{lossless,high}/ - upload the `high` files. Clean feed: no interface, no text.
 *
 * What is real: the engine, the paintings, ores, gas explosions, bore heads, Endspurt, dwarf town, jackpot, winch.
 * What is staged (scenarios/_drive.mjs): finds laid just below the screen edge, a closer camera, the speed
 * curve, bore head swaps, the fuel in the fail clips. A nearest-find bot steers.
 */
export default {
  title: 'Speed Miner',
  server: {
    mode: 'dev',
    port: 5797,
    command: 'node',
    args: ['node_modules/vite/bin/vite.js', '--port', '{port}', '--strictPort'],
    env: { VITE_CACHE_DIR: 'node_modules/.vite-preview' },
    hotReload: false
  },
  formats: {
    '10s': {
      durationMs: 10_000,
      orientations: {
        portrait: { width: 720, height: 1280, dpr: 2, isMobile: true, hasTouch: true },
        landscape: { width: 1280, height: 720, dpr: 1.6, isMobile: false, hasTouch: false }
      }
    },
    '30s': {
      durationMs: 30_000,
      orientations: {
        portrait: { width: 1080, height: 1920, dpr: 3, isMobile: true, hasTouch: true },
        landscape: { width: 1920, height: 1080, dpr: 2, isMobile: false, hasTouch: false }
      },
      scenarios: { success: 'success-30s', fail: 'fail-30s' }
    },
    // the cinematic trailer's picture (`pnpm cinematic-trailer` records and mixes it; cinematic-trailer/timeline.mjs)
    trailer: {
      durationMs: 74_286,
      quality: ['high'],
      orientations: { landscape: { width: 1920, height: 1080, dpr: 2, isMobile: false, hasTouch: false } },
      scenarios: { trailer: 'trailer' }
    },
    // CrazyGames preview video: 15-20 s, no sound, 16:9, 2:3 (1080x1620) and 9:16 (record with --scenarios success)
    crazygames: {
      durationMs: 18_000,
      orientations: {
        landscape: { width: 1920, height: 1080, dpr: 2, isMobile: false, hasTouch: false },
        portrait: { width: 1080, height: 1620, dpr: 2, isMobile: true, hasTouch: true },
        // the same take at 9:16, for a form that wants it
        tall: { width: 1080, height: 1920, dpr: 3, isMobile: true, hasTouch: true }
      },
      scenarios: { success: 'cg' }
    }
  },
  scenarios: ['success', 'fail'],
  fps: 30,
  quality: ['lossless', 'high'],
  outDir: 'preview-videos',
  capture: 'virtual',
  seedRandom: 7,
  clean: { enabled: true, keep: ['canvas.miner-canvas'], hide: [], suppressCanvasText: true, urlParams: {} },
  urlParams: { darkguard: 'off' },
  locale: 'en-US',
  async onPageReady() {}
}
