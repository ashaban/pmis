<template>
  <v-main class="login">
    <div class="d-flex align-center justify-center fill-height pa-4">
      <v-card class="pa-2" width="420" elevation="4" :border="false" rounded="xl">
        <v-card-item class="text-center pt-6">
          <img src="/favicon.svg" width="56" height="56" alt="" class="mb-3" />
          <div class="text-headline-small font-weight-bold">Karibu tena</div>
          <div class="text-body-medium text-medium-emphasis mt-1">Sign in to manage your projects and rentals</div>
        </v-card-item>
        <v-card-text>
          <v-form @submit.prevent="submit">
            <v-text-field v-model="username" label="Username" prepend-inner-icon="mdi-account-outline" autocomplete="username" autofocus />
            <v-text-field v-model="password" label="Password" prepend-inner-icon="mdi-lock-outline" autocomplete="current-password"
                          :type="show ? 'text' : 'password'" :append-inner-icon="show ? 'mdi-eye-off' : 'mdi-eye'"
                          @click:append-inner="show = !show" />
            <v-alert v-if="session.notice && !error" type="info" variant="tonal" density="compact" class="mb-4" :text="session.notice" />
            <v-alert v-if="error" type="error" variant="tonal" density="compact" class="mb-4" :text="error" />
            <v-btn type="submit" color="primary" size="large" block :loading="busy">Sign in</v-btn>
          </v-form>
        </v-card-text>
      </v-card>
    </div>
  </v-main>
</template>

<script setup>
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api, session } from '../api.js'

const router = useRouter()
const route = useRoute()
const username = ref('')
const password = ref('')
const show = ref(false)
const busy = ref(false)
const error = ref('')

async function submit() {
  error.value = ''
  busy.value = true
  try {
    session.user = await api.post('/auth/login', { username: username.value, password: password.value })
    session.notice = ''
    router.replace(route.query.next || '/')
  } catch (e) {
    error.value = e.message
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
.login {
  background:
    radial-gradient(900px 500px at 10% 10%, color-mix(in srgb, rgb(var(--v-theme-primary)) 28%, transparent), transparent 70%),
    radial-gradient(700px 400px at 90% 90%, color-mix(in srgb, rgb(var(--v-theme-secondary)) 22%, transparent), transparent 70%),
    rgb(var(--v-theme-background));
}
</style>
