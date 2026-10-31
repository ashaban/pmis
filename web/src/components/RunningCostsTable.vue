<template>
  <v-data-table :headers="headers" :items="items" :items-per-page="25" :sort-by="[{ key: 'spent_on', order: 'desc' }]">
    <template #item.spent_on="{ value }"><span class="text-no-wrap">{{ date(value) }}</span></template>
    <template #item.where="{ item }">
      {{ item.unit_name || 'Whole site' }}<span v-if="showProperty" class="text-medium-emphasis"> · {{ item.property_name }}</span>
    </template>
    <template #item.category="{ item }">
      <div class="font-weight-medium">{{ item.category }}</div>
      <div v-if="item.description" class="text-body-small text-medium-emphasis">{{ item.description }}</div>
    </template>
    <template #item.amount="{ value }"><span class="money font-weight-semibold">{{ money(value) }}</span></template>
    <template #item.actions="{ item }">
      <div class="d-flex justify-end">
        <v-btn icon="mdi-paperclip" size="small" variant="text" :color="item.attachments ? 'primary' : undefined" @click="files = item" />
        <v-btn v-edit icon="mdi-pencil-outline" size="small" variant="text" @click="editing = item" />
        <v-btn v-edit icon="mdi-delete-outline" size="small" variant="text" @click="remove(item)" />
      </div>
    </template>
    <template #tfoot>
      <tr v-if="items.length" class="font-weight-bold">
        <td :colspan="headers.length - 2" class="text-end">Total</td>
        <td class="text-end money">{{ money(total) }}</td>
        <td />
      </tr>
    </template>
  </v-data-table>
  <RunningCostDialog v-if="editing" :cost="editing" @close="editing = null" @saved="$emit('changed')" />
  <v-dialog v-if="files" :model-value="true" max-width="560" @update:model-value="files = null; $emit('changed')">
    <v-card :title="`Files · ${files.category}`">
      <v-card-text><AttachmentsList entity="running_cost" :entity-id="files.id" /></v-card-text>
    </v-card>
  </v-dialog>
</template>

<script setup>
import { computed, ref } from 'vue'
import { api, confirm, toast } from '../api.js'
import { date, money } from '../format.js'
import AttachmentsList from './AttachmentsList.vue'
import RunningCostDialog from './RunningCostDialog.vue'

const props = defineProps({ items: { type: Array, default: () => [] }, showProperty: Boolean })
const emit = defineEmits(['changed'])
const editing = ref(null)
const files = ref(null)
const headers = [
  { title: 'Date', key: 'spent_on' },
  { title: 'Where', key: 'where', sortable: false },
  { title: 'Category', key: 'category' },
  { title: 'Amount', key: 'amount', align: 'end' },
  { title: '', key: 'actions', sortable: false, align: 'end' },
]
const total = computed(() => props.items.reduce((s, x) => s + x.amount, 0))

async function remove(x) {
  if (!(await confirm('Delete this running cost?', `${x.category} · ${money(x.amount)} on ${date(x.spent_on)}`))) return
  await api.del(`/running-costs/${x.id}`)
  toast('Deleted')
  emit('changed')
}
</script>
