<template>
  <div>
    <div class="d-flex flex-wrap align-center ga-3 mb-6">
      <div class="flex-grow-1">
        <div class="text-headline-small font-weight-bold">Notes</div>
        <div class="text-body-medium text-medium-emphasis">Your own notes. Only you can see them.</div>
      </div>
      <v-btn-toggle v-model="view" mandatory density="comfortable" variant="outlined" divided color="primary">
        <v-btn value="notes" prepend-icon="mdi-note-text-outline">Notes</v-btn>
        <v-btn value="dated" prepend-icon="mdi-calendar-text-outline">By date</v-btn>
        <v-btn value="archive" prepend-icon="mdi-archive-outline">Archive</v-btn>
      </v-btn-toggle>
    </div>

    <v-row class="mb-2" dense>
      <v-col cols="12" md="6">
        <v-text-field v-model="q" prepend-inner-icon="mdi-magnify" label="Search notes" clearable hide-details />
      </v-col>
    </v-row>
    <div v-if="tags.length" class="d-flex flex-wrap ga-2 mb-4">
      <v-chip v-for="t in tags" :key="t.tag" size="small" :variant="tag === t.tag ? 'flat' : 'outlined'" :color="tag === t.tag ? 'primary' : undefined"
              prepend-icon="mdi-tag-outline" @click="tag = tag === t.tag ? null : t.tag">
        {{ t.tag }} <span class="ml-1 text-medium-emphasis">{{ t.n }}</span>
      </v-chip>
    </div>

    <v-card v-if="view !== 'archive'" class="mb-6 composer" variant="outlined" @click="openNew">
      <v-card-text class="d-flex align-center text-medium-emphasis">
        <v-icon icon="mdi-pencil-plus-outline" class="mr-3" /> Take a note…
      </v-card-text>
    </v-card>

    <template v-for="section in sections" :key="section.title">
      <div v-if="section.notes.length">
        <div v-if="section.title" class="text-label-large text-medium-emphasis mb-2">{{ section.title }}</div>
        <div class="notes-grid mb-6">
          <v-card v-for="n in section.notes" :key="n.id" :color="tint(n.color)" :variant="n.color ? 'tonal' : 'outlined'" class="note" @click="openEdit(n)">
            <v-card-item v-if="n.title" class="pb-0">
              <v-card-title class="text-title-medium font-weight-semibold text-wrap text-high-emphasis">{{ n.title }}</v-card-title>
            </v-card-item>
            <div v-if="n.note_date" class="px-4 pt-3">
              <v-chip size="small" :color="when(n.note_date).color" variant="tonal" prepend-icon="mdi-calendar-outline">
                {{ date(n.note_date) }} · {{ when(n.note_date).text }}
              </v-chip>
            </div>
            <v-card-text v-if="n.body" class="text-body-medium note-body text-high-emphasis">{{ n.body }}</v-card-text>
            <div v-else class="pb-2" />
            <div v-if="n.tags.length" class="d-flex flex-wrap ga-1 px-4 pb-2">
              <v-chip v-for="t in n.tags" :key="t" size="x-small" label variant="tonal">{{ t }}</v-chip>
            </div>
            <v-card-actions class="pt-0">
              <span class="text-body-small text-medium-emphasis ml-2">{{ stamp(n.updated_at) }}</span>
              <v-spacer />
              <v-btn :icon="n.pinned ? 'mdi-pin' : 'mdi-pin-outline'" size="small" variant="text" :title="n.pinned ? 'Unpin' : 'Pin to top'"
                     @click.stop="patch(n, { pinned: !n.pinned })" />
              <v-btn :icon="n.archived ? 'mdi-archive-arrow-up-outline' : 'mdi-archive-arrow-down-outline'" size="small" variant="text"
                     :title="n.archived ? 'Restore' : 'Archive'" @click.stop="patch(n, { archived: !n.archived }, n.archived ? 'Note restored' : 'Note archived')" />
              <v-btn icon="mdi-delete-outline" size="small" variant="text" title="Delete" @click.stop="remove(n)" />
            </v-card-actions>
          </v-card>
        </div>
      </div>
    </template>

    <v-empty-state v-if="loaded && !notes.length" :icon="archived ? 'mdi-archive-outline' : 'mdi-note-text-outline'"
                   :title="q || tag ? 'No notes match' : archived ? 'Nothing archived' : view === 'dated' ? 'No dated notes' : 'No notes yet'"
                   :text="q || tag || archived ? '' : view === 'dated' ? 'Give a note a date and it shows here, soonest first.' : 'Jot down anything: things to buy, fundi phone numbers, ideas for the next house.'" />

    <v-dialog v-model="dialog" max-width="640" scrollable>
      <v-card v-if="form" :color="tint(form.color)" :variant="form.color ? 'tonal' : 'elevated'">
        <v-card-text class="pb-0" @keydown.ctrl.enter="save" @keydown.meta.enter="save">
          <v-text-field v-model="form.title" placeholder="Title" variant="plain" hide-details class="title-field" autofocus />
          <v-textarea v-model="form.body" placeholder="Note" variant="plain" auto-grow rows="5" hide-details />
          <v-row dense class="mt-3">
            <v-col cols="12" sm="8">
              <v-combobox v-model="form.tags" :items="tags.map((t) => t.tag)" label="Tags" multiple chips closable-chips
                          density="compact" hide-details prepend-inner-icon="mdi-tag-outline" />
            </v-col>
            <v-col cols="12" sm="4">
              <DateField v-model="form.note_date" label="Date (optional)" density="compact" clearable hide-details />
            </v-col>
          </v-row>
        </v-card-text>
        <v-card-actions class="flex-wrap">
          <div class="d-flex ga-1 ml-2">
            <button v-for="c in COLORS" :key="c.value ?? 'none'" type="button" class="swatch" :class="{ on: form.color === c.value }"
                    :style="{ background: c.swatch }" :title="c.label" @click="form.color = c.value" />
          </div>
          <v-btn :icon="form.pinned ? 'mdi-pin' : 'mdi-pin-outline'" size="small" variant="text" :title="form.pinned ? 'Unpin' : 'Pin to top'"
                 @click="form.pinned = !form.pinned" />
          <v-spacer />
          <span v-if="form.id" class="text-body-small text-medium-emphasis mr-2">Edited {{ stamp(form.updated_at) }}</span>
          <v-btn variant="text" @click="dialog = false">Cancel</v-btn>
          <v-btn color="primary" variant="flat" :loading="saving" @click="save">Save</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { api, confirm, toast } from '../api.js'
