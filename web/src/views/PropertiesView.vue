<template>
  <div>
    <div class="d-flex align-center flex-wrap ga-3 mb-6">
      <div>
        <div class="text-headline-small font-weight-bold">Houses</div>
        <div class="text-body-medium text-medium-emphasis">{{ props_.length }} properties · {{ totalUnits }} units · {{ money(totalRoll) }} rent per month</div>
      </div>
      <v-spacer />
      <v-btn v-edit color="primary" variant="flat" prepend-icon="mdi-plus" @click="editing = {}">Add property</v-btn>
    </div>

    <v-row v-if="loaded">
      <v-col v-for="p in props_" :key="p.id" cols="12" md="6" xl="4">
        <v-card :to="`/properties/${p.id}`" class="h-100 overflow-hidden">
          <div class="strip" :style="{ background: p.color || 'rgb(var(--v-theme-primary))' }" />
          <v-card-item class="pt-4">
            <template #prepend>
              <span class="tile mr-2" :style="{ color: p.color }"><v-icon :icon="LAYOUTS[p.layout]?.icon || 'mdi-home-city'" /></span>
            </template>
            <v-card-title class="text-title-large font-weight-semibold">{{ p.name }}</v-card-title>
            <v-card-subtitle>{{ [layoutLabel(p), p.location].filter(Boolean).join(' · ') }}</v-card-subtitle>
            <template #append>
              <v-chip v-if="p.overdue" color="error" variant="tonal" size="small" label prepend-icon="mdi-alert-circle">{{ p.overdue }} overdue</v-chip>
              <v-chip v-else-if="p.due" color="warning" variant="tonal" size="small" label>{{ p.due }} due soon</v-chip>
              <v-chip v-else-if="p.occupied" color="success" variant="tonal" size="small" label prepend-icon="mdi-check">All paid</v-chip>
            </template>
          </v-card-item>
          <v-card-text>
            <v-row dense class="mb-3 text-center">
              <v-col cols="4">
                <div class="text-label-medium text-medium-emphasis">Occupancy</div>
                <div class="text-title-large font-weight-bold">{{ p.occupied }}/{{ p.units }}</div>
              </v-col>
              <v-col cols="4">
                <div class="text-label-medium text-medium-emphasis">Rent / month</div>
                <div class="text-title-large font-weight-bold">{{ compact(p.rent_roll) }}</div>
              </v-col>
              <v-col cols="4">
                <div class="text-label-medium text-medium-emphasis">Collected</div>
                <div class="text-title-large font-weight-bold">{{ compact(p.collected) }}</div>
              </v-col>
            </v-row>
            <RecoveryBar v-if="p.cost" :f="p" />
            <div v-else class="text-body-small text-medium-emphasis d-flex align-center ga-1">
              <v-icon icon="mdi-link-variant-off" size="16" /> Construction cost not linked
            </div>
          </v-card-text>
        </v-card>
      </v-col>
      <v-col v-if="!props_.length" cols="12">
        <v-empty-state icon="mdi-home-plus-outline" title="No houses yet" text="Add a house, then its units and tenants." />
      </v-col>
    </v-row>

    <PropertyDialog v-if="editing" @close="editing = null" @saved="(p) => $router.push(`/properties/${p.id}`)" />
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { api } from '../api.js'
import PropertyDialog from '../components/PropertyDialog.vue'
import RecoveryBar from '../components/RecoveryBar.vue'
import { compact, layoutLabel, LAYOUTS, money } from '../format.js'

const props_ = ref([])
const loaded = ref(false)
const editing = ref(null)
const totalUnits = computed(() => props_.value.reduce((s, p) => s + p.units, 0))
const totalRoll = computed(() => props_.value.reduce((s, p) => s + p.rent_roll, 0))

onMounted(async () => {
  props_.value = await api.get('/properties')
  loaded.value = true
})
</script>

<style scoped>
.strip { height: 4px; }
</style>
