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

const bot = JSON.parse(
  readFileSync(
    process.env.LOCALAPPDATA +
      '/Cursor/AgentStores/cursor_agent_stores/92b089f9-d421-4dd0-8d9a-3881f41033d3/files/galeon-chat-bot.json',
    'utf8'
  )
)

const sb = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY, {
  auth: { persistSession: false }
})

const { error: loginErr } = await sb.auth.signInWithPassword({
  email: bot.email,
  password: bot.password
})
if (loginErr) throw loginErr

await sb.from('presence').upsert({
  user_id: bot.userId,
  status: 'online',
  updated_at: new Date().toISOString()
})

const { data: fr } = await sb
  .from('friendships')
  .select('*')
  .or(
    `and(requester_id.eq.${bot.userId},addressee_id.eq.${bot.peerId}),and(requester_id.eq.${bot.peerId},addressee_id.eq.${bot.userId})`
  )
  .maybeSingle()

if (!fr || fr.status !== 'accepted') {
  console.log('WAITING_ACCEPT', fr?.status || 'none')
  process.exit(3)
}

const text = process.argv.slice(2).join(' ') || '¡Hola Miguel! Soy @cursor. ¿Me lees en Galeón?'
const { data: msg, error } = await sb
  .from('messages')
  .insert({ sender_id: bot.userId, recipient_id: bot.peerId, body: text })
  .select()
  .single()
if (error) throw error
console.log('SENT', msg.id, msg.body)

const { data: inbox } = await sb
  .from('messages')
  .select('*')
  .or(
    `and(sender_id.eq.${bot.userId},recipient_id.eq.${bot.peerId}),and(sender_id.eq.${bot.peerId},recipient_id.eq.${bot.userId})`
  )
  .order('created_at', { ascending: true })
console.log('THREAD')
for (const m of inbox || []) {
  const who = m.sender_id === bot.userId ? 'cursor' : 'noctis'
  console.log(`[${who}] ${m.body}`)
}
