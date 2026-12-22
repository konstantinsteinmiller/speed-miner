import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

// A relative url() inside a CSS custom property resolves against the STYLESHEET that reads var(--x), not the document:
// in a `--base=./` build that stylesheet sits in assets/, so `--view: url(./images/art/a.webp)` requests
// assets/images/art/a.webp, a 404 that CrazyGames' QA console reports as "Missing resource detected".
// Any url() handed to a custom property must be absolute (absUrl / new URL(…, document.baseURI)).
const walk = (dir: string, out: string[] = []): string[] => {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n)
    if (statSync(p).isDirectory()) walk(p, out)
    else if (/\.(vue|ts|js)$/.test(n)) out.push(p)
  }
  return out
}
const ABSOLUTE = /absUrl\(|\babs\(|new URL\(|data:/

describe('CSS custom properties', () => {
  it('only ever receive absolute url()s', () => {
    const bad: string[] = []
    for (const f of walk(join(process.cwd(), 'src'))) {
      const src = readFileSync(f, 'utf8')
      const where = (i: number) => `${f.split('src')[1]}:${i + 1}`
      const lines = src.split('\n')
      // 1. url() written straight into a custom property: { '--x': `url(…)` } or setProperty('--x', 'url(…)')
      lines.forEach((l, i) => { if (/['"`]--[\w-]+['"`]\s*[:,]/.test(l) && /url\(/.test(l) && !ABSOLUTE.test(l)) bad.push(where(i)) })
      // 2. a variable holding a url() that is then passed as a custom property's value
      for (const m of src.matchAll(/(?:const|let)\s+(\w+)\s*=([^\n]*url\([^\n]*)/g)) {
        const [, name, rhs] = m
        if (ABSOLUTE.test(rhs!)) continue
        const use = new RegExp(`['"\`]--[\\w-]+['"\`]\\s*[:,]\\s*${name}\\b`)
        lines.forEach((l, i) => { if (use.test(l)) bad.push(`${where(i)} (${name})`) })
      }
    }
    expect(bad).toEqual([])
  })
})
