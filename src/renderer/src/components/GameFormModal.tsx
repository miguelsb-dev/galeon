import { useEffect, useState, type FormEvent } from 'react'
import type { Game, GameInput } from '../../../shared/types'
import { mediaUrl, titleFromPath } from '../lib/media'
import { addGame, closeModal, updateGame, useLibraryStore } from '../store/library'

const empty: GameInput = {
  title: '',
  executablePath: '',
  workingDirectory: '',
  launchArgs: '',
  platform: 'other',
  isEmulated: true,
  description: '',
  developer: '',
  genres: [],
  tags: [],
  notes: ''
}

export function GameFormModal() {
  const { ui, data } = useLibraryStore()
  const editing = ui.modal === 'edit' ? data.games.find((g) => g.id === ui.editingId) : null
  const [form, setForm] = useState<GameInput>(empty)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (editing) setForm(gameToInput(editing))
    else setForm(empty)
  }, [editing, ui.modal])

  if (ui.modal !== 'add' && ui.modal !== 'edit') return null

  const set = <K extends keyof GameInput>(key: K, value: GameInput[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  const pickExe = async () => {
    const path = await window.galeon.pickExecutable()
    if (!path) return
    setForm((prev) => ({
      ...prev,
      executablePath: path,
      title: prev.title || titleFromPath(path),
      workingDirectory: path.replace(/[/\\][^/\\]+$/, '')
    }))
  }

  const pickImage = async () => {
    const path = await window.galeon.pickImage()
    if (!path) return
    const imported = await window.galeon.importMedia(path, 'cover')
    set('coverPath', imported)
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!form.executablePath) return
    setSaving(true)
    try {
      const payload: GameInput = { ...form, isEmulated: true }
      if (editing) {
        await updateGame(editing.id, payload)
        closeModal()
      } else {
        await addGame(payload)
      }
    } finally {
      setSaving(false)
    }
  }

  const cover = mediaUrl(form.coverPath)

  return (
    <div className="modal-backdrop" onClick={closeModal}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={onSubmit}>
        <h2>{editing ? 'Editar juego' : 'Añadir juego'}</h2>
        <p>Elige el .exe que sale al descomprimir el juego (torrent, zip, etc.).</p>

        <div className="form-grid">
          <div className="field full preview-row">
            <div className="preview-cover">{cover ? <img src={cover} alt="" /> : null}</div>
            <div className="field">
              <label>Portada (opcional)</label>
              <button type="button" className="btn btn-secondary" onClick={pickImage}>
                Elegir imagen
              </button>
              <small className="field-hint">Galeón guarda una copia; puedes borrar el archivo original.</small>
            </div>
          </div>

          <div className="field full">
            <label>Nombre</label>
            <input value={form.title} onChange={(e) => set('title', e.target.value)} required />
          </div>

          <div className="field full">
            <label>Ejecutable</label>
            <div className="field-row">
              <input
                value={form.executablePath}
                readOnly
                required
                placeholder="juego.exe"
              />
              <button type="button" className="btn btn-secondary" onClick={pickExe}>
                Buscar
              </button>
            </div>
          </div>

          <div className="field full">
            <label>Notas (opcional)</label>
            <textarea rows={2} value={form.notes || ''} onChange={(e) => set('notes', e.target.value)} />
          </div>
        </div>

        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={closeModal}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving || !form.executablePath}>
            {editing ? 'Guardar' : 'Añadir'}
          </button>
        </div>
      </form>
    </div>
  )
}

function gameToInput(game: Game): GameInput {
  return {
    title: game.title,
    executablePath: game.executablePath,
    workingDirectory: game.workingDirectory,
    launchArgs: game.launchArgs,
    platform: game.platform,
    isEmulated: true,
    coverPath: game.coverPath,
    heroPath: game.heroPath,
    notes: game.notes,
    description: game.description,
    developer: game.developer
  }
}
