<template>
  <FormDialog title="Move out" :subtitle="`${lease.tenant_name} · ${lease.unit_name}`" icon="mdi-logout" action="End tenancy"
              :save="save" @close="$emit('close')" @saved="$emit('saved', $event)">
    <v-text-field v-model="end" type="date" label="Moved out on" :rules="[req]" />
    <v-alert v-if="lease.status === 'overdue'" type="warning" variant="tonal" density="compact" class="mb-4">
      Rent is paid only until {{ date(lease.paid_until) }} ({{ money(lease.arrears) }} outstanding). Record any final payment before ending.
    </v-alert>
    <v-textarea v-model="notes" label="Notes (deposit returned, condition, reason…)" />
  </FormDialog>
</template>

<script setup>
import { ref } from 'vue'
import { api } from '../api.js'
import { date, money, todayIso } from '../format.js'
import FormDialog from './FormDialog.vue'
import { req } from './rules.js'

const props = defineProps({ lease: { type: Object, required: true } })
defineEmits(['close', 'saved'])
const end = ref(props.lease.paid_until && props.lease.paid_until < todayIso() ? props.lease.paid_until : todayIso())
const notes = ref(props.lease.notes || '')
const save = () => api.patch(`/leases/${props.lease.id}`, { end_date: end.value, notes: notes.value })
</script>
