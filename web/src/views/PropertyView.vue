<template>
  <div v-if="d">
    <div class="d-flex align-center flex-wrap ga-3 mb-6">
      <v-btn icon="mdi-arrow-left" variant="text" to="/properties" />
      <span class="tile" :style="{ color: d.property.color }"><v-icon :icon="LAYOUTS[d.property.layout]?.icon || 'mdi-home-city'" /></span>
      <div class="min-w-0">
        <div class="text-headline-small font-weight-bold">{{ d.property.name }}</div>
        <div class="text-body-medium text-medium-emphasis">{{ [layoutLabel(d.property), d.property.location].filter(Boolean).join(' · ') }}</div>
      </div>
      <v-spacer />
      <v-btn v-edit variant="tonal" prepend-icon="mdi-pencil-outline" @click="dialog = { type: 'property' }">Edit</v-btn>
      <v-btn v-edit color="primary" variant="flat" prepend-icon="mdi-cash-plus" :disabled="!activeLeases.length" @click="dialog = { type: 'payment' }">Record rent</v-btn>
    </div>

    <v-row class="mb-2">
      <v-col cols="6" md="3">
        <StatCard label="Construction cost" :value="money(f.cost)" icon="mdi-hammer-wrench" color="secondary"
                  :sub="linkCount ? `${linkCount} linked project${linkCount > 1 ? 's' : ''}` : 'No projects linked'" />
      </v-col>
      <v-col cols="6" md="3">
        <StatCard label="Rent collected" :value="money(f.collected)" icon="mdi-cash-check" color="success"
                  :sub="f.running ? `${money(f.net)} after ${money(f.running)} running costs` : f.first_paid ? `since ${date(f.first_paid)}` : 'No payments yet'" />
      </v-col>
      <v-col cols="6" md="3">
        <StatCard v-if="f.cost" :label="f.balance >= 0 ? 'Profit after cost' : 'Still to recover'" :value="money(Math.abs(f.balance))"
                  icon="mdi-scale-balance" :color="f.balance >= 0 ? 'success' : 'warning'" :sub="`${f.recovered_pct.toFixed(1)}% recovered`" />
        <v-card v-else class="h-100 cursor-pointer" @click="tab = 'costs'; openLink()">
          <v-card-text class="d-flex align-start ga-4 pa-5">
            <span class="tile text-secondary"><v-icon icon="mdi-link-variant" /></span>
            <div>
              <div class="text-label-large text-medium-emphasis">Balance</div>
              <div class="text-title-medium font-weight-semibold mt-1">Link construction projects</div>
              <div class="text-body-small text-medium-emphasis mt-1">to see cost vs. rent and payback</div>
            </div>
          </v-card-text>
        </v-card>
      </v-col>
      <v-col cols="6" md="3">
        <StatCard label="Rent per month" :value="money(f.rent_roll)" icon="mdi-calendar-month-outline"
                  :sub="paybackText" />
      </v-col>
    </v-row>

    <v-card>
      <v-tabs v-model="tab" color="primary" class="border-b">
        <v-tab value="units" prepend-icon="mdi-door">Units</v-tab>
        <v-tab value="payments" prepend-icon="mdi-cash-multiple">Payments</v-tab>
        <v-tab value="history" prepend-icon="mdi-history">Tenancy history</v-tab>
        <v-tab value="running" prepend-icon="mdi-wrench-clock">Running costs</v-tab>
        <v-tab value="costs" prepend-icon="mdi-chart-areaspline">Cost &amp; payback</v-tab>
      </v-tabs>

      <v-window v-model="tab">
        <v-window-item value="units">
          <v-card-text>
            <div class="d-flex mb-4">
              <v-spacer />
              <v-btn v-edit variant="tonal" prepend-icon="mdi-plus" @click="dialog = { type: 'unit' }">{{ isGorofa ? 'Add apartment' : 'Add house / apartment' }}</v-btn>
            </div>
            <template v-for="group in unitGroups" :key="group.key">
              <div v-if="group.title" class="d-flex align-center ga-2 mb-3 mt-2">
                <v-icon icon="mdi-stairs" size="18" class="text-medium-emphasis" />
                <span class="text-title-small font-weight-semibold text-no-wrap">{{ group.title }}</span>
                <v-divider class="ml-2 flex-grow-1" />
              </div>
              <v-row class="mb-2">
                <v-col v-for="u in group.units" :key="u.id" cols="12" sm="6" lg="4">
                  <v-card class="h-100 d-flex flex-column" :class="{ 'opacity-60': !u.is_active }">
                    <v-card-item>
                      <v-card-title class="font-weight-semibold">{{ u.name }}</v-card-title>
                      <v-card-subtitle>{{ unitFeatures(u) || 'Rooms not set' }}</v-card-subtitle>
                      <template #append>
                        <StatusChip v-if="u.lease" :lease="u.lease" />
                        <v-chip v-else color="grey" variant="tonal" size="small" label>{{ u.is_active ? 'Vacant' : 'Not in use' }}</v-chip>
                      </template>
                    </v-card-item>
                    <v-card-text class="pb-2 flex-grow-1">
                      <router-link v-if="u.lease" :to="`/tenants/${u.lease.tenant_id}`" class="d-flex align-center ga-3 text-decoration-none text-high-emphasis">
                        <v-avatar color="primary" variant="tonal" size="36" class="text-label-large">{{ initials(u.lease.tenant_name) }}</v-avatar>
                        <div class="min-w-0 flex-grow-1">
                          <div class="font-weight-medium">{{ u.lease.tenant_name }}</div>
                          <div class="text-body-small text-medium-emphasis">since {{ date(u.lease.start_date) }}</div>
                        </div>
                        <div class="text-right">
                          <div class="font-weight-semibold money">{{ money(u.lease.monthly_rent) }}</div>
                          <div class="text-body-small text-medium-emphasis">/ month</div>
                        </div>
                      </router-link>
                      <div v-else class="text-body-medium text-medium-emphasis">
                        No current tenant{{ u.default_rent ? ` · asking ${money(u.default_rent)}` : '' }}.
                        <div v-if="u.vacancy?.vacant_since" class="text-warning text-body-small mt-1">
                          <v-icon icon="mdi-timer-sand" size="14" /> Empty since {{ date(u.vacancy.vacant_since) }}
                          ({{ u.vacancy.spells.at(-1).days }} days, ≈ {{ money(u.vacancy.spells.at(-1).lost_rent) }} rent missed)
                        </div>
                      </div>
                      <div v-if="u.lease" class="d-flex justify-space-between text-body-small mt-3">
                        <span class="text-medium-emphasis">Paid until</span>
                        <span class="font-weight-semibold">{{ date(u.lease.paid_until) }}</span>
                      </div>
                      <div v-if="u.lease?.arrears" class="d-flex justify-space-between text-body-small mt-1 text-error">
                        <span>Arrears</span><span class="font-weight-semibold money">{{ money(u.lease.arrears) }}</span>
                      </div>
                      <div v-if="u.finance?.cost" class="mt-3"><RecoveryBar :f="u.finance" compact-mode /></div>
                      <div v-if="u.projects.length" class="d-flex flex-wrap ga-1 mt-3">
                        <v-chip v-for="pr in u.projects" :key="pr.id" :to="`/projects/${pr.id}`" size="x-small" label variant="tonal" prepend-icon="mdi-hammer-wrench">
                          {{ pr.path.split(' › ').at(-1) }}
                        </v-chip>
                      </div>
                    </v-card-text>
                    <v-card-actions>
                      <template v-if="u.lease">
                        <v-btn v-edit size="small" color="primary" variant="tonal" prepend-icon="mdi-cash-plus" @click="dialog = { type: 'payment', leaseId: u.lease.id }">Pay</v-btn>
                        <v-btn v-edit size="small" variant="text" @click="dialog = { type: 'end', lease: u.lease }">Move out</v-btn>
                      </template>
                      <v-btn v-edit v-else-if="u.is_active" size="small" color="primary" variant="tonal" prepend-icon="mdi-key" @click="dialog = { type: 'lease', unitId: u.id }">Move in</v-btn>
                      <v-spacer />
                      <v-btn v-edit size="small" icon="mdi-pencil-outline" variant="text" @click="dialog = { type: 'unit', unit: u }" />
                    </v-card-actions>
                  </v-card>
                </v-col>
              </v-row>
            </template>
            <v-empty-state v-if="!d.units.length" icon="mdi-door" :title="isGorofa ? 'No apartments yet' : 'No houses yet'"
                           :text="isGorofa ? 'Add the apartments on each floor of this gorofa.' : 'Add the houses or apartments on this compound.'" />
          </v-card-text>
        </v-window-item>

        <v-window-item value="payments">
          <PaymentsTable :items="d.payments" @changed="load" />
        </v-window-item>

        <v-window-item value="history">
          <v-data-table :headers="leaseHeaders" :items="d.leases" :items-per-page="25" @click:row="(_, { item }) => $router.push(`/tenants/${item.tenant_id}`)">
            <template #item.start_date="{ value }">{{ date(value) }}</template>
            <template #item.end_date="{ item }">{{ item.end_date ? date(item.end_date) : 'Current' }}</template>
            <template #item.monthly_rent="{ value }"><span class="money">{{ money(value) }}</span></template>
            <template #item.total_paid="{ value }"><span class="money font-weight-semibold">{{ money(value) }}</span></template>
            <template #item.status="{ item }"><StatusChip :lease="item" /></template>
            <template #item.actions="{ item }">
              <v-btn v-edit icon="mdi-pencil-outline" size="small" variant="text" @click.stop="dialog = { type: 'lease', lease: item }" />
            </template>
          </v-data-table>
        </v-window-item>

        <v-window-item value="running">
          <v-card-text class="d-flex pb-0">
            <div class="text-body-small text-medium-emphasis">
              Repairs, LUKU, water, land rent… These come off rent before the construction cost is paid back.
              Last 12 months: <b>{{ money(f.running_12m) }}</b>.
            </div>
            <v-spacer />
            <v-btn v-edit variant="tonal" size="small" prepend-icon="mdi-plus" @click="dialog = { type: 'running' }">Add</v-btn>
          </v-card-text>
          <RunningCostsTable :items="d.running_costs" @changed="load" />
        </v-window-item>

        <v-window-item value="costs">
          <v-card-text>
            <v-row>
              <v-col cols="12" lg="8">
                <div class="text-title-medium font-weight-semibold mb-1">Running cost vs. running rent</div>
                <div class="text-body-small text-medium-emphasis mb-3">When the rent line crosses the cost line, the house has paid for itself.</div>
                <RecoveryChart v-if="d.cost_by_month.length || rentByMonth.length" :cost="d.cost_by_month" :rent="rentByMonth" :height="320" />
                <v-empty-state v-else icon="mdi-chart-areaspline" title="Nothing to chart yet" />
              </v-col>
              <v-col cols="12" lg="4">
                <div class="d-flex align-center mb-2">
                  <div class="text-title-medium font-weight-semibold">Linked projects</div>
                  <v-spacer />
                  <v-btn v-edit size="small" variant="tonal" prepend-icon="mdi-link-variant" @click="openLink">Change</v-btn>
                </div>
                <div class="text-body-small text-medium-emphasis mb-3">Each project counts with all its sub-projects. Work for one unit only is linked on that unit.</div>
                <v-list density="comfortable" class="py-0 border rounded-lg">
                  <v-list-item v-for="p in d.projects" :key="p.id" :to="`/projects/${p.id}`" :title="p.path">
                    <template #append><span class="money font-weight-semibold">{{ money(p.total) }}</span></template>
                  </v-list-item>
                  <v-list-item v-if="!d.projects.length" title="None linked" subtitle="Link the construction projects that built this house" />
                </v-list>
                <div v-if="d.projects.length" class="mt-4"><RecoveryBar :f="f" /></div>
              </v-col>
            </v-row>
            <template v-if="f.cost && d.units.length >= 1">
              <div class="text-title-medium font-weight-semibold mt-6 mb-1">Per unit</div>
              <div class="text-body-small text-medium-emphasis mb-3">
                Work linked to a unit is its own cost; the rest of the site's cost is shared across units in proportion to bedrooms.
              </div>
              <v-table density="comfortable" class="border rounded-lg">
                <thead>
                  <tr>
                    <th>Unit</th><th class="text-end">Own cost</th><th class="text-end">Shared cost</th><th class="text-end">Total cost</th>
                    <th class="text-end">Rent collected</th><th class="text-end">Running</th><th style="min-width: 160px">Recovered</th>
                    <th class="text-end">Payback</th><th class="text-end">Empty</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="u in d.units" :key="u.id">
                    <td class="font-weight-medium">{{ u.name }}<span v-if="u.bedrooms" class="text-medium-emphasis"> · {{ u.bedrooms }} BR</span></td>
                    <td class="text-end money">{{ money(u.finance.own_cost) }}</td>
                    <td class="text-end money">{{ money(u.finance.shared_cost) }}</td>
                    <td class="text-end money font-weight-semibold">{{ money(u.finance.cost) }}</td>
                    <td class="text-end money">{{ money(u.finance.collected) }}</td>
                    <td class="text-end money">{{ money(u.finance.running) }}</td>
                    <td><RecoveryBar :f="u.finance" compact-mode /></td>
                    <td class="text-end text-no-wrap">{{ paybackOf(u.finance) }}</td>
                    <td class="text-end text-no-wrap" :title="`≈ ${money(u.vacancy.lost_rent)} rent missed`">{{ u.vacancy.vacant_days ? `${u.vacancy.vacant_days} d` : '—' }}</td>
                  </tr>
                </tbody>
              </v-table>
            </template>
          </v-card-text>
        </v-window-item>
      </v-window>
    </v-card>

    <PropertyDialog v-if="dialog?.type === 'property'" :property="d.property" @close="dialog = null" @saved="load" />
    <UnitDialog v-if="dialog?.type === 'unit'" :unit="dialog.unit" :property="d.property" @close="dialog = null" @saved="load" />
    <PaymentDialog v-if="dialog?.type === 'payment'" :lease-id="dialog.leaseId || (activeLeases.length === 1 ? activeLeases[0].id : undefined)" @close="dialog = null" @saved="load" />
    <LeaseDialog v-if="dialog?.type === 'lease'" :lease="dialog.lease" :unit-id="dialog.unitId" @close="dialog = null" @saved="load" />
    <RunningCostDialog v-if="dialog?.type === 'running'" :property-id="d.property.id" @close="dialog = null" @saved="load" />
    <EndLeaseDialog v-if="dialog?.type === 'end'" :lease="dialog.lease" @close="dialog = null" @saved="load" />
    <FormDialog v-if="dialog?.type === 'link'" title="Link construction projects" icon="mdi-link-variant" width="640" :save="saveLinks" @close="dialog = null" @saved="load">
      <p class="text-body-medium text-medium-emphasis mb-4">Tick the projects whose spending built or maintains the whole of {{ d.property.name }}. Their sub-projects are included automatically.</p>
      <ProjectTree v-model="linkIds" multiple height="400" />
    </FormDialog>
  </div>
  <div v-else class="d-flex justify-center pa-16"><v-progress-circular indeterminate color="primary" /></div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { api } from '../api.js'
