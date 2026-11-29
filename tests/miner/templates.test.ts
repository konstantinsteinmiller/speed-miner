import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// The type check does not look inside pug templates: a helper used there but never imported only fails when that screen
// renders. (It happened: the refill offer never appeared.)
const HELPERS = ['hasArt', 'artUrl', 'btnIcon', 'fmtMoney', 'CoinIcon', 'KeyHint', 'FModal', 'FButton', 'RELICS']
const dir = 'src/components/miner'

describe('miner templates', () => {
  for (const name of readdirSync(dir).filter((f) => f.endsWith('.vue'))) {
    it(`${name} imports every helper its template uses`, () => {
      const src = readFileSync(join(dir, name), 'utf8')
      const template = src.slice(src.indexOf('<template'), src.lastIndexOf('</template>'))
      const script = src.slice(src.indexOf('<script'), src.indexOf('</script>'))
      const missing = HELPERS.filter((h) => new RegExp(`\b${h}\b`).test(template) && !new RegExp(`(import[^\n]*\b${h}\b|const ${h}\b)`).test(script))
      expect(missing).toEqual([])
    })
  }
})
