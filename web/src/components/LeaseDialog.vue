<template>
  <FormDialog :title="lease ? 'Edit tenancy' : 'New tenancy'" icon="mdi-key-chain-variant" :action="lease ? 'Save' : 'Move in'"
              :save="save" @close="$emit('close')" @saved="$emit('saved', $event)">
    <v-autocomplete v-model="form.unit_id" :items="unitItems" item-value="id" item-title="label" label="Unit"
                    prepend-inner-icon="mdi-door" :rules="[req]" :disabled="!!lease" @update:model-value="pickUnit">
      <template #item="{ props: p, item }">
        <v-list-item v-bind="p" :title="item.name" :subtitle="item.property_name" :disabled="item.occupied">
          <template #append>
            <v-chip size="x-small" :color="item.occupied ? 'grey' : 'success'" variant="tonal" label>
              {{ item.occupied ? item.occupant : 'Vacant' }}
            </v-chip>
          </template>
        </v-list-item>
      </template>
    </v-autocomplete>
    <v-combobox v-model="tenant" :items="tenants" item-value="id" item-title="full_name" label="Tenant (pick or type a new name)"
                prepend-inner-icon="mdi-account-outline" :rules="[req]" :disabled="!!lease" :return-object="true" />
    <v-text-field v-if="isNewTenant" v-model="newPhone" label="New tenant's phone" prepend-inner-icon="mdi-phone-outline" />
    <v-row dense>
      <v-col cols="12" sm="6">
        <v-text-field v-model="form.start_date" type="date" label="Move-in date" :rules="[req]" />
      </v-col>
      <v-col cols="12" sm="6">
        <v-text-field v-model.number="form.monthly_rent" type="number" label="Monthly rent" suffix="TZS" :rules="[req, positive]" />
      </v-col>
      <v-col cols="12" sm="6">
        <v-text-field v-model.number="form.deposit" type="number" label="Deposit held" suffix="TZS" :rules="[nonNegative]" />
      </v-col>
      <v-col v-if="lease" cols="12" sm="6">
        <v-text-field v-model="form.end_date" type="date" label="Moved out on" clearable hint="Leave empty while the tenant stays" persistent-hint />
      </v-col>
      <v-col cols="12">
        <v-textarea v-model="form.notes" label="Notes" />
      </v-col>
    </v-row>
  </FormDialog>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { api } from '../api.js'
import { todayIso } from '../format.js'
import FormDialog from './FormDialog.vue'
import { nonNegative, positive, req } from './rules.js'

const props = defineProps({ lease: Object, unitId: Number, tenantId: Number })
defineEmits(['close', 'saved'])

const units = ref([])
const tenants = ref([])
const tenant = ref(null)
const newPhone = ref('')
const form = reactive({
  unit_id: props.lease?.unit_id || props.unitId || null,
  start_date: props.lease?.start_date || todayIso(),
  end_date: props.lease?.end_date || null,
  monthly_rent: props.lease?.monthly_rent ?? null,
  deposit: props.lease?.deposit ?? 0,
  notes: props.lease?.notes || '',
})

const isNewTenant = computed(() => typeof tenant.value === 'string' && tenant.value.trim() !== '')
const unitItems = computed(() => units.value.map((u) => ({ ...u, label: `${u.name} · ${u.property_name}` })))

function pickUnit(id) {
  const u = units.value.find((x) => x.id === id)
  if (u?.default_rent && !props.lease) form.monthly_rent = u.default_rent
}

onMounted(async () => {
  const [allUnits, allTenants] = await Promise.all([api.get('/properties/units/all'), api.get('/tenants')])
  tenants.value = allTenants
  units.value = allUnits
    .filter((u) => u.is_active || u.id === form.unit_id)
    .map((u) => ({ ...u, occupied: !!u.lease_id && u.lease_id !== props.lease?.id }))
  if (props.lease) tenant.value = allTenants.find((t) => t.id === props.lease.tenant_id) || null
  else if (props.tenantId) tenant.value = allTenants.find((t) => t.id === props.tenantId) || null
  if (form.unit_id && !props.lease) pickUnit(form.unit_id)
})

async function save() {
  if (props.lease) return api.patch(`/leases/${props.lease.id}`, form)
  let tenantId = tenant.value?.id
  if (isNewTenant.value) {
    tenantId = (await api.post('/tenants', { full_name: tenant.value.trim(), phone: newPhone.value })).id
  }
  return api.post('/leases', { ...form, tenant_id: tenantId })
}
</script>
