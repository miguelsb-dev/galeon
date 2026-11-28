/**
 * Internal social smoke test (2 users → friend → chat → presence).
 * Requires: schema applied + Auth email confirmation OFF (or users already confirmed).
 */
import { createClient } from '@supabase/supabase-js'
import { readFileSync } from 'fs'

const env = Object.fromEntries(
  readFileSync(new URL('../.env', import.meta.url), 'utf8')
    .split(/\r?\n/)
    .filter((l) => l && !l.startsWith('#'))
    .map((l) => {
      const i = l.indexOf('=')
      return [l.slice(0, i), l.slice(i + 1)]
    })
)

const url = env.VITE_SUPABASE_URL
const key = env.VITE_SUPABASE_ANON_KEY
const stamp = Date.now().toString(36)
const pass = 'TestPass1!'

function client() {
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg)
}

async function ensureUser(label, handle) {
  const email = `${handle}.${stamp}@galeon.test`
  const sb = client()
  const { data, error } = await sb.auth.signUp({
    email,
    password: pass,
    options: { data: { handle, display_name: label } }
  })
  if (error) throw new Error(`${label} signup: ${error.message}`)
  if (!data.session) {
    throw new Error(
      'Signup sin sesión: desactiva "Confirm email" en Authentication → Providers → Email'
    )
  }
  // wait for trigger profile
  for (let i = 0; i < 10; i++) {
    const { data: p } = await sb.from('profiles').select('*').eq('id', data.user.id).maybeSingle()
    if (p) return { sb, user: data.user, profile: p, email }
    await new Promise((r) => setTimeout(r, 400))
  }
  throw new Error(`${label}: profile trigger no creó fila`)
}

const { data: probe, error: probeErr } = await client().from('profiles').select('id').limit(1)
if (probeErr) {
  console.error('SCHEMA_MISSING', probeErr.message)
  process.exit(2)
}
console.log('schema ok', probe?.length ?? 0)

const a = await ensureUser('Alpha', `alpha_${stamp.slice(-5)}`)
const b = await ensureUser('Bravo', `bravo_${stamp.slice(-5)}`)
console.log('users', a.profile.handle, b.profile.handle)

const { error: frErr } = await a.sb.from('friendships').insert({
  requester_id: a.user.id,
  addressee_id: b.user.id,
  status: 'pending'
})
assert(!frErr, `friend request: ${frErr?.message}`)

const { data: pending } = await b.sb.from('friendships').select('*').eq('addressee_id', b.user.id)
assert(pending?.length === 1, 'pending request missing')

const { error: acErr } = await b.sb
  .from('friendships')
  .update({ status: 'accepted' })
  .eq('id', pending[0].id)
assert(!acErr, `accept: ${acErr?.message}`)

await a.sb.from('presence').upsert({
  user_id: a.user.id,
  status: 'ingame',
  playing_title: 'Bloodborne',
  updated_at: new Date().toISOString()
})
await b.sb.from('presence').upsert({
  user_id: b.user.id,
  status: 'online',
  updated_at: new Date().toISOString()
})

const { data: pres } = await b.sb.from('presence').select('*').eq('user_id', a.user.id).single()
assert(pres?.status === 'ingame', 'presence not visible to friend')
console.log('presence', pres.status, pres.playing_title)

const { data: msg, error: msgErr } = await a.sb
  .from('messages')
  .insert({ sender_id: a.user.id, recipient_id: b.user.id, body: 'hola desde test' })
  .select('*')
  .single()
assert(!msgErr, `message: ${msgErr?.message}`)

const { data: inbox } = await b.sb
  .from('messages')
  .select('*')
  .eq('recipient_id', b.user.id)
  .order('created_at', { ascending: false })
  .limit(1)
assert(inbox?.[0]?.body === 'hola desde test', 'chat not received')

console.log('SOCIAL_TEST_OK', {
  a: a.profile.handle,
  b: b.profile.handle,
  messageId: msg.id
})
