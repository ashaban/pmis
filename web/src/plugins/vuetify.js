import '@mdi/font/css/materialdesignicons.css'
import 'vuetify/styles'
import { createVuetify } from 'vuetify'

const shared = {
  success: '#15803d',
  warning: '#d97706',
  error: '#dc2626',
  info: '#2563eb',
}

export default createVuetify({
  theme: {
    defaultTheme: localStorage.getItem('pmis-theme') || 'system',
    themes: {
      light: {
        dark: false,
        colors: {
          ...shared,
          primary: '#0f766e',
          secondary: '#b45309',
          background: '#f4f6f8',
          surface: '#ffffff',
          'surface-variant': '#eef2f4',
          'on-surface-variant': '#334155',
        },
      },
      dark: {
        dark: true,
        colors: {
          ...shared,
          primary: '#2dd4bf',
          secondary: '#fbbf24',
          success: '#4ade80',
          warning: '#fbbf24',
          error: '#f87171',
          info: '#60a5fa',
          background: '#0b1215',
          surface: '#121b1f',
          'surface-variant': '#1b272c',
          'on-surface-variant': '#cbd5e1',
        },
      },
    },
  },
  // Browser autofill suggestions get in the way on search/filter fields, so they are off
  // everywhere; the login and password fields set their own autocomplete and keep it.
  defaults: {
    VCard: { rounded: 'lg', elevation: 0, border: true },
    VBtn: { rounded: 'lg' },
    VTextField: { autocomplete: 'suppress', variant: 'outlined', density: 'comfortable', color: 'primary' },
    VTextarea: { autocomplete: 'suppress', variant: 'outlined', density: 'comfortable', color: 'primary', rows: 2, autoGrow: true },
    VSelect: { autocomplete: 'suppress', variant: 'outlined', density: 'comfortable', color: 'primary' },
    VAutocomplete: { autocomplete: 'suppress', variant: 'outlined', density: 'comfortable', color: 'primary' },
    VCombobox: { autocomplete: 'suppress', variant: 'outlined', density: 'comfortable', color: 'primary' },
    VDataTable: { density: 'comfortable', hover: true },
    VChip: { rounded: 'lg' },
    VDialog: { maxWidth: 560 },
  },
})
