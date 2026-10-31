<template>
  <FormDialog :title="technician ? 'Edit fundi' : 'Add fundi'" icon="mdi-account-hard-hat-outline" :save="save" @close="$emit('close')" @saved="$emit('saved', $event)">
    <v-text-field v-model="form.full_name" label="Full name" :rules="[req]" />
    <v-text-field v-model="form.phone" label="Phone" prepend-inner-icon="mdi-phone-outline" />
    <v-autocomplete v-model="form.category_ids" :items="categories" item-value="id" item-title="name" label="Skills" multiple chips closable-chips />
    <v-textarea v-model="form.notes" label="Notes" />
  </FormDialog>
</template>

<script setup>
import { reactive } from 'vue'
import { api } from '../api.js'
import FormDialog from './FormDialog.vue'
import { req } from './rules.js'

const props = defineProps({ technician: Object, categories: { type: Array, default: () => [] } })
defineEmits(['close', 'saved'])
const form = reactive({
  full_name: props.technician?.full_name || '',
  phone: props.technician?.phone || '',
  notes: props.technician?.notes || '',
  category_ids: props.technician?.category_ids || [],
})
const save = () => (props.technician ? api.patch(`/technicians/${props.technician.id}`, form) : api.post('/technicians', form))
</script>
