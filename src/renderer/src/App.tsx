import { useCallback, useEffect, useState } from 'react'
import { GameCard, GameListRow } from './components/GameCard'
import { GameFormModal } from './components/GameFormModal'
import { HeroBanner } from './components/HeroBanner'
import { IconGrid, IconList, IconSearch } from './components/Icons'
import { LaunchOverlay } from './components/LaunchOverlay'
import { ProfileModal } from './components/ProfileModal'
import { RightRail } from './components/RightRail'
import { SettingsModal } from './components/SettingsModal'
import { Sidebar } from './components/Sidebar'
import { Splash } from './components/Splash'
import { TitleBar } from './components/TitleBar'
import { SocialModal } from './components/SocialModal'
import { WishlistModal } from './components/WishlistModal'
import { mediaUrl } from './lib/media'
import {
  getVisibleGames,
  initLibrary,
  openModal,
  setQuery,
  setView,
  updateSettings,
  useLibraryStore
} from './store/library'
import { initSocial } from './store/social'

export default function App() {
  const [booting, setBooting] = useState(true)
  const { data, ui } = useLibraryStore()
  const games = getVisibleGames()
  const isWishlist = ui.filter === 'wishlist'
  const themeBg = mediaUrl(data.settings.themeBackgroundPath)
  const shellStyle = themeBg
    ? ({ ['--theme-bg' as string]: `url("${themeBg}")` } as React.CSSProperties)
    : undefined
  const shellClass = themeBg ? 'shell has-theme' : 'shell'

  useEffect(() => {
    void initLibrary()
    void initSocial()
  }, [])

  const onSplashDone = useCallback(() => setBooting(false), [])

  if (!ui.ready || ui.loading) {
    return (
      <div className={shellClass} style={shellStyle}>
        <TitleBar />
        {booting && <Splash onDone={onSplashDone} />}
        <div className="loading">
          <div className="spinner" />
          <div>Cargando…</div>
        </div>
      </div>
    )
  }

  const filterLabel: Record<string, string> = {
    all: 'Tus juegos',
    favorites: 'Favoritos',
    recent: 'Recientes',
    unplayed: 'Sin jugar',
    wishlist: 'Wishlist'
  }

  return (
    <div className={shellClass} style={shellStyle}>
      <TitleBar />
      {booting && <Splash onDone={onSplashDone} />}
      <div className="app">
        <Sidebar />

        <main className="main">
          <header className="topbar">
            <div className="search">
              <IconSearch />
              <input
                value={ui.query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={isWishlist ? 'Buscar en wishlist…' : 'Buscar juegos…'}
              />
            </div>
            <div className="toolbar">
              <div className="seg">
                <button className={ui.view === 'grid' ? 'active' : ''} onClick={() => setView('grid')}>
                  <IconGrid />
                </button>
                <button className={ui.view === 'list' ? 'active' : ''} onClick={() => setView('list')}>
                  <IconList />
                </button>
              </div>
              <select
                className="select"
                style={{ width: 120 }}
                value={data.settings.gridSize}
                onChange={(e) =>
                  updateSettings({ gridSize: e.target.value as typeof data.settings.gridSize })
                }
              >
                <option value="small">Compacto</option>
                <option value="medium">Normal</option>
                <option value="large">Grande</option>
              </select>
              <button
                className="btn btn-secondary"
                onClick={() => openModal(isWishlist ? 'wishlist' : 'add')}
              >
                {isWishlist ? '+ Wishlist' : '+ Añadir'}
              </button>
            </div>
          </header>

          <div className="main-scroll">
            {!isWishlist && <HeroBanner />}

            <section className="library-pane flat">
              <div className="library-head">
                <div>
                  <h1>{filterLabel[ui.filter] || 'Tus juegos'}</h1>
                  <p>
                    {games.length} {isWishlist ? 'deseado' : 'juego'}
                    {games.length === 1 ? '' : isWishlist ? 's' : 's'}
                    {ui.query ? ` · “${ui.query}”` : ''}
                  </p>
                </div>
              </div>

              {!games.length ? (
                <div className="empty soft">
                  {isWishlist ? (
                    <>
                      <h2>Wishlist vacía</h2>
                      <p>Añade juegos con nombre y foto. Cuando los tengas, enlaza el .exe.</p>
                      <button
                        className="btn btn-primary"
                        style={{ marginTop: 12 }}
                        onClick={() => openModal('wishlist')}
                      >
                        Añadir a wishlist
                      </button>
                    </>
                  ) : (
                    <>
                      <h2>No hay juegos todavía</h2>
                      <p>Añade el .exe del juego o mételo en la wishlist hasta tenerlo.</p>
                    </>
                  )}
                </div>
              ) : ui.view === 'grid' ? (
                <div className={`grid size-${data.settings.gridSize}`}>
                  {games.map((g) => (
                    <GameCard key={g.id} game={g} />
                  ))}
                </div>
              ) : (
                <div className="list">
                  {games.map((g) => (
                    <GameListRow key={g.id} game={g} />
                  ))}
                </div>
              )}
            </section>
          </div>
        </main>

        <RightRail />
      </div>

      <GameFormModal />
      <SettingsModal />
      <ProfileModal />
      <WishlistModal />
      <SocialModal />
      <LaunchOverlay />
      {ui.toast && <div className="toast">{ui.toast}</div>}
    </div>
  )
}
