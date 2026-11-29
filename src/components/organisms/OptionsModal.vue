<script setup lang="ts">
import { artUrl, hasArt } from '@/game/miner/art.js'
import { btnIcon } from '@/game/miner/btnIcon'
/**
 * Options: effects volume, reduced motion, language, and restarting the save
 * (asks first). Volume and language reuse the shared `options.*` strings.
 * Reduced motion calms the engine's shake, flashes and hit-stop.
 */
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import useUser from '@/use/useUser'
import { setI18nLocale } from '@/i18n'
import FModal from '@/components/molecules/FModal.vue'
import FButton from '@/components/atoms/FButton.vue'
import FSlider from '@/components/atoms/FSlider.vue'
import FSelect from '@/components/atoms/FSelect.vue'
import FSwitch from '@/components/atoms/FSwitch.vue'
import ConfirmDialog from '@/components/atoms/ConfirmDialog.vue'
import { LANGUAGES, LANGUAGE_AUTONYMS } from '@/utils/enums'
import { pickerOrder } from '@/i18n/languages'
import { fontStackFor } from '@/i18n/localeDirection'
import { prefs, setPref } from '@/use/usePrefs'
import { resetMinerProgress } from '@/game/miner/progress'
import { minerGame } from '@/game/miner/host'

defineProps<{ isOpen: boolean }>()
const emit = defineEmits<{ (e: 'close'): void }>()

const { t, locale }: any = useI18n({ useScope: 'global' })
const appI18n: any = (window as any).__i18n
const { setSettingValue, userLanguage, userSoundVolume, userMusicVolume } = useUser()

const confirmReset = ref(false)
const doReset = (): void => {
  resetMinerProgress()
  confirmReset.value = false
  window.setTimeout(() => window.location.reload(), 150)
}

// the dropdown shows the language actually on screen (the portal locale is never persisted), see main.ts
watch(userLanguage, async (v: string) => {
  if (appI18n) await setI18nLocale(appI18n, v)
  else locale.value = v
  // engine-pushed text that outlives the switch (the surface start prompt) is a plain string: say it again
  const g: any = minerGame.value
  if (g && g.mode === 'surface') g.ui.startPrompt(g.startPromptText())
  // the engine does not paint while this modal pauses it: repaint once so the canvas text (the WORKSHOP sign) follows the language
  try { g?.render(0) } catch { /* the next live frame repaints anyway */ }
})

const languagesList = computed(() =>
  pickerOrder(LANGUAGES).map((l) => ({ value: l.code, label: LANGUAGE_AUTONYMS[l.code] ?? l.code, lang: l.bcp47, font: fontStackFor(l.code) }))
)
</script>

<template lang="pug">
FModal(:model-value="isOpen" :title="t('options.title')" @update:model-value="emit('close')")
  .opt-grid
    FSlider(:model-value="userMusicVolume" :label="t('options.music')" :min="0" :max="1" :step="0.01" @update:modelValue="setSettingValue('music', $event)")
    FSlider(:model-value="userSoundVolume" :label="t('options.soundEffects')" :min="0" :max="1" :step="0.01" @update:modelValue="setSettingValue('sound', $event)")
    FSwitch(:model-value="prefs.reduceMotion" @update:modelValue="setPref('reduceMotion', $event)") {{ t('miner.options.reduceMotion') }}
    .opt-field
      FSelect(:icon="hasArt('ui/globe') ? artUrl('ui/globe') : undefined" :label="t('options.language')" :options="languagesList" :model-value="locale" @update:model-value="setSettingValue('language', $event)")
    .opt-actions
      FButton(type="danger" size="sm" block :img="btnIcon('reset')" :label="t('options.resetProgress')" @click="confirmReset = true")
      FButton(type="primary" block :img="btnIcon('close')" :label="t('options.close')" @click="emit('close')")
  ConfirmDialog(
    v-if="confirmReset"
    :art="hasArt('ui/reset') ? artUrl('ui/reset') : null"
    :title="t('options.resetTitle')"
    :confirm-label="t('options.resetConfirm')"
    danger
    @confirm="doReset"
    @cancel="confirmReset = false"
  ) {{ t('miner.options.resetBody') }}
</template>

<style lang="sass" scoped>
.opt-grid
  display: flex
  flex-direction: column
  gap: 0.9rem
  padding: 0.3rem 0.4rem
  width: min(84vw, 22rem)
  margin: 0 auto
.opt-field
  position: relative
  z-index: 20
  display: flex
  flex-direction: column
  gap: 0.3rem
.opt-actions
  display: flex
  flex-direction: column
  gap: 0.6rem
  padding-top: 0.4rem
</style>
