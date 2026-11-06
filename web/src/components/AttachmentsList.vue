<template>
  <div>
    <div v-if="files.length" class="d-flex flex-wrap ga-2 mb-2">
      <v-card v-for="f in files" :key="f.id" variant="outlined" class="file" :href="`/api/attachments/${f.id}/file`" target="_blank">
        <v-img v-if="f.mime.startsWith('image/') && f.mime !== 'image/heic'" :src="`/api/attachments/${f.id}/file`" height="72" cover />
        <div v-else class="d-flex align-center justify-center" style="height: 72px"><v-icon icon="mdi-file-pdf-box" size="36" color="error" /></div>
        <div class="px-2 py-1 text-body-small text-truncate" :title="f.filename">{{ f.filename }}</div>
        <v-btn v-edit icon="mdi-close" size="x-small" variant="flat" class="remove" @click.prevent="remove(f)" />
      </v-card>
    </div>
    <div v-else-if="!hideEmpty" class="text-body-small text-medium-emphasis mb-2">No files yet.</div>
    <v-btn v-edit size="small" variant="tonal" prepend-icon="mdi-paperclip" :loading="busy" @click="input.click()">{{ label }}</v-btn>
    <input ref="input" type="file" accept="image/*,application/pdf" multiple hidden @change="upload" />
  </div>
</template>

<script setup>
import { onMounted, ref, watch } from 'vue'
import { api, confirm, toast, uploadFile } from '../api.js'

// Files attached to one record. Photos open full size in a new tab; on a phone the picker
// offers the camera, so a receipt can be snapped straight in.
const props = defineProps({
  entity: { type: String, required: true },
  entityId: { type: Number, required: true },
  label: { type: String, default: 'Attach file' },
  hideEmpty: Boolean,
})
const emit = defineEmits(['changed', 'count'])
const files = ref([])
const busy = ref(false)
const input = ref()

async function load() {
  files.value = await api.get('/attachments', { entity: props.entity, entity_id: props.entityId })
  emit('count', files.value.length)
}

async function upload(e) {
  busy.value = true
  try {
    for (const file of e.target.files) await uploadFile(props.entity, props.entityId, file)
    toast('File attached')
    await load()
    emit('changed')
  } catch (err) {
    toast(err.message, 'error')
  } finally {
    busy.value = false
    e.target.value = ''
  }
}

async function remove(f) {
  if (!(await confirm(`Remove ${f.filename}?`))) return
  await api.del(`/attachments/${f.id}`)
  await load()
  emit('changed')
}

watch(() => props.entityId, load)
onMounted(load)
</script>

<style scoped>
.file { width: 120px; position: relative; }
.remove { position: absolute; top: 4px; right: 4px; }
</style>
