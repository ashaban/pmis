import '@fontsource-variable/inter'
import { createApp } from 'vue'
import { canEdit } from './api.js'
import App from './App.vue'
import DateField from './components/DateField.vue'
import vuetify from './plugins/vuetify.js'
import router from './router.js'
import './styles.css'

const app = createApp(App).use(vuetify).use(router)
app.component('DateField', DateField)

// v-edit hides an element from read-only (viewer) accounts; the server refuses their writes anyway.
app.directive('edit', {
  mounted: (el) => { if (!canEdit()) el.style.display = 'none' },
  updated: (el) => { if (!canEdit()) el.style.display = 'none' },
})
app.mount('#app')

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}))
}
