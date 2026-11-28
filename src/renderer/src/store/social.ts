import { useSyncExternalStore } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import type { ChatMessage, Friendship, Profile } from '../lib/supabase'
import { supabase, supabaseConfigured } from '../lib/supabase'
import { formatRelativeDate } from '../lib/media'

export type FriendRow = Profile & {
  friendshipId: string
  online: boolean
  ingame: boolean
  playing: string | null
  lastSeenAt: string | null
  lastSeenLabel: string
}

interface SocialState {
  ready: boolean
  sessionUserId: string | null
  profile: Profile | null
  friends: FriendRow[]
  incoming: Array<{ friendship: Friendship; from: Profile }>
  messages: ChatMessage[]
  activeChatId: string | null
  error: string | null
  schemaReady: boolean
}

let state: SocialState = {
  ready: false,
  sessionUserId: null,
  profile: null,
  friends: [],
  incoming: [],
  messages: [],
  activeChatId: null,
  error: null,
  schemaReady: true
}

let presenceTimer: ReturnType<typeof setInterval> | null = null
let realtimeChannel: RealtimeChannel | null = null

const listeners = new Set<() => void>()
function emit(): void {
  for (const l of listeners) l()
}
function setState(partial: Partial<SocialState>): void {
  state = { ...state, ...partial }
  emit()
}

export function subscribeSocial(cb: () => void): () => void {
  listeners.add(cb)
  return () => listeners.delete(cb)
}
export function getSocialSnapshot(): SocialState {
  return state
}
export function useSocialStore(): SocialState {
  return useSyncExternalStore(subscribeSocial, getSocialSnapshot, getSocialSnapshot)
}

function isSchemaMissing(err: unknown): boolean {
  const msg = err && typeof err === 'object' && 'message' in err ? String((err as { message: string }).message) : ''
  const code = err && typeof err === 'object' && 'code' in err ? String((err as { code: string }).code) : ''
  return code === 'PGRST205' || /Could not find the table/i.test(msg)
}

async function loadProfile(userId: string): Promise<Profile | null> {
  if (!supabase) return null
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle()
  if (error) throw error
  return data as Profile | null
}

function stopRealtime(): void {
  if (realtimeChannel && supabase) {
    void supabase.removeChannel(realtimeChannel)
    realtimeChannel = null
  }
}

