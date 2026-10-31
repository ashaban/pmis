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
      <v-btn variant="tonal" prepend-icon="mdi-pencil-outline" @click="dialog = { type: 'tenant' }">Edit</v-btn>
      <v-btn v-if="current" color="primary" variant="flat" prepend-icon="mdi-cash-plus" @click="dialog = { type: 'payment', leaseId: current.id }">Record rent</v-btn>
      <v-btn v-else color="primary" variant="flat" prepend-icon="mdi-key-chain-variant" @click="dialog = { type: 'lease' }">New tenancy</v-btn>
    </div>

    <v-row class="mb-2">
      <v-col cols="6" md="3">
        <StatCard label="Status" :value="current ? STATUS[current.status].label : 'Moved out'" :icon="current ? STATUS[current.status].icon : 'mdi-logout'"
                  :color="current ? STATUS[current.status].color : 'grey'" :sub="current ? `Paid until ${date(current.paid_until)}` : ''" />
      </v-col>
      <v-col cols="6" md="3">
        <StatCard label="Rent / month" :value="current ? money(current.monthly_rent) : '—'" icon="mdi-calendar-month-outline"
                  :sub="current?.deposit ? `Deposit ${money(current.deposit)}` : ''" />
      </v-col>
      <v-col cols="6" md="3">
        <StatCard label="Arrears" :value="money(current?.arrears || 0)" icon="mdi-alert-circle-outline" :color="current?.arrears ? 'error' : 'success'"
                  :sub="current?.months_owed ? `${current.months_owed} month(s) unpaid` : 'Nothing owed'" />
      </v-col>
      <v-col cols="6" md="3">
        <StatCard label="Paid in total" :value="money(totalPaid)" icon="mdi-cash-check" color="success" :sub="`${d.payments.length} payments`" />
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
        </v-card>

        <v-card>
          <v-card-item><v-card-title class="text-title-large">Tenancies</v-card-title></v-card-item>
          <v-timeline density="compact" side="end" class="px-4 pb-4" truncate-line="both">
            <v-timeline-item v-for="l in d.leases" :key="l.id" :dot-color="l.end_date ? 'grey' : STATUS[l.status].color" size="small">
              <div class="d-flex align-start">
                <div class="flex-grow-1">
                  <router-link :to="`/properties/${l.property_id}`" class="font-weight-semibold text-decoration-none">{{ l.unit_name }} · {{ l.property_name }}</router-link>
                  <div class="text-body-small text-medium-emphasis">{{ date(l.start_date) }} – {{ l.end_date ? date(l.end_date) : 'now' }}</div>
                  <div class="text-body-small">{{ money(l.monthly_rent) }}/mo · paid {{ money(l.total_paid) }}</div>
                </div>
                <v-menu>
                  <template #activator="{ props: p }"><v-btn v-bind="p" icon="mdi-dots-vertical" size="small" variant="text" /></template>
                  <v-list density="compact">
                    <v-list-item prepend-icon="mdi-pencil-outline" title="Edit tenancy" @click="dialog = { type: 'lease', lease: l }" />
                    <v-list-item v-if="!l.end_date" prepend-icon="mdi-logout" title="Move out" @click="dialog = { type: 'end', lease: l }" />
                    <v-list-item v-if="!l.payment_count" prepend-icon="mdi-delete-outline" title="Delete" @click="removeLease(l)" />
                  </v-list>
                </v-menu>
              </div>
            </v-timeline-item>
          </v-timeline>
        </v-card>
      </v-col>
      <v-col cols="12" lg="8">
        <v-card>
          <v-card-item><v-card-title class="text-title-large">Payment history</v-card-title></v-card-item>
          <PaymentsTable :items="paymentRows" :show-tenant="false" @changed="load" />
        </v-card>
      </v-col>
    </v-row>

    <TenantDialog v-if="dialog?.type === 'tenant'" :tenant="t" @close="dialog = null" @saved="load" />
    <PaymentDialog v-if="dialog?.type === 'payment'" :lease-id="dialog.leaseId" @close="dialog = null" @saved="load" />
    <LeaseDialog v-if="dialog?.type === 'lease'" :lease="dialog.lease" :tenant-id="t.id" @close="dialog = null" @saved="load" />
    <EndLeaseDialog v-if="dialog?.type === 'end'" :lease="dialog.lease" @close="dialog = null" @saved="load" />
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { api, confirm } from '../api.js'
import EndLeaseDialog from '../components/EndLeaseDialog.vue'
import LeaseDialog from '../components/LeaseDialog.vue'
import PaymentDialog from '../components/PaymentDialog.vue'
import PaymentsTable from '../components/PaymentsTable.vue'
import StatCard from '../components/StatCard.vue'
import TenantDialog from '../components/TenantDialog.vue'
import { date, initials, money, STATUS } from '../format.js'

const route = useRoute()
const d = ref(null)
const dialog = ref(null)

const t = computed(() => d.value.tenant)
const current = computed(() => d.value.leases.find((l) => !l.end_date) || null)
const totalPaid = computed(() => d.value.payments.reduce((s, p) => s + p.amount, 0))
const paymentRows = computed(() => d.value.payments.map((p) => ({ ...p, tenant_id: t.value.id, tenant_name: t.value.full_name })))

// Pre-filled WhatsApp reminder in Swahili; the phone is normalised to +255.
const whatsapp = computed(() => {
  const digits = (t.value.phone || '').replace(/\D/g, '')
  const intl = digits.startsWith('0') ? `255${digits.slice(1)}` : digits
  const l = current.value
  const text = l
    ? l.status === 'overdue'
      ? `Habari ${t.value.full_name}, kodi ya ${l.unit_name} ilifika mwisho tarehe ${date(l.paid_until)}. Kiasi kinachodaiwa ni TZS ${money(l.arrears)}. Asante.`
      : `Habari ${t.value.full_name}, ukumbusho: kodi ya ${l.unit_name} inaisha tarehe ${date(l.paid_until)}. Asante.`
    : `Habari ${t.value.full_name}.`
  return `https://wa.me/${intl}?text=${encodeURIComponent(text)}`
})

async function removeLease(l) {
  if (!(await confirm('Delete this tenancy?', 'It has no payments, so nothing else is affected.'))) return
  await api.del(`/leases/${l.id}`)
  load()
}

async function load() {
  d.value = await api.get(`/tenants/${route.params.id}`)
}
watch(() => route.params.id, (id) => id && load())
onMounted(() => {
  load()
  window.addEventListener('pmis:changed', load)
})
onUnmounted(() => window.removeEventListener('pmis:changed', load))
</script>
