import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'
import vuetify from 'vite-plugin-vuetify'

export default defineConfig({
  plugins: [vue(), vuetify({ autoImport: true })],
  server: {
    port: 5180,
    proxy: { '/api': 'http://127.0.0.1:4100' },
  },
  build: { chunkSizeWarningLimit: 1500 },
})