import { date, relativeDays, todayIso } from '../format.js'

const COLORS = [
  { value: null, label: 'No colour', swatch: 'transparent', tint: undefined },
  { value: 'yellow', label: 'Yellow', swatch: '#f59e0b', tint: 'amber' },
  { value: 'green', label: 'Green', swatch: '#16a34a', tint: 'green' },
  { value: 'blue', label: 'Blue', swatch: '#2563eb', tint: 'blue' },
  { value: 'purple', label: 'Purple', swatch: '#7c3aed', tint: 'purple' },
  { value: 'pink', label: 'Pink', swatch: '#db2777', tint: 'pink' },
  { value: 'orange', label: 'Orange', swatch: '#ea580c', tint: 'deep-orange' },
  { value: 'grey', label: 'Grey', swatch: '#64748b', tint: 'blue-grey' },
]
const tint = (c) => COLORS.find((x) => x.value === c)?.tint

const notes = ref([])
const tags = ref([])
const q = ref('')
const tag = ref(null)
const view = ref('notes')
const archived = computed(() => view.value === 'archive')
const loaded = ref(false)
const dialog = ref(false)
const form = ref(null)
const saving = ref(false)

const sections = computed(() => {
  if (view.value === 'archive') return [{ title: '', notes: notes.value }]
  if (view.value === 'dated') {
    const now = todayIso()
    return [
      { title: 'Coming up', notes: notes.value.filter((n) => n.note_date >= now) },
      { title: 'Past', notes: notes.value.filter((n) => n.note_date < now) },
    ]
  }
  const pinned = notes.value.filter((n) => n.pinned)
  return [
    { title: pinned.length ? 'Pinned' : '', notes: pinned },
    { title: pinned.length ? 'Others' : '', notes: notes.value.filter((n) => !n.pinned) },
  ]
})

// "in 5 days" / "today" / "3 days ago"; due within 3 days shows orange, past dates grey.
function when(d) {
  const days = Math.round((Date.parse(d) - Date.parse(todayIso())) / 86400000)
  return { text: relativeDays(days), color: days < 0 ? 'grey' : days <= 3 ? 'warning' : 'primary' }
}

// Timestamps come back in UTC; show them in local time as DD/MM/YYYY HH:MM.
function stamp(ts) {
  const d = new Date(ts)
  const iso = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString()
  return `${date(iso)} ${iso.slice(11, 16)}`
}

async function load() {
  const [list, t] = await Promise.all([
    api.get('/notes', { q: q.value || '', tag: tag.value || '', archived: archived.value ? 1 : 0, view: view.value }),
    api.get('/notes/tags'),
  ])
  notes.value = list
  tags.value = t
  if (tag.value && !t.some((x) => x.tag === tag.value) && !archived.value) tag.value = null
  loaded.value = true
}

let timer
watch(q, () => { clearTimeout(timer); timer = setTimeout(load, 250) })
watch([tag, view], load)
onMounted(load)

function openNew() {
  form.value = { title: '', body: '', tags: tag.value ? [tag.value] : [], color: null, pinned: false, note_date: null }
  dialog.value = true
}
function openEdit(n) {
  form.value = { ...n, tags: [...n.tags] }
  dialog.value = true
}

async function save() {
  const f = form.value
  if (!f.title?.trim() && !f.body?.trim()) {
    dialog.value = false
    return
  }
  saving.value = true
  try {
    const body = { title: f.title || '', body: f.body || '', tags: f.tags, color: f.color, pinned: f.pinned, note_date: f.note_date || null }
    if (f.id) await api.put(`/notes/${f.id}`, body)
    else await api.post('/notes', body)
    dialog.value = false
    toast(f.id ? 'Note saved' : 'Note added')
    await load()
  } catch (e) {
    toast(e.message, 'error')
  } finally {
    saving.value = false
  }
}

async function patch(n, change, message) {
  await api.put(`/notes/${n.id}`, change)
  if (message) toast(message)
  await load()
}

async function remove(n) {
  if (!(await confirm('Delete this note?', n.title || n.body.slice(0, 80)))) return
  await api.del(`/notes/${n.id}`)
  toast('Note deleted')
  await load()
}
</script>

<style scoped>
.notes-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 16px;
  align-items: start;
}
.note { cursor: pointer; }
.note-body {
  white-space: pre-wrap;
  word-break: break-word;
  display: -webkit-box;
  -webkit-line-clamp: 12;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.composer { cursor: text; max-width: 640px; }
.title-field :deep(input) { font-size: 1.2rem; font-weight: 600; }
.swatch {
  width: 22px; height: 22px; border-radius: 50%;
  border: 2px solid rgba(var(--v-theme-on-surface), 0.25);
  cursor: pointer;
}
.swatch.on { outline: 2px solid rgb(var(--v-theme-primary)); outline-offset: 2px; }
</style>
