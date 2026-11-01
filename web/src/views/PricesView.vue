<template>
  <div>
    <div class="mb-6">
      <div class="text-headline-small font-weight-bold">Material prices</div>
      <div class="text-body-medium text-medium-emphasis">What you paid per unit over time, from every expense recorded. Combine spellings of the same thing (e.g. Saruji + Cement).</div>
    </div>

    <v-card class="mb-4">
      <v-card-text>
        <v-autocomplete v-model="picked" :items="items" item-title="item_name" item-value="item_name" label="Items" multiple chips closable-chips
                        hide-details @update:search="search">
          <template #item="{ props: p, item }">
            <v-list-item v-bind="p" :subtitle="`${item.times} purchases · last ${money(item.last_price)} (${date(item.last_date)})`" />
          </template>
        </v-autocomplete>
        <div class="d-flex flex-wrap ga-2 mt-3">
          <span class="text-body-small text-medium-emphasis align-self-center">Most bought:</span>
          <v-chip v-for="i in top" :key="i.item_name" size="small" variant="outlined" @click="toggle(i.item_name)">{{ i.item_name }}</v-chip>
        </div>
      </v-card-text>
    </v-card>

    <template v-if="rows.length">
      <v-row class="mb-2">
        <v-col cols="6" md="3"><StatCard label="First price" :value="money(first.unit_price)" :sub="date(first.spent_on)" icon="mdi-history" /></v-col>
        <v-col cols="6" md="3"><StatCard label="Latest price" :value="money(last.unit_price)" :sub="date(last.spent_on)" icon="mdi-tag-outline" color="secondary" /></v-col>
        <v-col cols="6" md="3">
          <StatCard label="Change" :value="`${change >= 0 ? '+' : ''}${change.toFixed(0)}%`" icon="mdi-trending-up" :color="change > 0 ? 'error' : 'success'"
                    :sub="perYear !== null ? `≈ ${perYear.toFixed(1)}% a year` : ''" />
        </v-col>
        <v-col cols="6" md="3"><StatCard label="Bought" :value="num(totalQty)" :sub="`${rows.length} purchases · ${money(totalSpent)}`" icon="mdi-cart-outline" color="info" /></v-col>
      </v-row>
      <v-card class="mb-4">
        <v-card-item><v-card-title class="text-title-large">Unit price over time</v-card-title></v-card-item>
        <v-card-text>
          <div style="height: 320px"><Scatter :data="chartData" :options="chartOptions" /></div>
        </v-card-text>
      </v-card>
      <v-card>
        <v-data-table :headers="headers" :items="rows" :items-per-page="25" :sort-by="[{ key: 'spent_on', order: 'desc' }]">
          <template #item.spent_on="{ value }">{{ date(value) }}</template>
          <template #item.project_path="{ item }"><router-link :to="`/projects/${item.project_id}`" class="text-decoration-none">{{ item.project_path }}</router-link></template>
          <template #item.quantity="{ value }"><span class="tabular">{{ num(value) }}</span></template>
          <template #item.unit_price="{ value }"><span class="money font-weight-semibold">{{ money(value) }}</span></template>
        </v-data-table>
      </v-card>
    </template>
    <v-empty-state v-else-if="picked.length" icon="mdi-chart-line" title="No priced purchases for these items" />
  </div>
</template>

<script setup>
import { Chart, Legend, LinearScale, PointElement, LineElement, Tooltip, ScatterController } from 'chart.js'
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Scatter } from 'vue-chartjs'
import { api } from '../api.js'
import StatCard from '../components/StatCard.vue'
import { usePrintPalette } from '../components/usePrintPalette.js'
import { compact, date, money, num, PROPERTY_COLORS } from '../format.js'

Chart.register(ScatterController, PointElement, LineElement, LinearScale, Tooltip, Legend)

const route = useRoute()
const router = useRouter()
const palette = usePrintPalette()
const items = ref([])
const top = ref([])
const picked = ref(route.query.items ? String(route.query.items).split('|') : [])
const rows = ref([])

