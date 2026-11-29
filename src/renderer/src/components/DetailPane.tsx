import { useState } from 'react'
import { formatPlaytime, formatRelativeDate, mediaUrl } from '../lib/media'
import {
  launchSelected,
  linkWishlistGame,
  openModal,
  removeGame,
  stopSelected,
  toggleFavorite,
  uninstallGame,
  useLibraryStore
} from '../store/library'
import { ConfirmDialog } from './ConfirmDialog'
import { IconPlay, IconStar } from './Icons'

export function DetailPane() {
  const { data, ui } = useLibraryStore()
  const [confirmRemove, setConfirmRemove] = useState(false)
  const [confirmUninstall, setConfirmUninstall] = useState(false)
  const game = data.games.find((g) => g.id === ui.selectedId)

  if (!game) {
    return (
      <aside className="detail-pane">
        <div className="empty">
          <h2>Selecciona un juego</h2>
          <p>Elige uno de la biblioteca para ver portada, tiempo de juego y lanzarlo.</p>
        </div>
      </aside>
    )
  }

  const cover = mediaUrl(game.coverPath)
  const hero = mediaUrl(game.heroPath) || cover
  const running = ui.runningIds.includes(game.id)
  const isWish = game.wishlist || !game.executablePath

  return (
    <aside className="detail-pane">
      <div className="hero">
        {hero && <img className="hero-img" src={hero} alt="" />}
        <div className="hero-content">
          <div className="hero-cover">
            {cover ? <img src={cover} alt="" /> : <div className="fallback">{game.title.slice(0, 1)}</div>}
          </div>
          <div className="hero-text">
            <h2>{game.title}</h2>
            <p>
              {isWish ? 'Wishlist' : game.developer || 'Juego local'}
              {game.releaseYear ? ` · ${game.releaseYear}` : ''}
            </p>
          </div>
        </div>
      </div>

      <div className="detail-body">
        <div className="detail-actions">
          {isWish ? (
            <button className="btn btn-play" onClick={() => linkWishlistGame(game.id)}>
              Enlazar .exe
            </button>
          ) : running ? (
            <button className="btn btn-danger" onClick={() => stopSelected(game.id)}>
              Detener
            </button>
          ) : (
            <button className="btn btn-play" onClick={() => launchSelected(game.id)}>
              <IconPlay /> Jugar
            </button>
          )}
          {!isWish && (
            <button className="btn btn-secondary" onClick={() => toggleFavorite(game.id)}>
              <IconStar filled={game.favorite} /> Favorito
            </button>
          )}
          {!isWish && (
            <button className="btn btn-secondary" onClick={() => openModal('edit', game.id)}>
              Editar
            </button>
          )}
          <button className="btn btn-ghost" onClick={() => setConfirmRemove(true)}>
            Quitar
          </button>
          {!isWish && (
            <button className="btn btn-danger" onClick={() => setConfirmUninstall(true)}>
              Desinstalar
            </button>
          )}
        </div>

        {!isWish && (
          <div className="stat-row">
            <div className="stat">
              <span>Tiempo</span>
              <strong>{formatPlaytime(game.playtimeMinutes)}</strong>
            </div>
            <div className="stat">
              <span>Última vez</span>
              <strong>{formatRelativeDate(game.lastPlayedAt)}</strong>
            </div>
            <div className="stat">
              <span>Añadido</span>
              <strong>{formatRelativeDate(game.dateAdded)}</strong>
            </div>
          </div>
        )}

        {(game.genres.length > 0 || game.tags.length > 0) && (
          <div className="chips">
            {[...game.genres, ...game.tags].map((t) => (
              <span className="chip" key={t}>
                {t}
              </span>
            ))}
          </div>
        )}

        {game.description && (
          <div className="detail-section">
            <h3>Descripción</h3>
            <p>{game.description}</p>
          </div>
        )}

        {game.notes && (
          <div className="detail-section">
            <h3>Notas</h3>
            <p>{game.notes}</p>
          </div>
        )}

        {!isWish && (
          <div className="detail-section">
            <h3>Ruta</h3>
            <p>{game.executablePath || game.romPath}</p>
            <div className="detail-actions" style={{ marginTop: 10 }}>
              <button
                className="btn btn-secondary"
                onClick={() => window.galeon.showInFolder(game.executablePath || game.romPath || '')}
              >
                Abrir carpeta
              </button>
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmRemove}
        title="Quitar de Galeón"
        message={`¿Quitar "${game.title}" de la biblioteca? Los archivos del PC no se tocan.`}
        confirmLabel="Quitar"
        onCancel={() => setConfirmRemove(false)}
        onConfirm={() => {
          setConfirmRemove(false)
          void removeGame(game.id)
        }}
      />
      <ConfirmDialog
        open={confirmUninstall}
        title="Desinstalar del PC"
        message={`Se borrará la carpeta de "${game.title}" del disco y se quitará de Galeón. No se puede deshacer.`}
        confirmLabel="Desinstalar"
        onCancel={() => setConfirmUninstall(false)}
        onConfirm={() => {
          setConfirmUninstall(false)
          void uninstallGame(game.id)
        }}
      />
    </aside>
  )
}
