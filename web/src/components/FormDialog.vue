<template>
  <v-dialog v-model="open" :max-width="width" scrollable :persistent="busy" @after-leave="$emit('close')">
    <v-card>
      <v-card-item class="pt-5 px-6">
        <template #prepend>
          <span class="tile sm text-primary mr-1"><v-icon :icon="icon" size="20" /></span>
        </template>
        <v-card-title class="text-title-large font-weight-semibold">{{ title }}</v-card-title>
        <v-card-subtitle v-if="subtitle">{{ subtitle }}</v-card-subtitle>
        <template #append>
          <v-btn icon="mdi-close" variant="text" size="small" @click="open = false" />
        </template>
      </v-card-item>
      <v-card-text class="px-6 pt-4">
        <v-form ref="form" @submit.prevent="submit">
          <slot />
          <v-alert v-if="error" type="error" variant="tonal" density="compact" class="mt-2" :text="error" />
          <button type="submit" hidden />
        </v-form>
      </v-card-text>
      <v-card-actions class="px-6 pb-5">
        <slot name="extra" />
        <v-spacer />
        <v-btn variant="text" @click="open = false">Cancel</v-btn>
        <v-btn color="primary" variant="flat" :loading="busy" @click="submit">{{ action }}</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup>
import { ref } from 'vue'

// Wraps a form in a dialog. `save` is an async function; the dialog closes when it resolves
// and shows its error message when it throws.
const props = defineProps({
  title: String,
  subtitle: String,
  icon: { type: String, default: 'mdi-pencil' },
  action: { type: String, default: 'Save' },
  width: { type: [Number, String], default: 560 },
  save: { type: Function, required: true },
})
const emit = defineEmits(['close', 'saved'])

const open = ref(true)
const busy = ref(false)
const error = ref('')
const form = ref()

async function submit() {
  const { valid } = await form.value.validate()
  if (!valid) return
  error.value = ''
  busy.value = true
  try {
    const result = await props.save()
    emit('saved', result)
    open.value = false
  } catch (e) {
    // A save may throw { keepOpen } to stay open for another entry (e.g. "Add another").
    if (e.keepOpen) form.value.resetValidation()
    else error.value = e.message
  } finally {
    busy.value = false
  }
}

defineExpose({ close: () => (open.value = false) })
</script>
