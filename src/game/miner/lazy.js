// Values made the first time they are read, and replaceable like normal ones. The code-drawn sprites are expensive to
// paint and almost all of them are covered by paintings before they are ever seen: none is made until it is asked for.

const settle = (target, key, value) => Object.defineProperty(target, key, { value, writable: true, configurable: true, enumerable: true })

const define = (target, key, make) => Object.defineProperty(target, key, {
  configurable: true,
  enumerable: true,
  get() { const v = make(); settle(target, key, v); return v },
  set(v) { settle(target, key, v) }
})

/** An array of `n` entries, each `make(i)` on first read. (Iterating it reads, and so makes, every one.) */
export const lazyList = (n, make) => {
  const list = new Array(n)
  for (let i = 0; i < n; i++) define(list, i, () => make(i))
  return list
}

/** Add lazy properties to `target`: `{ name: () => value }`. */
export const lazyProps = (target, makers) => {
  for (const [key, make] of Object.entries(makers)) define(target, key, make)
  return target
}
