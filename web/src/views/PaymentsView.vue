<template>
  <div>
    <div class="d-flex align-center flex-wrap ga-3 mb-6">
      <div>
        <div class="text-headline-small font-weight-bold">Rent payments</div>
        <div class="text-body-medium text-medium-emphasis">{{ rows.length }} payments · {{ money(total) }}</div>
      </div>
      <v-spacer />
      <v-btn variant="tonal" prepend-icon="mdi-download" @click="exportCsv">Export</v-btn>
      <v-btn v-edit color="primary" variant="flat" prepend-icon="mdi-cash-plus" @click="adding = true">Record rent</v-btn>
    </div>

    <v-card>
      <v-card-text class="pb-0">
        <v-row dense>
          <v-col cols="12" sm="6" md="3">
            <v-select v-model="filters.property_id" :items="properties" item-value="id" item-title="name" label="House" clearable hide-details />
          </v-col>
          <v-col cols="6" md="2"><v-text-field v-model="filters.from" type="date" label="From" hide-details /></v-col>
          <v-col cols="6" md="2"><v-text-field v-model="filters.to" type="date" label="To" hide-details /></v-col>
          <v-col cols="12" md="5">
            <v-text-field v-model="search" label="Search tenant, unit, reference…" prepend-inner-icon="mdi-magnify" clearable hide-details />
          </v-col>
        </v-row>
        <div class="d-flex ga-2 flex-wrap mt-3">
          <v-chip v-for="r in ranges" :key="r.label" size="small" variant="outlined" @click="setRange(r)">{{ r.label }}</v-chip>
        </div>
      </v-card-text>
      <PaymentsTable :items="rows" :search="search" show-property @changed="load" />
    </v-card>

    <PaymentDialog v-if="adding" @close="adding = false" @saved="load" />
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { api } from '../api.js'
import PaymentDialog from '../components/PaymentDialog.vue'
import PaymentsTable from '../components/PaymentsTable.vue'
import { downloadCsv, money, todayIso } from '../format.js'

const rows = ref([])
const properties = ref([])
const search = ref('')
const adding = ref(false)
const filters = reactive({ property_id: null, from: '', to: '' })
const total = computed(() => rows.value.reduce((s, p) => s + p.amount, 0))

const year = todayIso().slice(0, 4)
const ranges = [
  { label: 'This month', from: `${todayIso().slice(0, 7)}-01`, to: '' },
  { label: `This year (${year})`, from: `${year}-01-01`, to: '' },
  { label: `Last year (${year - 1})`, from: `${year - 1}-01-01`, to: `${year - 1}-12-31` },
  { label: 'All time', from: '', to: '' },
]
const setRange = (r) => Object.assign(filters, { from: r.from, to: r.to })

async function load() {
  rows.value = await api.get('/payments', filters)
}
watch(filters, load)

function exportCsv() {
  downloadCsv(`rent-payments-${todayIso()}.csv`, [
    { title: 'Date received', key: 'paid_on' },
    { title: 'Tenant', key: 'tenant_name' },
    { title: 'House', key: 'property_name' },
    { title: 'Unit', key: 'unit_name' },
    { title: 'Period start', key: 'period_start' },
    { title: 'Period end', key: 'period_end' },
    { title: 'Months', key: 'months' },
    { title: 'Amount', key: 'amount' },
    { title: 'Method', key: 'method' },
    { title: 'Reference', key: 'reference' },
    { title: 'Notes', key: 'notes' },
  ], rows.value)
}

onMounted(async () => {
  if (new URLSearchParams(location.search).get('record')) adding.value = true
  properties.value = await api.get('/properties')
  load()
  window.addEventListener('pmis:changed', load)
})
onUnmounted(() => window.removeEventListener('pmis:changed', load))
</script>
