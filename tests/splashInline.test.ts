// @vitest-environment node
// A cold load must paint the whole loading screen from the first response: no picture of it may be a request.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { inlineSplashImages } from '../tools/inlineSplash'

const source = readFileSync('index.html', 'utf8')
const html = inlineSplashImages(source, 'public')

/** Everything the page would fetch as a picture before any script runs: <img src>, CSS url() and image preloads. */
const pictureRequests = (page: string): string[] => {
  const bare = page.replace(/<!--[\s\S]*?-->/g, '')
  return [
    ...[...bare.matchAll(/<img\b[^>]*?\ssrc="([^"]+)"/g)].map((m) => m[1]!),
    ...[...bare.matchAll(/url\(\s*['"]?([^'")]+)/g)].map((m) => m[1]!),
    ...[...bare.matchAll(new RegExp('<link rel="preload" as="image" href="(/images/brand/[^"]+)"', 'g'))].map((m) => m[1]!)
  ].filter((u) => !u.startsWith('data:'))
}

describe('the loading screen ships inside the HTML', () => {
  it('asks the network for none of its pictures', () => expect(pictureRequests(html)).toEqual([]))

  it('inlines the backdrop, the logo and every part of the loading bar', () => {
    for (const name of ['speed-miner-logo', 'loader-bg', 'load-frame', 'load-head', 'load-tank', 'load-cog', 'load-stone', 'load-gem']) {
      expect(source, `${name} is used by the splash`).toContain(`/images/brand/${name}.webp`)
      expect(html).toContain(readFileSync(`public/images/brand/${name}.webp`).toString('base64').slice(0, 64))
    }
  })

  it('stays small enough not to hold back the first paint for long', () => expect(html.length).toBeLessThan(320_000))
})
