import { existsSync, rmSync, statSync } from 'fs'
import { dirname, resolve, normalize } from 'path'
import { loadLibrary } from './store'

const BLOCKED_NAMES = new Set([
  'windows',
  'system32',
  'program files',
  'program files (x86)',
  'programdata',
  'users',
  '$recycle.bin',
  'recovery'
])

function isBlockedPath(target: string): boolean {
  const full = normalize(resolve(target))
  const parts = full.split(/[/\\]/).filter(Boolean)
  if (parts.length < 3) return true // e.g. C:\Games\Title mínimo

  const driveRoot = parts[0]?.endsWith(':') ? parts[0] : null
  if (!driveRoot) return true

  const top = (parts[1] || '').toLowerCase()
  if (BLOCKED_NAMES.has(top)) return true

  const win = process.env.SystemRoot || process.env.WINDIR
  if (win) {
    const winNorm = normalize(resolve(win)).toLowerCase()
    if (full.toLowerCase().startsWith(winNorm + '\\') || full.toLowerCase() === winNorm) return true
  }

  return false
}

export function resolveUninstallDir(gameId: string): { ok: true; dir: string } | { ok: false; error: string } {
  const library = loadLibrary()
  const game = library.games.find((g) => g.id === gameId)
  if (!game) return { ok: false, error: 'Juego no encontrado' }

  const exe = game.executablePath?.trim()
  if (!exe) return { ok: false, error: 'Este ítem no tiene carpeta en disco (wishlist)' }

  const dir = normalize(resolve(game.workingDirectory?.trim() || dirname(exe)))
  if (!existsSync(dir)) return { ok: false, error: 'La carpeta del juego ya no existe' }

  try {
    if (!statSync(dir).isDirectory()) {
      return { ok: false, error: 'La ruta no es una carpeta' }
    }
  } catch {
    return { ok: false, error: 'No se puede acceder a la carpeta' }
  }

  if (isBlockedPath(dir)) {
    return { ok: false, error: 'Ruta no segura para borrar (demasiado cerca de la raíz del sistema)' }
  }

  return { ok: true, dir }
}

export function uninstallGameFiles(gameId: string): { ok: boolean; error?: string; deletedPath?: string } {
  const resolved = resolveUninstallDir(gameId)
  if (!resolved.ok) return { ok: false, error: resolved.error }

  try {
    rmSync(resolved.dir, { recursive: true, force: false })
    return { ok: true, deletedPath: resolved.dir }
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'No se pudo borrar la carpeta'
    }
  }
}
