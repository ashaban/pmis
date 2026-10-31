<template>
  <FormDialog :title="project ? 'Edit project' : parentId ? 'Add sub-project' : 'Add project'" icon="mdi-hammer-wrench" width="640"
              :save="save" @close="$emit('close')" @saved="$emit('saved', $event)">
    <v-text-field v-model="form.name" label="Name" :rules="[req]" />
    <ProjectTreePicker v-model="form.parent_id" label="Part of (leave empty for a top-level project)" :exclude="project?.id" clearable />
    <v-row dense>
      <v-col cols="12" sm="6"><v-select v-model="form.status" :items="statuses" label="Status" /></v-col>
      <v-col cols="12" sm="6">
        <v-select v-model="form.category" :items="categories" label="Category" :disabled="!!form.parent_id"
                  :hint="form.parent_id ? 'Sub-projects take their category from the parent' : ''" persistent-hint />
      </v-col>
      <v-col cols="6" sm="4"><v-text-field v-model="form.start_date" type="date" label="Start" /></v-col>
      <v-col cols="6" sm="4"><v-text-field v-model="form.end_date" type="date" label="End" /></v-col>
      <v-col cols="12" sm="4"><v-text-field v-model.number="form.budget" type="number" label="Budget" suffix="TZS" /></v-col>
      <v-col cols="12" sm="4">
        <v-autocomplete v-model="form.technician_id" :items="technicians" item-value="id" item-title="full_name" label="Fundi" clearable />
      </v-col>
      <v-col cols="12" sm="4"><v-text-field v-model.number="form.technician_fee" type="number" label="Agreed fundi fee" suffix="TZS" /></v-col>
    </v-row>
    <v-textarea v-model="form.description" label="Description" />
  </FormDialog>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { api } from '../api.js'
import { PROJECT_CATEGORIES, PROJECT_STATUS } from '../format.js'
import FormDialog from './FormDialog.vue'
import ProjectTreePicker from './ProjectTreePicker.vue'
import { req } from './rules.js'

const props = defineProps({ project: Object, parentId: Number })
defineEmits(['close', 'saved'])
const statuses = Object.entries(PROJECT_STATUS).map(([value, s]) => ({ value, title: s.label }))
const technicians = ref([])
const categories = Object.entries(PROJECT_CATEGORIES).map(([value, c]) => ({ value, title: c.label }))
const keys = ['name', 'parent_id', 'status', 'category', 'start_date', 'end_date', 'budget', 'technician_id', 'technician_fee', 'description']
const form = reactive(Object.fromEntries(keys.map((k) => [k, props.project?.[k] ?? null])))
if (!props.project) Object.assign(form, { parent_id: props.parentId || null, status: 'active', category: 'construction' })

onMounted(async () => (technicians.value = await api.get('/technicians')))
const save = () => (props.project ? api.patch(`/projects/${props.project.id}`, form) : api.post('/projects', form))
</script>
