import { readFileSync } from 'fs'
import pg from 'pg'

const passFile = process.env.PASS_FILE
if (!passFile) throw new Error('Set PASS_FILE to a file containing password=...')

const line = readFileSync(passFile, 'utf8').split(/\r?\n/).find((l) => l.startsWith('password='))
const password = line?.slice('password='.length)
if (!password) throw new Error('no password')

const ref = process.env.SUPABASE_PROJECT_REF
if (!ref) throw new Error('Set SUPABASE_PROJECT_REF')

const tries = [
  ['pooler6543-euw1', `postgresql://postgres.${ref}:${encodeURIComponent(password)}@aws-0-eu-west-1.pooler.supabase.com:6543/postgres`],
  ['pooler5432-euw1', `postgresql://postgres.${ref}:${encodeURIComponent(password)}@aws-0-eu-west-1.pooler.supabase.com:5432/postgres`],
  ['direct5432', `postgresql://postgres:${encodeURIComponent(password)}@db.${ref}.supabase.co:5432/postgres`],
  ['direct6543', `postgresql://postgres:${encodeURIComponent(password)}@db.${ref}.supabase.co:6543/postgres`]
]

for (const [name, cs] of tries) {
  const c = new pg.Client({
    connectionString: cs,
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 12000
  })
  try {
    await c.connect()
    const r = await c.query('select current_database() as d, current_user as u')
    console.log('OK', name, r.rows[0])
    await c.end()
    process.exit(0)
  } catch (e) {
    console.log('FAIL', name, e.message)
    try {
      await c.end()
    } catch {
      /* ignore */
    }
  }
}
process.exit(1)
