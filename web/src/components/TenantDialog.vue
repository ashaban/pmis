<template>
  <FormDialog :title="tenant ? 'Edit tenant' : 'Add tenant'" icon="mdi-account-outline" :save="save" @close="$emit('close')" @saved="$emit('saved', $event)">
    <v-text-field v-model="form.full_name" label="Full name" :rules="[req]" />
    <v-row dense>
      <v-col cols="12" sm="6"><v-text-field v-model="form.phone" label="Phone" prepend-inner-icon="mdi-phone-outline" /></v-col>
      <v-col cols="12" sm="6"><v-text-field v-model="form.email" label="Email" prepend-inner-icon="mdi-email-outline" /></v-col>
      <v-col cols="12" sm="6"><v-text-field v-model="form.id_number" label="NIDA / ID number" /></v-col>
      <v-col cols="12" sm="6"><v-text-field v-model="form.emergency_contact" label="Emergency contact" /></v-col>
    </v-row>
    <v-textarea v-model="form.notes" label="Notes" />
  </FormDialog>
</template>

<script setup>
import { reactive } from 'vue'
import { api } from '../api.js'
import FormDialog from './FormDialog.vue'
import { req } from './rules.js'

const props = defineProps({ tenant: Object })
defineEmits(['close', 'saved'])
const keys = ['full_name', 'phone', 'email', 'id_number', 'emergency_contact', 'notes']
const form = reactive(Object.fromEntries(keys.map((k) => [k, props.tenant?.[k] || ''])))
const save = () => (props.tenant ? api.patch(`/tenants/${props.tenant.id}`, form) : api.post('/tenants', form))
</script>
