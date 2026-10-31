<template>
  <v-table density="compact" class="statement">
    <thead>
      <tr>
        <th>Date</th>
        <th>Details</th>
        <th class="text-end">Rent due / charge</th>
        <th class="text-end">Paid / forgiven</th>
        <th class="text-end">Balance</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="(r, i) in shown" :key="i" :class="`kind-${r.kind}`">
        <td class="text-no-wrap">{{ date(r.date) }}</td>
        <td>
          <template v-if="r.kind === 'rent'">Rent {{ monthName(r.date) }}</template>
          <template v-else-if="r.kind === 'payment'"><v-icon icon="mdi-cash" size="14" class="mr-1" />Payment<span v-if="r.description !== 'Payment'" class="text-medium-emphasis"> · {{ r.description }}</span></template>
          <template v-else>{{ r.description }}</template>
        </td>
        <td class="text-end money">{{ r.debit ? money(r.debit) : '' }}</td>
        <td class="text-end money">{{ r.credit ? money(r.credit) : '' }}</td>
        <td class="text-end money font-weight-semibold" :class="r.balance > 0.5 ? 'text-error' : r.balance < -0.5 ? 'text-success' : ''">
          {{ balanceText(r.balance) }}
        </td>
      </tr>
    </tbody>
  </v-table>
</template>

<script setup>
import { computed } from 'vue'
import { date, money } from '../format.js'

// Running account of a lease. Positive balance = tenant owes; negative = paid ahead.
const props = defineProps({ rows: { type: Array, required: true }, newestFirst: { type: Boolean, default: true } })
const shown = computed(() => (props.newestFirst ? [...props.rows].reverse() : props.rows))
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const monthName = (iso) => `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`
const balanceText = (b) => (b > 0.5 ? money(b) : b < -0.5 ? `${money(-b)} ahead` : '0')
</script>

<style scoped>
.statement .kind-payment td { background: color-mix(in srgb, rgb(var(--v-theme-success)) 6%, transparent); }
.statement .kind-adjustment td { background: color-mix(in srgb, rgb(var(--v-theme-info)) 6%, transparent); }
</style>
