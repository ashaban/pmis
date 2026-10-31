<template>
  <div v-if="d">
    <v-card class="hero mb-6" :border="false" color="surface">
      <v-card-text class="pa-6 d-flex flex-wrap align-center ga-4">
        <div class="flex-grow-1">
          <div class="text-headline-medium font-weight-bold">{{ greeting }}, {{ firstName }}</div>
          <div class="text-body-large text-medium-emphasis mt-1">
            {{ date(d.today) }} ·
            <template v-if="d.kpi.overdue">
              <span class="text-error font-weight-semibold">{{ d.kpi.overdue }} overdue</span>
              <template v-if="d.kpi.due"> and </template>
            </template>
            <span v-if="d.kpi.due" class="text-warning font-weight-semibold">{{ d.kpi.due }} due within 30 days</span>
            <span v-if="!d.kpi.overdue && !d.kpi.due">every tenant is paid up</span>
          </div>
        </div>
        <v-btn v-edit color="primary" variant="flat" size="large" prepend-icon="mdi-cash-plus" @click="paying = {}">Record rent</v-btn>
      </v-card-text>
    </v-card>

    <v-row class="mb-2">
      <v-col cols="12" sm="6" lg="3">
        <StatCard label="Monthly rent roll" :value="money(d.kpi.rent_roll)" icon="mdi-home-percent-outline"
                  :sub="`${d.kpi.occupied} of ${d.kpi.units} units occupied`" to="/properties" />
      </v-col>
      <v-col cols="12" sm="6" lg="3">
        <StatCard :label="`Rent collected ${d.today.slice(0, 4)}`" :value="money(d.kpi.collected_year)" icon="mdi-cash-check" color="success"
                  :sub="`${money(d.kpi.collected_all)} all time`" to="/payments" />
      </v-col>
      <v-col cols="12" sm="6" lg="3">
        <StatCard label="Arrears" :value="money(d.kpi.arrears)" icon="mdi-alert-circle-outline" :color="d.kpi.arrears ? 'error' : 'success'"
                  :sub="[d.kpi.overdue ? `${d.kpi.overdue} tenant${d.kpi.overdue > 1 ? 's' : ''} behind` : 'Nobody behind',
                         d.kpi.former_owed ? `+ ${money(d.kpi.former_owed)} former tenants` : ''].filter(Boolean).join(' · ')" />
      </v-col>
      <v-col cols="12" sm="6" lg="3">
        <StatCard v-if="d.kpi.invested" label="Investment still to recover" :value="money(Math.max(0, -d.kpi.balance))"
                  icon="mdi-scale-balance" color="secondary"
                  :title="`Cost ${money(d.kpi.invested)} − (rent ${money(d.kpi.collected_linked)} − running ${money(d.kpi.running_linked)})`"
                  :sub="`${recoveredPct}% of ${compact(d.kpi.invested)} recovered`" />
        <StatCard v-else label="Spent on construction" :value="money(d.kpi.spent_by_category.construction || 0)" icon="mdi-hammer-wrench" color="secondary"
                  sub="Link projects to houses to track payback" to="/properties" />
      </v-col>
    </v-row>

    <v-row>
      <v-col cols="12" lg="8">
        <v-card class="h-100">
          <v-card-item>
            <v-card-title class="text-title-large">Money in vs. money out</v-card-title>
            <v-card-subtitle>Last 12 months · rent received against project spending</v-card-subtitle>
            <template #append>
              <v-btn-toggle v-model="spendScope" density="compact" variant="outlined" divided mandatory rounded="lg">
                <v-btn value="property" size="small">Houses</v-btn>
                <v-btn value="all" size="small">All projects</v-btn>
              </v-btn-toggle>
            </template>
          </v-card-item>
          <v-card-text>
            <CashflowChart :months="months" :series="chartSeries" :height="300" />
          </v-card-text>
        </v-card>
      </v-col>

      <v-col cols="12" lg="4">
        <v-card class="h-100">
          <v-card-item>
            <v-card-title class="text-title-large">Rent status</v-card-title>
            <v-card-subtitle>Who pays next</v-card-subtitle>
            <template #append><v-btn variant="text" size="small" to="/tenants">All</v-btn></template>
          </v-card-item>
          <v-list lines="two" class="py-0">
            <v-list-item v-for="l in d.leases" :key="l.id" :to="`/tenants/${l.tenant_id}`">
              <template #prepend>
                <v-avatar :color="STATUS[l.status].color" variant="tonal" size="40" class="text-label-large">{{ initials(l.tenant_name) }}</v-avatar>
              </template>
              <v-list-item-title class="font-weight-semibold">{{ l.tenant_name }}</v-list-item-title>
              <v-list-item-subtitle>{{ l.unit_name }} · paid to {{ date(l.paid_until) }}</v-list-item-subtitle>
              <template #append>
                <div class="d-flex flex-column align-end ga-1">
                  <StatusChip :lease="l" />
                  <v-btn v-if="l.status !== 'paid'" v-edit size="x-small" variant="text" color="primary" @click.prevent="paying = { leaseId: l.id }">Record</v-btn>
                </div>
              </template>
            </v-list-item>
            <v-list-item v-if="!d.leases.length" title="No current tenancies" subtitle="Add a house and move a tenant in" to="/properties" />
          </v-list>
        </v-card>
      </v-col>
    </v-row>

    <v-row>
      <v-col cols="12" lg="4">
        <v-card class="h-100">
          <v-card-item>
            <v-card-title class="text-title-large">Houses</v-card-title>
            <v-card-subtitle>Construction cost against rent earned</v-card-subtitle>
          </v-card-item>
          <v-card-text class="d-flex flex-column ga-5">
            <router-link v-for="p in d.properties" :key="p.id" :to="`/properties/${p.id}`" class="text-decoration-none text-high-emphasis">
              <div class="d-flex align-center ga-3 mb-2">
                <span class="tile sm" :style="{ color: p.color || 'rgb(var(--v-theme-primary))' }"><v-icon icon="mdi-home-city" size="18" /></span>
                <div class="min-w-0 flex-grow-1">
                  <div class="font-weight-semibold text-truncate">{{ p.name }}</div>
                  <div class="text-body-small text-medium-emphasis">{{ p.occupied }}/{{ p.units }} occupied · {{ money(p.rent_roll) }}/mo</div>
                </div>
                <div v-if="p.cost" class="text-right text-body-small">
                  <div class="text-medium-emphasis">Payback</div>
                  <div class="font-weight-semibold">{{ payback(p) }}</div>
                </div>
              </div>
              <RecoveryBar v-if="p.cost" :f="p" />
              <v-alert v-else density="compact" variant="tonal" color="secondary" class="text-body-small" icon="mdi-link-variant">
                No construction projects linked yet — open the house to link them.
              </v-alert>
            </router-link>
            <v-btn v-if="!d.properties.length" to="/properties" variant="tonal" color="primary">Add your first house</v-btn>
          </v-card-text>
        </v-card>
      </v-col>

      <v-col cols="12" md="6" lg="4">
        <v-card class="h-100">
          <v-card-item>
            <v-card-title class="text-title-large">Latest rent</v-card-title>
            <template #append><v-btn variant="text" size="small" to="/payments">All</v-btn></template>
          </v-card-item>
          <v-list density="comfortable" class="py-0">
            <v-list-item v-for="p in d.recent_payments" :key="p.id" :to="`/payments/${p.id}/receipt`">
              <template #prepend><span class="tile sm text-success mr-3"><v-icon icon="mdi-arrow-bottom-left" size="18" /></span></template>
              <v-list-item-title class="font-weight-medium">{{ p.tenant_name }}</v-list-item-title>
              <v-list-item-subtitle>{{ p.unit_name }} · {{ date(p.paid_on) }}</v-list-item-subtitle>
              <template #append><span class="money font-weight-semibold text-success">+{{ money(p.amount) }}</span></template>
            </v-list-item>
          </v-list>
        </v-card>
      </v-col>

      <v-col cols="12" md="6" lg="4">
        <v-card class="h-100">
          <v-card-item>
            <v-card-title class="text-title-large">Latest spending</v-card-title>
            <template #append><v-btn variant="text" size="small" to="/expenses">All</v-btn></template>
          </v-card-item>
          <v-list density="comfortable" class="py-0">
            <v-list-item v-for="e in d.recent_expenses" :key="e.id" :to="`/projects/${e.project_id}`">
              <template #prepend><span class="tile sm text-secondary mr-3"><v-icon icon="mdi-arrow-top-right" size="18" /></span></template>
              <v-list-item-title class="font-weight-medium">{{ e.item_name }}</v-list-item-title>
              <v-list-item-subtitle class="text-truncate">{{ e.project_path }}</v-list-item-subtitle>
              <template #append><span class="money font-weight-semibold">−{{ money(e.amount) }}</span></template>
            </v-list-item>
          </v-list>
        </v-card>
      </v-col>
    </v-row>

    <v-row v-if="d.former_owing.length || d.budgets.length || d.kpi.deposits_held || d.kpi.prepaid">
      <v-col v-if="d.former_owing.length" cols="12" md="6" lg="4">
        <v-card class="h-100">
          <v-card-item>
            <v-card-title class="text-title-large">Former tenants who owe</v-card-title>
            <v-card-subtitle>Left before paying in full</v-card-subtitle>
          </v-card-item>
          <v-list density="comfortable" class="py-0">
            <v-list-item v-for="l in d.former_owing" :key="l.id" :to="`/tenants/${l.tenant_id}`" :title="l.tenant_name"
                         :subtitle="`${l.unit_name} · left ${date(l.end_date)}`">
              <template #append><span class="money font-weight-semibold text-error">{{ money(l.arrears) }}</span></template>
            </v-list-item>
          </v-list>
        </v-card>
      </v-col>
      <v-col v-if="d.budgets.length" cols="12" md="6" lg="4">
        <v-card class="h-100">
          <v-card-item>
            <v-card-title class="text-title-large">Projects vs budget</v-card-title>
            <v-card-subtitle>Projects in progress with a budget</v-card-subtitle>
          </v-card-item>
          <v-card-text class="d-flex flex-column ga-4">
            <router-link v-for="b in d.budgets" :key="b.id" :to="`/projects/${b.id}`" class="text-decoration-none text-high-emphasis">
              <div class="d-flex text-body-medium mb-1">
                <span class="font-weight-medium">{{ b.name }}</span><v-spacer />
                <span class="money" :class="{ 'text-error': b.spent > b.budget }">{{ compact(b.spent) }} / {{ compact(b.budget) }}</span>
              </div>
              <v-progress-linear :model-value="Math.min(100, (b.spent / b.budget) * 100)" :color="b.spent > b.budget ? 'error' : 'primary'"
                                 bg-color="surface-variant" bg-opacity="1" rounded height="8" />
            </router-link>
          </v-card-text>
        </v-card>
      </v-col>
      <v-col cols="12" md="6" lg="4">
        <v-card class="h-100">
          <v-card-item><v-card-title class="text-title-large">Money you hold</v-card-title></v-card-item>
          <v-list density="comfortable" class="py-0">
            <v-list-item prepend-icon="mdi-safe" title="Tenant deposits" subtitle="To be returned when tenants leave">
              <template #append><span class="money font-weight-semibold">{{ money(d.kpi.deposits_held) }}</span></template>
            </v-list-item>
            <v-list-item prepend-icon="mdi-calendar-arrow-right" title="Rent paid in advance" subtitle="Already received for future months">
              <template #append><span class="money font-weight-semibold">{{ money(d.kpi.prepaid) }}</span></template>
            </v-list-item>
            <v-list-item prepend-icon="mdi-wrench-clock" title="Running costs, last 12 months" to="/running-costs">
              <template #append><span class="money font-weight-semibold">{{ money(d.kpi.running_12m) }}</span></template>
            </v-list-item>
          </v-list>
        </v-card>
      </v-col>
    </v-row>

    <PaymentDialog v-if="paying" :lease-id="paying.leaseId" @close="paying = null" @saved="load" />
  </div>
  <div v-else class="d-flex justify-center pa-16"><v-progress-circular indeterminate color="primary" /></div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { api, session } from '../api.js'
