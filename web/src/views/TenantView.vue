<template>
  <div v-if="d">
    <div class="d-flex align-center flex-wrap ga-3 mb-6">
      <v-btn icon="mdi-arrow-left" variant="text" to="/tenants" />
      <v-avatar :color="current ? STATUS[current.status].color : 'grey'" variant="tonal" size="52" class="text-title-large">{{ initials(t.full_name) }}</v-avatar>
      <div class="min-w-0">
        <div class="text-headline-small font-weight-bold">{{ t.full_name }}</div>
        <div class="text-body-medium text-medium-emphasis">
          <template v-if="current">{{ current.unit_name }} · {{ current.property_name }}</template>
          <template v-else>Former tenant</template>
        </div>
      </div>
      <v-spacer />
      <v-btn v-if="t.phone" variant="tonal" prepend-icon="mdi-phone" :href="`tel:${t.phone}`">{{ t.phone }}</v-btn>
      <v-btn v-if="t.phone" variant="tonal" prepend-icon="mdi-whatsapp" color="success" :href="whatsapp" target="_blank">Remind</v-btn>
      <v-btn v-edit variant="tonal" prepend-icon="mdi-pencil-outline" @click="dialog = { type: 'tenant' }">Edit</v-btn>
      <v-btn v-edit v-if="current" color="primary" variant="flat" prepend-icon="mdi-cash-plus" @click="dialog = { type: 'payment', leaseId: current.id }">Record rent</v-btn>
      <v-btn v-edit v-else color="primary" variant="flat" prepend-icon="mdi-key-chain-variant" @click="dialog = { type: 'lease' }">New tenancy</v-btn>
    </div>

    <NextPayment v-if="lease && !lease.end_date" :lease="lease">
      <v-btn v-edit color="primary" variant="flat" size="small" prepend-icon="mdi-cash-plus" @click="dialog = { type: 'payment', leaseId: lease.id }">Record rent</v-btn>
    </NextPayment>
    <v-row v-if="lease" class="mb-2">
      <v-col cols="6" md="3">
        <StatCard v-if="lease.arrears" label="Owes" :value="money(lease.arrears)" icon="mdi-alert-circle-outline" color="error"
                  :sub="lease.end_date ? 'Left without paying in full' : `${lease.months_owed} month(s) of rent`" />
        <StatCard v-else-if="lease.credit" label="Paid in advance" :value="money(lease.credit)" icon="mdi-cash-check" color="success"
                  :sub="`Covers to ${date(lease.paid_until)}`" />
        <StatCard v-else label="Balance" value="Settled" icon="mdi-check-circle-outline" color="success" :sub="`Paid to ${date(lease.paid_until)}`" />
      </v-col>
      <v-col cols="6" md="3">
        <StatCard label="Status" :value="lease.end_date ? 'Moved out' : STATUS[lease.status].label" :icon="STATUS[lease.status].icon"
                  :color="STATUS[lease.status].color" :sub="lease.end_date ? `on ${date(lease.end_date)}` : `Paid until ${date(lease.paid_until)}`" />
      </v-col>
      <v-col cols="6" md="3">
        <StatCard label="Rent / month" :value="money(lease.current_rent)" icon="mdi-calendar-month-outline"
                  :sub="lease.schedule.length > 1 ? `${lease.schedule.length} rates since move-in` : `since ${date(lease.start_date)}`" />
      </v-col>
      <v-col cols="6" md="3">
        <StatCard label="Deposit held" :value="money(lease.deposit_held)" icon="mdi-safe" color="info"
                  :sub="Number(lease.deposit) ? `Agreed ${money(lease.deposit)}` : 'No deposit agreed'" />
      </v-col>
    </v-row>

    <v-row>
      <v-col cols="12" lg="4">
        <v-card class="mb-4">
          <v-card-item><v-card-title class="text-title-large">Details</v-card-title></v-card-item>
          <v-list density="comfortable" class="py-0">
            <v-list-item prepend-icon="mdi-phone-outline" :title="t.phone || '—'" subtitle="Phone" />
            <v-list-item prepend-icon="mdi-email-outline" :title="t.email || '—'" subtitle="Email" />
            <v-list-item prepend-icon="mdi-card-account-details-outline" :title="t.id_number || '—'" subtitle="ID number" />
            <v-list-item prepend-icon="mdi-account-alert-outline" :title="t.emergency_contact || '—'" subtitle="Emergency contact" />
          </v-list>
          <v-card-text v-if="t.notes" class="text-body-medium" style="white-space: pre-line">{{ t.notes }}</v-card-text>
          <v-card-text class="pt-0">
            <div class="text-label-large text-medium-emphasis mb-2">ID copies &amp; documents</div>
            <AttachmentsList entity="tenant" :entity-id="t.id" label="Attach ID / document" />
          </v-card-text>
        </v-card>

        <v-card>
          <v-card-item><v-card-title class="text-title-large">Tenancies</v-card-title></v-card-item>
          <v-list density="comfortable" class="py-0" :selected="[lease?.id]" color="primary">
            <v-list-item v-for="l in d.leases" :key="l.id" :value="l.id" rounded="lg" class="mx-2" @click="selected = l.id">
              <template #prepend><v-icon :icon="l.end_date ? 'mdi-door-closed' : 'mdi-door-open'" :color="l.end_date ? 'grey' : STATUS[l.status].color" /></template>
              <v-list-item-title class="font-weight-semibold">{{ l.unit_name }} · {{ l.property_name }}</v-list-item-title>
              <v-list-item-subtitle>{{ date(l.start_date) }} – {{ l.end_date ? date(l.end_date) : 'now' }}</v-list-item-subtitle>
              <template #append><StatusChip :lease="l" /></template>
            </v-list-item>
          </v-list>
        </v-card>
      </v-col>

      <v-col cols="12" lg="8">
        <v-card v-if="lease">
          <v-card-item>
            <v-card-title class="text-title-large">{{ lease.unit_name }} account</v-card-title>
            <v-card-subtitle>{{ date(lease.start_date) }} – {{ lease.end_date ? date(lease.end_date) : 'now' }}</v-card-subtitle>
            <template #append>
              <div class="d-flex flex-wrap ga-1 justify-end">
                <v-btn size="small" color="primary" variant="tonal" prepend-icon="mdi-printer-outline" :to="`/leases/${lease.id}/payments-print`">Print payments</v-btn>
                <v-btn size="small" variant="text" prepend-icon="mdi-file-document-outline" :to="`/leases/${lease.id}/statement`">Statement</v-btn>
                <v-btn size="small" variant="text" prepend-icon="mdi-file-sign" :to="`/leases/${lease.id}/agreement`">Agreement</v-btn>
                <v-menu>
                  <template #activator="{ props: p }"><v-btn v-edit v-bind="p" size="small" variant="tonal" append-icon="mdi-chevron-down">Actions</v-btn></template>
                  <v-list density="compact">
                    <v-list-item v-if="!lease.end_date" prepend-icon="mdi-trending-up" title="Change rent" @click="dialog = { type: 'action', mode: 'rent' }" />
                    <v-list-item prepend-icon="mdi-scale-balance" title="Forgive or charge an amount" @click="dialog = { type: 'action', mode: 'adjustment' }" />
                    <v-list-item prepend-icon="mdi-safe" title="Deposit received / refunded" @click="dialog = { type: 'action', mode: 'deposit' }" />
                    <v-divider />
                    <v-list-item prepend-icon="mdi-pencil-outline" title="Edit tenancy" @click="dialog = { type: 'lease', lease }" />
                    <v-list-item v-if="!lease.end_date" prepend-icon="mdi-logout" title="Move out" @click="dialog = { type: 'end', lease }" />
                    <v-list-item v-if="!lease.payment_count" prepend-icon="mdi-delete-outline" title="Delete tenancy" @click="removeLease(lease)" />
                  </v-list>
                </v-menu>
              </div>
            </template>
          </v-card-item>

          <v-tabs v-model="tab" color="primary" density="compact" class="border-b">
            <v-tab v-for="x in tabs" :key="x.value" :value="x.value">
              {{ x.title }}
              <v-avatar size="22" class="ml-2 text-label-small font-weight-bold" :title="x.hint"
                        :color="x.count ? (tab === x.value ? 'primary' : 'secondary') : undefined" :variant="x.count ? 'flat' : 'tonal'">{{ x.count ?? '–' }}</v-avatar>
            </v-tab>
          </v-tabs>
          <v-window v-model="tab">
            <v-window-item value="payments">
              <PaymentsTable :items="leasePayments" :show-tenant="false" @changed="load" />
            </v-window-item>
            <v-window-item value="statement">
              <StatementTable v-if="statement" :rows="statement.rows" />
            </v-window-item>
            <v-window-item value="terms">
              <v-card-text v-if="statement">
                <div class="text-title-small font-weight-semibold mb-2">Rent schedule</div>
                <v-table density="compact" class="border rounded-lg mb-6">
                  <tbody>
                    <tr v-for="(r, i) in lease.schedule" :key="r.effective_from">
                      <td>From {{ date(r.effective_from) }}</td>
                      <td class="text-end money font-weight-semibold">{{ money(r.monthly_rent) }} / month</td>
                      <td class="text-end" style="width: 48px">
                        <v-btn v-if="i > 0" v-edit icon="mdi-delete-outline" size="x-small" variant="text" @click="removeRate(r)" />
                      </td>
                    </tr>
                  </tbody>
                </v-table>

                <div class="text-title-small font-weight-semibold mb-2">Adjustments</div>
                <v-table v-if="statement.adjustments.length" density="compact" class="border rounded-lg mb-6">
                  <tbody>
                    <tr v-for="a in statement.adjustments" :key="a.id">
                      <td class="text-no-wrap">{{ date(a.adjusted_on) }}</td>
                      <td>{{ a.reason }}</td>
                      <td class="text-end money" :class="a.amount < 0 ? 'text-success' : 'text-error'">
                        {{ a.amount < 0 ? `−${money(-a.amount)} forgiven` : `+${money(a.amount)} charged` }}
                      </td>
                      <td class="text-end" style="width: 48px"><v-btn v-edit icon="mdi-delete-outline" size="x-small" variant="text" @click="removeAdjustment(a)" /></td>
                    </tr>
                  </tbody>
                </v-table>
                <div v-else class="text-body-small text-medium-emphasis mb-6">None. Use Actions → Forgive or charge to settle differences such as an agreed discount.</div>

                <div class="text-title-small font-weight-semibold mb-2">Deposit</div>
                <v-table v-if="statement.deposit_transactions.length" density="compact" class="border rounded-lg">
                  <tbody>
                    <tr v-for="x in statement.deposit_transactions" :key="x.id">
                      <td class="text-no-wrap">{{ date(x.happened_on) }}</td>
                      <td>{{ { received: 'Received', refunded: 'Refunded', deducted: 'Kept for damage' }[x.kind] }}<span v-if="x.notes" class="text-medium-emphasis"> · {{ x.notes }}</span></td>
                      <td class="text-end money">{{ x.kind === 'received' ? '+' : '−' }}{{ money(x.amount) }}</td>
                      <td class="text-end" style="width: 48px"><v-btn v-edit icon="mdi-delete-outline" size="x-small" variant="text" @click="removeDeposit(x)" /></td>
                    </tr>
                  </tbody>
                </v-table>
                <div v-else class="text-body-small text-medium-emphasis">No deposit money recorded.</div>
              </v-card-text>
            </v-window-item>
            <v-window-item value="docs" eager>
              <v-card-text>
                <p class="text-body-small text-medium-emphasis mb-3">Signed agreement, handover photos, anything for this tenancy.</p>
                <AttachmentsList entity="lease" :entity-id="lease.id" label="Attach document" @count="docCount = $event" />
              </v-card-text>
            </v-window-item>
          </v-window>
        </v-card>
        <v-empty-state v-else icon="mdi-key-outline" title="No tenancies yet" />
      </v-col>
    </v-row>

    <TenantDialog v-if="dialog?.type === 'tenant'" :tenant="t" @close="dialog = null" @saved="load" />
    <PaymentDialog v-if="dialog?.type === 'payment'" :lease-id="dialog.leaseId" @close="dialog = null" @saved="load" />
    <LeaseDialog v-if="dialog?.type === 'lease'" :lease="dialog.lease" :tenant-id="t.id" @close="dialog = null" @saved="load" />
    <EndLeaseDialog v-if="dialog?.type === 'end'" :lease="dialog.lease" @close="dialog = null" @saved="load" />
    <LeaseActionDialog v-if="dialog?.type === 'action'" :lease="lease" :mode="dialog.mode" @close="dialog = null" @saved="load" />
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { api, confirm } from '../api.js'
import AttachmentsList from '../components/AttachmentsList.vue'
import NextPayment from '../components/NextPayment.vue'
import EndLeaseDialog from '../components/EndLeaseDialog.vue'
import LeaseActionDialog from '../components/LeaseActionDialog.vue'
import LeaseDialog from '../components/LeaseDialog.vue'
import PaymentDialog from '../components/PaymentDialog.vue'
import PaymentsTable from '../components/PaymentsTable.vue'
import StatCard from '../components/StatCard.vue'
import StatementTable from '../components/StatementTable.vue'
import StatusChip from '../components/StatusChip.vue'
import TenantDialog from '../components/TenantDialog.vue'
import { date, initials, money, STATUS } from '../format.js'

