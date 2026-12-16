import { useState, type FormEvent } from 'react'
import { mediaUrl } from '../lib/media'
import { addWishlistItem, closeModal, useLibraryStore } from '../store/library'

export function WishlistModal() {
  const { ui } = useLibraryStore()
  const [title, setTitle] = useState('')
  const [coverPath, setCoverPath] = useState<string | undefined>()
  const [saving, setSaving] = useState(false)

  if (ui.modal !== 'wishlist') return null

  const cover = mediaUrl(coverPath)

  const pickCover = async () => {
    const path = await window.galeon.pickImage()
    if (!path) return
    const imported = await window.galeon.importMedia(path, 'cover')
    setCoverPath(imported)
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    setSaving(true)
    try {
      await addWishlistItem({ title: title.trim(), coverPath })
      setTitle('')
      setCoverPath(undefined)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="modal-backdrop" onClick={closeModal}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={onSubmit}>
        <h2>Añadir a wishlist</h2>
        <p>Pon nombre y foto. Cuando lo descargues, enlaza el .exe y saldrá de aquí.</p>

        <div className="form-grid">
          <div className="field full preview-row">
            <div className="preview-cover">{cover ? <img src={cover} alt="" /> : null}</div>
            <div className="field">
              <label>Portada</label>
              <button type="button" className="btn btn-secondary" onClick={pickCover}>
                Elegir imagen
              </button>
            </div>
          </div>
          <div className="field full">
            <label>Nombre del juego</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej. Elden Ring"
              required
              autoFocus
            />
          </div>
        </div>

        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={closeModal}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving || !title.trim()}>
            Añadir a wishlist
          </button>
        </div>
      </form>
    </div>
  )
}
