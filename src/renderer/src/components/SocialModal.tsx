import { useState, type FormEvent } from 'react'
import { closeModal, useLibraryStore } from '../store/library'
import {
  acceptFriend,
  closeChat,
  openChat,
  requestFriend,
  sendMessage,
  signIn,
  signOut,
  signUp,
  useSocialStore
} from '../store/social'
import { supabaseConfigured } from '../lib/supabase'

export function SocialModal() {
  const { ui } = useLibraryStore()
  const social = useSocialStore()
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [handle, setHandle] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [friendHandle, setFriendHandle] = useState('')
  const [chatText, setChatText] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  if (ui.modal !== 'social') return null

  const onAuth = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setErr(null)
    try {
      if (mode === 'login') await signIn(email.trim(), password)
      else await signUp(email.trim(), password, handle.trim(), displayName.trim() || handle.trim())
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Error de acceso')
    } finally {
      setBusy(false)
    }
  }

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
    <div className="modal-backdrop" onClick={closeModal}>
      <div className="modal modal-wide" onClick={(e) => e.stopPropagation()}>
        <h2>Amigos</h2>
        {!supabaseConfigured ? (
          <p>Supabase no está configurado (.env).</p>
        ) : !social.sessionUserId ? (
          <>
            <p>Cuenta Galeón para amigos y chat. La biblioteca sigue siendo local.</p>
            <div className="seg" style={{ marginBottom: 12 }}>
              <button className={mode === 'login' ? 'active' : ''} type="button" onClick={() => setMode('login')}>
                Entrar
              </button>
              <button
                className={mode === 'register' ? 'active' : ''}
                type="button"
                onClick={() => setMode('register')}
              >
                Crear cuenta
              </button>
            </div>
            <form className="form-grid" onSubmit={onAuth}>
              {mode === 'register' && (
                <>
                  <div className="field">
                    <label>Nombre</label>
                    <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} required />
                  </div>
                  <div className="field">
                    <label>@handle</label>
                    <input
                      value={handle}
                      onChange={(e) => setHandle(e.target.value.toLowerCase())}
                      pattern="[a-z0-9._]{3,20}"
                      required
                    />
                  </div>
                </>
              )}
              <div className="field full">
                <label>Email</label>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </div>
              <div className="field full">
                <label>Contraseña</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={6}
                  required
                />
              </div>
              {err && <p className="form-error full">{err}</p>}
              <div className="modal-actions full">
                <button type="button" className="btn btn-ghost" onClick={closeModal}>
                  Cerrar
                </button>
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  {mode === 'login' ? 'Entrar' : 'Registrarse'}
                </button>
              </div>
            </form>
          </>
        ) : social.activeChatId ? (
          <>
            <p>
              Chat con @
              {social.friends.find((f) => f.id === social.activeChatId)?.handle || 'amigo'}
            </p>
            <div className="chat-log">
              {social.messages.map((m) => (
                <div
                  key={m.id}
                  className={`chat-bubble ${m.sender_id === social.sessionUserId ? 'mine' : ''}`}
                >
                  {m.body}
                </div>
              ))}
            </div>
            <form className="chat-compose" onSubmit={onSend}>
              <input
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Escribe un mensaje…"
                maxLength={2000}
              />
              <button className="btn btn-primary" type="submit">
                Enviar
              </button>
            </form>
            <div className="modal-actions">
              <button className="btn btn-ghost" type="button" onClick={() => closeChat()}>
                Volver
              </button>
            </div>
          </>
        ) : (
          <>
            <p>
              Conectado como <strong>@{social.profile?.handle}</strong>
            </p>
            <form className="friend-add" onSubmit={onAddFriend}>
              <input
                value={friendHandle}
                onChange={(e) => setFriendHandle(e.target.value)}
                placeholder="@handle del amigo"
              />
              <button className="btn btn-secondary" type="submit" disabled={busy}>
                Añadir
              </button>
            </form>
            {err && <p className="form-error">{err}</p>}

            {social.incoming.length > 0 && (
              <div className="social-block">
                <h3>Solicitudes</h3>
                {social.incoming.map(({ friendship, from }) => (
                  <div key={friendship.id} className="social-row">
                    <span>
                      @{from.handle} · {from.display_name}
                    </span>
                    <button className="btn btn-primary" type="button" onClick={() => acceptFriend(friendship.id)}>
                      Aceptar
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="social-block">
              <h3>Amigos ({social.friends.length})</h3>
              {!social.friends.length ? (
                <p className="muted">Aún no tienes amigos. Añade un @handle.</p>
              ) : (
                social.friends.map((f) => (
                  <div key={f.id} className="social-row">
                    <span>
                      <strong>@{f.handle}</strong>
                      {f.online ? ' · en línea' : ''}
                      {f.playing ? ` · ${f.playing}` : ''}
                    </span>
                    <button className="btn btn-secondary" type="button" onClick={() => openChat(f.id)}>
                      Chat
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="modal-actions">
              <button className="btn btn-ghost" type="button" onClick={() => signOut()}>
                Cerrar sesión
              </button>
              <button className="btn btn-primary" type="button" onClick={closeModal}>
                Listo
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
