import { useSyncExternalStore } from 'react'
import type {
  AppSettings,
  Collection,
  EmulatorProfile,
  Game,
  GameInput,
  LibraryData,
  LibraryFilter,
  SortKey,
  UserProfile,
  ViewMode
} from '../../../shared/types'
import { titleFromPath } from '../lib/media'
import { setPresence } from './social'

interface UiState {
  ready: boolean
  loading: boolean
  query: string
  filter: LibraryFilter
  view: ViewMode
  selectedId: string | null
  modal: 'none' | 'add' | 'edit' | 'scan' | 'settings' | 'collections' | 'profile' | 'wishlist' | 'social'
  editingId: string | null
  runningIds: string[]
  toast: string | null
  launching: { gameTitle: string; handle: string } | null
}

interface Store {
  data: LibraryData
  ui: UiState
}

const DEFAULT_PROFILE: UserProfile = {
  displayName: 'Capitán',
  handle: 'capitan',
  bio: ''
}

let store: Store = {
  data: {
    version: 1,
    games: [],
    collections: [],
    emulators: [],
    settings: {
      libraryPath: '',
      scanFolders: [],
      startMinimized: false,
      closeToTray: false,
      trackPlaytime: true,
      gridSize: 'medium',
      sortBy: 'title',
      sortDir: 'asc',
      themeAccent: '#ffffff',
      showHidden: false,
      windowOpacity: 1,
      addGamesExpanded: false,
      themeBackgroundHistory: []
    },
    profile: { ...DEFAULT_PROFILE }
  },
  ui: {
    ready: false,
    loading: true,
    query: '',
    filter: 'all',
    view: 'grid',
    selectedId: null,
    modal: 'none',
    editingId: null,
    runningIds: [],
    toast: null,
    launching: null
  }
}

const listeners = new Set<() => void>()

function emit(): void {
  for (const l of listeners) l()
}

function setStore(partial: Partial<Store> | ((prev: Store) => Store)): void {
  store = typeof partial === 'function' ? partial(store) : { ...store, ...partial }
  emit()
}

function setUi(partial: Partial<UiState>): void {
  setStore({ ...store, ui: { ...store.ui, ...partial } })
}

function setData(data: LibraryData): void {
  setStore({ ...store, data })
}

async function persist(data: LibraryData): Promise<void> {
  const saved = await window.galeon.saveLibrary(data)
  setData(saved)
}

export async function initLibrary(): Promise<void> {
  setUi({ loading: true })
  try {
    if (!window.galeon) throw new Error('Preload no disponible')
    const data = await window.galeon.getLibrary()
    const running = await window.galeon.getRunningGames()
    const opacity = Math.min(1, Math.max(0.4, data.settings.windowOpacity ?? 1))
    void window.galeon.setOpacity?.(opacity)
    setStore({
      data: {
        ...data,
        settings: { ...data.settings, windowOpacity: opacity, addGamesExpanded: data.settings.addGamesExpanded ?? false }
      },
      ui: { ...store.ui, ready: true, loading: false, runningIds: running }
    })

    window.galeon.onPlaytimeTick(({ gameId, minutes }) => {
      const games = store.data.games.map((g) => (g.id === gameId ? { ...g, playtimeMinutes: minutes } : g))
      setData({ ...store.data, games })
    })

    window.galeon.onGameExited(({ gameId }) => {
      setUi({ runningIds: store.ui.runningIds.filter((id) => id !== gameId), launching: null })
      if (store.ui.runningIds.filter((id) => id !== gameId).length === 0) {
        void setPresence('online')
      }
    })

    window.galeon.onLaunchFailed?.(({ gameId, error }) => {
      setUi({
        launching: null,
        runningIds: store.ui.runningIds.filter((id) => id !== gameId)
      })
      showToast(error || 'No se pudo lanzar el juego')
    })
  } catch (err) {
    console.error('[galeon] initLibrary', err)
    setUi({ loading: false, ready: true })
  }
}

