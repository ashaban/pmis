<template>
  <v-chip :color="color" :prepend-icon="icon" size="small" variant="tonal" label class="font-weight-medium">
    <template v-if="lease.status === 'overdue'">Owes {{ compact(lease.arrears) }}</template>
    <template v-else-if="lease.status === 'due'">Due {{ relativeDays(lease.days_left) }}</template>
    <template v-else-if="lease.status === 'ended' && lease.arrears">Left owing {{ compact(lease.arrears) }}</template>
    <template v-else>{{ STATUS[lease.status]?.label || 'Paid up' }}</template>
  </v-chip>
</template>

<script setup>
import { computed } from 'vue'
import { compact, relativeDays, STATUS } from '../format.js'

const props = defineProps({ lease: { type: Object, required: true } })
const owingFormer = computed(() => props.lease.status === 'ended' && props.lease.arrears > 0)
const color = computed(() => (owingFormer.value ? 'error' : STATUS[props.lease.status]?.color || 'success'))
const icon = computed(() => (owingFormer.value ? 'mdi-alert-circle' : STATUS[props.lease.status]?.icon))
</script>
