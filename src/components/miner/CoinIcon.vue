<script setup lang="ts">
/** The currency icon: the painted coin, used wherever money is shown. */
import { prependBaseUrl } from '@/utils/function'

defineProps<{ sm?: boolean }>()
const src = prependBaseUrl('images/icons/coin_128x128.webp')
</script>

<template lang="pug">
img.coin(:class="{ sm }" :src="src" alt="" width="128" height="128" draggable="false")
</template>

<style scoped lang="sass">
.coin
  display: inline-block
  vertical-align: middle
  flex: none
  width: 1.5rem
  height: 1.5rem
  object-fit: contain
  pointer-events: none
  &.sm
    width: 1.15rem
    height: 1.15rem
</style>
