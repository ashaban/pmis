<template>
  <div :style="{ height: `${height}px` }">
    <Bar :data="data" :options="options" />
  </div>
</template>

<script setup>
import { BarElement, CategoryScale, Chart, Legend, LinearScale, LineElement, PointElement, Tooltip, LineController, BarController, Filler } from 'chart.js'
import { computed } from 'vue'
import { Bar } from 'vue-chartjs'
import { usePrintPalette } from './usePrintPalette.js'
import { compact, money, monthLabel } from '../format.js'

Chart.register(BarElement, BarController, LineElement, LineController, PointElement, CategoryScale, LinearScale, Tooltip, Legend, Filler)

// series: [{ label, color, rows: [{ month: 'YYYY-MM', total }], type?: 'bar' | 'line' }]
const props = defineProps({
  months: { type: Array, required: true },
  series: { type: Array, required: true },
  height: { type: Number, default: 280 },
  stacked: Boolean,
})

const palette = usePrintPalette()
// Series colours may be theme names ('primary') or literal hex values.
const resolve = (c) => palette.value.colors[c] || c

const data = computed(() => ({
  labels: props.months.map(monthLabel),
  datasets: props.series.map((s) => {
    const byMonth = new Map(s.rows.map((r) => [r.month, Number(r.total)]))
    const color = resolve(s.color)
    return {
      type: s.type || 'bar',
      label: s.label,
      data: props.months.map((m) => byMonth.get(m) || 0),
      backgroundColor: s.type === 'line' ? 'transparent' : color,
      borderColor: color,
      borderWidth: s.type === 'line' ? 2.5 : 0,
      borderRadius: 6,
      maxBarThickness: 28,
      tension: 0.35,
      pointRadius: 0,
      pointHoverRadius: 4,
      order: s.type === 'line' ? 0 : 1,
    }
  }),
}))

const options = computed(() => {
  const dark = palette.value.dark
  const grid = dark ? 'rgba(255,255,255,.07)' : 'rgba(15,23,42,.06)'
  const tick = dark ? 'rgba(255,255,255,.6)' : 'rgba(15,23,42,.6)'
  return {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { position: 'top', align: 'end', labels: { color: tick, usePointStyle: true, pointStyle: 'rectRounded', boxWidth: 10, font: { family: 'Inter Variable' } } },
      tooltip: { callbacks: { label: (ctx) => ` ${ctx.dataset.label}: ${money(ctx.parsed.y)}` } },
    },
    scales: {
      x: { stacked: props.stacked, grid: { display: false }, ticks: { color: tick, font: { family: 'Inter Variable' } } },
      y: { stacked: props.stacked, grid: { color: grid }, border: { display: false }, ticks: { color: tick, callback: (v) => compact(v), font: { family: 'Inter Variable' } } },
    },
  }
})
</script>
