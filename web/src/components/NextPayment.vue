<template>
  <!-- Banner on the tenant page -->
  <v-alert v-if="n && !compact" :color="n.color" variant="tonal" :icon="n.days < 0 ? 'mdi-alert-circle-outline' : 'mdi-calendar-clock'" class="mb-4">
    <div class="d-flex flex-wrap align-center ga-3">
      <div class="flex-grow-1">
        <div class="text-title-medium font-weight-semibold">
          Next payment {{ n.days < 0 ? 'was due' : 'due' }} {{ date(n.date) }} · {{ n.when }}
        </div>
        <div class="text-body-medium">
          {{ money(n.amount) }} for the month from {{ date(n.date) }}<template v-if="lease.arrears">; {{ money(lease.arrears) }} owed in total</template>
        </div>
      </div>
      <slot />
    </div>
  </v-alert>
  <!-- One line on an apartment card -->
  <div v-else-if="n" class="d-flex justify-space-between align-center text-body-small">
    <span class="text-medium-emphasis">Next payment</span>
    <span>
      <span class="font-weight-semibold">{{ date(n.date) }}</span>
      <v-chip :color="n.color" size="x-small" variant="tonal" class="ml-1">{{ n.when }}</v-chip>
    </span>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { date, money, nextDue } from '../format.js'

const props = defineProps({ lease: { type: Object, default: null }, compact: Boolean })
const n = computed(() => nextDue(props.lease))
</script>
