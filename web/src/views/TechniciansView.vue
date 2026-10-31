<template>
  <div>
    <div class="d-flex align-center flex-wrap ga-3 mb-6">
      <div>
        <div class="text-headline-small font-weight-bold">Mafundi</div>
        <div class="text-body-medium text-medium-emphasis">{{ technicians.length }} technicians · {{ categories.length }} skills</div>
      </div>
      <v-spacer />
      <v-btn v-edit color="primary" variant="flat" prepend-icon="mdi-plus" @click="dialog = { type: 'tech' }">Add fundi</v-btn>
    </div>

    <v-row>
      <v-col cols="12" lg="8">
        <v-card>
          <v-data-table :headers="headers" :items="technicians" :items-per-page="50" :search="search">
            <template #top>
              <v-card-text class="pb-0">
                <v-text-field v-model="search" label="Search" prepend-inner-icon="mdi-magnify" clearable hide-details max-width="320" />
              </v-card-text>
            </template>
            <template #item.full_name="{ item }">
              <div class="d-flex align-center ga-3 py-2">
                <v-avatar color="info" variant="tonal" size="36" class="text-label-large">{{ initials(item.full_name) }}</v-avatar>
                <div>
                  <div class="font-weight-semibold">{{ item.full_name }}</div>
                  <a v-if="item.phone" :href="`tel:${item.phone}`" class="text-body-small text-medium-emphasis text-decoration-none">{{ item.phone }}</a>
                </div>
              </div>
            </template>
            <template #item.categories="{ value }">
              <v-chip v-for="c in value" :key="c" size="x-small" label variant="tonal" class="mr-1 my-1">{{ c }}</v-chip>
            </template>
            <template #item.fees="{ value }"><span class="money">{{ value ? money(value) : '—' }}</span></template>
            <template #item.actions="{ item }">
              <div class="d-flex justify-end">
                <v-btn v-edit icon="mdi-pencil-outline" size="small" variant="text" @click="dialog = { type: 'tech', technician: item }" />
                <v-btn v-edit icon="mdi-delete-outline" size="small" variant="text" @click="removeTech(item)" />
              </div>
            </template>
          </v-data-table>
        </v-card>
      </v-col>
      <v-col cols="12" lg="4">
        <v-card>
          <v-card-item>
            <v-card-title class="text-title-large">Skills</v-card-title>
            <template #append><v-btn v-edit size="small" variant="tonal" prepend-icon="mdi-plus" @click="editCategory()">Add</v-btn></template>
          </v-card-item>
          <v-list density="comfortable" class="py-0">
            <v-list-item v-for="c in categories" :key="c.id" :title="c.name" :subtitle="`${c.technicians} fundi`">
              <template #append>
                <v-btn v-edit icon="mdi-pencil-outline" size="small" variant="text" @click="editCategory(c)" />
                <v-btn v-edit icon="mdi-delete-outline" size="small" variant="text" @click="removeCategory(c)" />
              </template>
            </v-list-item>
          </v-list>
        </v-card>
      </v-col>
    </v-row>

    <TechnicianDialog v-if="dialog?.type === 'tech'" :technician="dialog.technician" :categories="categories" @close="dialog = null" @saved="load" />
    <FormDialog v-if="dialog?.type === 'category'" :title="dialog.category ? 'Rename skill' : 'Add skill'" icon="mdi-tag-outline" width="420"
                :save="saveCategory" @close="dialog = null" @saved="load">
      <v-text-field v-model="categoryName" label="Skill" placeholder="e.g. Fundi Umeme" :rules="[req]" autofocus />
    </FormDialog>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { api, confirm, toast } from '../api.js'
import FormDialog from '../components/FormDialog.vue'
import { req } from '../components/rules.js'
import TechnicianDialog from '../components/TechnicianDialog.vue'
import { initials, money } from '../format.js'

const technicians = ref([])
const categories = ref([])
const search = ref('')
const dialog = ref(null)
const categoryName = ref('')
const headers = [
  { title: 'Name', key: 'full_name' },
  { title: 'Skills', key: 'categories', sortable: false },
  { title: 'Projects', key: 'projects', align: 'end' },
  { title: 'Agreed fees', key: 'fees', align: 'end' },
  { title: '', key: 'actions', sortable: false, align: 'end' },
]

function editCategory(c) {
  categoryName.value = c?.name || ''
  dialog.value = { type: 'category', category: c }
}
const saveCategory = () => (dialog.value.category
  ? api.patch(`/technicians/categories/${dialog.value.category.id}`, { name: categoryName.value })
  : api.post('/technicians/categories', { name: categoryName.value }))

async function removeTech(t) {
  if (!(await confirm(`Remove ${t.full_name}?`, t.projects ? `Their ${t.projects} project(s) will keep their history but show no fundi.` : ''))) return
  await api.del(`/technicians/${t.id}`)
  toast('Removed')
  load()
}
async function removeCategory(c) {
  if (!(await confirm(`Delete skill "${c.name}"?`))) return
  await api.del(`/technicians/categories/${c.id}`)
  load()
}

async function load() {
  ;[technicians.value, categories.value] = await Promise.all([api.get('/technicians'), api.get('/technicians/categories')])
}
onMounted(load)
</script>
