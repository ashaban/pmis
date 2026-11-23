<template>
  <v-navigation-drawer v-model="drawer" :rail="rail && !mobile" :permanent="!mobile" width="264" class="nav">
    <div class="d-flex align-center pa-4 ga-3" :class="{ 'justify-center px-2': rail && !mobile }">
      <img src="/favicon.svg" width="36" height="36" alt="" />
      <div v-if="!rail || mobile" class="min-w-0">
        <div class="text-title-medium font-weight-bold">PMIS</div>
        <div class="text-label-small text-medium-emphasis">Projects &amp; Rentals</div>
      </div>
    </div>

    <v-list nav density="comfortable" color="primary" class="px-2">
      <template v-for="group in nav" :key="group.title">
        <v-list-subheader v-if="!rail || mobile" class="text-label-small text-uppercase">{{ group.title }}</v-list-subheader>
        <v-divider v-else class="my-2" />
        <v-list-item v-for="item in group.items" :key="item.to" :to="item.to" :exact="item.to === '/'"
                     :prepend-icon="item.icon" :title="item.title" rounded="lg" />
      </template>
    </v-list>

    <template #append>
      <v-list nav density="comfortable" class="px-2 pb-2">
        <v-list-item prepend-icon="mdi-cog-outline" title="Settings" to="/settings" rounded="lg" />
      </v-list>
    </template>
  </v-navigation-drawer>

  <v-app-bar flat border="b" density="comfortable" class="no-print">
    <v-app-bar-nav-icon @click="mobile ? (drawer = !drawer) : (rail = !rail)" />
    <v-app-bar-title class="text-title-large font-weight-semibold">{{ $route.meta.title }}</v-app-bar-title>
    <template #append>
      <v-menu>
        <template #activator="{ props }">
          <v-btn v-edit v-bind="props" color="primary" variant="flat" prepend-icon="mdi-plus" class="mr-2">
            <span class="d-none d-sm-inline">Record</span>
          </v-btn>
        </template>
        <v-list density="compact" min-width="220">
          <v-list-item prepend-icon="mdi-cash-plus" title="Rent payment" @click="quick = 'payment'" />
          <v-list-item prepend-icon="mdi-receipt-text-plus-outline" title="Project expense" @click="quick = 'expense'" />
          <v-list-item prepend-icon="mdi-wrench-clock" title="Running cost (repairs, LUKU…)" @click="quick = 'running'" />
          <v-list-item prepend-icon="mdi-account-plus-outline" title="New tenancy" @click="quick = 'lease'" />
        </v-list>
      </v-menu>
      <v-btn :icon="themeIcon" variant="text" :title="`Theme: ${themeName}`" @click="cycleTheme" />
      <v-menu>
        <template #activator="{ props }">
          <v-btn v-bind="props" icon variant="text" class="mr-1">
            <v-avatar color="primary" variant="tonal" size="34" class="text-label-large">{{ initials(session.user?.full_name) }}</v-avatar>
          </v-btn>
        </template>
        <v-list density="compact" min-width="200">
          <v-list-item :title="session.user?.full_name" :subtitle="session.user?.username" />
          <v-divider />
          <v-list-item prepend-icon="mdi-cog-outline" title="Settings" to="/settings" />
          <v-list-item prepend-icon="mdi-logout" title="Sign out" @click="logout" />
        </v-list>
      </v-menu>
    </template>
  </v-app-bar>

  <v-main>
    <div class="page pa-4 pa-md-6">
      <slot />
    </div>
  </v-main>

  <PaymentDialog v-if="quick === 'payment'" @close="quick = null" @saved="onSaved" />
  <ExpenseDialog v-if="quick === 'expense'" @close="quick = null" @saved="onSaved" />
  <LeaseDialog v-if="quick === 'lease'" @close="quick = null" @saved="onSaved" />
  <RunningCostDialog v-if="quick === 'running'" @close="quick = null" @saved="onSaved" />
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useDisplay, useTheme } from 'vuetify'
import { api, session } from '../api.js'
import { initials } from '../format.js'
import ExpenseDialog from './ExpenseDialog.vue'
import LeaseDialog from './LeaseDialog.vue'
import PaymentDialog from './PaymentDialog.vue'
import RunningCostDialog from './RunningCostDialog.vue'

const { mobile } = useDisplay()
const theme = useTheme()
const router = useRouter()
const drawer = ref(!mobile.value)
const rail = ref(localStorage.getItem('pmis-rail') === '1')
const quick = ref(null)

const nav = [
  { title: 'Overview', items: [{ title: 'Dashboard', icon: 'mdi-view-dashboard-outline', to: '/' }] },
  {
    title: 'Rentals',
    items: [
      { title: 'Houses', icon: 'mdi-home-city-outline', to: '/properties' },
      { title: 'Wapangaji', icon: 'mdi-account-group-outline', to: '/tenants' },
      { title: 'Rent payments', icon: 'mdi-cash-multiple', to: '/payments' },
      { title: 'Running costs', icon: 'mdi-wrench-clock', to: '/running-costs' },
    ],
  },
  {
    title: 'Projects',
    items: [
      { title: 'Projects', icon: 'mdi-hammer-wrench', to: '/projects' },
      { title: 'Expenditure report', icon: 'mdi-file-chart-outline', to: '/expenses' },
      { title: 'Material prices', icon: 'mdi-chart-line', to: '/prices' },
      { title: 'Mafundi', icon: 'mdi-account-hard-hat-outline', to: '/technicians' },
    ],
  },
  { title: 'Reports', items: [{ title: 'Annual report', icon: 'mdi-file-chart-check-outline', to: '/reports/annual' }] },
  { title: 'Personal', items: [{ title: 'Notes', icon: 'mdi-note-text-outline', to: '/notes' }] },
]

const THEMES = ['system', 'light', 'dark']
const themeName = ref(localStorage.getItem('pmis-theme') || 'system')
const themeIcon = computed(() => ({ system: 'mdi-theme-light-dark', light: 'mdi-weather-sunny', dark: 'mdi-weather-night' })[themeName.value])
function cycleTheme() {
  themeName.value = THEMES[(THEMES.indexOf(themeName.value) + 1) % THEMES.length]
  theme.change(themeName.value)
  localStorage.setItem('pmis-theme', themeName.value)
}

watch(rail, (v) => localStorage.setItem('pmis-rail', v ? '1' : '0'))

// Quick-record dialogs live here so they work from every page; pages refresh on this event.
const onSaved = () => window.dispatchEvent(new Event('pmis:changed'))

async function logout() {
  await api.post('/auth/logout')
  session.user = null
  router.push({ name: 'login' })
}
</script>

<style scoped>
.nav :deep(.v-list-item--active) { font-weight: 600; }
</style>
