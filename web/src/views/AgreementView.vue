<template>
  <v-main class="bg-background">
    <div v-if="l" class="doc-wrap pa-4">
      <div class="d-flex flex-wrap ga-2 mb-4 no-print align-center">
        <v-btn variant="text" prepend-icon="mdi-arrow-left" @click="$router.back()">Back</v-btn>
        <v-spacer />
        <span class="text-body-small text-medium-emphasis mr-2">Fill in the blanks, then print. Review the terms before signing.</span>
        <v-btn color="primary" variant="flat" prepend-icon="mdi-printer" @click="print">Print / PDF</v-btn>
      </div>
      <v-theme-provider theme="light">
      <v-card class="doc pa-10" border>
        <div class="text-center mb-6">
          <div class="text-headline-small font-weight-bold">MKATABA WA PANGO LA NYUMBA</div>
          <div class="text-body-medium text-medium-emphasis">House Tenancy Agreement</div>
        </div>

        <p>Mkataba huu umefanywa leo tarehe <b>{{ date(today) }}</b> kati ya:</p>
        <p><b>MWENYE NYUMBA:</b> <span class="blank" contenteditable="true">{{ landlord }}</span>
          wa S.L.P / simu <span class="blank" contenteditable="true">&nbsp;</span> (ambaye atajulikana kama "Mwenye Nyumba"),</p>
        <p><b>NA MPANGAJI:</b> <b>{{ l.tenant_name }}</b>, kitambulisho (NIDA) Na. <span class="blank" contenteditable="true">{{ tenant?.id_number || '' }}</span>,
          simu <span class="blank" contenteditable="true">{{ l.tenant_phone || '' }}</span> (ambaye atajulikana kama "Mpangaji").</p>

        <ol class="terms">
          <li><b>Nyumba.</b> Mwenye Nyumba anampangisha Mpangaji <b>{{ l.unit_name }}</b> iliyopo <b>{{ l.property_name }}</b>{{ property?.location ? `, ${property.location}` : '' }}{{ features ? ` (${features})` : '' }}.</li>
          <li><b>Muda.</b> Upangaji unaanza tarehe <b>{{ date(l.start_date) }}</b> na utaendelea mwezi kwa mwezi hadi upande mmoja utakapotoa notisi ya maandishi ya siku <span class="blank" contenteditable="true">30</span> kabla ya kuondoka.</li>
          <li><b>Kodi.</b> Kodi ni <b>TZS {{ money(l.current_rent) }}</b> ({{ words }}) kwa mwezi, inayolipwa mapema kwa kipindi cha miezi <span class="blank" contenteditable="true">6</span> kila mara. Kodi ya kipindi kinachofuata italipwa kabla ya tarehe ya mwisho wa kipindi kilicholipiwa.</li>
          <li><b>Amana.</b> Mpangaji amelipa amana ya <b>TZS {{ money(l.deposit) }}</b>, ambayo itarudishwa mwisho wa upangaji baada ya kutoa gharama za uharibifu au madeni yoyote.</li>
          <li><b>Huduma.</b> Mpangaji atalipia umeme (LUKU), maji na huduma nyingine anazotumia, isipokuwa kama imekubaliwa vinginevyo kwa maandishi.</li>
          <li><b>Matunzo.</b> Mpangaji atatunza nyumba katika hali nzuri na kurudisha kama alivyoipokea, isipokuwa uchakavu wa kawaida. Hatafanya mabadiliko ya kimuundo bila ridhaa ya maandishi ya Mwenye Nyumba.</li>
          <li><b>Kupangisha tena.</b> Mpangaji hataruhusiwa kumpangisha mtu mwingine nyumba hii au sehemu yake bila ridhaa ya maandishi ya Mwenye Nyumba.</li>
          <li><b>Matumizi.</b> Nyumba itatumika kwa makazi tu, kwa amani, bila kuwasumbua majirani na kwa kufuata sheria.</li>
          <li><b>Ukaguzi.</b> Mwenye Nyumba anaweza kukagua nyumba kwa kutoa taarifa ya muda wa kutosha kwa Mpangaji.</li>
          <li><b>Kuvunja mkataba.</b> Kushindwa kulipa kodi kwa wakati au kuvunja masharti haya kunampa Mwenye Nyumba haki ya kusitisha mkataba kwa mujibu wa sheria.</li>
          <li><b>Masharti mengine:</b> <span class="blank wide" contenteditable="true">&nbsp;</span></li>
        </ol>

        <v-row class="mt-12">
          <v-col cols="6">
            <div class="sign">Sahihi ya Mwenye Nyumba</div>
            <div class="text-body-small mt-1">Jina: {{ landlord }}</div>
            <div class="text-body-small">Tarehe: ____________</div>
          </v-col>
          <v-col cols="6">
            <div class="sign">Sahihi ya Mpangaji</div>
            <div class="text-body-small mt-1">Jina: {{ l.tenant_name }}</div>
            <div class="text-body-small">Tarehe: ____________</div>
          </v-col>
          <v-col cols="6" class="mt-8"><div class="sign">Shahidi (Jina na sahihi)</div></v-col>
          <v-col cols="6" class="mt-8"><div class="sign">Shahidi (Jina na sahihi)</div></v-col>
        </v-row>
      </v-card>
      </v-theme-provider>
    </div>
  </v-main>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { api, session } from '../api.js'
