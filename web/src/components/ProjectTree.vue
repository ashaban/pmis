<template>
  <div>
    <v-text-field v-model="search" placeholder="Search projects" prepend-inner-icon="mdi-magnify" density="compact" hide-details clearable class="mb-2" />
    <div v-if="loading" class="d-flex justify-center pa-6"><v-progress-circular indeterminate color="primary" size="24" /></div>
    <v-treeview v-else :items="tree" item-value="id" item-title="name" density="compact" :height="height" class="tree"
                v-model:opened="opened" :search="search" :custom-filter="filter" open-strategy="multiple"
                :activatable="!multiple" :activated="multiple ? undefined : activatedIds" active-strategy="single-independent"
                :selectable="multiple" :selected="multiple ? modelValue : undefined" select-strategy="independent"
                color="primary" indent-lines="default" slim
                @update:activated="onActivated" @update:selected="(v) => multiple && $emit('update:modelValue', v)">
      <template #prepend="{ item }">
        <v-icon :icon="item.children ? 'mdi-folder-outline' : 'mdi-file-outline'" size="18" class="text-medium-emphasis" />
      </template>
      <template #title="{ item }">
        <span :class="{ 'font-weight-semibold': !item.parent_id }">{{ item.name }}</span>
      </template>
      <template #append="{ item }">
        <span class="text-body-small text-medium-emphasis money ml-3">{{ item.total ? compact(item.total) : '' }}</span>
      </template>
    </v-treeview>
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { api } from '../api.js'
import { compact } from '../format.js'

// Searchable project tree. Single mode emits the clicked project's id; multiple mode
// emits an array of ticked ids (a parent and its children can be ticked independently).
const props = defineProps({
  modelValue: [Number, Array],
  multiple: Boolean,
  exclude: Number,          // hide this project and its sub-tree (e.g. when choosing a new parent)
  height: { type: [Number, String], default: 380 },
})
const emit = defineEmits(['update:modelValue', 'picked'])

const projects = ref([])
const loading = ref(true)
const search = ref('')
const opened = ref([])

const byId = computed(() => new Map(projects.value.map((p) => [p.id, p])))
const tree = computed(() => {
  const kids = new Map()
  for (const p of projects.value) {
    if (p.id === props.exclude) continue
    if (!kids.has(p.parent_id)) kids.set(p.parent_id, [])
    kids.get(p.parent_id).push(p)
  }
  const build = (parentId, depth) => (kids.get(parentId) || [])
    .sort((a, b) => (depth ? (a.start_date || '').localeCompare(b.start_date || '') : (b.start_date || '').localeCompare(a.start_date || '')))
    .map((p) => {
      const children = build(p.id, depth + 1)
      return { id: p.id, name: p.name, parent_id: p.parent_id, total: p.total, ...(children.length ? { children } : {}) }
    })
  return build(null, 0)
})

const activatedIds = computed(() => (props.modelValue && !props.multiple ? [props.modelValue] : []))
const filter = (value, query) => String(value).toLowerCase().includes(query.toLowerCase())

function ancestors(id) {
  const out = []
  for (let p = byId.value.get(byId.value.get(id)?.parent_id), guard = 0; p && guard < 50; p = byId.value.get(p.parent_id), guard++) out.push(p.id)
  return out
}

function onActivated(ids) {
  if (props.multiple || !ids.length) return
  emit('update:modelValue', ids[0])
  emit('picked', ids[0])
}

// While searching, open every branch that leads to a match so hits are visible.
watch(search, (q) => {
  if (!q) return
  const hits = projects.value.filter((p) => p.name.toLowerCase().includes(q.toLowerCase()))
  opened.value = [...new Set(hits.flatMap((p) => ancestors(p.id)))]
})

onMounted(async () => {
  projects.value = await api.get('/projects')
  loading.value = false
  const selected = props.multiple ? props.modelValue || [] : props.modelValue ? [props.modelValue] : []
  opened.value = [...new Set(selected.flatMap(ancestors))]
})
</script>

<style scoped>
.tree { overflow-y: auto; border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity)); border-radius: 8px; }
</style>
