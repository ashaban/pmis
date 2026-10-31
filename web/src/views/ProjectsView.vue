<template>
  <div>
    <div class="d-flex align-center flex-wrap ga-3 mb-6">
      <div>
        <div class="text-headline-small font-weight-bold">Projects</div>
        <div class="text-body-medium text-medium-emphasis">{{ projects.length }} projects &amp; sub-projects · {{ money(grandTotal) }} spent</div>
      </div>
      <v-spacer />
      <v-btn v-edit variant="tonal" prepend-icon="mdi-receipt-text-plus-outline" @click="dialog = { type: 'expense' }">Add expense</v-btn>
      <v-btn v-edit color="primary" variant="flat" prepend-icon="mdi-plus" @click="dialog = { type: 'project' }">New project</v-btn>
    </div>

    <v-card>
      <v-card-text class="d-flex flex-wrap ga-3 align-center">
        <v-text-field v-model="search" label="Search projects" prepend-inner-icon="mdi-magnify" clearable hide-details max-width="360" />
        <v-select v-model="statusFilter" :items="statusItems" label="Status" clearable hide-details max-width="200" />
        <v-chip-group v-model="category" color="primary" selected-class="font-weight-bold">
          <v-chip v-for="(c, key) in PROJECT_CATEGORIES" :key="key" :value="key" :prepend-icon="c.icon" variant="outlined" filter>
            {{ c.label }} · {{ compact(categoryTotal(key)) }}
          </v-chip>
        </v-chip-group>
        <v-spacer />
        <v-btn variant="text" prepend-icon="mdi-unfold-more-horizontal" @click="expandAll">Expand all</v-btn>
        <v-btn variant="text" prepend-icon="mdi-unfold-less-horizontal" @click="open = new Set()">Collapse</v-btn>
      </v-card-text>
      <v-table density="comfortable" hover>
        <thead>
          <tr>
            <th>Project</th>
            <th class="d-none d-md-table-cell">Period</th>
            <th class="d-none d-sm-table-cell">Status</th>
            <th class="text-end d-none d-md-table-cell">Items</th>
            <th class="text-end d-none d-lg-table-cell">Budget</th>
            <th class="text-end">Total spent</th>
            <th class="d-none d-lg-table-cell" style="width: 160px" />
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in rows" :key="row.id" class="cursor-pointer" @click="$router.push(`/projects/${row.id}`)">
            <td>
              <div class="d-flex align-center" :style="{ paddingLeft: `${row.depth * 22}px` }">
                <v-btn v-if="row.children" :icon="open.has(row.id) || filtering ? 'mdi-chevron-down' : 'mdi-chevron-right'" size="x-small" variant="text"
                       class="mr-1" @click.stop="toggle(row.id)" />
                <span v-else class="d-inline-block mr-1" style="width: 28px" />
                <v-icon :icon="row.depth ? 'mdi-file-tree-outline' : propertyIcon(row)" size="18" :color="row.depth ? undefined : 'primary'" class="mr-2" />
                <span :class="{ 'font-weight-semibold': !row.depth }">{{ row.name }}</span>
                <v-chip v-for="pid in row.property_ids" :key="pid" size="x-small" label variant="tonal" color="primary" class="ml-2" prepend-icon="mdi-home">
                  {{ propertyName(pid) }}
                </v-chip>
                <v-chip v-for="un in row.unit_names" :key="un" size="x-small" label variant="tonal" color="secondary" class="ml-2" prepend-icon="mdi-door">
                  {{ un }}
                </v-chip>
              </div>
            </td>
            <td class="d-none d-md-table-cell text-no-wrap text-medium-emphasis">{{ period(row) }}</td>
            <td class="d-none d-sm-table-cell">
              <v-chip size="x-small" :color="PROJECT_STATUS[row.status].color" variant="tonal" label>{{ PROJECT_STATUS[row.status].label }}</v-chip>
            </td>
            <td class="text-end d-none d-md-table-cell tabular text-medium-emphasis">{{ row.count || '' }}</td>
            <td class="text-end d-none d-lg-table-cell">
              <template v-if="row.budget">
                <div class="money text-body-small">{{ money(row.budget) }}</div>
                <v-progress-linear :model-value="Math.min(100, (row.total / row.budget) * 100)" :color="row.total > row.budget ? 'error' : 'primary'"
                                   bg-color="surface-variant" bg-opacity="1" rounded height="4" />
              </template>
            </td>
            <td class="text-end money" :class="{ 'font-weight-bold': !row.depth, 'text-error': row.budget && row.total > row.budget }">{{ money(row.total) }}</td>
            <td class="d-none d-lg-table-cell">
              <v-progress-linear :model-value="share(row)" color="secondary" bg-color="surface-variant" bg-opacity="1" rounded height="6" />
            </td>
          </tr>
          <tr v-if="!rows.length && loaded">
            <td colspan="7" class="text-center text-medium-emphasis pa-8">No projects match.</td>
          </tr>
        </tbody>
      </v-table>
    </v-card>

    <ProjectDialog v-if="dialog?.type === 'project'" @close="dialog = null" @saved="(p) => $router.push(`/projects/${p.id}`)" />
    <ExpenseDialog v-if="dialog?.type === 'expense'" @close="dialog = null" @saved="load" />
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { api } from '../api.js'
import ExpenseDialog from '../components/ExpenseDialog.vue'
import ProjectDialog from '../components/ProjectDialog.vue'
import { compact, date, money, PROJECT_CATEGORIES, PROJECT_STATUS } from '../format.js'