import { date, money, todayIso, unitFeatures } from '../format.js'

const route = useRoute()
const l = ref(null)
const tenant = ref(null)
const property = ref(null)
const unit = ref(null)
const today = todayIso()
const landlord = computed(() => session.user?.full_name || '')
const features = computed(() => (unit.value ? unitFeatures(unit.value) : ''))
const print = () => window.print()

// Amount in Swahili words, e.g. 350000 → "laki tatu na elfu hamsini".
const ONES = ['', 'moja', 'mbili', 'tatu', 'nne', 'tano', 'sita', 'saba', 'nane', 'tisa']
const TENS = ['', 'kumi', 'ishirini', 'thelathini', 'arobaini', 'hamsini', 'sitini', 'sabini', 'themanini', 'tisini']
function below1000(n) {
  const parts = []
  if (n >= 100) parts.push(`mia ${ONES[Math.floor(n / 100)]}`)
  const r = n % 100
  if (r >= 10) parts.push(TENS[Math.floor(r / 10)] + (r % 10 ? ` na ${ONES[r % 10]}` : ''))
  else if (r) parts.push(ONES[r])
  return parts.join(' na ')
}
function swahili(n) {
  n = Math.round(n)
  if (!n) return 'sifuri'
  const parts = []
  const m = Math.floor(n / 1e6)
  const lakhs = Math.floor((n % 1e6) / 1e5)
  const th = Math.floor((n % 1e5) / 1000)
  const rest = n % 1000
  if (m) parts.push(`milioni ${below1000(m)}`)
  if (lakhs) parts.push(`laki ${ONES[lakhs]}`)
  if (th) parts.push(`elfu ${below1000(th)}`)
  if (rest) parts.push(below1000(rest))
  return parts.join(' na ')
}
const words = computed(() => `shilingi ${swahili(l.value.current_rent)}`)

onMounted(async () => {
  l.value = await api.get(`/leases/${route.params.id}`)
  const [t, p] = await Promise.all([api.get(`/tenants/${l.value.tenant_id}`), api.get(`/properties/${l.value.property_id}`)])
  tenant.value = t.tenant
  property.value = p.property
  unit.value = p.units.find((u) => u.id === l.value.unit_id)
})
</script>

<style scoped>
.doc-wrap { max-width: 860px; margin: 0 auto; }
.doc { line-height: 1.7; }
.terms li { margin-bottom: 8px; }
.terms { padding-left: 20px; }
.blank { display: inline-block; min-width: 140px; border-bottom: 1px dotted currentColor; padding: 0 4px; }
.blank.wide { min-width: 70%; }
.sign { border-top: 1px solid currentColor; padding-top: 6px; }
@media print { .doc { border: none !important; } .doc-wrap { padding: 0 !important; } .blank { border-bottom-style: solid; } }
</style>
