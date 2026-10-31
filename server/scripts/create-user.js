// npm run user:create -- <username> "<Full Name>"   (prompts for the password)
import readline from 'node:readline/promises'
import { hashPassword } from '../src/auth.js'
import { pool } from '../src/db.js'

const [username, fullName] = process.argv.slice(2)
if (!username) {
  console.error('usage: npm run user:create -- <username> "<Full Name>"')
  process.exit(1)
}
const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
const password = process.env.PMIS_PASSWORD || (await rl.question('Password: '))
rl.close()
if (password.length < 6) {
  console.error('Password must be at least 6 characters')
  process.exit(1)
}
await pool.query(`insert into users (full_name, username, password_hash) values ($1, $2, $3)
  on conflict (username) do update set password_hash = excluded.password_hash, password_algo = 'bcrypt', is_active = true`,
  [fullName || username, username, await hashPassword(password)])
console.log(`User ${username} saved.`)
await pool.end()
