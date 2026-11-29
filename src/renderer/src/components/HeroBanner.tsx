import { useState } from 'react'
import { formatPlaytime, mediaUrl } from '../lib/media'
import {
  launchSelected,
  openModal,
  removeGame,
  stopSelected,
  toggleFavorite,
  uninstallGame,
  useLibraryStore
} from '../store/library'
import { ConfirmDialog } from './ConfirmDialog'
import { IconPlay, IconStar } from './Icons'

export function HeroBanner() {
  const { data, ui } = useLibraryStore()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const libraryGames = data.games.filter((g) => !g.wishlist && Boolean(g.executablePath))
  const selected = libraryGames.find((g) => g.id === ui.selectedId)
  const fallback = [...libraryGames].sort((a, b) =>
    (b.lastPlayedAt || b.dateAdded).localeCompare(a.lastPlayedAt || a.dateAdded)
  )[0]
  const game = selected || fallback

  if (!game) {
    return (
      <section className="hero-banner empty-hero">
        <div className="hero-banner-copy">
          <h2>Tu biblioteca, a bordo</h2>
          <p>Añade el .exe del juego o guárdalo en la wishlist hasta descargarlo.</p>
          <div className="hero-actions">
            <button className="btn btn-primary" onClick={() => openModal('add')}>
              Añadir juego
            </button>
            <button className="btn btn-secondary" onClick={() => openModal('wishlist')}>
              Wishlist
            </button>
          </div>
        </div>
      </section>
    )
  }

  const cover = mediaUrl(game.coverPath)
  const hero = mediaUrl(game.heroPath) || cover
  const running = ui.runningIds.includes(game.id)
  const busy = Boolean(ui.launching)

  return (
    <section className="hero-banner">
      {hero && <img className="hero-bg" src={hero} alt="" />}
      <div className="hero-banner-shade" />
      <div className="hero-banner-body">
        <div className="hero-cover-lg">
          {cover ? <img src={cover} alt="" /> : <div className="fallback">{game.title.slice(0, 1)}</div>}
        </div>
        <div className="hero-banner-copy">
          <div className="chips">
            {(game.genres.length ? game.genres : ['Local']).slice(0, 4).map((t) => (
              <span className="chip" key={t}>
                {t}
              </span>
            ))}
            {game.favorite && <span className="chip">Favorito</span>}
          </div>
          <h2>{game.title}</h2>
          <p>
            {game.developer || 'Juego local'}
            {' · '}
            {formatPlaytime(game.playtimeMinutes)}
            {game.description
              ? ` — ${game.description.slice(0, 120)}${game.description.length > 120 ? '…' : ''}`
              : ''}
          </p>
          <div className="hero-actions">
            {running ? (
              <button className="btn btn-danger" onClick={() => stopSelected(game.id)}>
                Detener
              </button>
            ) : (
              <button
                className="btn btn-play"
                disabled={busy}
                onClick={() => launchSelected(game.id)}
              >
                <IconPlay /> Jugar
              </button>
            )}
            <button className="btn btn-secondary" onClick={() => toggleFavorite(game.id)}>
              <IconStar filled={game.favorite} />
            </button>
            <button className="btn btn-secondary" onClick={() => openModal('edit', game.id)}>
              Editar
            </button>
            <button className="btn btn-ghost" onClick={() => setConfirmOpen(true)}>
              Quitar
            </button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Quitar o desinstalar"
        message={`"${game.title}" — puedes solo sacarlo de Galeón (los archivos se quedan) o borrar su carpeta del PC.`}
        cancelLabel="Cancelar"
        altLabel="Solo biblioteca"
        confirmLabel="Desinstalar del PC"
        onCancel={() => setConfirmOpen(false)}
        onAlt={() => {
          setConfirmOpen(false)
          void removeGame(game.id)
        }}
        onConfirm={() => {
          setConfirmOpen(false)
          void uninstallGame(game.id)
        }}
      />
    </section>
  )
}
