import { readFileSync } from 'fs'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'
import dns from 'dns'
import pg from 'pg'

dns.setDefaultResultOrder('ipv6first')

const __dirname = dirname(fileURLToPath(import.meta.url))
const sql = readFileSync(join(__dirname, '../supabase/migrations/001_social.sql'), 'utf8')

const passFile = process.env.PASS_FILE
if (!passFile) {
  console.error('Set PASS_FILE to a file containing password=...')
  process.exit(1)
}

const line = readFileSync(passFile, 'utf8').split(/\r?\n/).find((l) => l.startsWith('password='))
const password = line?.slice('password='.length)
if (!password) {
  console.error('Missing password')
  process.exit(1)
}

const ref = process.env.SUPABASE_PROJECT_REF
if (!ref) {
  console.error('Set SUPABASE_PROJECT_REF')
  process.exit(1)
}

const hostOverride = process.env.SUPABASE_DB_HOST // optional IP/hostname override

const tries = [
  ...(hostOverride
    ? [
        {
          name: 'host-override',
          config: {
            host: hostOverride,
            port: Number(process.env.SUPABASE_DB_PORT || 5432),
            user: 'postgres',
            password,
            database: 'postgres',
            ssl: { rejectUnauthorized: false },
            connectionTimeoutMillis: 20000
          }
        }
      ]
    : []),
  {
    name: 'hostname-ipv6first',
    config: {
      host: `db.${ref}.supabase.co`,
      port: 5432,
      user: 'postgres',
      password,
      database: 'postgres',
      ssl: { rejectUnauthorized: false },
      connectionTimeoutMillis: 20000
    }
  }
]

for (const t of tries) {
  const client = new pg.Client(t.config)
  try {
    await client.connect()
    await client.query(sql)
    console.log('MIGRATION_OK', t.name)
    await client.end()
    process.exit(0)
  } catch (err) {
    console.error('FAIL', t.name, err.message)
    try {
      await client.end()
    } catch {
      /* ignore */
    }
  }
}
process.exit(1)