import EndLeaseDialog from '../components/EndLeaseDialog.vue'
import FormDialog from '../components/FormDialog.vue'
import LeaseDialog from '../components/LeaseDialog.vue'
import PaymentDialog from '../components/PaymentDialog.vue'
import PaymentsTable from '../components/PaymentsTable.vue'
import ProjectTree from '../components/ProjectTree.vue'
import PropertyDialog from '../components/PropertyDialog.vue'
import RecoveryBar from '../components/RecoveryBar.vue'
import RecoveryChart from '../components/RecoveryChart.vue'
import RunningCostDialog from '../components/RunningCostDialog.vue'
import RunningCostsTable from '../components/RunningCostsTable.vue'
import StatCard from '../components/StatCard.vue'
import StatusChip from '../components/StatusChip.vue'
import UnitDialog from '../components/UnitDialog.vue'
import { date, floorLabel, initials, layoutLabel, LAYOUTS, money, unitFeatures } from '../format.js'

const route = useRoute()
const d = ref(null)
const tab = ref('units')
const dialog = ref(null)
const linkIds = ref([])

const f = computed(() => d.value.financials)
const isGorofa = computed(() => d.value.property.layout === 'gorofa')
const linkCount = computed(() => new Set([...d.value.projects.map((p) => p.id), ...d.value.units.flatMap((u) => u.projects.map((p) => p.id))]).size)
// A gorofa lists its apartments floor by floor; other sites are one group.
const unitGroups = computed(() => {
  if (!isGorofa.value) return [{ key: 'all', title: '', units: d.value.units }]
  const floors = [...new Set(d.value.units.map((u) => u.floor))].sort((a, b) => (a ?? -1) - (b ?? -1))
  return floors.map((fl) => ({ key: String(fl), title: floorLabel(fl), units: d.value.units.filter((u) => u.floor === fl) }))
})
function paybackOf(x) {
  if (x.payback_months === 0) return 'Recovered'
  if (x.payback_months === null) return 'No rent'
  return x.payback_months >= 12 ? `${(x.payback_months / 12).toFixed(1)} yrs` : `${x.payback_months} mo`
}
const activeLeases = computed(() => d.value.leases.filter((l) => !l.end_date))
const rentByMonth = computed(() => {
  const by = new Map()
  for (const p of d.value.payments) by.set(p.paid_on.slice(0, 7), (by.get(p.paid_on.slice(0, 7)) || 0) + p.amount)
  return [...by].map(([month, total]) => ({ month, total }))
})
const paybackText = computed(() => {
  const m = f.value.payback_months
  if (!f.value.cost) return `${f.value.occupied}/${f.value.units} units occupied`
  if (m === 0) return 'Cost fully recovered'
  if (m === null) return 'No rent coming in'
  return `≈ ${m >= 12 ? `${(m / 12).toFixed(1)} years` : `${m} months`} to break even`
})

const leaseHeaders = [
  { title: 'Tenant', key: 'tenant_name' },
  { title: 'Unit', key: 'unit_name' },
  { title: 'Moved in', key: 'start_date' },
  { title: 'Moved out', key: 'end_date' },
  { title: 'Rent', key: 'monthly_rent', align: 'end' },
  { title: 'Total paid', key: 'total_paid', align: 'end' },
  { title: 'Status', key: 'status' },
  { title: '', key: 'actions', sortable: false, align: 'end' },
]

function openLink() {
  linkIds.value = d.value.projects.map((p) => p.id)
  dialog.value = { type: 'link' }
}
const saveLinks = () => api.put(`/properties/${d.value.property.id}/projects`, { project_ids: linkIds.value })

async function load() {
  d.value = await api.get(`/properties/${route.params.id}`)
}
watch(() => route.params.id, (id) => id && load())
onMounted(() => {
  load()
  window.addEventListener('pmis:changed', load)
})
onUnmounted(() => window.removeEventListener('pmis:changed', load))
</script>
