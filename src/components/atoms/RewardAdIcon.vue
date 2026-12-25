<script setup lang="ts">
/**
 * The "a video follows this click" mark, prepended to rewarded labels: the painted movie icon when the build ships it
 * (known from the art index, so no missing file is ever requested), else a vector film clapper.
 *
 * The painting replaces the clapper only once it has decoded (Firefox draws an unloaded or failed <img alt=""> zero
 * wide). And it never takes a percentage max-width: the reset's `max-width: 100%` inside a plate that sizes itself to
 * its content (the boost switch's hint) resolved to 0 in Firefox, leaving an empty sliver where the icon belongs.
 */
import { ref } from 'vue'
import { btnIcon } from '@/game/miner/btnIcon'
import { paintedIcon } from '@/components/atoms/rewardAdIconLoad'

const url = btnIcon('video')
const src = url ? paintedIcon(url) : ref<string | null>(null)
</script>

<template lang="pug">
  img.reward-ad-icon.painted(v-if="src" :src="src" alt="" aria-hidden="true" width="200" height="200")
  //- Drawn as a filled silhouette rather than a stroked outline so it
  //- survives the ~16 px it renders at inside a button label.
  svg.reward-ad-icon(v-else viewBox="0 0 24 18" fill="currentColor" aria-hidden="true" focusable="false")
    path(d="M2.6 5.6h18.8c.66 0 1.2.54 1.2 1.2v8.4c0 .66-.54 1.2-1.2 1.2H2.6c-.66 0-1.2-.54-1.2-1.2V6.8c0-.66.54-1.2 1.2-1.2Z")
    path(d="M1.7 4.4 20.4 1.05a1 1 0 0 1 1.16.81l.24 1.36L2.4 6.6l-.7-1.34a.95.95 0 0 1 0-.86Z")
    path(d="m7 2.55 1.3 2.3-2.2.4-1.3-2.3zM13 1.5l1.3 2.3-2.2.4-1.3-2.3z" fill="#0d1526")
    path(d="M10.1 8.5v5l4.4-2.5z" fill="#0d1526")
</template>

<style scoped lang="sass">
.reward-ad-icon
  flex: 0 0 auto
  // 4:3, matching the authored frame, so the bitmap and the fallback occupy
  // exactly the same box and the label never reflows when the art lands.
  height: 1.15em
  width: calc(1.15em * 4 / 3)
  object-fit: contain
  user-select: none
  -webkit-user-drag: none
  max-width: none
.painted
  height: 1.6em
  width: 1.6em
</style>
