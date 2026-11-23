import './env.js'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import cookieParser from 'cookie-parser'
import express from 'express'
import { requireAdmin, requireAuth, requireWrite } from './auth.js'
import { errorHandler } from './http.js'
import attachmentRoutes from './routes/attachments.js'
import authRoutes from './routes/auth.js'
import dashboardRoutes from './routes/dashboard.js'
import expenseRoutes from './routes/expenses.js'
import leaseRoutes from './routes/leases.js'
import noteRoutes from './routes/notes.js'
import paymentRoutes from './routes/payments.js'
import projectRoutes from './routes/projects.js'
import propertyRoutes from './routes/properties.js'
import reportRoutes from './routes/reports.js'
import runningCostRoutes from './routes/running-costs.js'
import technicianRoutes from './routes/technicians.js'
import tenantRoutes from './routes/tenants.js'
import userRoutes from './routes/users.js'

const app = express()
app.disable('x-powered-by')
app.set('trust proxy', 'loopback')
app.use(express.json({ limit: '1mb' }))
app.use(cookieParser())

app.use('/api/auth', authRoutes)
// Notes are private to each user, so viewers may keep their own: mounted before the read-only gate.
app.use('/api/notes', requireAuth, noteRoutes)
app.use('/api', requireAuth, requireWrite)
app.use('/api/dashboard', dashboardRoutes)
app.use('/api/projects', projectRoutes)
app.use('/api/expenses', expenseRoutes)
app.use('/api/technicians', technicianRoutes)
app.use('/api/properties', propertyRoutes)
app.use('/api/tenants', tenantRoutes)
app.use('/api/leases', leaseRoutes)
app.use('/api/payments', paymentRoutes)
app.use('/api/running-costs', runningCostRoutes)
app.use('/api/attachments', attachmentRoutes)
app.use('/api/reports', reportRoutes)
app.use('/api/users', requireAdmin, userRoutes)
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }))

// In production the built Vue app is served from web/dist with history-mode fallback.
const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../web/dist')
if (fs.existsSync(dist)) {
  app.use('/assets', express.static(path.join(dist, 'assets'), { maxAge: '365d', immutable: true }))
  app.use(express.static(dist, { index: false, maxAge: 0 }))
  app.get('/{*splat}', (req, res) => res.sendFile(path.join(dist, 'index.html'), { maxAge: 0 }))
}

app.use(errorHandler)

const port = Number(process.env.PORT) || 4100
app.listen(port, '127.0.0.1', () => console.log(`PMIS listening on http://127.0.0.1:${port}`))
