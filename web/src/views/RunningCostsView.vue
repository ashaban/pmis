<template>
  <div>
    <div class="d-flex align-center flex-wrap ga-3 mb-6">
      <div>
        <div class="text-headline-small font-weight-bold">Running costs</div>
        <div class="text-body-medium text-medium-emphasis">Repairs, LUKU, water, land rent… after a house is built · {{ money(total) }}</div>
      </div>
      <v-spacer />
      <v-btn variant="tonal" prepend-icon="mdi-download" @click="exportCsv">Export</v-btn>
      <v-btn v-edit color="primary" variant="flat" prepend-icon="mdi-plus" @click="adding = true">Add running cost</v-btn>
    </div>
    <v-card>
      <v-card-text class="pb-0">
        <v-row dense>
          <v-col cols="12" sm="6" md="3"><v-select v-model="filters.property_id" :items="properties" item-value="id" item-title="name" label="Property" clearable hide-details /></v-col>
          <v-col cols="12" sm="6" md="3"><v-select v-model="filters.category" :items="categories" label="Category" clearable hide-details /></v-col>
          <v-col cols="6" md="3"><v-text-field v-model="filters.from" type="date" label="From" hide-details /></v-col>
          <v-col cols="6" md="3"><v-text-field v-model="filters.to" type="date" label="To" hide-details /></v-col>
        </v-row>
      </v-card-text>
      <RunningCostsTable :items="rows" show-property @changed="load" />
    </v-card>
    <RunningCostDialog v-if="adding" :property-id="filters.property_id || undefined" @close="adding = false" @saved="load" />
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { api } from '../api.js'
import RunningCostDialog from '../components/RunningCostDialog.vue'
import RunningCostsTable from '../components/RunningCostsTable.vue'
import { downloadCsv, money, RUNNING_CATEGORIES, todayIso } from '../format.js'

const rows = ref([])
const properties = ref([])
const used = ref([])
const adding = ref(false)
const filters = reactive({ property_id: null, category: null, from: '', to: '' })
const total = computed(() => rows.value.reduce((s, x) => s + x.amount, 0))
const categories = computed(() => [...new Set([...used.value, ...RUNNING_CATEGORIES])])

async function load() {
  rows.value = await api.get('/running-costs', filters)
}
watch(filters, load)
function exportCsv() {
  downloadCsv(`running-costs-${todayIso()}.csv`, [
    { title: 'Date', key: 'spent_on' }, { title: 'Property', key: 'property_name' }, { title: 'Unit', key: 'unit_name' },
    { title: 'Category', key: 'category' }, { title: 'Description', key: 'description' }, { title: 'Amount', key: 'amount' },
  ], rows.value)
}
onMounted(async () => {
  ;[properties.value, used.value] = await Promise.all([api.get('/properties'), api.get('/running-costs/categories')])
  load()
  window.addEventListener('pmis:changed', load)
})
onUnmounted(() => window.removeEventListener('pmis:changed', load))
</script>
