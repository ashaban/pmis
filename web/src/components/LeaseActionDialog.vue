<template>
  <FormDialog :title="titles[mode]" :subtitle="`${lease.tenant_name} · ${lease.unit_name}`" :icon="icons[mode]" :save="save"
              @close="$emit('close')" @saved="$emit('saved', $event)">
    <template v-if="mode === 'rent'">
      <v-alert density="compact" variant="tonal" class="mb-4">Current rent {{ money(lease.monthly_rent) }}/month. Months before the date keep their old rate.</v-alert>
      <v-row dense>
        <v-col cols="12" sm="6"><v-text-field v-model="form.effective_from" type="date" label="New rent from" :rules="[req]" /></v-col>
        <v-col cols="12" sm="6"><v-text-field v-model.number="form.monthly_rent" type="number" label="New monthly rent" suffix="TZS" :rules="[req, positive]" /></v-col>
      </v-row>
      <v-textarea v-model="form.notes" label="Note (e.g. agreed at renewal)" />
    </template>

    <template v-else-if="mode === 'adjustment'">
      <v-btn-toggle v-model="direction" mandatory divided variant="outlined" rounded="lg" class="mb-4" color="primary">
        <v-btn value="waive" prepend-icon="mdi-minus-circle-outline">Forgive / discount</v-btn>
        <v-btn value="charge" prepend-icon="mdi-plus-circle-outline">Extra charge</v-btn>
      </v-btn-toggle>
      <v-row dense>
        <v-col cols="12" sm="6"><v-text-field v-model="form.adjusted_on" type="date" label="Date" :rules="[req]" /></v-col>
        <v-col cols="12" sm="6"><v-text-field v-model.number="form.amount" type="number" label="Amount" suffix="TZS" :rules="[req, positive]" /></v-col>
      </v-row>
      <v-text-field v-model="form.reason" :label="direction === 'waive' ? 'Reason (e.g. agreed discount, repairs paid by tenant)' : 'Reason (e.g. damage, LUKU owed)'" :rules="[req]" />
    </template>

    <template v-else>
      <v-alert density="compact" variant="tonal" class="mb-4">
        Agreed deposit {{ money(lease.deposit) }} · currently held <b>{{ money(lease.deposit_held) }}</b>
      </v-alert>
      <v-btn-toggle v-model="form.kind" mandatory divided variant="outlined" rounded="lg" class="mb-4" color="primary">
        <v-btn value="received">Received</v-btn>
        <v-btn value="refunded">Refunded</v-btn>
        <v-btn value="deducted">Kept for damage</v-btn>
      </v-btn-toggle>
      <v-row dense>
        <v-col cols="12" sm="6"><v-text-field v-model="form.happened_on" type="date" label="Date" :rules="[req]" /></v-col>
        <v-col cols="12" sm="6"><v-text-field v-model.number="form.amount" type="number" label="Amount" suffix="TZS" :rules="[req, positive]" /></v-col>
      </v-row>
      <v-textarea v-model="form.notes" label="Notes" />
    </template>
  </FormDialog>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { api } from '../api.js'
import { money, todayIso } from '../format.js'
import FormDialog from './FormDialog.vue'
import { positive, req } from './rules.js'

// Rent change, balance adjustment or deposit movement for one lease.
const props = defineProps({ lease: { type: Object, required: true }, mode: { type: String, required: true } })
defineEmits(['close', 'saved'])
const titles = { rent: 'Change rent', adjustment: 'Adjust balance', deposit: 'Deposit' }
const icons = { rent: 'mdi-trending-up', adjustment: 'mdi-scale-balance', deposit: 'mdi-safe' }
const direction = ref('waive')
const form = reactive({
  effective_from: props.lease.paid_until > todayIso() ? props.lease.paid_until : todayIso(),
  monthly_rent: props.lease.monthly_rent,
  adjusted_on: todayIso(),
  happened_on: todayIso(),
  kind: Number(props.lease.deposit_held) > 0 ? 'refunded' : 'received',
  amount: props.mode === 'deposit' && !(Number(props.lease.deposit_held) > 0) ? Number(props.lease.deposit) || null : null,
  reason: '',
  notes: '',
})

function save() {
  const id = props.lease.id
  if (props.mode === 'rent') return api.post(`/leases/${id}/rent`, { effective_from: form.effective_from, monthly_rent: form.monthly_rent, notes: form.notes })
  if (props.mode === 'adjustment') {
    return api.post(`/leases/${id}/adjustments`, {
      adjusted_on: form.adjusted_on,
      amount: direction.value === 'waive' ? -Math.abs(form.amount) : Math.abs(form.amount),
      reason: form.reason,
    })
  }
  return api.post(`/leases/${id}/deposits`, { happened_on: form.happened_on, kind: form.kind, amount: form.amount, notes: form.notes })
}
</script>