const route = useRoute()
const d = ref(null)
const dialog = ref(null)
const selected = ref(null)
const statement = ref(null)
const tab = ref('payments')
const docCount = ref(null)
// Count badge on each account tab; the terms tab counts rate changes, adjustments and deposit entries.
const tabs = computed(() => {
  const st = statement.value
  const rates = lease.value?.schedule.length ?? 0
  const adj = st?.adjustments.length ?? 0
  const dep = st?.deposit_transactions.length ?? 0
  return [
    { value: 'payments', title: 'Payments', count: leasePayments.value.length, hint: 'Payments recorded' },
    { value: 'statement', title: 'Statement', count: st?.rows.length, hint: 'Lines on the statement' },
    { value: 'terms', title: 'Rent, adjustments & deposit', count: st ? rates + adj + dep : undefined,
      hint: `${rates} rent rate${rates === 1 ? '' : 's'} · ${adj} adjustment${adj === 1 ? '' : 's'} · ${dep} deposit entr${dep === 1 ? 'y' : 'ies'}` },
    { value: 'docs', title: 'Documents', count: docCount.value ?? undefined, hint: 'Files attached' },
  ]
})

const t = computed(() => d.value.tenant)
const current = computed(() => d.value?.leases.find((l) => !l.end_date) || null)
// The account shown: the one picked in the list, else the current tenancy, else the latest.
const lease = computed(() => d.value?.leases.find((l) => l.id === selected.value) || current.value || d.value?.leases[0] || null)
const leasePayments = computed(() => d.value.payments
  .filter((p) => p.lease_id === lease.value?.id)
  .map((p) => ({ ...p, tenant_id: t.value.id, tenant_name: t.value.full_name })))

