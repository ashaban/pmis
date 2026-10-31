<template>
  <FormDialog :title="property ? 'Edit property' : 'Add property'" icon="mdi-home-city-outline" width="620" :save="save"
              @close="$emit('close')" @saved="$emit('saved', $event)">
    <v-text-field v-model="form.name" label="Name" placeholder="e.g. Kinyerezi, P17119, Mbezi Gorofa" :rules="[req]" />

    <div class="text-label-large text-medium-emphasis mb-2">What is it?</div>
    <v-item-group v-model="form.layout" mandatory class="mb-4">
      <v-row dense>
        <v-col v-for="(l, key) in LAYOUTS" :key="key" cols="12" sm="4">
          <v-item v-slot="{ isSelected, toggle }" :value="key">
            <v-card :color="isSelected ? 'primary' : undefined" :variant="isSelected ? 'tonal' : 'outlined'" class="h-100 pa-3 text-center" @click="toggle">
              <v-icon :icon="l.icon" size="28" class="mb-1" />
              <div class="text-label-large font-weight-semibold">{{ l.label }}</div>
              <div class="text-body-small text-medium-emphasis">{{ hints[key] }}</div>
            </v-card>
          </v-item>
        </v-col>
      </v-row>
    </v-item-group>

    <v-row dense>
      <v-col v-if="form.layout === 'gorofa'" cols="12" sm="4">
        <v-text-field v-model.number="form.floors" type="number" min="1" label="Floors (incl. ground)" :rules="[req, positive]" />
      </v-col>
      <v-col cols="12" :sm="form.layout === 'gorofa' ? 8 : 12">
        <v-text-field v-model="form.location" label="Location" prepend-inner-icon="mdi-map-marker-outline" />
      </v-col>
    </v-row>
    <v-textarea v-model="form.description" label="Description" />
    <div class="text-label-large text-medium-emphasis mb-2">Colour</div>
    <div class="d-flex ga-2 flex-wrap mb-2">
      <v-btn v-for="c in PROPERTY_COLORS" :key="c" :color="c" icon size="32" variant="flat" @click="form.color = c">
        <v-icon v-if="form.color === c" icon="mdi-check" size="18" color="white" />
      </v-btn>
    </div>
  </FormDialog>
</template>

<script setup>
import { reactive } from 'vue'
import { api } from '../api.js'
import { LAYOUTS, PROPERTY_COLORS } from '../format.js'
import FormDialog from './FormDialog.vue'
import { positive, req } from './rules.js'

const props = defineProps({ property: Object })
defineEmits(['close', 'saved'])
const hints = {
  standalone: 'One house, nobody else on the plot',
  compound: 'Several houses on one plot',
  gorofa: 'Apartments on floors',
}
const form = reactive({
  name: props.property?.name || '',
  layout: props.property?.layout || 'standalone',
  floors: props.property?.floors ?? null,
  location: props.property?.location || '',
  description: props.property?.description || '',
  color: props.property?.color || PROPERTY_COLORS[0],
})
function save() {
  const body = { ...form, floors: form.layout === 'gorofa' ? form.floors : null }
  return props.property ? api.patch(`/properties/${props.property.id}`, body) : api.post('/properties', body)
}
</script>
