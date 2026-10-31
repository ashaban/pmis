<template>
  <v-row>
    <v-col v-if="isAdmin()" cols="12" lg="7">
      <v-card>
        <v-card-item>
          <v-card-title class="text-title-large">Users</v-card-title>
          <v-card-subtitle>Everyone here can see and edit all records</v-card-subtitle>
          <template #append><v-btn v-edit color="primary" variant="flat" prepend-icon="mdi-account-plus-outline" @click="dialog = { type: 'user' }">Add user</v-btn></template>
        </v-card-item>
        <v-data-table :headers="headers" :items="users" hide-default-footer>
          <template #item.is_active="{ item }">
            <v-switch :model-value="item.is_active" color="primary" density="compact" hide-details :disabled="item.id === session.user.id"
                      @update:model-value="(v) => setActive(item, v)" />
          </template>
          <template #item.created_at="{ value }">{{ date(value) }}</template>
          <template #item.role="{ item }">
            <v-select :model-value="item.role" :items="roleItems" density="compact" variant="plain" hide-details :disabled="item.id === session.user.id"
                      style="min-width: 110px" @update:model-value="(v) => setRole(item, v)" />
          </template>
          <template #item.actions="{ item }">
            <v-btn v-edit size="small" variant="text" prepend-icon="mdi-lock-reset" @click="dialog = { type: 'reset', user: item }">Reset password</v-btn>
          </template>
        </v-data-table>
      </v-card>
    </v-col>
    <v-col cols="12" lg="5">
      <v-card>
        <v-card-item><v-card-title class="text-title-large">Change my password</v-card-title></v-card-item>
        <v-card-text>
          <v-form ref="pwForm" @submit.prevent="changePassword">
            <v-text-field v-model="pw.current_password" type="password" label="Current password" autocomplete="current-password" :rules="[req]" />
            <v-text-field v-model="pw.new_password" type="password" label="New password" autocomplete="new-password" :rules="[req, min6]" />
            <v-text-field v-model="pw.confirm" type="password" label="Repeat new password" autocomplete="new-password" :rules="[req, same]" />
            <v-btn type="submit" color="primary" variant="flat" :loading="busy">Update password</v-btn>
          </v-form>
        </v-card-text>
      </v-card>
    </v-col>

    <FormDialog v-if="dialog?.type === 'user'" title="Add user" icon="mdi-account-plus-outline" :save="addUser" @close="dialog = null" @saved="load">
      <v-text-field v-model="nu.full_name" label="Full name" :rules="[req]" />
      <v-text-field v-model="nu.username" label="Username" :rules="[req]" />
      <v-text-field v-model="nu.password" type="password" label="Password" autocomplete="new-password" :rules="[req, min6]" />
      <v-select v-model="nu.role" :items="roleItems" label="Role" item-props />
    </FormDialog>
    <FormDialog v-if="dialog?.type === 'reset'" :title="`New password for ${dialog.user.full_name}`" icon="mdi-lock-reset" width="440"
                :save="resetPassword" @close="dialog = null" @saved="toast('Password changed')">
      <v-text-field v-model="resetPw" type="password" label="New password" autocomplete="new-password" :rules="[req, min6]" />
    </FormDialog>
  </v-row>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { api, isAdmin, session, toast } from '../api.js'
import FormDialog from '../components/FormDialog.vue'
import { req } from '../components/rules.js'
import { date, ROLES } from '../format.js'

const users = ref([])
const dialog = ref(null)
const busy = ref(false)
const pwForm = ref()
const pw = reactive({ current_password: '', new_password: '', confirm: '' })
const nu = reactive({ full_name: '', username: '', password: '', role: 'editor' })
const roleItems = Object.entries(ROLES).map(([value, r]) => ({ value, title: r.label, subtitle: r.hint }))
async function setRole(u, role) {
  await api.patch(`/users/${u.id}`, { role })
  toast(`${u.full_name} is now ${ROLES[role].label}`)
  load()
}
const resetPw = ref('')
const min6 = (v) => (v || '').length >= 6 || 'At least 6 characters'
const same = (v) => v === pw.new_password || 'Passwords do not match'
const headers = [
  { title: 'Name', key: 'full_name' },
  { title: 'Username', key: 'username' },
  { title: 'Role', key: 'role', sortable: false },
  { title: 'Active', key: 'is_active', sortable: false },
  { title: 'Added', key: 'created_at' },
  { title: '', key: 'actions', sortable: false, align: 'end' },
]

const addUser = () => api.post('/users', nu)
const resetPassword = () => api.patch(`/users/${dialog.value.user.id}`, { password: resetPw.value })

async function setActive(u, v) {
  await api.patch(`/users/${u.id}`, { is_active: v })
  load()
}
async function changePassword() {
  if (!(await pwForm.value.validate()).valid) return
  busy.value = true
  try {
    await api.post('/auth/password', pw)
    toast('Password updated')
    pwForm.value.reset()
  } catch (e) {
    toast(e.message, 'error')
  } finally {
    busy.value = false
  }
}
async function load() {
  if (isAdmin()) users.value = await api.get('/users')
}
onMounted(load)
</script>
