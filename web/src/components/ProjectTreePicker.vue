<template>
  <v-menu v-model="menu" :close-on-content-click="false" location="bottom start" max-width="560" min-width="360">
    <template #activator="{ props: act }">
      <v-input :model-value="modelValue" :rules="rules" :hide-details="hideDetails" class="mb-1">
        <v-field v-bind="act" :label="label" :active="!!modelValue" :dirty="!!modelValue" :error="false" variant="outlined"
                 density="comfortable" color="primary" append-inner-icon="mdi-file-tree-outline" :clearable="clearable"
                 class="cursor-pointer" @click:clear.stop="$emit('update:modelValue', null)">
          <div class="v-field__input py-2">
            <div v-if="modelValue && path.length" class="d-flex flex-wrap align-center">
              <template v-for="(p, i) in path" :key="p.id">
                <v-icon v-if="i" icon="mdi-chevron-right" size="16" class="text-medium-emphasis mx-1" />
                <span :class="i === path.length - 1 ? 'font-weight-semibold' : 'text-medium-emphasis'">{{ p.name }}</span>
              </template>
            </div>
          </div>
        </v-field>
      </v-input>
    </template>
    <v-card class="pa-3">
      <ProjectTree :model-value="modelValue" :exclude="exclude" height="360" @picked="pick" />
    </v-card>
  </v-menu>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { api } from '../api.js'
import ProjectTree from './ProjectTree.vue'

// A form field that shows the chosen project as its full path ("Tuangoma › Rangi › Finishing")
// and opens a searchable project tree to choose from.
const props = defineProps({
  modelValue: Number,
  label: String,
  rules: Array,
  exclude: Number,
  hideDetails: Boolean,
  clearable: Boolean,
})
const emit = defineEmits(['update:modelValue'])

const menu = ref(false)
const projects = ref([])
const byId = computed(() => new Map(projects.value.map((p) => [p.id, p])))
const path = computed(() => {
  const out = []
  for (let p = byId.value.get(props.modelValue), guard = 0; p && guard < 50; p = byId.value.get(p.parent_id), guard++) out.unshift(p)
  return out
})

function pick(id) {
  emit('update:modelValue', id)
  menu.value = false
}

onMounted(async () => (projects.value = await api.get('/projects')))
</script>
