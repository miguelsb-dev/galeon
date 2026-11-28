import { useEffect, useState, type FormEvent } from 'react'
import { mediaUrl } from '../lib/media'
import { closeModal, updateProfile, useLibraryStore } from '../store/library'

function normalizeHandle(value: string): string {
  return value
    .trim()
    .replace(/^@/, '')
    .toLowerCase()
    .replace(/[^a-z0-9._]/g, '')
    .slice(0, 20)
}

export function ProfileModal() {
  const { data, ui } = useLibraryStore()
  const profile = data.profile || { displayName: 'Capitán', handle: 'capitan', bio: '' }
  const [displayName, setDisplayName] = useState(profile.displayName)
  const [handle, setHandle] = useState(profile.handle)
  const [bio, setBio] = useState(profile.bio || '')
  const [avatarPath, setAvatarPath] = useState(profile.avatarPath)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (ui.modal !== 'profile') return
    setDisplayName(profile.displayName)
    setHandle(profile.handle)
    setBio(profile.bio || '')
    setAvatarPath(profile.avatarPath)
  }, [ui.modal, profile.displayName, profile.handle, profile.bio, profile.avatarPath])

  if (ui.modal !== 'profile') return null

  const avatar = mediaUrl(avatarPath)
  const previewHandle = normalizeHandle(handle) || 'capitan'

  const pickAvatar = async () => {
    const path = await window.galeon.pickImage()
    if (!path) return
    const imported = await window.galeon.importMedia(path, 'avatar')
    setAvatarPath(imported)
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      await updateProfile({
        displayName,
        handle: previewHandle,
        bio,
        avatarPath
      })
      closeModal()
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="modal-backdrop" onClick={closeModal}>
      <form className="modal profile-modal" onClick={(e) => e.stopPropagation()} onSubmit={onSubmit}>
        <h2>Tu perfil</h2>
        <p>Así te verás en Galeón cuando lances juegos.</p>

        <div className="profile-editor">
          <button type="button" className="avatar-picker" onClick={pickAvatar}>
            {avatar ? <img src={avatar} alt="" /> : <span>{displayName.slice(0, 1).toUpperCase() || 'G'}</span>}
            <em>Cambiar foto</em>
          </button>

          <div className="form-grid" style={{ flex: 1 }}>
            <div className="field full">
              <label>Nombre</label>
              <input
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Tu nombre"
                maxLength={32}
                required
              />
            </div>
            <div className="field full">
              <label>Usuario</label>
              <div className="handle-field">
                <span>@</span>
                <input
                  value={handle}
                  onChange={(e) => setHandle(e.target.value)}
                  placeholder="usuario"
                  maxLength={20}
                  required
                />
              </div>
              <small className="field-hint">Se verá como @{previewHandle}</small>
            </div>
            <div className="field full">
              <label>Bio (opcional)</label>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Una línea sobre ti…"
                maxLength={160}
              />
            </div>
          </div>
        </div>

        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={closeModal}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            Guardar perfil
          </button>
        </div>
      </form>
    </div>
  )
}
