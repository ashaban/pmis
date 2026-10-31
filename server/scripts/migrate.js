// Applies migrations/*.sql in order, recording each in schema_migrations.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { pool } from '../src/db.js'

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'migrations')

await pool.query(`create table if not exists schema_migrations (
  version text primary key, applied_at timestamptz not null default now())`)
const { rows } = await pool.query('select version from schema_migrations')
const applied = new Set(rows.map((r) => r.version))

for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
  const version = file.replace(/\.sql$/, '')
  if (applied.has(version)) continue
  const client = await pool.connect()
  try {
    await client.query('begin')
    await client.query(fs.readFileSync(path.join(dir, file), 'utf8'))
    await client.query('insert into schema_migrations (version) values ($1)', [version])
    await client.query('commit')
    console.log(`applied ${version}`)
  } catch (err) {
    await client.query('rollback')
    console.error(`failed ${version}: ${err.message}`)
    process.exitCode = 1
    break
  } finally {
    client.release()
  }
}
await pool.end()
