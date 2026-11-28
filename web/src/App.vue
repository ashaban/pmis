<template>
  <v-app>
    <AppLayout v-if="session.user && !$route.meta.public && !$route.meta.bare">
      <router-view />
    </AppLayout>
    <router-view v-else />

    <v-snackbar v-model="ui.toast.show" :color="ui.toast.color" timeout="3500" location="bottom right" rounded="lg">
      {{ ui.toast.text }}
    </v-snackbar>

    <v-dialog v-model="ui.confirm.show" max-width="420" @after-leave="settle(false)">
      <v-card :title="ui.confirm.title" :text="ui.confirm.text">
        <template #actions>
          <v-spacer />
          <v-btn variant="text" @click="settle(false)">Cancel</v-btn>
          <v-btn :color="ui.confirm.color" variant="flat" @click="settle(true)">{{ ui.confirm.action }}</v-btn>
        </template>
      </v-card>
    </v-dialog>

    <v-dialog :model-value="idle.warning" max-width="420" persistent>
      <v-card prepend-icon="mdi-timer-sand" title="Still there?">
        <v-card-text>You will be signed out in {{ idle.secondsLeft }} seconds because there has been no activity.</v-card-text>
        <template #actions>
          <v-spacer />
          <v-btn variant="text" @click="signOut('')">Sign out</v-btn>
          <v-btn color="primary" variant="flat" @click="stayActive">Stay signed in</v-btn>
        </template>
      </v-card>
    </v-dialog>
  </v-app>
</template>

<script setup>
import { watch } from 'vue'
import { useRouter } from 'vue-router'
import { api, session, ui } from './api.js'
import AppLayout from './components/AppLayout.vue'
import { idle, startIdleWatch, stayActive, stopIdleWatch } from './idle.js'

const router = useRouter()

async function signOut(notice) {
  stopIdleWatch()
  await api.post('/auth/logout').catch(() => {})
  session.notice = notice
  session.user = null
  router.push({ name: 'login', query: { next: router.currentRoute.value.fullPath } })
}

watch(() => session.user?.id, (id) => (id ? startIdleWatch(signOut) : stopIdleWatch()), { immediate: true })

function settle(value) {
  ui.confirm.resolve?.(value)
  ui.confirm.resolve = null
  ui.confirm.show = false
}
</script>
