import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express, { Router } from 'express'
import { one, query } from '../db.js'
import { bad, notFound, toId } from '../http.js'

// Uploaded files (receipts, contracts, ID copies) live on disk under UPLOAD_DIR; the
// attachments table indexes them. Uploads are the raw file body, so phones can send a camera
// photo straight from <input type="file"> without multipart parsing.
export const UPLOAD_DIR = process.env.UPLOAD_DIR
  || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../uploads')
const ENTITIES = ['expense', 'running_cost', 'lease', 'tenant', 'property']
const MAX_BYTES = 15 * 1024 * 1024
const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/heic': '.heic', 'application/pdf': '.pdf' }

const r = Router()

r.get('/', async (req, res) => {
  if (!ENTITIES.includes(req.query.entity)) throw bad('Unknown record type')
  const { rows } = await query(`select a.*, u.full_name as uploaded_by from attachments a left join users u on u.id = a.created_by
    where entity = $1 and entity_id = $2 order by created_at`, [req.query.entity, toId(req.query.entity_id)])
  res.json(rows)
})

r.post('/', express.raw({ type: () => true, limit: MAX_BYTES }), async (req, res) => {
  const { entity, entity_id: entityId, filename } = req.query
  if (!ENTITIES.includes(entity)) throw bad('Unknown record type')
  const mime = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase()
  if (!EXT[mime]) throw bad('Only photos (JPG, PNG, WebP, HEIC) and PDFs can be attached')
  if (!Buffer.isBuffer(req.body) || !req.body.length) throw bad('The file is empty')
  fs.mkdirSync(UPLOAD_DIR, { recursive: true })
  const stored = `${crypto.randomUUID()}${EXT[mime]}`
  fs.writeFileSync(path.join(UPLOAD_DIR, stored), req.body, { mode: 0o600 })
  const row = await one(`insert into attachments (entity, entity_id, filename, mime, size_bytes, stored_name, created_by)
    values ($1, $2, $3, $4, $5, $6, $7) returning *`,
  [entity, toId(entityId), String(filename || `file${EXT[mime]}`).slice(0, 200), mime, req.body.length, stored, req.user.id])
  res.status(201).json(row)
})

r.get('/:id/file', async (req, res) => {
  const a = await one('select * from attachments where id = $1', [toId(req.params.id)])
  if (!a) throw notFound('File')
  res.setHeader('Content-Type', a.mime)
  res.setHeader('Content-Disposition', `${req.query.download ? 'attachment' : 'inline'}; filename*=UTF-8''${encodeURIComponent(a.filename)}`)
  res.setHeader('Cache-Control', 'private, max-age=86400')
  res.sendFile(path.join(UPLOAD_DIR, a.stored_name))
})

r.delete('/:id', async (req, res) => {
  const a = await one('delete from attachments where id = $1 returning stored_name', [toId(req.params.id)])
  if (a) fs.rmSync(path.join(UPLOAD_DIR, a.stored_name), { force: true })
  res.json({ ok: true })
})

export default r