// Pre-filled WhatsApp reminder in Swahili; the phone is normalised to +255.
const whatsapp = computed(() => {
  const digits = (t.value.phone || '').replace(/\D/g, '')
  const intl = digits.startsWith('0') ? `255${digits.slice(1)}` : digits
  const l = current.value
  const text = l
    ? l.arrears
      ? `Habari ${t.value.full_name}, kodi ya ${l.unit_name} imelipwa hadi tarehe ${date(l.paid_until)}. Kiasi kinachodaiwa ni TZS ${money(l.arrears)}. Asante.`
      : `Habari ${t.value.full_name}, ukumbusho: kodi ya ${l.unit_name} inaisha tarehe ${date(l.paid_until)}. Asante.`
    : `Habari ${t.value.full_name}.`
  return `https://wa.me/${intl}?text=${encodeURIComponent(text)}`
})

async function loadStatement() {
  statement.value = lease.value ? await api.get(`/leases/${lease.value.id}/statement`) : null
}
async function load() {
  d.value = await api.get(`/tenants/${route.params.id}`)
  await loadStatement()
}

async function removeLease(l) {
  if (!(await confirm('Delete this tenancy?', 'It has no payments, so nothing else is affected.'))) return
  await api.del(`/leases/${l.id}`)
  selected.value = null
  load()
}
async function removeRate(r) {
  if (!(await confirm(`Remove the rent change of ${date(r.effective_from)}?`, 'Months from that date go back to the previous rate.'))) return
  await api.del(`/leases/${lease.value.id}/rent/${r.effective_from}`)
  load()
}
async function removeAdjustment(a) {
  if (!(await confirm('Remove this adjustment?', a.reason))) return
  await api.del(`/leases/adjustments/${a.id}`)
  load()
}
async function removeDeposit(x) {
  if (!(await confirm('Remove this deposit entry?'))) return
  await api.del(`/leases/deposits/${x.id}`)
  load()
}

watch(() => lease.value?.id, (id, old) => old !== undefined && id && loadStatement())
watch(() => route.params.id, (id) => id && load())
onMounted(() => {
  load()
  window.addEventListener('pmis:changed', load)
})
onUnmounted(() => window.removeEventListener('pmis:changed', load))
</script>
