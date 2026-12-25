// One shared load of the painted movie icon for every RewardAdIcon on screen: it holds the address once the picture has
// DECODED (null until then, and for good if it fails), so the vector clapper stands in meanwhile. Firefox draws an
// <img alt=""> that has not loaded, or failed, as an empty box of zero width.
import { ref, type Ref } from 'vue'

const loads = new Map<string, Ref<string | null>>()

export const paintedIcon = (url: string): Ref<string | null> => {
  const known = loads.get(url)
  if (known) return known
  const out = ref<string | null>(null)
  loads.set(url, out)
  const img = new Image()
  img.onload = () => {
    const show = (): void => { out.value = url }
    ;(img.decode ? img.decode() : Promise.resolve()).then(show, show)
  }
  img.src = url
  return out
}

/** Tests only: forget every load. */
export const resetPaintedIcons = (): void => { loads.clear() }
