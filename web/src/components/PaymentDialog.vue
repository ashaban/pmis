<template>
  <FormDialog :title="payment ? 'Edit payment' : 'Record rent payment'" icon="mdi-cash-plus"
              :subtitle="lease ? `${lease.tenant_name} · ${lease.unit_name}, ${lease.property_name}` : ''"
              :action="payment ? 'Save' : 'Record payment'" :save="save" @close="$emit('close')" @saved="$emit('saved', $event)">
    <v-autocomplete v-if="!fixedLease" v-model="form.lease_id" :items="leaseItems" item-value="id" item-title="label"
                    label="Tenant / unit" prepend-inner-icon="mdi-account-outline" :rules="[req]" @update:model-value="pickLease">
      <template #item="{ props: p, item }">
        <v-list-item v-bind="p" :title="item.tenant_name" :subtitle="`${item.unit_name} · ${item.property_name}`">
          <template #append><StatusChip :lease="item" /></template>
        </v-list-item>
      </template>
    </v-autocomplete>

    <v-alert v-if="lease && !payment" density="compact" variant="tonal" :color="STATUS[lease.status]?.color" class="mb-4">
      Rent {{ money(lease.monthly_rent) }}/month · paid until <b>{{ date(lease.paid_until) }}</b>
      <span v-if="lease.arrears"> · owes <b>{{ money(lease.arrears) }}</b></span>
      <span v-else-if="lease.credit"> · {{ money(lease.credit) }} paid in advance</span>
      <span v-if="lease.partial"> ({{ money(lease.partial) }} already paid toward the next month)</span>
    </v-alert>

    <v-row dense>
      <v-col cols="12" sm="4">
        <v-text-field v-model.number="form.months" type="number" label="Months" min="1" step="1" :rules="[req, positive]" @update:model-value="suggest" />
      </v-col>
      <v-col cols="12" sm="8">
        <v-text-field v-model.number="form.amount" type="number" label="Amount received" suffix="TZS" :rules="[req, nonNegative]" @change="followAmount"
                      :hint="expected !== null && expected !== Number(form.amount) ? `Expected ${money(expected)} — any difference stays on the balance` : ''" persistent-hint />
      </v-col>
      <v-col cols="6">
        <DateField v-model="form.period_start" label="Covers from" :rules="[req]" />
      </v-col>
      <v-col cols="6">
        <DateField v-model="form.period_end" label="Until (next due)" :rules="[req, after]" />
      </v-col>
      <v-col cols="12" sm="6">
        <DateField v-model="form.paid_on" label="Date received" :rules="[req]" />
      </v-col>
      <v-col cols="12" sm="6">
        <v-combobox v-model="form.method" :items="PAYMENT_METHODS" label="Method" />
      </v-col>
      <v-col cols="12">
        <v-text-field v-model="form.reference" label="Reference / transaction ID" />
      </v-col>
      <v-col cols="12">
        <v-textarea v-model="form.notes" label="Notes" />
      </v-col>
    </v-row>
  </FormDialog>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { api } from '../api.js'
import { addMonths, date, money, PAYMENT_METHODS, STATUS, todayIso } from '../format.js'
import FormDialog from './FormDialog.vue'
import { nonNegative, positive, req } from './rules.js'
import StatusChip from './StatusChip.vue'

const props = defineProps({ leaseId: Number, payment: Object })
defineEmits(['close', 'saved'])

const fixedLease = computed(() => !!(props.leaseId || props.payment))
const leases = ref([])
const lease = ref(null)
const form = reactive({
  lease_id: props.payment?.lease_id || props.leaseId || null,
  months: props.payment?.months || 6,
  amount: props.payment?.amount ?? null,
  period_start: props.payment?.period_start || '',
  period_end: props.payment?.period_end || '',
  paid_on: props.payment?.paid_on || todayIso(),
  method: props.payment?.method || null,
  reference: props.payment?.reference || '',
  notes: props.payment?.notes || '',
})

const leaseItems = computed(() => leases.value.map((l) => ({ ...l, label: `${l.tenant_name} — ${l.unit_name}, ${l.property_name}` })))
const expected = ref(null)
const after = (v) => !form.period_start || !v || v > form.period_start || 'Must be after the start'

// The server prices the months at the rates in force and starts them where the money ran out.
async function suggest() {
  if (!lease.value || !form.months || props.payment) return
  const next = await api.get(`/leases/${lease.value.id}/next-payment`, { months: form.months })
  Object.assign(form, { period_start: next.period_start, period_end: next.period_end, amount: next.amount })
  expected.value = next.amount
}

// A different amount than suggested covers a different number of whole months; keep the
// period (which is printed on receipts and payment records) in step with the money.
function followAmount() {
  if (!lease.value || props.payment || !form.period_start || !(form.amount > 0)) return
  const months = Math.floor(form.amount / lease.value.current_rent)
  if (months >= 1) {
    form.months = months
    form.period_end = addMonths(form.period_start, months)
  }
}

function pickLease(id) {
  lease.value = leases.value.find((l) => l.id === id) || null
  suggest()
}

onMounted(async () => {
  if (fixedLease.value) {
    lease.value = await api.get(`/leases/${form.lease_id}`)
    leases.value = [lease.value]
    if (!props.payment) pickLease(lease.value.id)
  } else {
    leases.value = await api.get('/leases', { active: 1 })
    // Pre-select whoever is most overdue — usually the reason this dialog was opened.
    const first = leases.value.slice().sort((a, b) => (a.paid_until || '').localeCompare(b.paid_until || ''))[0]
    if (first && first.status !== 'paid') {
      form.lease_id = first.id
      pickLease(first.id)
    }
  }
})

const save = () => (props.payment ? api.patch(`/payments/${props.payment.id}`, form) : api.post('/payments', form))
</script>
