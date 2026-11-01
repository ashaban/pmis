import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useTheme } from 'vuetify'

// Charts are drawn on a canvas, so print CSS cannot recolour them. While printing, hand them
// the light theme's colours instead of the on-screen (possibly dark) ones.
export function usePrintPalette() {
  const theme = useTheme()
  const printing = ref(false)
  const query = window.matchMedia('print')
  const onChange = (e) => (printing.value = e.matches)
  const before = () => (printing.value = true)
  const after = () => (printing.value = false)
  onMounted(() => {
    query.addEventListener('change', onChange)
    window.addEventListener('beforeprint', before)
    window.addEventListener('afterprint', after)
  })
  onUnmounted(() => {
    query.removeEventListener('change', onChange)
    window.removeEventListener('beforeprint', before)
    window.removeEventListener('afterprint', after)
  })
  return computed(() => (printing.value ? theme.computedThemes.value.light : theme.current.value))
}
