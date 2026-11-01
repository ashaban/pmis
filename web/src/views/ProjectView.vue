<template>
  <div v-if="d">
    <v-breadcrumbs :items="crumbs" class="px-0 pt-0 pb-2" density="compact">
      <template #divider><v-icon icon="mdi-chevron-right" size="16" /></template>
    </v-breadcrumbs>
    <div class="d-flex align-center flex-wrap ga-3 mb-6">
      <span class="tile text-secondary"><v-icon icon="mdi-hammer-wrench" /></span>
      <div class="min-w-0">
        <div class="text-headline-small font-weight-bold">{{ p.name }}</div>
        <div class="text-body-medium text-medium-emphasis d-flex flex-wrap align-center ga-2">
          <v-chip size="x-small" :color="PROJECT_STATUS[p.status].color" variant="tonal" label>{{ PROJECT_STATUS[p.status].label }}</v-chip>
          <span v-if="p.start_date">{{ date(p.start_date) }}<template v-if="p.end_date && p.end_date !== p.start_date"> – {{ date(p.end_date) }}</template></span>
          <router-link v-for="pr in d.properties" :key="pr.id" :to="`/properties/${pr.id}`" class="text-decoration-none">
            <v-chip size="x-small" color="primary" variant="tonal" label prepend-icon="mdi-home-city">{{ pr.name }}</v-chip>
          </router-link>
        </div>
      </div>
      <v-spacer />
      <v-menu>
        <template #activator="{ props: mp }"><v-btn v-bind="mp" variant="tonal" icon="mdi-dots-horizontal" /></template>
        <v-list density="compact">
          <v-list-item prepend-icon="mdi-pencil-outline" title="Edit project" @click="dialog = { type: 'project', project: p }" />
          <v-list-item prepend-icon="mdi-file-chart-outline" title="Expenditure report" :to="`/expenses?project_id=${p.id}`" />
          <v-list-item prepend-icon="mdi-delete-outline" title="Delete" :disabled="!!(p.children || p.direct_count)" @click="remove" />
        </v-list>
      </v-menu>
      <v-btn v-edit variant="tonal" prepend-icon="mdi-file-tree-outline" @click="dialog = { type: 'project', parentId: p.id }">Sub-project</v-btn>
      <v-btn v-edit color="primary" variant="flat" prepend-icon="mdi-receipt-text-plus-outline" @click="dialog = { type: 'expense' }">Add expense</v-btn>
    </div>

    <v-row class="mb-2">
      <v-col cols="6" md="3">
        <StatCard label="Total spent" :value="money(p.total)" icon="mdi-cash-minus" color="secondary" :sub="`${p.count} items${p.children ? ' incl. sub-projects' : ''}`" />
      </v-col>
      <v-col cols="6" md="3">
        <StatCard v-if="p.budget" label="Budget" :value="money(p.budget)" icon="mdi-target"
                  :color="p.total > p.budget ? 'error' : 'primary'"
                  :sub="p.total > p.budget ? `Over by ${money(p.total - p.budget)}` : `${money(p.budget - p.total)} left`" />
        <StatCard v-else label="Spent directly here" :value="money(p.direct_total)" icon="mdi-receipt-text-outline" :sub="`${p.direct_count} items`" />
      </v-col>
      <v-col cols="6" md="3">
        <StatCard label="Fundi" :value="p.technician_name || '—'" icon="mdi-account-hard-hat-outline" color="info"
                  :sub="p.technician_fee ? `Agreed fee ${money(p.technician_fee)}` : ''" />
      </v-col>
      <v-col cols="6" md="3">
        <StatCard label="Spending period" :value="p.first_spent ? monthSpan : '—'" icon="mdi-calendar-range" color="success"
                  :sub="p.last_spent ? `Last expense ${date(p.last_spent)}` : 'No expenses yet'" />
      </v-col>
    </v-row>

    <v-alert v-if="p.description" variant="tonal" color="info" icon="mdi-information-outline" class="mb-4" style="white-space: pre-line">{{ p.description }}</v-alert>

    <v-row>
      <v-col v-if="d.children.length" cols="12" lg="5">
        <v-card class="h-100">
          <v-card-item>
            <v-card-title class="text-title-large">Sub-projects</v-card-title>
            <v-card-subtitle>Share of {{ money(p.total) }}</v-card-subtitle>
          </v-card-item>
          <v-list density="comfortable" class="py-0">
            <v-list-item v-if="p.direct_count" :title="`Directly on ${p.name}`" :subtitle="directItems" @click="includeSub = false">
              <v-progress-linear :model-value="p.total ? (p.direct_total / p.total) * 100 : 0" color="secondary" bg-color="surface-variant" bg-opacity="1" rounded height="5" class="mt-1" />
              <template #append><span class="money font-weight-semibold ml-4">{{ money(p.direct_total) }}</span></template>
            </v-list-item>
            <v-list-item v-for="c in sortedChildren" :key="c.id" :to="`/projects/${c.id}`">
              <v-list-item-title class="font-weight-medium d-flex align-center">
                {{ c.name }}
                <v-icon v-if="c.children" icon="mdi-file-tree-outline" size="14" class="ml-1 text-medium-emphasis" />
              </v-list-item-title>
              <v-progress-linear :model-value="p.total ? (c.total / p.total) * 100 : 0" color="secondary" bg-color="surface-variant" bg-opacity="1" rounded height="5" class="mt-1" />
              <template #append><span class="money font-weight-semibold ml-4">{{ money(c.total) }}</span></template>
            </v-list-item>
          </v-list>
        </v-card>
      </v-col>
      <v-col cols="12" :lg="d.children.length ? 7 : 12">
        <v-card class="h-100">
          <v-card-item>
            <v-card-title class="text-title-large">Spending by month</v-card-title>
          </v-card-item>
          <v-card-text>
            <CashflowChart v-if="d.by_month.length" :months="chartMonths" :series="[{ label: 'Spent', color: 'secondary', rows: d.by_month }]" :height="260" />
            <v-empty-state v-else icon="mdi-chart-bar" title="No expenses yet" />
          </v-card-text>
        </v-card>
      </v-col>
    </v-row>

    <v-card class="mt-4">
      <v-card-item>
        <v-card-title class="text-title-large">Expenses</v-card-title>
        <template #append>
          <div class="d-flex ga-3 align-center">
            <v-switch v-if="p.children" v-model="includeSub" label="Include sub-projects" color="primary" density="compact" hide-details />
            <v-text-field v-model="search" placeholder="Search" prepend-inner-icon="mdi-magnify" density="compact" hide-details clearable min-width="200" />
          </div>
        </template>
      </v-card-item>
      <ExpensesTable :items="expenses" :search="search" :show-project="includeSub && !!p.children" :root-path="rootPath" @changed="load" />
    </v-card>

    <ProjectDialog v-if="dialog?.type === 'project'" :project="dialog.project" :parent-id="dialog.parentId" @close="dialog = null"
                   @saved="(x) => (dialog?.parentId ? $router.push(`/projects/${x.id}`) : load())" />
    <ExpenseDialog v-if="dialog?.type === 'expense'" :project-id="p.id" @close="dialog = null" @saved="load" />
  </div>
  <div v-else class="d-flex justify-center pa-16"><v-progress-circular indeterminate color="primary" /></div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api, confirm, toast } from '../api.js'
