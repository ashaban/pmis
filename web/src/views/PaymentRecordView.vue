<template>
  <v-main class="bg-background">
    <div v-if="l" class="doc-wrap pa-4">
      <div class="no-print mb-4">
        <div class="d-flex align-center ga-2 mb-3">
          <v-btn variant="text" prepend-icon="mdi-arrow-left" @click="$router.back()">Back</v-btn>
          <v-spacer />
          <v-btn color="primary" variant="flat" prepend-icon="mdi-printer" :disabled="!shown.length" @click="print">Print / PDF</v-btn>
        </div>
        <v-card class="pa-4">
          <div class="d-flex flex-wrap align-center ga-2">
            <span class="text-label-large mr-2">Payments to show:</span>
            <v-chip v-for="n in quick" :key="n.label" :variant="isQuick(n.count) ? 'flat' : 'outlined'" color="primary" @click="takeLast(n.count)">{{ n.label }}</v-chip>
            <v-spacer />
            <span class="text-body-medium text-medium-emphasis">{{ shown.length }} of {{ payments.length }} selected — tick or untick rows below</span>
          </div>
          <v-switch v-model="showOwed" :disabled="!l.arrears" label="Show amount owed" color="primary" density="compact" hide-details class="mt-2" />
        </v-card>
      </div>

      <v-theme-provider theme="light">
      <v-card class="doc pa-8" border>
        <div class="d-flex align-start mb-6">
          <div>
            <div class="text-headline-small font-weight-bold">Taarifa ya Malipo ya Kodi</div>
            <div class="text-body-medium text-medium-emphasis">Rent payment record · {{ date(today) }}</div>
          </div>
          <v-spacer />
          <img src="/favicon.svg" width="40" height="40" alt="" />
        </div>

        <v-row dense class="mb-4">
          <v-col cols="6">
            <div class="text-label-medium text-medium-emphasis">Mpangaji / Tenant</div>
            <div class="text-title-medium font-weight-semibold">{{ l.tenant_name }}</div>
            <div v-if="l.tenant_phone" class="text-body-medium">{{ l.tenant_phone }}</div>
          </v-col>
          <v-col cols="6" class="text-right">
            <div class="text-label-medium text-medium-emphasis">Nyumba / House</div>
            <div class="text-title-medium font-weight-semibold">{{ l.unit_name }} · {{ l.property_name }}</div>
            <div class="text-body-medium">Kodi / Rent: {{ money(l.current_rent) }} kwa mwezi</div>
          </v-col>
        </v-row>

        <v-table density="comfortable" class="border rounded-lg mb-6">
          <thead>
            <tr>
              <th class="no-print" style="width: 40px" />
              <th>Tarehe ya malipo<br><span class="text-medium-emphasis font-weight-regular">Date paid</span></th>
              <th>Kipindi<br><span class="text-medium-emphasis font-weight-regular">Period covered</span></th>
              <th class="text-end">Kiasi (TZS)<br><span class="text-medium-emphasis font-weight-regular">Amount</span></th>
              <th>Njia / Kumb.<br><span class="text-medium-emphasis font-weight-regular">Method / Ref.</span></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="p in payments" :key="p.id" :class="{ 'no-print unpicked': !picked.has(p.id) }">
              <td class="no-print"><v-checkbox-btn :model-value="picked.has(p.id)" color="primary" density="compact" @update:model-value="toggle(p.id)" /></td>
              <td class="text-no-wrap">{{ date(p.paid_on) }}</td>
              <td class="text-no-wrap">{{ date(p.period_start) }} – {{ date(p.period_end) }}</td>
              <td class="text-end money font-weight-semibold">{{ money(p.amount) }}</td>
              <td>{{ [p.method, p.reference].filter(Boolean).join(' · ') || '—' }}</td>
            </tr>
            <tr class="font-weight-bold">
              <td class="no-print" />
              <td colspan="2">Jumla / Total ({{ shown.length }})</td>
              <td class="text-end money">{{ money(total) }}</td>
              <td />
            </tr>
          </tbody>
        </v-table>

        <div v-if="!l.end_date" class="d-flex align-center pa-4 rounded-lg next" :class="{ overdue: l.arrears }">
          <v-icon :icon="l.arrears ? 'mdi-alert-circle-outline' : 'mdi-calendar-clock'" size="32" class="mr-4" />
          <div>
            <div class="text-title-medium">{{ l.arrears ? 'Malipo yalipaswa / Payment was due' : 'Malipo yajayo / Next payment due' }}</div>
            <div class="text-body-small text-medium-emphasis">Kodi imelipwa hadi / Rent paid until {{ date(l.paid_until) }}</div>
          </div>
          <v-spacer />
          <div class="text-right">
            <div class="text-headline-small font-weight-bold">{{ date(l.paid_until) }}</div>
            <div v-if="showOwed && l.arrears" class="text-body-medium font-weight-semibold">Inadaiwa / Owed: TZS {{ money(l.arrears) }}</div>
          </div>
        </div>
        <div v-else class="pa-4 rounded-lg next">
          Mpangaji alihama tarehe / Moved out on <b>{{ date(l.end_date) }}</b><template v-if="showOwed && l.arrears"> · Inadaiwa / Owed: <b>TZS {{ money(l.arrears) }}</b></template>
        </div>

        <div class="d-flex mt-12 text-body-small text-medium-emphasis">
          <div>Imetolewa / Issued {{ date(today) }}</div>
          <v-spacer />
          <div class="sign">Sahihi / Signature</div>
        </div>
      </v-card>
      </v-theme-provider>
    </div>
  </v-main>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { api } from '../api.js'
import { date, money, todayIso } from '../format.js'

// Printable list of a tenancy's payments. You choose which payments appear (the latest few
// by default); unticked rows stay on screen for choosing but are left off the printout.
const route = useRoute()
const l = ref(null)
const payments = ref([])
const picked = ref(new Set())
const showOwed = ref(true)
const today = todayIso()
const quick = [{ label: 'Last 1', count: 1 }, { label: 'Last 3', count: 3 }, { label: 'Last 6', count: 6 }, { label: 'Last 12', count: 12 }, { label: 'All', count: Infinity }]

const shown = computed(() => payments.value.filter((p) => picked.value.has(p.id)))
const total = computed(() => shown.value.reduce((s, p) => s + p.amount, 0))

// Newest first, so "last N" is the top N.
function takeLast(n) {
  picked.value = new Set(payments.value.slice(0, n).map((p) => p.id))
}
const isQuick = (n) => shown.value.length === Math.min(n, payments.value.length) && payments.value.slice(0, n).every((p) => picked.value.has(p.id))
function toggle(id) {
  const s = new Set(picked.value)
  s.has(id) ? s.delete(id) : s.add(id)
  picked.value = s
}
const print = () => window.print()

onMounted(async () => {
  const [lease, rows] = await Promise.all([api.get(`/leases/${route.params.id}`), api.get('/payments', { lease_id: route.params.id })])
  l.value = lease
  payments.value = rows
  takeLast(Number(route.query.last) || 3)
})
</script>

<style scoped>
.doc-wrap { max-width: 860px; margin: 0 auto; }
.next { background: color-mix(in srgb, rgb(var(--v-theme-primary)) 10%, transparent); }
.next.overdue { background: color-mix(in srgb, rgb(var(--v-theme-error)) 10%, transparent); }
.unpicked td { opacity: 0.4; }
.sign { border-top: 1px solid currentColor; padding-top: 6px; min-width: 200px; text-align: center; }
@media print { .doc { border: none !important; } .doc-wrap { padding: 0 !important; } }
</style>
