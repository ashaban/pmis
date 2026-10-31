<template>
  <div v-if="r">
    <div class="d-flex align-center flex-wrap ga-3 mb-6">
      <div>
        <div class="text-headline-small font-weight-bold">Annual report {{ r.year }}</div>
        <div class="text-body-medium text-medium-emphasis">
          Rent, running costs and net income per house<span v-if="r.partial_year"> · year to date ({{ date(r.as_of) }})</span>
        </div>
      </div>
      <v-spacer />
      <v-select v-model="year" :items="yearItems" label="Year" density="compact" hide-details max-width="140" class="no-print" />
      <v-btn variant="tonal" prepend-icon="mdi-download" class="no-print" @click="exportCsv">Export</v-btn>
      <v-btn color="primary" variant="flat" prepend-icon="mdi-printer" class="no-print" @click="print">Print / PDF</v-btn>
    </div>

    <v-row class="mb-2">
      <v-col cols="6" md="3"><StatCard label="Rent collected" :value="money(t.collected)" icon="mdi-cash-check" color="success" :sub="`of ${money(t.rent_due)} due`" /></v-col>
      <v-col cols="6" md="3"><StatCard label="Running costs" :value="money(t.running)" icon="mdi-wrench-clock" color="secondary" /></v-col>
      <v-col cols="6" md="3"><StatCard label="Net rental income" :value="money(t.net)" icon="mdi-scale-balance" :color="t.net >= 0 ? 'primary' : 'error'" /></v-col>
      <v-col cols="6" md="3">
        <StatCard label="Owed at year end" :value="money(t.owed_at_year_end)" icon="mdi-alert-circle-outline" :color="t.owed_at_year_end ? 'error' : 'success'"
                  :sub="t.lost_rent ? `≈ ${money(t.lost_rent)} lost to empty units` : 'No empty months'" />
      </v-col>
    </v-row>

    <v-card class="mb-4">
      <v-card-item><v-card-title class="text-title-large">Rent received by month</v-card-title></v-card-item>
      <v-card-text><CashflowChart :months="months" :series="[{ label: 'Rent received', color: 'primary', rows: r.monthly_rent }]" :height="220" /></v-card-text>
    </v-card>

    <v-card v-for="p in r.properties" :key="p.id" class="mb-4 avoid-break">
      <v-card-item>
        <template #prepend><span class="tile sm mr-2" :style="{ color: p.color }"><v-icon :icon="LAYOUTS[p.layout]?.icon" size="18" /></span></template>
        <v-card-title class="text-title-large">{{ p.name }}</v-card-title>
        <v-card-subtitle>{{ [layoutLabel(p), p.location].filter(Boolean).join(' · ') }}</v-card-subtitle>
        <template #append>
          <div class="text-right">
            <div class="text-label-medium text-medium-emphasis">Net income</div>
            <div class="text-title-large font-weight-bold money">{{ money(p.net) }}</div>
          </div>
        </template>
      </v-card-item>
      <v-table density="comfortable">
        <thead>
          <tr>
            <th>Unit</th><th>Tenant(s)</th><th class="text-end">Rent due</th><th class="text-end">Collected</th>
            <th class="text-end">Running costs</th><th class="text-end">Owed at year end</th><th class="text-end">Empty days</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="u in p.units" :key="u.id">
            <td class="font-weight-medium">{{ u.name }}</td>
            <td>{{ u.tenants.join(', ') || '—' }}</td>
            <td class="text-end money">{{ money(u.rent_due) }}</td>
            <td class="text-end money">{{ money(u.collected) }}</td>
            <td class="text-end money">{{ u.running ? money(u.running) : '—' }}</td>
            <td class="text-end money" :class="{ 'text-error': u.owed_at_year_end }">{{ u.owed_at_year_end ? money(u.owed_at_year_end) : '—' }}</td>
            <td class="text-end">{{ u.vacant_days || '—' }}</td>
          </tr>
          <tr class="font-weight-bold">
            <td colspan="2">Total{{ p.running - sumUnits(p, 'running') > 0.5 ? ' (incl. site-wide costs)' : '' }}</td>
            <td class="text-end money">{{ money(p.rent_due) }}</td>
            <td class="text-end money">{{ money(p.collected) }}</td>
            <td class="text-end money">{{ money(p.running) }}</td>
            <td class="text-end money">{{ money(p.owed_at_year_end) }}</td>
            <td class="text-end">{{ p.vacant_days || '—' }}</td>
          </tr>
        </tbody>
      </v-table>
      <v-card-text v-if="Object.keys(p.running_by_category).length || p.construction" class="d-flex flex-wrap ga-2">
        <v-chip v-for="(v, k) in p.running_by_category" :key="k" size="small" variant="tonal" label>{{ k }}: {{ money(v) }}</v-chip>
        <v-chip v-if="p.construction" size="small" variant="tonal" color="secondary" label prepend-icon="mdi-hammer-wrench">Construction this year: {{ money(p.construction) }}</v-chip>
      </v-card-text>
    </v-card>

    <v-card class="avoid-break">
      <v-card-item><v-card-title class="text-title-large">All project spending in {{ r.year }}</v-card-title></v-card-item>
      <v-table density="comfortable">
        <tbody>
          <tr v-for="c in r.project_spend" :key="c.category">
            <td><v-icon :icon="PROJECT_CATEGORIES[c.category]?.icon" size="18" class="mr-2" />{{ PROJECT_CATEGORIES[c.category]?.label || c.category }}</td>
            <td class="text-end text-medium-emphasis">{{ c.items }} items</td>
            <td class="text-end money font-weight-semibold">{{ money(c.total) }}</td>
          </tr>
          <tr v-if="!r.project_spend.length"><td class="text-medium-emphasis">No project spending this year.</td></tr>
        </tbody>
      </v-table>
    </v-card>
  </div>
  <div v-else class="d-flex justify-center pa-16"><v-progress-circular indeterminate color="primary" /></div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api } from '../api.js'
