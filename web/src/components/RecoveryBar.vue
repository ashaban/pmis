<template>
  <div>
    <div class="d-flex justify-space-between text-body-small mb-1">
      <span class="text-medium-emphasis">{{ compactMode ? 'Recovered' : 'Investment recovered' }}</span>
      <span class="font-weight-semibold tabular">{{ pct === null ? '—' : `${pct.toFixed(1)}%` }}</span>
    </div>
    <v-progress-linear :model-value="pct || 0" :color="color" bg-color="surface-variant" bg-opacity="1" height="10" rounded />
    <div v-if="!compactMode" class="d-flex justify-space-between text-body-small mt-2 tabular">
      <span><span class="text-medium-emphasis">Rent</span> {{ money(f.collected) }}</span>
      <span><span class="text-medium-emphasis">Cost</span> {{ money(f.cost) }}</span>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { money } from '../format.js'

const props = defineProps({ f: { type: Object, required: true }, compactMode: Boolean })
const pct = computed(() => props.f.recovered_pct)
const color = computed(() => (pct.value === null ? 'grey' : pct.value >= 100 ? 'success' : pct.value >= 50 ? 'primary' : 'secondary'))
</script>
