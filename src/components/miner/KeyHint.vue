<script setup lang="ts">
/**
 * The keyboard key that does what a button does, shown between its icon and its label. Only with a mouse and a keyboard
 * (touch devices hide it). The key is a painted blank; the letter is set on top, as printed on this player's keyboard.
 */
import { onMounted, ref } from 'vue'
import { artUrl, hasArt } from '@/game/miner/art.js'
import { isOneButton } from '@/use/useUser'

const props = defineProps<{ k: 'space' | 'KeyW' | 'KeyE' }>()
const wide = props.k === 'space'
const shown = wide || !isOneButton // one-button play knows no other key
const art = hasArt(wide ? 'ui/keycap-wide' : 'ui/keycap') ? artUrl(wide ? 'ui/keycap-wide' : 'ui/keycap') : null
const label = ref(wide ? '' : props.k.slice(3))

// physical keys: the one labelled W on QWERTY is Z on AZERTY
type LayoutNavigator = Navigator & { keyboard?: { getLayoutMap?: () => Promise<Map<string, string>> } }
onMounted(async () => {
  if (wide) return
  try {
    const map = await (navigator as LayoutNavigator).keyboard?.getLayoutMap?.()
    const ch = map?.get(props.k)
    if (ch) label.value = ch.toUpperCase()
  } catch { /* blocked in some frames: the QWERTY letter stays */ }
})
</script>

<template lang="pug">
span.keyhint(v-if="shown" :class="{ wide, plain: !art }" :style="art ? { backgroundImage: `url(${art})` } : undefined" aria-hidden="true")
  i.space-mark(v-if="wide")
  b(v-else) {{ label }}
</template>

<style scoped lang="sass">
.keyhint
  display: none
  flex: none
  width: 1.7em
  height: 1.7em
  align-items: center
  justify-content: center
  background: center / 100% 100% no-repeat
  color: #4a2c18
  text-shadow: none
  -webkit-text-stroke: 0
  letter-spacing: 0
  line-height: 1
  vertical-align: middle
  &.wide
    width: 3.9em
  &.plain
    background: #f6ead2
    border-radius: 0.3em
    box-shadow: 0 0.2em 0 #b99a70, 0 0 0 0.12em #3b2416
  b
    font-size: 0.85em
    margin-top: -0.18em
  .space-mark
    width: 52%
    height: 0.34em
    margin-top: -0.05em
    border: 0.14em solid currentColor
    border-top: 0

@media (hover: hover) and (pointer: fine)
  .keyhint
    display: inline-flex
</style>