const first = computed(() => rows.value[0])
const last = computed(() => rows.value.at(-1))
const change = computed(() => ((last.value.unit_price - first.value.unit_price) / first.value.unit_price) * 100)
const years = computed(() => (new Date(last.value.spent_on) - new Date(first.value.spent_on)) / (365.25 * 86400000))
const perYear = computed(() => (years.value >= 1 ? (Math.pow(last.value.unit_price / first.value.unit_price, 1 / years.value) - 1) * 100 : null))
const totalQty = computed(() => rows.value.reduce((s, r) => s + r.quantity, 0))
const totalSpent = computed(() => rows.value.reduce((s, r) => s + r.quantity * r.unit_price, 0))
const headers = [
  { title: 'Date', key: 'spent_on' },
  { title: 'Item', key: 'item_name' },
  { title: 'Project', key: 'project_path' },
  { title: 'Qty', key: 'quantity', align: 'end' },
  { title: 'Unit price', key: 'unit_price', align: 'end' },
]

const chartData = computed(() => {
  const names = [...new Set(rows.value.map((r) => r.item_name.toLowerCase()))]
  return {
    datasets: names.map((n, i) => ({
      label: rows.value.find((r) => r.item_name.toLowerCase() === n).item_name,
      data: rows.value.filter((r) => r.item_name.toLowerCase() === n).map((r) => ({ x: Date.parse(r.spent_on), y: r.unit_price, r })),
      backgroundColor: PROPERTY_COLORS[i % PROPERTY_COLORS.length],
      borderColor: PROPERTY_COLORS[i % PROPERTY_COLORS.length],
      showLine: true,
      borderWidth: 1.5,
      pointRadius: 4,
    })),
  }
})
const chartOptions = computed(() => {
  const tick = palette.value.dark ? 'rgba(255,255,255,.6)' : 'rgba(15,23,42,.6)'
  const grid = palette.value.dark ? 'rgba(255,255,255,.07)' : 'rgba(15,23,42,.06)'
  return {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { labels: { color: tick, usePointStyle: true } },
      tooltip: { callbacks: { label: (ctx) => ` ${ctx.raw.r.item_name}: ${money(ctx.raw.y)} · ${date(ctx.raw.r.spent_on)} · ${ctx.raw.r.project_path}` } },
    },
    scales: {
      // One tick on 1 January of each year in range.
      x: {
        type: 'linear',
        grid: { display: false },
        ticks: { color: tick, callback: (v) => new Date(v).getUTCFullYear() },
        afterBuildTicks: (axis) => {
          const ticks = []
          for (let y = new Date(axis.min).getUTCFullYear() + 1; Date.UTC(y, 0, 1) <= axis.max; y++) ticks.push({ value: Date.UTC(y, 0, 1) })
          axis.ticks = ticks
        },
      },
      y: { grid: { color: grid }, border: { display: false }, ticks: { color: tick, callback: (v) => compact(v) } },
    },
  }
})

let timer
function search(q) {
  clearTimeout(timer)
  timer = setTimeout(async () => (items.value = mergePicked(await api.get('/expenses/items', { q: q || '', limit: 30 }))), 200)
}
// Keep chosen items in the list so their chips keep a label while searching for others.
const mergePicked = (list) => [...list, ...picked.value.filter((p) => !list.some((i) => i.item_name === p)).map((p) => ({ item_name: p, times: 0 }))]
function toggle(name) {
  picked.value = picked.value.includes(name) ? picked.value.filter((p) => p !== name) : [...picked.value, name]
}

watch(picked, async (v) => {
  router.replace({ query: v.length ? { items: v.join('|') } : {} })
  rows.value = v.length ? await api.get('/expenses/prices', { items: v.join('|') }) : []
}, { immediate: true })

onMounted(async () => {
  top.value = await api.get('/expenses/items', { limit: 12 })
  items.value = mergePicked(top.value)
})
</script>