import CashflowChart from '../components/CashflowChart.vue'
import ExpenseDialog from '../components/ExpenseDialog.vue'
import ExpensesTable from '../components/ExpensesTable.vue'
import ProjectDialog from '../components/ProjectDialog.vue'
import StatCard from '../components/StatCard.vue'
import { addMonths, date, money, PROJECT_STATUS } from '../format.js'

const route = useRoute()
const router = useRouter()
const d = ref(null)
const expenses = ref([])
const includeSub = ref(true)
const search = ref('')
const dialog = ref(null)

const p = computed(() => d.value.project)
const rootPath = computed(() => [...d.value.ancestors.map((a) => a.name), p.value.name].join(' › '))
const crumbs = computed(() => [
  { title: 'Projects', to: '/projects' },
  ...d.value.ancestors.map((a) => ({ title: a.name, to: `/projects/${a.id}` })),
  { title: p.value.name, disabled: true },
])
const sortedChildren = computed(() => [...d.value.children].sort((a, b) => b.total - a.total))
// Expenses recorded on this project itself rather than a sub-project, e.g. "LC250 Prado".
const directItems = computed(() => {
  const names = expenses.value.filter((e) => e.project_id === p.value.id).map((e) => e.item_name)
  return names.length ? `${names.slice(0, 3).join(', ')}${names.length > 3 ? ` +${names.length - 3} more` : ''} · not in a sub-project` : `${p.value.direct_count} items not in a sub-project`
})
const monthSpan = computed(() => {
  const a = p.value.first_spent.slice(0, 7)
  const b = p.value.last_spent.slice(0, 7)
  const [ya, ma] = a.split('-').map(Number)
  const [yb, mb] = b.split('-').map(Number)
  const n = (yb - ya) * 12 + (mb - ma) + 1
  return n >= 24 ? `${(n / 12).toFixed(1)} years` : `${n} month${n > 1 ? 's' : ''}`
})
// Chart the project's own span, at least 6 months wide.
const chartMonths = computed(() => {
  const ms = d.value.by_month.map((r) => r.month)
  let start = ms[0]
  const end = ms.at(-1)
  const out = []
  while (start <= end) {
    out.push(start)
    start = addMonths(`${start}-01`, 1).slice(0, 7)
  }
  while (out.length < 6) out.unshift(addMonths(`${out[0]}-01`, -1).slice(0, 7))
  return out
})

async function loadExpenses() {
  expenses.value = await api.get('/expenses', { project_id: route.params.id, sub: includeSub.value ? 1 : 0 })
}
async function load() {
  d.value = await api.get(`/projects/${route.params.id}`)
  await loadExpenses()
}
async function remove() {
  if (!(await confirm(`Delete "${p.value.name}"?`))) return
  await api.del(`/projects/${p.value.id}`)
  toast('Project deleted')
  router.push(p.value.parent_id ? `/projects/${p.value.parent_id}` : '/projects')
}

watch(includeSub, loadExpenses)
watch(() => route.params.id, (id) => id && load())
onMounted(() => {
  load()
  window.addEventListener('pmis:changed', load)
})
onUnmounted(() => window.removeEventListener('pmis:changed', load))
</script>