function startRealtime(userId: string): void {
  if (!supabase) return
  stopRealtime()
  realtimeChannel = supabase
    .channel(`social:${userId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'friendships' },
      () => {
        void refreshFriends()
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'presence' },
      () => {
        void refreshFriends()
      }
    )
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'messages' },
      (payload) => {
        const msg = payload.new as ChatMessage
        const peer = state.activeChatId
        if (!peer) return
        if (
          (msg.sender_id === peer && msg.recipient_id === userId) ||
          (msg.sender_id === userId && msg.recipient_id === peer)
        ) {
          if (!state.messages.some((m) => m.id === msg.id)) {
            setState({ messages: [...state.messages, msg] })
          }
        }
      }
    )
    .subscribe()
}

function startPresenceHeartbeat(): void {
  if (presenceTimer) clearInterval(presenceTimer)
  presenceTimer = setInterval(() => {
    if (state.sessionUserId) void setPresence('online')
  }, 45000)
}

async function afterLogin(userId: string): Promise<void> {
  try {
    const profile = await loadProfile(userId)
    setState({ profile, schemaReady: true, error: null })
    await refreshFriends()
    await setPresence('online')
    startRealtime(userId)
    startPresenceHeartbeat()
  } catch (e) {
    if (isSchemaMissing(e)) {
      setState({
        schemaReady: false,
        error: 'Falta aplicar el SQL social en Supabase (SQL Editor).'
      })
      return
    }
    setState({ error: e instanceof Error ? e.message : 'Error social' })
  }
}

export async function initSocial(): Promise<void> {
  if (!supabaseConfigured || !supabase) {
    setState({ ready: true, error: null })
    return
  }
  try {
    const { data } = await supabase.auth.getSession()
    const userId = data.session?.user.id ?? null
    setState({ sessionUserId: userId, ready: true })
    if (userId) await afterLogin(userId)

    supabase.auth.onAuthStateChange(async (_event, session) => {
      const id = session?.user.id ?? null
      stopRealtime()
      if (presenceTimer) {
        clearInterval(presenceTimer)
        presenceTimer = null
      }
      setState({
        sessionUserId: id,
        profile: null,
        friends: [],
        incoming: [],
        messages: [],
        activeChatId: null
      })
      if (id) await afterLogin(id)
    })
  } catch (e) {
    setState({ ready: true, error: e instanceof Error ? e.message : 'Error social' })
  }
}

export async function signUp(email: string, password: string, handle: string, displayName: string) {
  if (!supabase) throw new Error('Supabase no configurado')
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { handle: handle.toLowerCase(), display_name: displayName } }
  })
  if (error) throw error
  if (!data.session) {
    throw new Error('Revisa el email para confirmar la cuenta (o desactiva confirmación en Auth → Providers).')
  }
}

export async function signIn(email: string, password: string) {
  if (!supabase) throw new Error('Supabase no configurado')
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
}

export async function signOut() {
  if (!supabase) return
  await setPresence('offline')
  stopRealtime()
  if (presenceTimer) {
    clearInterval(presenceTimer)
    presenceTimer = null
  }
  await supabase.auth.signOut()
  setState({
    sessionUserId: null,
    profile: null,
    friends: [],
    incoming: [],
    messages: [],
    activeChatId: null
  })
}

export async function refreshFriends(): Promise<void> {
  if (!supabase || !state.sessionUserId) return
  const uid = state.sessionUserId

  const { data: rows, error } = await supabase
    .from('friendships')
    .select('*')
    .or(`requester_id.eq.${uid},addressee_id.eq.${uid}`)
  if (error) {
    if (isSchemaMissing(error)) {
      setState({ schemaReady: false, error: 'Falta aplicar el SQL social en Supabase.' })
      return
    }
    throw error
  }

  const friendships = (rows || []) as Friendship[]
  const accepted = friendships.filter((f) => f.status === 'accepted')
  const pendingIn = friendships.filter((f) => f.status === 'pending' && f.addressee_id === uid)

  const friendIds = accepted.map((f) => (f.requester_id === uid ? f.addressee_id : f.requester_id))
  const incomingIds = pendingIn.map((f) => f.requester_id)
  const allIds = [...new Set([...friendIds, ...incomingIds])]

  let profiles: Profile[] = []
  if (allIds.length) {
    const { data: p, error: pe } = await supabase.from('profiles').select('*').in('id', allIds)
    if (pe) throw pe
    profiles = (p || []) as Profile[]
  }
  const byId = new Map(profiles.map((p) => [p.id, p]))

  type Pres = { user_id: string; status: string; playing_title: string | null; updated_at: string }
  const presenceMap = new Map<string, Pres>()
  if (friendIds.length) {
    const { data: pres } = await supabase.from('presence').select('*').in('user_id', friendIds)
    for (const row of (pres || []) as Pres[]) presenceMap.set(row.user_id, row)
  }

  const friends: FriendRow[] = accepted
    .map((f) => {
      const id = f.requester_id === uid ? f.addressee_id : f.requester_id
      const p = byId.get(id)
      if (!p) return null
      const pr = presenceMap.get(id)
      const online = pr?.status === 'online' || pr?.status === 'ingame'
      const ingame = pr?.status === 'ingame'
      const lastSeenAt = pr?.updated_at ?? null
      return {
        ...p,
        friendshipId: f.id,
        online: Boolean(online),
        ingame,
        playing: pr?.playing_title ?? null,
        lastSeenAt,
        lastSeenLabel: online
          ? ingame
            ? pr?.playing_title
              ? `Jugando · ${pr.playing_title}`
              : 'En partida'
            : 'En línea'
          : lastSeenAt
            ? `Últ. vez ${formatRelativeDate(lastSeenAt).toLowerCase()}`
            : 'Desconectado'
      }
    })
    .filter(Boolean) as FriendRow[]

  friends.sort((a, b) => Number(b.online) - Number(a.online) || a.handle.localeCompare(b.handle))

  setState({
    schemaReady: true,
    friends,
    incoming: pendingIn
      .map((f) => {
        const from = byId.get(f.requester_id)
        if (!from) return null
        return { friendship: f, from }
      })
      .filter(Boolean) as SocialState['incoming']
  })
}

export async function requestFriend(handle: string): Promise<void> {
  if (!supabase || !state.sessionUserId) throw new Error('Inicia sesión')
  const h = handle.replace(/^@/, '').toLowerCase().trim()
  const { data: target, error } = await supabase.from('profiles').select('*').eq('handle', h).maybeSingle()
  if (error) throw error
  if (!target) throw new Error('Usuario no encontrado')
  if (target.id === state.sessionUserId) throw new Error('No puedes añadirte a ti mismo')

  const { error: ie } = await supabase.from('friendships').insert({
    requester_id: state.sessionUserId,
    addressee_id: target.id,
    status: 'pending'
  })
  if (ie) throw ie
  await refreshFriends()
}

export async function acceptFriend(friendshipId: string): Promise<void> {
  if (!supabase) return
  const { error } = await supabase.from('friendships').update({ status: 'accepted' }).eq('id', friendshipId)
  if (error) throw error
  await refreshFriends()
}

export async function removeFriend(friendshipId: string, peerId?: string): Promise<void> {
  if (!supabase) return
  const { error } = await supabase.from('friendships').delete().eq('id', friendshipId)
  if (error) throw error
  if (peerId && state.activeChatId === peerId) {
    setState({ activeChatId: null, messages: [] })
  }
  await refreshFriends()
}

export async function setPresence(
  status: 'online' | 'away' | 'ingame' | 'offline',
  playingTitle?: string
): Promise<void> {
  if (!supabase || !state.sessionUserId) return
  await supabase.from('presence').upsert({
    user_id: state.sessionUserId,
    status,
    playing_title: playingTitle ?? null,
    updated_at: new Date().toISOString()
  })
}

export async function openChat(friendId: string): Promise<void> {
  if (!supabase || !state.sessionUserId) return
  const uid = state.sessionUserId
  const { data, error } = await supabase
    .from('messages')
    .select('*')
    .or(
      `and(sender_id.eq.${uid},recipient_id.eq.${friendId}),and(sender_id.eq.${friendId},recipient_id.eq.${uid})`
    )
    .order('created_at', { ascending: true })
    .limit(100)
  if (error) throw error
  setState({ activeChatId: friendId, messages: (data || []) as ChatMessage[] })
}

export async function sendMessage(body: string): Promise<void> {
  if (!supabase || !state.sessionUserId || !state.activeChatId) return
  const text = body.trim()
  if (!text) return
  const { data, error } = await supabase
    .from('messages')
    .insert({
      sender_id: state.sessionUserId,
      recipient_id: state.activeChatId,
      body: text
    })
    .select('*')
    .single()
  if (error) throw error
  if (!state.messages.some((m) => m.id === (data as ChatMessage).id)) {
    setState({ messages: [...state.messages, data as ChatMessage] })
  }
}

export function closeChat(): void {
  setState({ activeChatId: null, messages: [] })
}
