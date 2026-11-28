import { mediaUrl } from '../lib/media'
import { closeModal, updateSettings, useLibraryStore } from '../store/library'

export function SettingsModal() {
  const { data, ui } = useLibraryStore()
  if (ui.modal !== 'settings' && ui.modal !== 'collections') return null

  const s = data.settings
  const opacity = Math.round((s.windowOpacity ?? 1) * 100)
  const themePreview = mediaUrl(s.themeBackgroundPath)
  const history = (s.themeBackgroundHistory ?? []).filter(Boolean).slice(0, 3)

  const pickTheme = async () => {
    const path = await window.galeon.pickImage()
    if (!path) return
    const imported = await window.galeon.importMedia(path, 'theme')
    await updateSettings({ themeBackgroundPath: imported })
  }

  const applyTheme = async (path: string) => {
    await updateSettings({ themeBackgroundPath: path })
  }

  const clearTheme = async () => {
    await updateSettings({ themeBackgroundPath: '' })
  }

  return (
    <div className="modal-backdrop" onClick={closeModal}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>Ajustes</h2>
        <p>Preferencias de la biblioteca.</p>

        <div className="form-grid">
          <div className="field">
            <label>Tamaño de portadas</label>
            <select
              value={s.gridSize}
              onChange={(e) => updateSettings({ gridSize: e.target.value as typeof s.gridSize })}
            >
              <option value="small">Pequeño</option>
              <option value="medium">Mediano</option>
              <option value="large">Grande</option>
            </select>
          </div>
          <div className="field">
            <label>Ordenar por</label>
            <select
              value={s.sortBy}
              onChange={(e) => updateSettings({ sortBy: e.target.value as typeof s.sortBy })}
            >
              <option value="title">Nombre</option>
              <option value="lastPlayed">Última partida</option>
              <option value="playtime">Tiempo jugado</option>
              <option value="dateAdded">Fecha añadido</option>
            </select>
          </div>

          <div className="field full">
            <label>Opacidad del launcher · {opacity}%</label>
            <input
              type="range"
              min={40}
              max={100}
              step={1}
              value={opacity}
              onChange={(e) => updateSettings({ windowOpacity: Number(e.target.value) / 100 })}
            />
          </div>

          <div className="field full">
            <label>Tema de fondo</label>
            <div className="theme-picker">
              <div
                className={`theme-preview ${themePreview ? 'has-img' : ''}`}
                style={themePreview ? { backgroundImage: `url("${themePreview}")` } : undefined}
              >
                {!themePreview && <span>Negro por defecto</span>}
              </div>
              <div className="theme-actions">
                <button type="button" className="btn btn-secondary" onClick={pickTheme}>
                  Elegir imagen
                </button>
                {themePreview && (
                  <button type="button" className="btn btn-ghost" onClick={clearTheme}>
                    Usar negro por defecto
                  </button>
                )}
              </div>
            </div>
            {history.length > 0 && (
              <div className="theme-history">
                <span className="theme-history-label">Recientes</span>
                <div className="theme-history-row">
                  {history.map((path) => {
                    const url = mediaUrl(path)
                    const active = path === s.themeBackgroundPath
                    return (
                      <button
                        key={path}
                        type="button"
                        className={`theme-thumb ${active ? 'active' : ''}`}
                        style={url ? { backgroundImage: `url("${url}")` } : undefined}
                        title="Usar este fondo"
                        onClick={() => applyTheme(path)}
                      />
                    )
                  })}
                </div>
              </div>
            )}
          </div>

          <label className="check-row full">
            <input
              type="checkbox"
              checked={s.trackPlaytime !== false}
              onChange={(e) => updateSettings({ trackPlaytime: e.target.checked })}
            />
            <span>Contar horas mientras el juego está abierto</span>
          </label>
        </div>

        <div className="modal-actions">
          <button className="btn btn-primary" onClick={closeModal}>
            Listo
          </button>
        </div>
      </div>
    </div>
  )
}
