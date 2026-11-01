<template>
  <v-main class="bg-background">
    <div v-if="s" class="doc-wrap pa-4">
      <div class="d-flex ga-2 mb-4 no-print">
        <v-btn variant="text" prepend-icon="mdi-arrow-left" @click="$router.back()">Back</v-btn>
        <v-spacer />
        <v-btn color="primary" variant="flat" prepend-icon="mdi-printer" @click="print">Print / PDF</v-btn>
      </div>
      <v-theme-provider theme="light">
      <v-card class="doc pa-8" border>
        <div class="d-flex align-start mb-6">
          <div>
            <div class="text-headline-small font-weight-bold">Taarifa ya Akaunti ya Kodi</div>
            <div class="text-body-medium text-medium-emphasis">Rent account statement · as at {{ date(today) }}</div>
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
            <div class="text-label-medium text-medium-emphasis">Nyumba / Unit</div>
            <div class="text-title-medium font-weight-semibold">{{ l.unit_name }} · {{ l.property_name }}</div>
            <div class="text-body-medium">{{ date(l.start_date) }} – {{ l.end_date ? date(l.end_date) : 'sasa / now' }}</div>
          </v-col>
        </v-row>
        <StatementTable :rows="s.rows" :newest-first="false" class="border rounded-lg mb-6" />
        <div class="d-flex align-center pa-4 rounded-lg total">
          <div class="text-title-medium">{{ l.arrears ? 'Kiasi kinachodaiwa / Amount owed' : l.credit ? 'Malipo ya mbele / Paid in advance' : 'Salio / Balance' }}</div>
          <v-spacer />
          <div class="text-headline-small font-weight-bold money">TZS {{ money(l.arrears || l.credit || 0) }}</div>
        </div>
        <div class="text-body-small text-medium-emphasis mt-3">
          Imelipwa hadi / Paid until <b>{{ date(l.paid_until) }}</b> · Kodi ya sasa / Current rent {{ money(l.current_rent) }} kwa mwezi
          <template v-if="Number(l.deposit_held)"> · Amana iliyoshikiliwa / Deposit held {{ money(l.deposit_held) }}</template>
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
import StatementTable from '../components/StatementTable.vue'
import { date, money, todayIso } from '../format.js'

const route = useRoute()
const s = ref(null)
const today = todayIso()
const l = computed(() => s.value.lease)
const print = () => window.print()
onMounted(async () => (s.value = await api.get(`/leases/${route.params.id}/statement`)))
</script>

<style scoped>
.doc-wrap { max-width: 860px; margin: 0 auto; }
.total { background: color-mix(in srgb, rgb(var(--v-theme-primary)) 10%, transparent); }
@media print { .doc { border: none !important; } .doc-wrap { padding: 0 !important; } }
</style>
