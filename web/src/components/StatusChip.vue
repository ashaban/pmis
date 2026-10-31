<template>
  <v-chip :color="s.color" :prepend-icon="s.icon" size="small" variant="tonal" label class="font-weight-medium">
    <template v-if="lease.status === 'overdue'">{{ lease.months_owed }} mo overdue</template>
    <template v-else-if="lease.status === 'due'">Due {{ relativeDays(lease.days_left) }}</template>
    <template v-else>{{ s.label }}</template>
  </v-chip>
</template>

<script setup>
import { computed } from 'vue'
import { relativeDays, STATUS } from '../format.js'

const props = defineProps({ lease: { type: Object, required: true } })
const s = computed(() => STATUS[props.lease.status] || STATUS.paid)
</script>
