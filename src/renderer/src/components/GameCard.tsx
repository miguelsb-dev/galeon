import { useState } from 'react'
import type { Game } from '../../../shared/types'
import { formatPlaytime, mediaUrl } from '../lib/media'
import { linkWishlistGame, removeGame, selectGame, useLibraryStore } from '../store/library'
import { ConfirmDialog } from './ConfirmDialog'
import { IconStar } from './Icons'

export function GameCard({ game }: { game: Game }) {
  const { ui } = useLibraryStore()
  const [confirmWish, setConfirmWish] = useState(false)
  const cover = mediaUrl(game.coverPath)
  const selected = ui.selectedId === game.id
  const running = ui.runningIds.includes(game.id)
  const isWish = game.wishlist || !game.executablePath

  return (
    <>
      <button
        className={`card ${selected ? 'selected' : ''}`}
        onClick={() => selectGame(game.id)}
      >
        <div className="card-cover">
          {cover ? <img src={cover} alt="" /> : <div className="fallback">{game.title.slice(0, 1)}</div>}
        </div>
        {game.favorite && !isWish && (
          <span className="badge">
            <IconStar filled />
          </span>
        )}
        {running && <span className="running-dot" title="En ejecución" />}
        <div className="card-meta">
          <strong title={game.title}>{game.title}</strong>
          <span>{isWish ? 'Wishlist' : formatPlaytime(game.playtimeMinutes)}</span>
        </div>
        {isWish && (
          <div
            className="card-wish-actions"
            onClick={(e) => {
              e.stopPropagation()
            }}
          >
            <button
              className="btn btn-primary"
              type="button"
              onClick={() => linkWishlistGame(game.id)}
            >
              Enlazar .exe
            </button>
            <button className="btn btn-ghost" type="button" onClick={() => setConfirmWish(true)}>
              Quitar
            </button>
          </div>
        )}
      </button>
      <ConfirmDialog
        open={confirmWish}
        title="Quitar de wishlist"
        message={`¿Quitar "${game.title}" de la wishlist?`}
        confirmLabel="Quitar"
        onCancel={() => setConfirmWish(false)}
        onConfirm={() => {
          setConfirmWish(false)
          void removeGame(game.id)
        }}
      />
    </>
  )
}

export function GameListRow({ game }: { game: Game }) {
  const { ui } = useLibraryStore()
  const cover = mediaUrl(game.coverPath)
  const selected = ui.selectedId === game.id
  const running = ui.runningIds.includes(game.id)
  const isWish = game.wishlist || !game.executablePath

  return (
    <button
      className={`list-row ${selected ? 'selected' : ''}`}
      onClick={() => selectGame(game.id)}
    >
      <div className="list-thumb">
        {cover ? <img src={cover} alt="" /> : <span>{game.title.slice(0, 1)}</span>}
      </div>
      <div className="list-title">
        <strong>{game.title}</strong>
        <span>{running ? 'En ejecución' : isWish ? 'Wishlist · sin enlazar' : 'Juego local'}</span>
      </div>
      <div className="list-meta">{isWish ? '—' : formatPlaytime(game.playtimeMinutes)}</div>
      <div className="list-meta">
        {isWish ? (
          <span
            className="link-chip"
            onClick={(e) => {
              e.stopPropagation()
              void linkWishlistGame(game.id)
            }}
          >
            Enlazar
          </span>
        ) : game.favorite ? (
          '★'
        ) : (
          ''
        )}
      </div>
    </button>
  )
}
