<template>
  <FormDialog :title="cost ? 'Edit running cost' : 'Add running cost'" icon="mdi-wrench-clock" :save="save"
              @close="$emit('close')" @saved="$emit('saved', $event)">
    <v-row dense>
      <v-col cols="12" sm="6">
        <v-select v-model="form.property_id" :items="properties" item-value="id" item-title="name" label="Property" :rules="[req]"
                  @update:model-value="form.unit_id = null" />
      </v-col>
      <v-col cols="12" sm="6">
        <v-select v-model="form.unit_id" :items="unitItems" item-value="id" item-title="name" label="Unit (empty = whole site)" clearable />
      </v-col>
      <v-col cols="12" sm="6">
        <v-combobox v-model="form.category" :items="categories" label="Category" :rules="[req]" />
      </v-col>
      <v-col cols="6" sm="3"><v-text-field v-model="form.spent_on" type="date" label="Date" :rules="[req]" /></v-col>
      <v-col cols="6" sm="3"><v-text-field v-model.number="form.amount" type="number" label="Amount" :rules="[req, nonNegative]" /></v-col>
    </v-row>
    <v-textarea v-model="form.description" label="What was it?" />
    <template v-if="!cost">
      <v-file-input v-model="files" label="Receipt photo / PDF (optional)" accept="image/*,application/pdf" multiple
                    prepend-icon="" prepend-inner-icon="mdi-paperclip" variant="outlined" density="comfortable" />
    </template>
  </FormDialog>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { api, uploadFile } from '../api.js'
import { RUNNING_CATEGORIES, todayIso } from '../format.js'
import FormDialog from './FormDialog.vue'
import { nonNegative, req } from './rules.js'

const props = defineProps({ cost: Object, propertyId: Number, unitId: Number })
defineEmits(['close', 'saved'])
const properties = ref([])
const units = ref([])
const used = ref([])
const files = ref([])
const form = reactive({
  property_id: props.cost?.property_id || props.propertyId || null,
  unit_id: props.cost?.unit_id || props.unitId || null,
  category: props.cost?.category || null,
  spent_on: props.cost?.spent_on || todayIso(),
  amount: props.cost?.amount ?? null,
  description: props.cost?.description || '',
})
const unitItems = computed(() => units.value.filter((u) => u.property_id === form.property_id))
const categories = computed(() => [...new Set([...used.value, ...RUNNING_CATEGORIES])])

onMounted(async () => {
  ;[properties.value, units.value, used.value] = await Promise.all([
    api.get('/properties'), api.get('/properties/units/all'), api.get('/running-costs/categories'),
  ])
  if (!form.property_id && properties.value.length === 1) form.property_id = properties.value[0].id
})

async function save() {
  if (props.cost) return api.patch(`/running-costs/${props.cost.id}`, form)
  const row = await api.post('/running-costs', form)
  for (const f of files.value || []) await uploadFile('running_cost', row.id, f)
  return row
}
</script>