const projects = ref([])
const properties = ref([])
const loaded = ref(false)
const search = ref('')
const statusFilter = ref(null)
const category = ref(null)
const categoryTotal = (key) => projects.value.filter((p) => !p.parent_id && p.category === key).reduce((s, p) => s + p.total, 0)
const dialog = ref(null)
const open = ref(new Set(JSON.parse(localStorage.getItem('pmis-open-projects') || '[]')))
const statusItems = Object.entries(PROJECT_STATUS).map(([value, s]) => ({ value, title: s.label }))

const roots = computed(() => projects.value.filter((p) => !p.parent_id))
const grandTotal = computed(() => roots.value.filter((p) => !category.value || p.category === category.value).reduce((s, p) => s + p.total, 0))
const childrenOf = computed(() => {
  const m = new Map()
  for (const p of projects.value) {
    if (!m.has(p.parent_id)) m.set(p.parent_id, [])
    m.get(p.parent_id).push(p)
  }
  return m
})
const filtering = computed(() => !!(search.value || statusFilter.value))
const inCategory = (p) => !category.value || p.category === category.value

// When filtering, show matches together with their ancestors so the path stays readable.
const visibleIds = computed(() => {
  if (!filtering.value) return null
  const byId = new Map(projects.value.map((p) => [p.id, p]))
  const q = (search.value || '').toLowerCase()
  const ids = new Set()
  for (const p of projects.value) {
    if (q && !p.name.toLowerCase().includes(q)) continue
    if (statusFilter.value && p.status !== statusFilter.value) continue
    for (let x = p; x && !ids.has(x.id); x = byId.get(x.parent_id)) ids.add(x.id)
  }
  return ids
})

const rows = computed(() => {
  const out = []
  const walk = (list, depth) => {
    const sorted = [...list].sort((a, b) => (depth ? (a.start_date || '').localeCompare(b.start_date || '') : (b.start_date || '').localeCompare(a.start_date || '')))
    for (const p of sorted) {
      if (visibleIds.value && !visibleIds.value.has(p.id)) continue
      if (!inCategory(p)) continue
      out.push({ ...p, depth })
      if (filtering.value || open.value.has(p.id)) walk(childrenOf.value.get(p.id) || [], depth + 1)
    }
  }
  walk(roots.value, 0)
  return out
})

function toggle(id) {
  const s = new Set(open.value)
  s.has(id) ? s.delete(id) : s.add(id)
  open.value = s
  localStorage.setItem('pmis-open-projects', JSON.stringify([...s]))
}
function expandAll() {
  open.value = new Set(projects.value.filter((p) => p.children).map((p) => p.id))
}

const maxRoot = computed(() => Math.max(1, ...roots.value.map((p) => p.total)))
const share = (row) => (row.total / maxRoot.value) * 100
const propertyName = (id) => properties.value.find((p) => p.id === id)?.name || 'House'
const propertyIcon = (row) => (row.property_ids.length ? 'mdi-home-city-outline' : 'mdi-folder-outline')
function period(p) {
  const a = p.first_spent || p.start_date
  const b = p.last_spent || p.end_date
  if (!a) return '—'
  return a.slice(0, 7) === (b || '').slice(0, 7) ? date(a) : `${date(a)} – ${date(b)}`
}

async function load() {
  ;[projects.value, properties.value] = await Promise.all([api.get('/projects'), api.get('/properties')])
  loaded.value = true
}
onMounted(() => {
  load()
  window.addEventListener('pmis:changed', load)
})
onUnmounted(() => window.removeEventListener('pmis:changed', load))
</script>
