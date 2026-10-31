<template>
  <div>
    <div class="d-flex align-center flex-wrap ga-3 mb-6">
      <div>
        <div class="text-headline-small font-weight-bold">Wapangaji</div>
        <div class="text-body-medium text-medium-emphasis">{{ current.length }} current · {{ rows.length - current.length }} former</div>
      </div>
      <v-spacer />
      <v-btn v-edit variant="tonal" prepend-icon="mdi-account-plus-outline" @click="dialog = 'tenant'">Add tenant</v-btn>
      <v-btn v-edit color="primary" variant="flat" prepend-icon="mdi-key-chain-variant" @click="dialog = 'lease'">New tenancy</v-btn>
    </div>

    <v-card>
      <v-card-text class="d-flex flex-wrap ga-3 align-center pb-2">
        <v-btn-toggle v-model="show" density="comfortable" variant="outlined" divided mandatory rounded="lg">
          <v-btn value="current">Current</v-btn>
          <v-btn value="former">Former</v-btn>
          <v-btn value="all">All</v-btn>
        </v-btn-toggle>
        <v-spacer />
        <v-text-field v-model="search" label="Search" prepend-inner-icon="mdi-magnify" clearable hide-details max-width="320" />
      </v-card-text>
      <v-data-table :headers="headers" :items="visible" :search="search" :items-per-page="50"
                    :sort-by="[{ key: 'paid_until', order: 'asc' }]" @click:row="(_, { item }) => $router.push(`/tenants/${item.id}`)">
        <template #item.full_name="{ item }">
          <div class="d-flex align-center ga-3 py-2">
            <v-avatar :color="item.current ? STATUS[item.current.status].color : 'grey'" variant="tonal" size="36" class="text-label-large">{{ initials(item.full_name) }}</v-avatar>
            <div>
              <div class="font-weight-semibold">{{ item.full_name }}</div>
              <div class="text-body-small text-medium-emphasis">{{ item.phone || 'No phone' }}</div>
            </div>
          </div>
        </template>
        <template #item.unit="{ item }">
          <span v-if="item.current">{{ item.current.unit_name }} <span class="text-medium-emphasis">· {{ item.current.property_name }}</span></span>
          <span v-else class="text-medium-emphasis">Moved out</span>
        </template>
        <template #item.rent="{ item }"><span class="money">{{ item.current ? money(item.current.monthly_rent) : '—' }}</span></template>
        <template #item.paid_until="{ item }">{{ item.current ? date(item.current.paid_until) : '—' }}</template>
        <template #item.status="{ item }"><StatusChip v-if="item.current" :lease="item.current" /></template>
        <template #item.since="{ value }">{{ date(value) }}</template>
        <template #item.total_paid="{ value }"><span class="money font-weight-semibold">{{ money(value) }}</span></template>
      </v-data-table>
    </v-card>

    <TenantDialog v-if="dialog === 'tenant'" @close="dialog = null" @saved="load" />
    <LeaseDialog v-if="dialog === 'lease'" @close="dialog = null" @saved="load" />
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { api } from '../api.js'
import LeaseDialog from '../components/LeaseDialog.vue'
import StatusChip from '../components/StatusChip.vue'
import TenantDialog from '../components/TenantDialog.vue'
import { date, initials, money, STATUS } from '../format.js'

const rows = ref([])
const search = ref('')
const show = ref('current')
const dialog = ref(null)

const current = computed(() => rows.value.filter((t) => t.current))
const visible = computed(() => {
  const list = show.value === 'current' ? current.value : show.value === 'former' ? rows.value.filter((t) => !t.current) : rows.value
  return list.map((t) => ({ ...t, paid_until: t.current?.paid_until || '9999' }))
})
const headers = [
  { title: 'Tenant', key: 'full_name' },
  { title: 'Unit', key: 'unit', sortable: false },
  { title: 'Rent / month', key: 'rent', align: 'end', sortable: false },
  { title: 'Paid until', key: 'paid_until' },
  { title: 'Status', key: 'status', sortable: false },
  { title: 'Tenant since', key: 'since' },
  { title: 'Total paid', key: 'total_paid', align: 'end' },
]

async function load() {
  rows.value = await api.get('/tenants')
}
onMounted(() => {
  load()
  window.addEventListener('pmis:changed', load)
})
onUnmounted(() => window.removeEventListener('pmis:changed', load))
</script>
