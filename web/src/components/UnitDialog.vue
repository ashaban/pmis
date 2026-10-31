<template>
  <FormDialog :title="unit ? `Edit ${unit.name}` : isGorofa ? 'Add apartment' : 'Add house / apartment'" icon="mdi-door" width="640"
              :subtitle="property.name" :save="save" @close="$emit('close')" @saved="$emit('saved', $event)">
    <v-row dense>
      <v-col cols="12" :sm="isGorofa ? 7 : 12">
        <v-text-field v-model="form.name" label="Name" placeholder="e.g. Apartment 6, 3BR A, Flat 2B" :rules="[req]" />
      </v-col>
      <v-col v-if="isGorofa" cols="12" sm="5">
        <v-select v-model="form.floor" :items="floorItems" label="Floor" :rules="[(v) => v !== null || 'Required']" />
      </v-col>
    </v-row>

    <div class="text-label-large text-medium-emphasis mb-2">Rooms</div>
    <v-row dense>
      <v-col cols="6">
        <v-text-field v-model.number="form.bedrooms" type="number" min="0" label="Bedrooms (total)" />
      </v-col>
      <v-col cols="6">
        <v-text-field v-model.number="form.master_bedrooms" type="number" min="0" label="Of which master (own toilet)"
                      :rules="[(v) => !v || !form.bedrooms || v <= form.bedrooms || 'More than total bedrooms']" />
      </v-col>
    </v-row>
    <div class="d-flex flex-wrap mb-2" style="column-gap: 24px">
      <v-checkbox v-model="form.has_living_room" label="Sitting room" color="primary" density="compact" hide-details @update:model-value="sync" />
      <v-checkbox v-model="form.has_dining" label="Dining" color="primary" density="compact" hide-details @update:model-value="sync" />
      <v-checkbox v-model="form.living_dining_combined" label="Sitting & dining combined" color="primary" density="compact" hide-details
                  @update:model-value="(v) => v && Object.assign(form, { has_living_room: true, has_dining: true })" />
      <v-checkbox v-model="form.has_kitchen" label="Kitchen" color="primary" density="compact" hide-details />
    </div>
    <div class="text-body-small text-medium-emphasis mb-4">
      {{ LAYOUTS[property.layout]?.long }}{{ isGorofa ? '' : ' — set on the property' }}
    </div>

    <v-row dense>
      <v-col cols="12" sm="6"><v-text-field v-model.number="form.default_rent" type="number" label="Asking rent / month" suffix="TZS" /></v-col>
      <v-col v-if="unit" cols="12" sm="6"><v-switch v-model="form.is_active" label="Rented out" color="primary" density="compact" /></v-col>
    </v-row>

    <v-expansion-panels variant="accordion" class="mb-4">
      <v-expansion-panel>
        <v-expansion-panel-title>
          <v-icon icon="mdi-hammer-wrench" size="18" class="mr-2" />
          Projects that built this unit only
          <v-chip v-if="form.project_ids.length" size="x-small" class="ml-2" color="primary" variant="tonal">{{ form.project_ids.length }}</v-chip>
        </v-expansion-panel-title>
        <v-expansion-panel-text>
          <p class="text-body-small text-medium-emphasis mb-2">
            Tick work done for this {{ isGorofa ? 'apartment' : 'house' }} alone (e.g. "3BRA"). Leave it empty for
            work shared by the whole {{ isGorofa ? 'gorofa' : 'compound' }}; link that on the property and it is split across units by bedrooms.
          </p>
          <ProjectTree v-model="form.project_ids" multiple height="280" />
        </v-expansion-panel-text>
      </v-expansion-panel>
    </v-expansion-panels>

    <v-textarea v-model="form.notes" label="Notes" />
  </FormDialog>
</template>

<script setup>
import { computed, reactive } from 'vue'
import { api } from '../api.js'
import { floorLabel, LAYOUTS } from '../format.js'
import FormDialog from './FormDialog.vue'
import ProjectTree from './ProjectTree.vue'
import { req } from './rules.js'

const props = defineProps({ unit: Object, property: { type: Object, required: true } })
defineEmits(['close', 'saved'])

const isGorofa = computed(() => props.property.layout === 'gorofa')
const floorItems = computed(() => Array.from({ length: props.property.floors || 1 }, (_, i) => ({ value: i, title: floorLabel(i) })))
const u = props.unit || {}
const form = reactive({
  name: u.name || '',
  floor: u.floor ?? (isGorofa.value ? 0 : null),
  bedrooms: u.bedrooms ?? null,
  master_bedrooms: u.master_bedrooms ?? 0,
  has_living_room: u.has_living_room ?? true,
  has_dining: u.has_dining ?? false,
  living_dining_combined: u.living_dining_combined ?? false,
  has_kitchen: u.has_kitchen ?? true,
  default_rent: u.default_rent ?? null,
  notes: u.notes || '',
  is_active: u.is_active ?? true,
  project_ids: (u.projects || []).map((p) => p.id),
})

// "Combined" only makes sense while both rooms are ticked.
function sync() {
  if (!form.has_living_room || !form.has_dining) form.living_dining_combined = false
}

function save() {
  const body = { ...form, master_bedrooms: form.master_bedrooms || 0, floor: isGorofa.value ? form.floor : null }
  return props.unit ? api.patch(`/properties/units/${props.unit.id}`, body) : api.post(`/properties/${props.property.id}/units`, body)
}
</script>
