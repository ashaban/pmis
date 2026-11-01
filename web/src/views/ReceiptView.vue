<template>
  <v-main class="bg-background">
    <div v-if="p" class="receipt-wrap pa-4">
      <div class="d-flex ga-2 mb-4 no-print">
        <v-btn variant="text" prepend-icon="mdi-arrow-left" @click="$router.back()">Back</v-btn>
        <v-spacer />
        <v-btn color="primary" variant="flat" prepend-icon="mdi-printer" @click="print">Print</v-btn>
      </div>
      <v-theme-provider theme="light">
      <v-card class="receipt pa-8" :border="true">
        <div class="d-flex align-start mb-8">
          <div>
            <div class="text-headline-small font-weight-bold">Stakabadhi ya Kodi</div>
            <div class="text-body-medium text-medium-emphasis">Rent receipt</div>
          </div>
          <v-spacer />
          <div class="text-right">
            <div class="text-label-large text-medium-emphasis">No.</div>
            <div class="text-title-large font-weight-bold tabular">{{ String(p.id).padStart(5, '0') }}</div>
          </div>
        </div>

        <v-row dense class="mb-6">
          <v-col cols="6">
            <div class="text-label-medium text-medium-emphasis">Received from / Imepokelewa kutoka</div>
            <div class="text-title-medium font-weight-semibold">{{ p.tenant_name }}</div>
            <div v-if="p.tenant_phone" class="text-body-medium">{{ p.tenant_phone }}</div>
          </v-col>
          <v-col cols="6" class="text-right">
            <div class="text-label-medium text-medium-emphasis">Date / Tarehe</div>
            <div class="text-title-medium font-weight-semibold">{{ date(p.paid_on) }}</div>
          </v-col>
        </v-row>

        <v-table class="border rounded-lg mb-6">
          <tbody>
            <tr><td class="text-medium-emphasis">Property / Nyumba</td><td class="text-right">{{ p.property_name }}{{ p.property_location ? `, ${p.property_location}` : '' }}</td></tr>
            <tr><td class="text-medium-emphasis">Unit / Chumba</td><td class="text-right">{{ p.unit_name }}</td></tr>
            <tr><td class="text-medium-emphasis">Period / Kipindi</td><td class="text-right">{{ date(p.period_start) }} – {{ date(p.period_end) }}</td></tr>
            <tr v-if="p.months"><td class="text-medium-emphasis">Months / Miezi</td><td class="text-right">{{ num(p.months) }} × {{ money(p.amount / p.months) }}</td></tr>
            <tr v-if="p.method"><td class="text-medium-emphasis">Method / Njia</td><td class="text-right">{{ p.method }}{{ p.reference ? ` · ${p.reference}` : '' }}</td></tr>
          </tbody>
        </v-table>

        <div class="d-flex align-center pa-4 rounded-lg total">
          <div class="text-title-medium">Amount / Kiasi</div>
          <v-spacer />
          <div class="text-headline-small font-weight-bold money">TZS {{ money(p.amount) }}</div>
        </div>
        <div v-if="p.notes" class="text-body-small text-medium-emphasis mt-4" style="white-space: pre-line">{{ p.notes }}</div>

        <div class="d-flex mt-12 text-body-small text-medium-emphasis">
          <div>Next payment due: <b>{{ date(p.period_end) }}</b></div>
          <v-spacer />
          <div class="sign">Received by {{ p.received_by || '' }}</div>
        </div>
      </v-card>
      </v-theme-provider>
    </div>
  </v-main>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { api } from '../api.js'
import { date, money, num } from '../format.js'

const route = useRoute()
const p = ref(null)
const print = () => window.print()
onMounted(async () => (p.value = await api.get(`/payments/${route.params.id}`)))
</script>

<style scoped>
.receipt-wrap { max-width: 760px; margin: 0 auto; }
.total { background: color-mix(in srgb, rgb(var(--v-theme-primary)) 10%, transparent); }
.sign { border-top: 1px solid currentColor; padding-top: 6px; min-width: 200px; text-align: center; }
@media print {
  .receipt { border: none !important; box-shadow: none !important; }
  .receipt-wrap { padding: 0 !important; }
}
</style>
