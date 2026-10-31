<template>
  <FormDialog :title="expense ? 'Edit expense' : 'Add project expense'" icon="mdi-receipt-text-plus-outline"
              :action="expense ? 'Save' : 'Add expense'" :save="save" @close="$emit('close')" @saved="$emit('saved', $event)">
    <template v-if="!expense" #extra>
      <v-checkbox v-model="another" label="Add another" density="compact" hide-details color="primary" />
    </template>
    <ProjectTreePicker v-model="form.project_id" label="Project / sub-project" :rules="[req]" />
    <v-row dense>
      <v-col cols="12" sm="8">
        <v-text-field ref="itemField" v-model="form.item_name" label="Item" placeholder="e.g. Saruji, Nondo 12mm, Labour charge" :rules="[req]" />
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
    </v-row>
  </FormDialog>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { api, toast } from '../api.js'
import { money, todayIso } from '../format.js'
import FormDialog from './FormDialog.vue'
import ProjectTreePicker from './ProjectTreePicker.vue'
import { nonNegative, positive, req } from './rules.js'

const props = defineProps({ expense: Object, projectId: Number })
const emit = defineEmits(['close', 'saved'])

const another = ref(false)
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
