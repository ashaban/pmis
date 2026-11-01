<template>
  <div :style="{ height: `${height}px` }">
    <Line :data="data" :options="options" />
  </div>
</template>

<script setup>
import { CategoryScale, Chart, Filler, Legend, LinearScale, LineController, LineElement, PointElement, Tooltip } from 'chart.js'
import { computed } from 'vue'
import { Line } from 'vue-chartjs'
import { usePrintPalette } from './usePrintPalette.js'
import { compact, money, monthLabel, todayIso } from '../format.js'

Chart.register(LineController, LineElement, PointElement, CategoryScale, LinearScale, Tooltip, Legend, Filler)

// Running totals of cost and rent from the first month either appears up to today,
// so the point where the lines cross is where the house has paid for itself.
const props = defineProps({
  cost: { type: Array, default: () => [] },     // [{ month, total }]
  rent: { type: Array, default: () => [] },     // [{ month, total }]
  height: { type: Number, default: 280 },
})
const palette = usePrintPalette()

const months = computed(() => {
  const all = [...props.cost, ...props.rent].map((r) => r.month).sort()
  if (!all.length) return []
  const out = []
  let [y, m] = all[0].split('-').map(Number)
  const end = todayIso().slice(0, 7)
  const last = all.at(-1) > end ? all.at(-1) : end
  while (`${y}-${String(m).padStart(2, '0')}` <= last) {
    out.push(`${y}-${String(m).padStart(2, '0')}`)
    m += 1
    if (m > 12) { m = 1; y += 1 }
  }
  return out
})

function running(rows) {
  const by = new Map(rows.map((r) => [r.month, Number(r.total)]))
  let sum = 0
  return months.value.map((m) => (sum += by.get(m) || 0))
}

const data = computed(() => {
  const c = palette.value.colors
  return {
    labels: months.value.map(monthLabel),
    datasets: [
      { label: 'Construction cost', data: running(props.cost), borderColor: c.secondary, backgroundColor: `${c.secondary}22`, fill: true, stepped: true },
      { label: 'Rent collected', data: running(props.rent), borderColor: c.primary, backgroundColor: `${c.primary}33`, fill: true },
    ].map((ds) => ({ ...ds, borderWidth: 2.5, pointRadius: 0, pointHoverRadius: 4, tension: 0.25 })),
  }
})

const options = computed(() => {
  const dark = palette.value.dark
  const tick = dark ? 'rgba(255,255,255,.6)' : 'rgba(15,23,42,.6)'
  return {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { position: 'top', align: 'end', labels: { color: tick, usePointStyle: true, boxWidth: 8 } },
      tooltip: { callbacks: { label: (ctx) => ` ${ctx.dataset.label}: ${money(ctx.parsed.y)}` } },
    },
    scales: {
      x: { grid: { display: false }, ticks: { color: tick, maxTicksLimit: 12 } },
      y: { grid: { color: dark ? 'rgba(255,255,255,.07)' : 'rgba(15,23,42,.06)' }, border: { display: false }, ticks: { color: tick, callback: (v) => compact(v) } },
    },
  }
})
</script>
