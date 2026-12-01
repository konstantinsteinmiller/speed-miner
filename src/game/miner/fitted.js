// A big painting drawn far smaller than it is (the winch tower is 1016x1948 and stands 770 px tall, the hills are 2400 px wide)
// is resampled from its full size on every frame. This keeps one copy at the on-screen size, made once with the best filter,
// so the per-frame draw is a plain 1:1 blit. It follows the size only once the size has held still for a few frames, so a
// zoom animation does not rebuild a canvas per frame (it draws the previous copy, scaled a hair, until it settles).

const copies = new WeakMap()
const SETTLE = 4 // frames the same size must be asked for before the copy is remade

export function fitted(img, w, h) {
  const tw = Math.round(w), th = Math.round(h)
  if (!(tw > 0 && th > 0) || !(img.width >= tw * 1.3)) return img // not a real downscale: nothing to save
  let e = copies.get(img)
  if (e && e.w === tw && e.h === th) { e.n = 0; return e.c }
  if (!e) { e = { c: null, w: 0, h: 0, pw: 0, ph: 0, n: 0 }; copies.set(img, e) }
  if (e.pw === tw && e.ph === th) e.n++
  else { e.pw = tw; e.ph = th; e.n = 1 }
  if (e.c && e.n < SETTLE) return e.c // still moving: the old copy, drawn a hair off-size, is better than a rebuild per frame
  const c = e.c && e.c.width === tw && e.c.height === th ? e.c : document.createElement('canvas')
  c.width = tw; c.height = th
  const g = c.getContext('2d')
  g.imageSmoothingQuality = 'high'
  g.drawImage(img, 0, 0, tw, th)
  e.c = c; e.w = tw; e.h = th; e.n = 0
  return c
}
