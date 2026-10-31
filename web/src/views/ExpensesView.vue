<template>
  <div>
    <div class="d-flex align-center flex-wrap ga-3 mb-6">
      <div>
        <div class="text-headline-small font-weight-bold">Expenditure report</div>
        <div class="text-body-medium text-medium-emphasis">{{ rows.length }} items · {{ money(total) }}</div>
      </div>
      <v-spacer />
      <v-btn variant="tonal" prepend-icon="mdi-printer-outline" class="no-print" @click="print">Print</v-btn>
      <v-btn variant="tonal" prepend-icon="mdi-download" class="no-print" @click="exportCsv">Export</v-btn>
      <v-btn v-edit color="primary" variant="flat" prepend-icon="mdi-receipt-text-plus-outline" class="no-print" @click="adding = true">Add expense</v-btn>
    </div>

    <v-card class="mb-4 no-print">
      <v-card-text>
        <v-row dense>
          <v-col cols="12" md="5">
            <ProjectTreePicker v-model="filters.project_id" label="Project (includes sub-projects)" hide-details clearable />
          </v-col>
          <v-col cols="6" md="2"><v-text-field v-model="filters.from" type="date" label="From" hide-details /></v-col>
          <v-col cols="6" md="2"><v-text-field v-model="filters.to" type="date" label="To" hide-details /></v-col>
          <v-col cols="12" md="3"><v-text-field v-model="filters.q" label="Item or description" prepend-inner-icon="mdi-magnify" clearable hide-details /></v-col>
          <v-col cols="12">
            <v-chip-group v-model="filters.category" color="primary">
              <v-chip v-for="(c, key) in PROJECT_CATEGORIES" :key="key" :value="key" :prepend-icon="c.icon" variant="outlined" filter size="small">{{ c.label }}</v-chip>
            </v-chip-group>
          </v-col>
        </v-row>
      </v-card-text>
    </v-card>

    <v-row>
      <v-col v-if="groups.length > 1" cols="12" lg="4">
        <v-card>
          <v-card-item><v-card-title class="text-title-large">By {{ filters.project_id ? 'sub-project' : 'project' }}</v-card-title></v-card-item>
          <v-list density="comfortable" class="py-0">
            <v-list-item v-for="g in groups" :key="g.name" :title="g.name" :subtitle="`${g.count} items`">
              <v-progress-linear :model-value="(g.total / total) * 100" color="secondary" bg-color="surface-variant" bg-opacity="1" rounded height="5" class="mt-1" />
              <template #append><span class="money font-weight-semibold ml-4">{{ money(g.total) }}</span></template>
            </v-list-item>
          </v-list>
        </v-card>
      </v-col>
      <v-col cols="12" :lg="groups.length > 1 ? 8 : 12">
        <v-card>
          <ExpensesTable :items="rows" :root-path="rootPath" @changed="load" />
        </v-card>
      </v-col>
    </v-row>

    <ExpenseDialog v-if="adding" :project-id="filters.project_id || undefined" @close="adding = false" @saved="load" />
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api } from '../api.js'
import ExpenseDialog from '../components/ExpenseDialog.vue'
import ExpensesTable from '../components/ExpensesTable.vue'
import ProjectTreePicker from '../components/ProjectTreePicker.vue'
import { downloadCsv, money, PROJECT_CATEGORIES, todayIso } from '../format.js'

const route = useRoute()
const router = useRouter()
const rows = ref([])
const loading = ref(false)
const adding = ref(false)
const filters = reactive({
  project_id: route.query.project_id ? Number(route.query.project_id) : null,
  from: route.query.from || '',
  to: route.query.to || '',
  q: route.query.q || '',
  category: route.query.category || null,
})
const total = computed(() => rows.value.reduce((s, e) => s + e.amount, 0))

// Path of the selected project, so rows and groups can be shown relative to it.
const rootPath = ref('')
const groups = computed(() => {
  const depth = rootPath.value ? rootPath.value.split(' › ').length : 0
  const m = new Map()
  for (const e of rows.value) {
    const parts = e.project_path.split(' › ')
    const name = parts[depth] || '(directly on this project)'
    const g = m.get(name) || { name, total: 0, count: 0 }
    g.total += e.amount
    g.count += 1
    m.set(name, g)
  }
  return [...m.values()].sort((a, b) => b.total - a.total)
})

let timer
async function load() {
  loading.value = true
  rows.value = await api.get('/expenses', filters)
  if (filters.project_id) {
    const d = await api.get(`/projects/${filters.project_id}`)
    rootPath.value = [...d.ancestors.map((a) => a.name), d.project.name].join(' › ')
  } else rootPath.value = ''
  loading.value = false
}
watch(filters, () => {
  clearTimeout(timer)
  timer = setTimeout(() => {
    router.replace({ query: Object.fromEntries(Object.entries(filters).filter(([, v]) => v)) })
    load()
  }, 250)
})

function exportCsv() {
  downloadCsv(`expenditure-${todayIso()}.csv`, [
    { title: 'Date', key: 'spent_on' },
    { title: 'Project', key: 'project_path' },
    { title: 'Item', key: 'item_name' },
    { title: 'Description', key: 'description' },
    { title: 'Quantity', key: 'quantity' },
    { title: 'Unit price', key: 'unit_price' },
    { title: 'Total', key: 'amount' },
  ], rows.value)
}
const print = () => window.print()

onMounted(() => {
  if (route.query.add) adding.value = true
  load()
  window.addEventListener('pmis:changed', load)
})
onUnmounted(() => window.removeEventListener('pmis:changed', load))
</script>
