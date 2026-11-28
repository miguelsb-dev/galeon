import { app } from 'electron'
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { extname, join } from 'path'
import { randomUUID } from 'crypto'
import type { AppSettings, LibraryData, UserProfile } from '../shared/types'

const DEFAULT_SETTINGS: AppSettings = {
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
}

const DEFAULT_PROFILE: UserProfile = {
  displayName: 'Capitán',
  handle: 'capitan',
  bio: ''
}

export function getDataDir(): string {
  const dir = join(app.getPath('userData'), 'galeon')
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  return dir
}

export function getMediaDir(): string {
  const dir = join(getDataDir(), 'media')
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  return dir
}

/** Copia una imagen a media/ de Galeón. Borrar el original no afecta a la portada. */
export function importMediaFile(
  sourcePath: string,
  kind: 'cover' | 'hero' | 'logo' | 'avatar' | 'theme'
): string {
  if (!sourcePath || !existsSync(sourcePath)) throw new Error('Archivo no encontrado')
  const media = getMediaDir()
  const destDir = join(media, kind)
  if (!existsSync(destDir)) mkdirSync(destDir, { recursive: true })
  // Ya está dentro de nuestra carpeta media → no recopiar
  if (sourcePath.toLowerCase().startsWith(media.toLowerCase())) return sourcePath
  const dest = join(destDir, `${randomUUID()}${extname(sourcePath) || '.png'}`)
  copyFileSync(sourcePath, dest)
  return dest
}

function ensureLocalMedia(
  path: string | undefined,
  kind: 'cover' | 'hero' | 'logo' | 'avatar' | 'theme'
): string | undefined {
  if (!path) return path
  try {
    if (!existsSync(path)) return path
    return importMediaFile(path, kind)
  } catch {
    return path
  }
}

function migrateExternalMedia(data: LibraryData): LibraryData {
  let changed = false
  const games = data.games.map((g) => {
    const coverPath = ensureLocalMedia(g.coverPath, 'cover')
    const heroPath = ensureLocalMedia(g.heroPath, 'hero')
    const logoPath = ensureLocalMedia(g.logoPath, 'logo')
    if (coverPath !== g.coverPath || heroPath !== g.heroPath || logoPath !== g.logoPath) changed = true
    return { ...g, coverPath, heroPath, logoPath }
  })
  const avatarPath = ensureLocalMedia(data.profile?.avatarPath, 'avatar')
  if (avatarPath !== data.profile?.avatarPath) changed = true
  const themeBackgroundPath = ensureLocalMedia(data.settings?.themeBackgroundPath, 'theme')
  if (themeBackgroundPath !== data.settings?.themeBackgroundPath) changed = true
  if (!changed) return data
  return {
    ...data,
    games,
    profile: { ...data.profile, avatarPath },
    settings: { ...data.settings, themeBackgroundPath }
  }
}

function libraryFile(): string {
  return join(getDataDir(), 'library.json')
}

export function defaultLibrary(): LibraryData {
  return {
    version: 1,
    games: [],
    collections: [
      {
        id: 'col-favorites-quick',
        name: 'Destacados',
        color: '#ffffff',
        gameIds: [],
        createdAt: new Date().toISOString()
      }
    ],
    emulators: [
      {
        id: 'emu-retroarch',
        name: 'RetroArch',
        emulator: 'retroarch',
        executablePath: '',
        argsTemplate: '-L "{core}" "{rom}"',
        romExtensions: ['.nes', '.sfc', '.smc', '.n64', '.z64', '.gba', '.gb', '.gbc', '.nds']
      },
      {
        id: 'emu-pcsx2',
        name: 'PCSX2',
        emulator: 'pcsx2',
        executablePath: '',
        argsTemplate: '"{rom}"',
        romExtensions: ['.iso', '.chd', '.bin', '.cue']
      },
      {
        id: 'emu-dolphin',
        name: 'Dolphin',
        emulator: 'dolphin',
        executablePath: '',
        argsTemplate: '-e "{rom}"',
        romExtensions: ['.iso', '.gcm', '.wbfs', '.rvz', '.nkit']
      },
      {
        id: 'emu-ppsspp',
        name: 'PPSSPP',
        emulator: 'ppsspp',
        executablePath: '',
        argsTemplate: '"{rom}"',
        romExtensions: ['.iso', '.cso', '.pbp']
      },
      {
        id: 'emu-duckstation',
        name: 'DuckStation',
        emulator: 'duckstation',
        executablePath: '',
        argsTemplate: '"{rom}"',
        romExtensions: ['.iso', '.bin', '.cue', '.chd', '.pbp']
      }
    ],
    settings: { ...DEFAULT_SETTINGS },
    profile: { ...DEFAULT_PROFILE }
  }
}

export function loadLibrary(): LibraryData {
  const file = libraryFile()
  if (!existsSync(file)) {
    const data = defaultLibrary()
    saveLibrary(data)
    return data
  }
  try {
    const raw = JSON.parse(readFileSync(file, 'utf-8')) as LibraryData
    let needsSave = false
    const games = (raw.games ?? []).map((g) => {
      const wishlist = g.wishlist ?? !Boolean(g.executablePath)
      const playtimeMinutes = g.playtimeMinutes ?? 0
      if (g.wishlist === undefined || g.playtimeMinutes === undefined) needsSave = true
      return { ...g, wishlist, playtimeMinutes, hidden: g.hidden ?? false }
    })
    const merged: LibraryData = {
      ...defaultLibrary(),
      ...raw,
      settings: { ...DEFAULT_SETTINGS, ...(raw.settings ?? {}) },
      profile: { ...DEFAULT_PROFILE, ...(raw.profile ?? {}) },
      games,
      collections: raw.collections ?? [],
      emulators: raw.emulators?.length ? raw.emulators : defaultLibrary().emulators
    }
    const migrated = migrateExternalMedia(merged)
    if (migrated !== merged || needsSave) saveLibrary(migrated)
    return migrated
  } catch {
    return defaultLibrary()
  }
}

export function saveLibrary(data: LibraryData): LibraryData {
  writeFileSync(libraryFile(), JSON.stringify(data, null, 2), 'utf-8')
  return data
}
