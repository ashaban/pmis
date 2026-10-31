<template>
  <v-card class="h-100" :to="to">
    <v-card-text class="d-flex align-start ga-4 pa-5">
      <span class="tile" :class="`text-${color}`"><v-icon :icon="icon" /></span>
      <div class="min-w-0 flex-grow-1">
        <div class="text-label-large text-medium-emphasis">{{ label }}</div>
        <div class="font-weight-bold tabular mt-1 text-truncate" :class="String(value).length > 11 ? 'text-title-large' : 'text-headline-small'"
             :title="title || String(value)">{{ value }}</div>
        <div v-if="sub || $slots.sub" class="text-body-small text-medium-emphasis mt-1"><slot name="sub">{{ sub }}</slot></div>
      </div>
    </v-card-text>
  </v-card>
</template>

<script setup>
defineProps({ label: String, value: [String, Number], sub: String, icon: String, color: { type: String, default: 'primary' }, to: [String, Object], title: String })
</script>
