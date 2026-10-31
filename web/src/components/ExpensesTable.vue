<template>
  <v-data-table :headers="headers" :items="items" :items-per-page="50" :search="search" :sort-by="[{ key: 'spent_on', order: 'desc' }]">
    <template #item.spent_on="{ value }"><span class="text-no-wrap">{{ date(value) }}</span></template>
    <template #item.project_path="{ item }">
      <router-link :to="`/projects/${item.project_id}`" class="text-decoration-none d-inline-block text-truncate path" :title="item.project_path">{{ shortPath(item.project_path) }}</router-link>
    </template>
    <template #item.item_name="{ item }">
      <div class="font-weight-medium">{{ item.item_name }}</div>
      <div v-if="item.description" class="text-body-small text-medium-emphasis desc">{{ item.description }}</div>
    </template>
    <template #item.quantity="{ value }"><span class="tabular">{{ num(value) }}</span></template>
    <template #item.unit_price="{ value }"><span class="money">{{ money(value) }}</span></template>
    <template #item.amount="{ value }"><span class="money font-weight-semibold">{{ money(value) }}</span></template>
    <template #item.actions="{ item }">
      <div class="d-flex justify-end no-print">
        <v-btn v-if="item.attachments" icon="mdi-paperclip" size="small" variant="text" color="primary" title="Receipts" @click="editing = item" />
        <v-btn v-edit icon="mdi-pencil-outline" size="small" variant="text" @click="editing = item" />
        <v-btn v-edit icon="mdi-delete-outline" size="small" variant="text" @click="remove(item)" />
      </div>
    </template>
    <template #tfoot>
      <tr v-if="items.length" class="font-weight-bold">
        <td :colspan="headers.length - 2" class="text-end">Total ({{ items.length }} items)</td>
        <td class="text-end money">{{ money(total) }}</td>
        <td />
      </tr>
    </template>
  </v-data-table>
  <ExpenseDialog v-if="editing" :expense="editing" @close="editing = null" @saved="$emit('changed')" />
</template>

<script setup>
import { computed, ref } from 'vue'
import { api, confirm, toast } from '../api.js'
import { date, money, num } from '../format.js'
import ExpenseDialog from './ExpenseDialog.vue'

const props = defineProps({ items: { type: Array, default: () => [] }, showProject: { type: Boolean, default: true }, search: String, rootPath: String })
const emit = defineEmits(['changed'])
const editing = ref(null)

const headers = computed(() => [
  { title: 'Date', key: 'spent_on' },
  ...(props.showProject ? [{ title: 'Project', key: 'project_path' }] : []),
  { title: 'Item', key: 'item_name' },
  { title: 'Qty', key: 'quantity', align: 'end' },
  { title: 'Unit price', key: 'unit_price', align: 'end' },
  { title: 'Total', key: 'amount', align: 'end' },
  { title: '', key: 'actions', sortable: false, align: 'end' },
])
const total = computed(() => props.items.reduce((s, e) => s + e.amount, 0))

// Inside a project, drop the part of the path that is the project itself.
function shortPath(path) {
  if (props.rootPath && path.startsWith(props.rootPath)) return path.slice(props.rootPath.length).replace(/^ › /, '') || '(this project)'
  return path
}

async function remove(e) {
  if (!(await confirm('Delete this expense?', `${e.item_name} · ${money(e.amount)} on ${date(e.spent_on)}`))) return
  await api.del(`/expenses/${e.id}`)
  toast('Expense deleted')
  emit('changed')
}
</script>

<style scoped>
.desc { white-space: pre-line; max-width: 420px; }
.path { max-width: 240px; vertical-align: middle; }
</style>
