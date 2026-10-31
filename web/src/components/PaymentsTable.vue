<template>
  <v-data-table :headers="headers" :items="items" :items-per-page="25" :sort-by="[{ key: 'paid_on', order: 'desc' }]" :search="search">
    <template #item.paid_on="{ value }">{{ date(value) }}</template>
    <template #item.tenant_name="{ item }">
      <router-link :to="`/tenants/${item.tenant_id}`" class="text-decoration-none font-weight-medium">{{ item.tenant_name }}</router-link>
    </template>
    <template #item.unit_name="{ item }">
      <span class="d-inline-flex align-center ga-2 text-no-wrap">
        <span v-if="showProperty" class="dot" :style="{ background: item.property_color || 'rgb(var(--v-theme-primary))' }" />
        {{ item.unit_name }}<span v-if="showProperty" class="text-medium-emphasis">· {{ item.property_name }}</span>
      </span>
    </template>
    <template #item.period="{ item }">
      <span class="text-no-wrap">{{ date(item.period_start) }} → {{ date(item.period_end) }}</span>
    </template>
    <template #item.months="{ value }">{{ value ? num(value) : '—' }}</template>
    <template #item.amount="{ value }"><span class="money font-weight-semibold">{{ money(value) }}</span></template>
    <template #item.method="{ item }">
      <span v-if="item.method">{{ item.method }}</span><span v-if="item.reference" class="text-medium-emphasis"> · {{ item.reference }}</span>
    </template>
    <template #item.actions="{ item }">
      <div class="d-flex justify-end">
        <v-btn icon="mdi-printer-outline" size="small" variant="text" title="Receipt" :to="`/payments/${item.id}/receipt`" />
        <v-btn v-edit icon="mdi-pencil-outline" size="small" variant="text" title="Edit" @click="editing = item" />
        <v-btn v-edit icon="mdi-delete-outline" size="small" variant="text" title="Delete" @click="remove(item)" />
      </div>
    </template>
    <template #tfoot>
      <tr v-if="items.length" class="font-weight-bold">
        <td :colspan="totalCol" class="text-end">Total</td>
        <td class="text-end money">{{ money(total) }}</td>
        <td :colspan="headers.length - totalCol - 1" />
      </tr>
    </template>
  </v-data-table>
  <PaymentDialog v-if="editing" :payment="editing" @close="editing = null" @saved="$emit('changed')" />
</template>

<script setup>
import { computed, ref } from 'vue'
import { api, confirm, toast } from '../api.js'
import { date, money, num } from '../format.js'
import PaymentDialog from './PaymentDialog.vue'

const props = defineProps({ items: { type: Array, default: () => [] }, showProperty: Boolean, showTenant: { type: Boolean, default: true }, search: String })
const emit = defineEmits(['changed'])
const editing = ref(null)

const headers = computed(() => [
  { title: 'Received', key: 'paid_on' },
  ...(props.showTenant ? [{ title: 'Tenant', key: 'tenant_name' }] : []),
  { title: 'Unit', key: 'unit_name' },
  { title: 'Period covered', key: 'period', sortable: false },
  { title: 'Months', key: 'months', align: 'end' },
  { title: 'Amount', key: 'amount', align: 'end' },
  { title: 'Method', key: 'method' },
  { title: '', key: 'actions', sortable: false, align: 'end' },
])
const totalCol = computed(() => headers.value.findIndex((h) => h.key === 'amount'))
const total = computed(() => props.items.reduce((s, p) => s + p.amount, 0))

async function remove(p) {
  if (!(await confirm('Delete this payment?', `${money(p.amount)} from ${p.tenant_name} on ${date(p.paid_on)}. The tenant's paid-until date will move back.`))) return
  await api.del(`/payments/${p.id}`)
  toast('Payment deleted')
  emit('changed')
}
</script>

<style scoped>
.dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; }
</style>
