<template>
  <FormDialog :title="expense ? 'Edit expense' : 'Add project expense'" icon="mdi-receipt-text-plus-outline"
              :action="expense ? 'Save' : 'Add expense'" :save="save" @close="$emit('close')" @saved="$emit('saved', $event)">
    <template v-if="!expense" #extra>
      <v-checkbox v-model="another" label="Add another" density="compact" hide-details color="primary" />
    </template>
    <ProjectTreePicker v-model="form.project_id" label="Project / sub-project" :rules="[req]" />
    <v-row dense>
      <v-col cols="12" sm="8">
        <v-combobox ref="itemField" v-model="form.item_name" :items="items" item-title="item_name" item-value="item_name" :return-object="false"
                    label="Item" placeholder="e.g. Saruji, Nondo 12mm, Ufundi" :rules="[req]" @update:search="searchItems" @update:model-value="pickItem">
          <template #item="{ props: p, item }">
            <v-list-item v-bind="p" :subtitle="`${item.times}× · last ${money(item.last_price)} on ${date(item.last_date)}`" />
          </template>
        </v-combobox>
      </v-col>
      <v-col cols="12" sm="4">
        <v-text-field v-model="form.spent_on" type="date" label="Date" :rules="[req]" />
      </v-col>
      <v-col cols="5" sm="4">
        <v-text-field v-model.number="form.quantity" type="number" label="Quantity" step="any" :rules="[req, positive]" />
      </v-col>
      <v-col cols="7" sm="4">
        <v-text-field v-model.number="form.unit_price" type="number" label="Unit price" :rules="[req, nonNegative]" />
      </v-col>
      <v-col cols="12" sm="4">
        <v-text-field :model-value="money(total)" label="Total" readonly variant="solo-filled" flat />
      </v-col>
      <v-col cols="12">
        <v-textarea v-model="form.description" label="Description / notes" />
      </v-col>
      <v-col v-if="!expense" cols="12">
        <v-file-input v-model="files" label="Receipt photo / PDF (optional)" accept="image/*,application/pdf" multiple
                      prepend-icon="" prepend-inner-icon="mdi-paperclip" variant="outlined" density="comfortable" hide-details />
      </v-col>
      <v-col v-else cols="12">
        <div class="text-label-large text-medium-emphasis mb-2">Receipts</div>
        <AttachmentsList entity="expense" :entity-id="expense.id" label="Attach receipt" hide-empty />
      </v-col>
    </v-row>
  </FormDialog>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { api, toast, uploadFile } from '../api.js'
import { date, money, todayIso } from '../format.js'
import AttachmentsList from './AttachmentsList.vue'
import FormDialog from './FormDialog.vue'
import ProjectTreePicker from './ProjectTreePicker.vue'
import { nonNegative, positive, req } from './rules.js'

const props = defineProps({ expense: Object, projectId: Number })
const emit = defineEmits(['close', 'saved'])

const another = ref(false)
const files = ref([])
const items = ref([])

// Suggest items bought before; picking one fills in the last price paid.
let timer
function searchItems(q) {
  clearTimeout(timer)
  timer = setTimeout(async () => (items.value = await api.get('/expenses/items', { q: q || '', limit: 15 })), 200)
}
function pickItem(name) {
  const hit = items.value.find((i) => i.item_name === name)
  if (hit && !props.expense && !form.unit_price) form.unit_price = hit.last_price
}
searchItems('')
const itemField = ref()
const form = reactive({
  project_id: props.expense?.project_id || props.projectId || null,
  item_name: props.expense?.item_name || '',
  quantity: props.expense?.quantity ?? 1,
  unit_price: props.expense?.unit_price ?? null,
  spent_on: props.expense?.spent_on || todayIso(),
  description: props.expense?.description || '',
})
const total = computed(() => (Number(form.quantity) || 0) * (Number(form.unit_price) || 0))

async function save() {
  if (props.expense) return api.patch(`/expenses/${props.expense.id}`, form)
  const row = await api.post('/expenses', form)
  for (const f of files.value || []) await uploadFile('expense', row.id, f)
  files.value = []
  if (another.value) {
    // Keep project and date for the next line of the same receipt; abort the close.
    toast(`Added ${form.item_name} · ${money(total.value)}`)
    emit('saved', row)
    Object.assign(form, { item_name: '', quantity: 1, unit_price: null, description: '' })
    itemField.value?.focus()
    throw Object.assign(new Error(''), { keepOpen: true })
  }
  return row
}
</script>
