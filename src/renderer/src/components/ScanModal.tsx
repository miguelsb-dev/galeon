import { useState } from 'react'
import type { ScanResult } from '../../../shared/types'
import { titleFromPath } from '../lib/media'
import { addGamesBulk, closeModal, useLibraryStore } from '../store/library'

export function ScanModal() {
  const { ui } = useLibraryStore()
  const [folder, setFolder] = useState('')
  const [results, setResults] = useState<ScanResult[]>([])
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState(false)

  if (ui.modal !== 'scan') return null

  const pickFolder = async () => {
    const path = await window.galeon.pickFolder()
    if (!path) return
    setFolder(path)
    setBusy(true)
    try {
      const found = await window.galeon.scanFolder(path)
      setResults(found)
      setSelected(new Set(found.filter((r) => !r.alreadyInLibrary).map((r) => r.path)))
    } finally {
      setBusy(false)
    }
  }

  const toggle = (path: string) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(path)) next.delete(path)
      else next.add(path)
      return next
    })
  }

  const importSelected = async () => {
    const inputs = results
      .filter((r) => selected.has(r.path))
      .map((r) => ({
        title: titleFromPath(r.path),
        executablePath: r.path,
        workingDirectory: r.path.replace(/[/\\][^/\\]+$/, ''),
        isEmulated: true,
        platform: 'other' as const
      }))
    if (!inputs.length) return
    setBusy(true)
    try {
      await addGamesBulk(inputs)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="modal-backdrop" onClick={closeModal}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>Importar carpeta</h2>
        <p>
          Busca archivos .exe dentro de una carpeta (por ejemplo la del torrent ya
          descomprimido) y los añade a tu biblioteca.
        </p>

        <div className="field-row" style={{ marginBottom: 14 }}>
          <input value={folder} readOnly placeholder="Elige una carpeta…" />
          <button className="btn btn-secondary" onClick={pickFolder} disabled={busy}>
            Elegir
          </button>
        </div>

        <div className="scan-list">
          {results.map((r) => (
            <label key={r.path} className="scan-item">
              <input
                type="checkbox"
                checked={selected.has(r.path)}
                disabled={r.alreadyInLibrary}
                onChange={() => toggle(r.path)}
              />
              <div>
                <strong>{r.name}</strong>
                <br />
                <small>{r.path}</small>
              </div>
              <small>{r.alreadyInLibrary ? 'Ya añadido' : ''}</small>
            </label>
          ))}
          {!results.length && folder && !busy && (
            <p style={{ color: 'var(--muted)', padding: 12 }}>No se encontraron .exe aquí.</p>
          )}
        </div>

        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={closeModal}>
            Cerrar
          </button>
          <button className="btn btn-primary" disabled={!selected.size || busy} onClick={importSelected}>
            Añadir {selected.size || ''}
          </button>
        </div>
      </div>
    </div>
  )
}