export function subscribe(cb: () => void): () => void {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

export function getSnapshot(): Store {
  return store
}

export function useLibraryStore(): Store {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

export function setQuery(query: string): void {
  setUi({ query })
}

export function setFilter(filter: LibraryFilter): void {
  setUi({ filter })
}

export function setView(view: ViewMode): void {
  setUi({ view })
}

export function selectGame(id: string | null): void {
  setUi({ selectedId: id })
}

export function openModal(modal: UiState['modal'], editingId: string | null = null): void {
  setUi({ modal, editingId })
}

export function closeModal(): void {
  setUi({ modal: 'none', editingId: null })
}

export function showToast(message: string): void {
  setUi({ toast: message })
  window.setTimeout(() => {
    if (store.ui.toast === message) setUi({ toast: null })
  }, 2800)
}

function makeGame(input: GameInput): Game {
  return {
    id: crypto.randomUUID(),
    title: input.title || titleFromPath(input.executablePath || input.romPath || 'Nuevo juego'),
    executablePath: input.executablePath || '',
    workingDirectory: input.workingDirectory || '',
    launchArgs: input.launchArgs || '',
    platform: input.platform || 'other',
    isEmulated: input.isEmulated !== false,
    emulatorProfileId: input.emulatorProfileId,
    romPath: input.romPath,
    coverPath: input.coverPath,
    heroPath: input.heroPath,
    logoPath: input.logoPath,
    description: input.description || '',
    developer: input.developer || '',
    publisher: input.publisher || '',
    releaseYear: input.releaseYear,
    genres: input.genres || [],
    tags: input.tags || [],
    favorite: false,
    hidden: false,
    installed: Boolean(input.executablePath),
    wishlist: !input.executablePath,
    playtimeMinutes: 0,
    dateAdded: new Date().toISOString(),
    notes: input.notes || '',
    collectionIds: []
  }
}

export async function addWishlistItem(input: { title: string; coverPath?: string }): Promise<Game> {
  const game = makeGame({
    title: input.title.trim() || 'Sin título',
    executablePath: '',
    coverPath: input.coverPath,
    isEmulated: true
  })
  game.wishlist = true
  game.installed = false
  const data = { ...store.data, games: [game, ...store.data.games] }
  await persist(data)
  setUi({ selectedId: game.id, modal: 'none', filter: 'wishlist' })
  showToast(`En wishlist: ${game.title}`)
  return game
}

export async function linkWishlistGame(id: string): Promise<void> {
  const path = await window.galeon.pickExecutable()
  if (!path) return
  await updateGame(id, {
    executablePath: path,
    workingDirectory: path.replace(/[/\\][^/\\]+$/, ''),
    wishlist: false,
    installed: true
  })
  setUi({ filter: 'all', selectedId: id })
  showToast('Enlazado · ya está en tu biblioteca')
}

export async function addGame(input: GameInput): Promise<Game> {
  const game = makeGame(input)
  const data = { ...store.data, games: [game, ...store.data.games] }
  await persist(data)
  setUi({ selectedId: game.id, modal: 'none' })
  showToast(`Añadido: ${game.title}`)
  return game
}

export async function addGamesBulk(inputs: GameInput[]): Promise<void> {
  const games = inputs.map(makeGame)
  const data = { ...store.data, games: [...games, ...store.data.games] }
  await persist(data)
  showToast(`${games.length} juegos añadidos`)
  closeModal()
}

export async function updateGame(id: string, patch: Partial<Game>): Promise<void> {
  const games = store.data.games.map((g) => (g.id === id ? { ...g, ...patch } : g))
  await persist({ ...store.data, games })
}

async function detachGame(id: string): Promise<void> {
  const games = store.data.games.filter((g) => g.id !== id)
  const collections = store.data.collections.map((c) => ({
    ...c,
    gameIds: c.gameIds.filter((gid) => gid !== id)
  }))
  await persist({ ...store.data, games, collections })
  if (store.ui.selectedId === id) setUi({ selectedId: null })
}

export async function removeGame(id: string): Promise<void> {
  await detachGame(id)
  showToast('Quitado de Galeón')
}

/** Borra la carpeta del juego en disco y lo saca de la biblioteca. */
export async function uninstallGame(id: string): Promise<void> {
  const game = store.data.games.find((g) => g.id === id)
  if (!game?.executablePath) {
    showToast('No hay carpeta que desinstalar')
    return
  }
  if (store.ui.runningIds.includes(id)) {
    showToast('Cierra el juego antes de desinstalar')
    return
  }
  const res = await window.galeon.uninstallGame(id)
  if (!res.ok) {
    showToast(res.error || 'No se pudo desinstalar')
    return
  }
  await detachGame(id)
  showToast('Desinstalado del PC y quitado de Galeón')
}

export async function toggleFavorite(id: string): Promise<void> {
  const game = store.data.games.find((g) => g.id === id)
  if (!game) return
  await updateGame(id, { favorite: !game.favorite })
}

export async function toggleHidden(id: string): Promise<void> {
  const game = store.data.games.find((g) => g.id === id)
  if (!game) return
  await updateGame(id, { hidden: !game.hidden })
}

export async function launchSelected(id: string): Promise<void> {
  if (store.ui.launching || store.ui.runningIds.includes(id)) {
    showToast('Ya está en marcha')
    return
  }
  const game = store.data.games.find((g) => g.id === id)
  if (!game?.executablePath || game.wishlist) {
    showToast('Enlaza el .exe primero')
    void linkWishlistGame(id)
    return
  }
  const handle = (store.data.profile?.handle || 'capitan').replace(/^@/, '')
  setUi({
    launching: {
      gameTitle: game.title || 'juego',
      handle
    },
    runningIds: [...new Set([...store.ui.runningIds, id])]
  })

  const res = await window.galeon.launchGame(id)
  if (!res.ok) {
    setUi({
      launching: null,
      runningIds: store.ui.runningIds.filter((rid) => rid !== id)
    })
    showToast(res.error || 'No se pudo lanzar')
    return
  }

  void setPresence('ingame', game.title)
  window.setTimeout(() => {
    if (store.ui.launching?.handle === handle) setUi({ launching: null })
  }, 1800)
}

export async function updateProfile(patch: Partial<UserProfile>): Promise<void> {
  const current = store.data.profile || DEFAULT_PROFILE
  let handle = (patch.handle ?? current.handle).trim().replace(/^@/, '').toLowerCase()
  handle = handle.replace(/[^a-z0-9._]/g, '').slice(0, 20) || 'capitan'
  const displayName = (patch.displayName ?? current.displayName).trim().slice(0, 32) || 'Capitán'
  const bio = (patch.bio ?? current.bio).trim().slice(0, 160)
  const profile: UserProfile = {
    ...current,
    ...patch,
    displayName,
    handle,
    bio
  }
  await persist({ ...store.data, profile })
  showToast('Perfil guardado')
}

export async function stopSelected(id: string): Promise<void> {
  await window.galeon.stopGame(id)
  const left = store.ui.runningIds.filter((rid) => rid !== id)
  setUi({ runningIds: left })
  if (!left.length) void setPresence('online')
}

export async function updateSettings(patch: Partial<AppSettings>): Promise<void> {
  const settings = { ...store.data.settings, ...patch }
  if (typeof patch.windowOpacity === 'number') {
    settings.windowOpacity = Math.min(1, Math.max(0.4, patch.windowOpacity))
    void window.galeon.setOpacity?.(settings.windowOpacity)
  }
  if (typeof patch.themeBackgroundPath === 'string' && patch.themeBackgroundPath) {
    const prev = settings.themeBackgroundHistory ?? []
    settings.themeBackgroundHistory = [
      patch.themeBackgroundPath,
      ...prev.filter((p) => p !== patch.themeBackgroundPath)
    ].slice(0, 3)
  }
  await persist({ ...store.data, settings })
}

export async function updateEmulators(emulators: EmulatorProfile[]): Promise<void> {
  await persist({ ...store.data, emulators })
}

export async function upsertCollection(col: Omit<Collection, 'createdAt'> & { createdAt?: string }): Promise<void> {
  const existing = store.data.collections.find((c) => c.id === col.id)
  const collections = existing
    ? store.data.collections.map((c) => (c.id === col.id ? { ...c, ...col } : c))
    : [...store.data.collections, { ...col, createdAt: col.createdAt || new Date().toISOString(), gameIds: col.gameIds || [] }]
  await persist({ ...store.data, collections })
}

export async function deleteCollection(id: string): Promise<void> {
  const collections = store.data.collections.filter((c) => c.id !== id)
  const games = store.data.games.map((g) => ({
    ...g,
    collectionIds: g.collectionIds.filter((cid) => cid !== id)
  }))
  await persist({ ...store.data, collections, games })
}

export async function setGameCollections(gameId: string, collectionIds: string[]): Promise<void> {
  const games = store.data.games.map((g) => (g.id === gameId ? { ...g, collectionIds } : g))
  const collections = store.data.collections.map((c) => ({
    ...c,
    gameIds: collectionIds.includes(c.id)
      ? [...new Set([...c.gameIds, gameId])]
      : c.gameIds.filter((id) => id !== gameId)
  }))
  await persist({ ...store.data, games, collections })
}

function sortGames(games: Game[], sortBy: SortKey, sortDir: 'asc' | 'desc'): Game[] {
  const dir = sortDir === 'asc' ? 1 : -1
  return [...games].sort((a, b) => {
    let cmp = 0
    switch (sortBy) {
      case 'lastPlayed':
        cmp = (a.lastPlayedAt || '').localeCompare(b.lastPlayedAt || '')
        break
      case 'playtime':
        cmp = a.playtimeMinutes - b.playtimeMinutes
        break
      case 'dateAdded':
        cmp = a.dateAdded.localeCompare(b.dateAdded)
        break
      case 'releaseYear':
        cmp = (a.releaseYear || 0) - (b.releaseYear || 0)
        break
      default:
        cmp = a.title.localeCompare(b.title, 'es', { sensitivity: 'base' })
    }
    return cmp * dir
  })
}

export function getVisibleGames(snapshot: Store = store): Game[] {
  const { data, ui } = snapshot
  const q = ui.query.trim().toLowerCase()
  // Wishlist solo en su filtro; el resto es biblioteca instalada
  let games =
    ui.filter === 'wishlist'
      ? data.games.filter((g) => g.wishlist || !g.executablePath)
      : data.games.filter((g) => !g.wishlist && Boolean(g.executablePath))

  switch (ui.filter) {
    case 'favorites':
      games = games.filter((g) => g.favorite)
      break
    case 'recent':
      games = games.filter((g) => Boolean(g.lastPlayedAt))
      break
    case 'unplayed':
      games = games.filter((g) => !g.playtimeMinutes)
      break
    case 'wishlist':
      break
  }

  if (q) {
    games = games.filter((g) => {
      const hay = [g.title, g.developer, g.publisher, ...g.genres, ...g.tags, g.notes]
        .join(' ')
        .toLowerCase()
      return hay.includes(q)
    })
  }

  if (ui.filter === 'recent') {
    return sortGames(games, 'lastPlayed', 'desc')
  }

  return sortGames(games, data.settings.sortBy, data.settings.sortDir)
}
