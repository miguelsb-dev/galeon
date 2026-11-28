import type { LibraryFilter } from '../../../shared/types'
import { getVisibleGames, openModal, setFilter, updateSettings, useLibraryStore } from '../store/library'
import {
  IconClock,
  IconGamepad,
  IconHeart,
  IconLibrary,
  IconPlus,
  IconSettings,
  IconStar,
  IconWishlist
} from './Icons'

const FILTERS: {
  id: LibraryFilter
  label: string
  icon: () => React.ReactNode
}[] = [
  { id: 'all', label: 'Biblioteca', icon: IconLibrary },
  { id: 'favorites', label: 'Favoritos', icon: IconStar },
  { id: 'recent', label: 'Recientes', icon: IconClock },
  { id: 'unplayed', label: 'Sin jugar', icon: IconGamepad },
  { id: 'wishlist', label: 'Wishlist', icon: IconWishlist }
]

export function Sidebar() {
  const { data, ui } = useLibraryStore()
  const expanded = data.settings.addGamesExpanded ?? false

  const countFor = (id: LibraryFilter): number => {
    const snap = { data, ui: { ...ui, filter: id, query: '' } }
    return getVisibleGames(snap).length
  }

  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-mark-frame">
          <img className="brand-mark" src="./icon.png" alt="GALEON" />
        </div>
        <div className="brand-text">
          <strong>GALEON</strong>
          <span>Launcher local</span>
        </div>
      </div>

      <div className="nav-section">
        {FILTERS.map((f) => {
          const Icon = f.icon
          return (
            <button
              key={f.id}
              className={`nav-item ${ui.filter === f.id ? 'active' : ''}`}
              onClick={() => setFilter(f.id)}
            >
              <span className="nav-label">
                <Icon />
                {f.label}
              </span>
              <span className="count">{countFor(f.id)}</span>
            </button>
          )
        })}
      </div>

      <div className={`sidebar-promo ${expanded ? 'expanded' : 'collapsed'}`}>
        <button
          className="promo-toggle"
          onClick={() => updateSettings({ addGamesExpanded: !expanded })}
          aria-expanded={expanded}
        >
          <strong>Añadir</strong>
          <span className="promo-chevron">{expanded ? '▾' : '▸'}</span>
        </button>
        {expanded && (
          <div className="promo-body">
            <button className="promo-link" type="button" onClick={() => openModal('add')}>
              <IconPlus /> Añadir juego
            </button>
            <button className="promo-link" type="button" onClick={() => openModal('wishlist')}>
              <IconHeart /> Wishlist
            </button>
          </div>
        )}
      </div>

      <div className="sidebar-actions">
        <button className="btn btn-ghost" onClick={() => openModal('settings')}>
          <IconSettings /> Ajustes
        </button>
      </div>
    </aside>
  )
}
