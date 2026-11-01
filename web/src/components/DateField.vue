<template>
  <v-text-field v-bind="$attrs" v-model="text" placeholder="DD/MM/YYYY" :rules="allRules" maxlength="10"
                @blur="commit" @keydown.enter="commit" @click:clear="clear">
    <template #append-inner>
      <v-menu v-model="menu" :close-on-content-click="false" location="bottom end">
        <template #activator="{ props: act }">
          <v-icon v-bind="act" icon="mdi-calendar-month-outline" class="cursor-pointer" />
        </template>
        <v-date-picker :model-value="pickerValue" color="primary" show-adjacent-months :first-day-of-week="1" hide-header
                       @update:model-value="pick" />
      </v-menu>
    </template>
  </v-text-field>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { date, parseDate } from '../format.js'

// Date input shown and typed as DD/MM/YYYY (or picked from a calendar). The model stays an
// ISO 'YYYY-MM-DD' string, which is what the API stores. Field rules receive the ISO value.
defineOptions({ inheritAttrs: false })
const props = defineProps({ modelValue: String, rules: { type: Array, default: () => [] } })
const emit = defineEmits(['update:modelValue'])

const show = (iso) => (iso ? date(iso) : '')
const text = ref(show(props.modelValue))
const menu = ref(false)
watch(() => props.modelValue, (v) => { if (parseDate(text.value) !== v) text.value = show(v) })

const iso = computed(() => (text.value ? parseDate(text.value) : null))
const allRules = computed(() => [
  () => !text.value || !!iso.value || 'Use DD/MM/YYYY',
  ...props.rules.map((r) => () => r(iso.value ?? (text.value ? 'invalid' : ''))),
])
const pickerValue = computed(() => (props.modelValue ? new Date(`${props.modelValue}T00:00:00`) : null))

function commit() {
  if (!text.value) return emit('update:modelValue', null)
  if (iso.value) {
    text.value = show(iso.value)
    if (iso.value !== props.modelValue) emit('update:modelValue', iso.value)
  }
}
function pick(d) {
  if (!d) return
  const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  text.value = show(value)
  emit('update:modelValue', value)
  menu.value = false
}
function clear() {
  text.value = ''
  emit('update:modelValue', null)
}

// Typing a complete valid date updates the model at once, so dependent fields recalculate.
watch(text, () => { if (iso.value && iso.value !== props.modelValue) emit('update:modelValue', iso.value) })
</script>