import CashflowChart from '../components/CashflowChart.vue'
import StatCard from '../components/StatCard.vue'
import { date, downloadCsv, layoutLabel, LAYOUTS, money, PROJECT_CATEGORIES, todayIso } from '../format.js'

const route = useRoute()
const router = useRouter()
const year = ref(Number(route.query.year) || Number(todayIso().slice(0, 4)))
const r = ref(null)
const t = computed(() => r.value.totals)
const yearItems = computed(() => [...new Set([year.value, ...(r.value?.years || [])])].sort((a, b) => b - a))
const months = computed(() => Array.from({ length: 12 }, (_, i) => `${year.value}-${String(i + 1).padStart(2, '0')}`))
const sumUnits = (p, key) => p.units.reduce((s, u) => s + u[key], 0)
const print = () => window.print()

function exportCsv() {
  const rows = r.value.properties.flatMap((p) => p.units.map((u) => ({ property: p.name, ...u, tenants: u.tenants.join('; ') })))
  downloadCsv(`annual-report-${year.value}.csv`, [
    { title: 'Property', key: 'property' }, { title: 'Unit', key: 'name' }, { title: 'Tenants', key: 'tenants' },
    { title: 'Rent due', key: 'rent_due' }, { title: 'Collected', key: 'collected' }, { title: 'Unit running costs', key: 'running' },
    { title: 'Owed at year end', key: 'owed_at_year_end' }, { title: 'Empty days', key: 'vacant_days' },
    { title: 'Lost rent (est.)', value: (x) => Math.round(x.lost_rent) },
  ], rows)
}

watch(year, async (y) => {
  router.replace({ query: { year: y } })
  r.value = null
  r.value = await api.get('/reports/annual', { year: y })
}, { immediate: true })
</script>

<style scoped>
@media print { .avoid-break { break-inside: avoid; } }
</style>
