export type GamePlatform =
  | 'nes'
  | 'snes'
  | 'n64'
  | 'gb'
  | 'gba'
  | 'nds'
  | '3ds'
  | 'gamecube'
  | 'wii'
  | 'switch'
  | 'ps1'
  | 'ps2'
  | 'psp'
  | 'ps3'
  | 'dreamcast'
  | 'arcade'
  | 'other'

export type EmulatorId =
  | 'custom'
  | 'retroarch'
  | 'pcsx2'
  | 'rpcs3'
  | 'dolphin'
  | 'yuzu'
  | 'ryujinx'
  | 'citra'
  | 'ppsspp'
  | 'duckstation'

export interface EmulatorProfile {
  id: string
  name: string
  emulator: EmulatorId
  executablePath: string
  argsTemplate: string
  romExtensions: string[]
}

export interface Collection {
  id: string
  name: string
  color: string
  gameIds: string[]
  createdAt: string
}

export interface Game {
  id: string
  title: string
  executablePath: string
  workingDirectory: string
  launchArgs: string
  platform: GamePlatform
  isEmulated: boolean
  emulatorProfileId?: string
  romPath?: string
  coverPath?: string
  heroPath?: string
  logoPath?: string
  description: string
  developer: string
  publisher: string
  releaseYear?: number
  genres: string[]
  tags: string[]
  favorite: boolean
  hidden: boolean
  installed: boolean
  /** En wishlist: aún sin .exe; al enlazar pasa a la biblioteca */
  wishlist: boolean
  playtimeMinutes: number
  lastPlayedAt?: string
  dateAdded: string
  notes: string
  collectionIds: string[]
}

export interface AppSettings {
  libraryPath: string
  scanFolders: string[]
  startMinimized: boolean
  closeToTray: boolean
  trackPlaytime: boolean
  gridSize: 'small' | 'medium' | 'large'
  sortBy: SortKey
  sortDir: 'asc' | 'desc'
  themeAccent: string
  showHidden: boolean
  /** 0.4–1 — opacidad de la ventana (nunca 0) */
  windowOpacity: number
  addGamesExpanded: boolean
  /** Imagen de fondo del launcher; vacío = tema negro por defecto */
  themeBackgroundPath?: string
  /** Últimos fondos usados (máx. 3) para reelegirlos */
  themeBackgroundHistory?: string[]
}

export interface UserProfile {
  displayName: string
  handle: string
  avatarPath?: string
  bio: string
}

export type SortKey =
  | 'title'
  | 'lastPlayed'
  | 'playtime'
  | 'dateAdded'
  | 'releaseYear'

export interface LibraryData {
  version: 1
  games: Game[]
  collections: Collection[]
  emulators: EmulatorProfile[]
  settings: AppSettings
  profile: UserProfile
}

export interface GameInput {
  title: string
  executablePath: string
  workingDirectory?: string
  launchArgs?: string
  platform?: GamePlatform
  isEmulated?: boolean
  emulatorProfileId?: string
  romPath?: string
  coverPath?: string
  heroPath?: string
  logoPath?: string
  description?: string
  developer?: string
  publisher?: string
  releaseYear?: number
  genres?: string[]
  tags?: string[]
  notes?: string
}

export interface ScanResult {
  path: string
  name: string
  alreadyInLibrary: boolean
}

export type ViewMode = 'grid' | 'list'
export type LibraryFilter =
  | 'all'
  | 'favorites'
  | 'recent'
  | 'unplayed'
  | 'wishlist'

export interface GaleonApi {
  getLibrary: () => Promise<LibraryData>
  saveLibrary: (data: LibraryData) => Promise<LibraryData>
  pickExecutable: () => Promise<string | null>
  pickRom: (extensions?: string[]) => Promise<string | null>
  pickImage: () => Promise<string | null>
  pickFolder: () => Promise<string | null>
  importMedia: (
    sourcePath: string,
    kind: 'cover' | 'hero' | 'logo' | 'avatar' | 'theme'
  ) => Promise<string>
  launchGame: (gameId: string) => Promise<{ ok: boolean; error?: string }>
  stopGame: (gameId: string) => Promise<boolean>
  getRunningGames: () => Promise<string[]>
  scanFolder: (folder: string) => Promise<ScanResult[]>
  openPath: (target: string) => Promise<void>
  showInFolder: (target: string) => Promise<void>
  uninstallGame: (gameId: string) => Promise<{ ok: boolean; error?: string; deletedPath?: string }>
  minimize: () => Promise<void>
  maximize: () => Promise<boolean>
  close: () => Promise<void>
  isMaximized: () => Promise<boolean>
  setOpacity: (value: number) => Promise<void>
  onMaximizedChange: (cb: (maximized: boolean) => void) => () => void
  onPlaytimeTick: (cb: (payload: { gameId: string; minutes: number }) => void) => () => void
  onGameExited: (cb: (payload: { gameId: string }) => void) => () => void
  onLaunchFailed: (cb: (payload: { gameId: string; error: string }) => void) => () => void
}
