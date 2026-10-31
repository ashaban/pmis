import { createRouter, createWebHistory } from 'vue-router'
import { loadSession, session } from './api.js'

const routes = [
  { path: '/login', name: 'login', component: () => import('./views/LoginView.vue'), meta: { public: true } },
  { path: '/', name: 'dashboard', component: () => import('./views/DashboardView.vue'), meta: { title: 'Dashboard' } },
  { path: '/properties', name: 'properties', component: () => import('./views/PropertiesView.vue'), meta: { title: 'Houses' } },
  { path: '/properties/:id', name: 'property', component: () => import('./views/PropertyView.vue'), meta: { title: 'House' } },
  { path: '/tenants', name: 'tenants', component: () => import('./views/TenantsView.vue'), meta: { title: 'Wapangaji' } },
  { path: '/tenants/:id', name: 'tenant', component: () => import('./views/TenantView.vue'), meta: { title: 'Mpangaji' } },
  { path: '/payments', name: 'payments', component: () => import('./views/PaymentsView.vue'), meta: { title: 'Rent payments' } },
  { path: '/payments/:id/receipt', name: 'receipt', component: () => import('./views/ReceiptView.vue'), meta: { title: 'Receipt', bare: true } },
  { path: '/projects', name: 'projects', component: () => import('./views/ProjectsView.vue'), meta: { title: 'Projects' } },
  { path: '/projects/:id', name: 'project', component: () => import('./views/ProjectView.vue'), meta: { title: 'Project' } },
  { path: '/expenses', name: 'expenses', component: () => import('./views/ExpensesView.vue'), meta: { title: 'Expenditure report' } },
  { path: '/technicians', name: 'technicians', component: () => import('./views/TechniciansView.vue'), meta: { title: 'Mafundi' } },
  { path: '/settings', name: 'settings', component: () => import('./views/SettingsView.vue'), meta: { title: 'Settings' } },
  { path: '/:pathMatch(.*)*', redirect: '/' },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 }),
})

router.beforeEach(async (to) => {
  if (!session.checked) await loadSession()
  if (!to.meta.public && !session.user) return { name: 'login', query: to.fullPath !== '/' ? { next: to.fullPath } : {} }
  if (to.name === 'login' && session.user) return { name: 'dashboard' }
})

router.afterEach((to) => {
  document.title = to.meta.title ? `${to.meta.title} · PMIS` : 'PMIS · Projects & Rentals'
})

window.addEventListener('pmis:signed-out', () => {
  if (!router.currentRoute.value.meta.public) router.push({ name: 'login' })
})

export default router
