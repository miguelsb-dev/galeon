import { useState, type FormEvent } from 'react'
import { formatPlaytime, formatRelativeDate, mediaUrl } from '../lib/media'
import { openModal, selectGame, useLibraryStore } from '../store/library'
import {
  acceptFriend,
  closeChat,
  openChat,
  removeFriend,
  requestFriend,
  sendMessage,
  useSocialStore
} from '../store/social'
import { ConfirmDialog } from './ConfirmDialog'

function FriendAvatar({
  name,
  avatarUrl,
  online,
  ingame,
  showDot = true
}: {
  name: string
  avatarUrl?: string | null
  online?: boolean
  ingame?: boolean
  showDot?: boolean
}) {
  const letter = (name || '?').slice(0, 1).toUpperCase()
  return (
    <div className={`friend-avatar ${online ? 'online' : ''}`}>
      <div className="friend-avatar-face">
        {avatarUrl ? <img src={avatarUrl} alt="" /> : <span>{letter}</span>}
      </div>
      {showDot && <i className={`status-dot ${ingame ? 'ingame' : online ? 'on' : 'off'}`} />}
    </div>
  )
}

export function RightRail() {
  const { data, ui } = useLibraryStore()
  const social = useSocialStore()
  const [friendHandle, setFriendHandle] = useState('')
  const [chatText, setChatText] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [pendingRemove, setPendingRemove] = useState<{
    friendshipId: string
    peerId: string
    handle: string
  } | null>(null)

  const profile = data.profile || { displayName: 'Capitán', handle: 'capitan', bio: '' }
  const avatar = mediaUrl(profile.avatarPath)
  const handle = (profile.handle || 'capitan').replace(/^@/, '')

  const library = data.games.filter((g) => !g.wishlist && Boolean(g.executablePath))
  const recent = [...library]
    .filter((g) => g.lastPlayedAt)
    .sort((a, b) => (b.lastPlayedAt || '').localeCompare(a.lastPlayedAt || ''))
    .slice(0, 4)

  const total = library.length
  const favs = library.filter((g) => g.favorite).length
  const wishCount = data.games.filter((g) => g.wishlist || !g.executablePath).length
  const totalHours = Math.floor(library.reduce((sum, g) => sum + (g.playtimeMinutes || 0), 0) / 60)

  const chatPeer = social.friends.find((f) => f.id === social.activeChatId)

  const onAddFriend = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setErr(null)
    try {
      await requestFriend(friendHandle)
      setFriendHandle('')
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'No se pudo añadir')
    } finally {
      setBusy(false)
    }
  }

  const onSend = async (e: FormEvent) => {
    e.preventDefault()
    try {
      await sendMessage(chatText)
      setChatText('')
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'No se pudo enviar')
    }
  }

  return (
    <aside className="right-rail">
      <button className="profile-card clickable" onClick={() => openModal('profile')}>
        <div className="avatar">
          {avatar ? <img src={avatar} alt="" /> : <span>{profile.displayName.slice(0, 1).toUpperCase()}</span>}
        </div>
        <div className="profile-meta">
          <strong>{profile.displayName}</strong>
          <span>@{handle}</span>
          {social.sessionUserId && social.profile ? (
            <em>Cuenta · @{social.profile.handle}</em>
          ) : profile.bio ? (
            <em>{profile.bio}</em>
          ) : (
            <em>Editar perfil local</em>
          )}
        </div>
      </button>

      <div className="rail-block">
        <div className="rail-head">
          <h3>Resumen</h3>
        </div>
        <div className="stat-mini">
          <div>
            <span>Juegos</span>
            <strong>{total}</strong>
          </div>
          <div>
            <span>Horas</span>
            <strong>{totalHours}</strong>
          </div>
          <div>
            <span>Wishlist</span>
            <strong>{wishCount}</strong>
          </div>
          <div>
            <span>Favoritos</span>
            <strong>{favs}</strong>
          </div>
        </div>
      </div>

      <div className={`rail-block friends-block ${social.activeChatId ? 'chat-open' : 'grow'}`}>
        <div className="rail-head">
          <h3>Amigos</h3>
          <button className="btn btn-ghost" type="button" onClick={() => openModal('social')}>
            {social.sessionUserId ? 'Cuenta' : 'Conectar'}
          </button>
        </div>

        {!social.sessionUserId ? (
          <p className="muted">Conecta una cuenta para ver amigos, estado y chat. La biblioteca sigue en local.</p>
        ) : !social.schemaReady ? (
          <p className="muted">
            Falta el esquema social en Supabase. Abre SQL Editor y ejecuta{' '}
            <code>supabase/migrations/001_social.sql</code>.
          </p>
        ) : social.activeChatId && chatPeer ? (
          <div className="rail-chat">
            <div className="rail-chat-head">
              <button type="button" className="btn btn-ghost" onClick={() => closeChat()}>
                ←
              </button>
              <FriendAvatar
                name={chatPeer.display_name}
                avatarUrl={chatPeer.avatar_url}
                online={chatPeer.online}
                ingame={chatPeer.ingame}
              />
              <div className="rail-chat-title">
                <strong>@{chatPeer.handle}</strong>
                <span>{chatPeer.lastSeenLabel}</span>
              </div>
            </div>
            <div className="chat-log rail-chat-log">
              {social.messages.map((m) => (
                <div
                  key={m.id}
                  className={`chat-bubble ${m.sender_id === social.sessionUserId ? 'mine' : ''}`}
                >
                  {m.body}
                </div>
              ))}
              {!social.messages.length && <p className="muted">Sin mensajes aún.</p>}
            </div>
            <form className="chat-compose" onSubmit={onSend}>
              <input
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Mensaje…"
                maxLength={2000}
              />
              <button className="btn btn-primary" type="submit">
                →
              </button>
            </form>
          </div>
        ) : (
          <>
            <form className="friend-add compact" onSubmit={onAddFriend}>
              <input
                value={friendHandle}
                onChange={(e) => setFriendHandle(e.target.value)}
                placeholder="@handle"
              />
              <button className="btn btn-secondary" type="submit" disabled={busy || !friendHandle.trim()}>
                +
              </button>
            </form>
            {err && <p className="form-error">{err}</p>}

            {social.incoming.length > 0 && (
              <div className="friend-requests">
                {social.incoming.map(({ friendship, from }) => (
                  <div key={friendship.id} className="friend-row">
                    <FriendAvatar name={from.display_name} avatarUrl={from.avatar_url} showDot={false} />
                    <div className="friend-meta">
                      <strong>@{from.handle}</strong>
                      <span>Solicitud pendiente</span>
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => acceptFriend(friendship.id)}
                    >
                      OK
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="friends-list">
              {!social.friends.length ? (
                <p className="muted">Añade un @handle para empezar.</p>
              ) : (
                social.friends.map((f) => (
                  <div key={f.id} className="friend-row clickable">
                    <button type="button" className="friend-main" onClick={() => openChat(f.id)}>
                      <FriendAvatar
                        name={f.display_name}
                        avatarUrl={f.avatar_url}
                        online={f.online}
                        ingame={f.ingame}
                      />
                      <div className="friend-meta">
                        <strong>@{f.handle}</strong>
                        <span>{f.lastSeenLabel}</span>
                      </div>
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost friend-remove"
                      title="Eliminar amigo"
                      onClick={(e) => {
                        e.stopPropagation()
                        setPendingRemove({
                          friendshipId: f.friendshipId,
                          peerId: f.id,
                          handle: f.handle
                        })
                      }}
                    >
                      ✕
                    </button>
                  </div>
                ))
              )}
            </div>
          </>
        )}
      </div>

      {!social.activeChatId && (
        <div className="rail-block">
          <div className="rail-head">
            <h3>Recientes</h3>
          </div>
          {!recent.length ? (
            <p className="muted">Aún no has lanzado juegos.</p>
          ) : (
            <div className="recent-list">
              {recent.map((g) => {
                const cover = mediaUrl(g.coverPath)
                return (
                  <button key={g.id} className="recent-row" onClick={() => selectGame(g.id)}>
                    <div className="recent-thumb">
                      {cover ? <img src={cover} alt="" /> : <span>{g.title.slice(0, 1)}</span>}
                    </div>
                    <div className="recent-meta">
                      <strong>{g.title}</strong>
                      <span>
                        {formatRelativeDate(g.lastPlayedAt)} · {formatPlaytime(g.playtimeMinutes)}
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingRemove)}
        title="Eliminar amigo"
        message={pendingRemove ? `¿Eliminar a @${pendingRemove.handle} de amigos?` : ''}
        confirmLabel="Eliminar"
        onCancel={() => setPendingRemove(null)}
        onConfirm={() => {
          if (!pendingRemove) return
          const { friendshipId, peerId } = pendingRemove
          setPendingRemove(null)
          void removeFriend(friendshipId, peerId)
        }}
      />
    </aside>
  )
}
