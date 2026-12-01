// Lets plain node run the engine modules headless (the dwarf town's art imports are swapped for a stub).
import { registerHooks } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dirname, resolve } from 'node:path'
const stub = pathToFileURL(resolve(dirname(fileURLToPath(import.meta.url)), 'dwarf-stub.mjs')).href
registerHooks({
  resolve(specifier, context, next) {
    if (/(^|\/)dwarf\.js$/.test(specifier)) return { url: stub, shortCircuit: true }
    return next(specifier, context)
  },
})
