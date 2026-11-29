<template lang="pug">
  FModal(:model-value="true" :title="title" :close-on-backdrop="true" @update:model-value="emit('cancel')")
    .confirm(role="alertdialog" :aria-label="title")
      //- fetched only when the question is asked
      img.confirm-art(v-if="art" :src="art" alt="")
      p.confirm-body
        slot
    template(#footer)
      FButton(type="secondary" :label="t('cancel')" @click="emit('cancel')")
      FButton(:type="danger ? 'danger' : 'primary'" :label="confirmLabel" @click="emit('confirm')")
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import FButton from './FButton.vue'
import FModal from '@/components/molecules/FModal.vue'

/**
 * A yes-or-no before something that cannot be undone: the question, what it costs, an optional picture, the action in
 * its own colour, and Cancel. Closing the window or tapping beside it cancels; only the button confirms.
 */
defineProps<{ title: string; confirmLabel: string; danger?: boolean; art?: string | null }>()
const emit = defineEmits<{ confirm: []; cancel: [] }>()
const { t } = useI18n()
</script>

<style scoped lang="sass">
.confirm
  display: flex
  flex-direction: column
  align-items: center
  gap: 0.7rem
  width: min(80vw, 24rem)
  margin: 0 auto
  padding: 0.2rem 0.4rem

.confirm-art
  width: min(100%, 17rem)
  height: auto
  max-height: 34vh
  object-fit: contain
  animation: art-in 0.4s cubic-bezier(0.2, 0.9, 0.3, 1.5) both

.confirm-body
  margin: 0
  font-size: clamp(1rem, 2.6vmin, 1.3rem)
  font-weight: 800
  line-height: 1.3
  text-align: center

@keyframes art-in
  from
    opacity: 0
    scale: 0.6
</style>