import CashflowChart from '../components/CashflowChart.vue'
import PaymentDialog from '../components/PaymentDialog.vue'
import RecoveryBar from '../components/RecoveryBar.vue'
import StatCard from '../components/StatCard.vue'
import StatusChip from '../components/StatusChip.vue'
import { compact, date, initials, lastMonths, money, STATUS } from '../format.js'

const d = ref(null)
const paying = ref(null)
const spendScope = ref('property')

const firstName = computed(() => session.user?.full_name?.split(' ')[0] || '')
const greeting = computed(() => {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
})
const months = computed(() => lastMonths(12, d.value.today))
const recoveredPct = computed(() => (d.value.kpi.invested ? (((d.value.kpi.collected_linked - d.value.kpi.running_linked) / d.value.kpi.invested) * 100).toFixed(1) : 0))
const chartSeries = computed(() => [
  { label: 'Rent received', color: 'primary', rows: d.value.series.rent },
  {
    label: spendScope.value === 'property' ? 'Spent on houses' : 'Spent on all projects',
    color: 'secondary',
    rows: spendScope.value === 'property' ? d.value.series.property_cost : d.value.series.all_spend,
  },
])

function payback(p) {
  if (p.payback_months === 0) return 'Recovered'
  if (p.payback_months === null) return '—'
  const y = Math.floor(p.payback_months / 12)
  const m = p.payback_months % 12
  return [y && `${y}y`, m && `${m}m`].filter(Boolean).join(' ')
}

async function load() {
  d.value = await api.get('/dashboard')
}
onMounted(() => {
  load()
  window.addEventListener('pmis:changed', load)
})
onUnmounted(() => window.removeEventListener('pmis:changed', load))
</script>
