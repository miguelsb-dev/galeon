import { spawn, type ChildProcessWithoutNullStreams } from 'child_process'
import { existsSync } from 'fs'
import { dirname, extname } from 'path'
import { BrowserWindow, shell } from 'electron'
import type { Game, LibraryData } from '../shared/types'
import { loadLibrary, saveLibrary } from './store'

interface RunningEntry {
  process: ChildProcessWithoutNullStreams | null
  startedAt: number
  tick?: NodeJS.Timeout
  /** El wrapper del shell salió; el juego sigue (no relanzar hasta Detener). */
  sticky?: boolean
}

const running = new Map<string, RunningEntry>()
const launching = new Set<string>()

function expandArgs(template: string, romPath: string): string[] {
  const filled = template.replaceAll('{rom}', romPath).replaceAll('{core}', '')
  const parts: string[] = []
  const re = /"([^"]+)"|(\S+)/g
  let m: RegExpExecArray | null
  while ((m = re.exec(filled))) {
    parts.push(m[1] ?? m[2])
  }
  return parts.filter(Boolean)
}

function parseArgs(launchArgs?: string): string[] {
  if (!launchArgs?.trim()) return []
  return launchArgs.match(/"([^"]+)"|(\S+)/g)?.map((p) => p.replace(/^"|"$/g, '')) ?? []
}

function resolveLaunch(game: Game, library: LibraryData): { cmd: string; args: string[]; cwd: string } {
  if (game.executablePath) {
    return {
      cmd: game.executablePath,
      args: parseArgs(game.launchArgs),
      cwd: game.workingDirectory || dirname(game.executablePath)
    }
  }

  if (game.romPath && game.emulatorProfileId) {
    const emu = library.emulators.find((e) => e.id === game.emulatorProfileId)
    if (!emu?.executablePath) {
      throw new Error('Este juego no tiene ejecutable')
    }
    return {
      cmd: emu.executablePath,
      args: expandArgs(emu.argsTemplate || '"{rom}"', game.romPath),
      cwd: dirname(emu.executablePath)
    }
  }

  throw new Error('Este juego no tiene ejecutable')
}

function broadcast(channel: string, payload: unknown): void {
  for (const win of BrowserWindow.getAllWindows()) {
    win.webContents.send(channel, payload)
  }
}

function waitForSpawn(child: ChildProcessWithoutNullStreams): Promise<void> {
  return new Promise((resolve, reject) => {
    const onError = (err: Error): void => {
      cleanup()
      reject(err)
    }
    const onSpawn = (): void => {
      cleanup()
      resolve()
    }
    const timer = setTimeout(() => {
      cleanup()
      resolve()
    }, 800)
    const cleanup = (): void => {
      clearTimeout(timer)
      child.off('error', onError)
      child.off('spawn', onSpawn)
    }
    child.once('error', onError)
    child.once('spawn', onSpawn)
  })
}

/** En Windows muchos .exe de juegos dan EACCES con spawn directo; shell=true lo evita. */
function spawnGame(cmd: string, args: string[], cwd: string): ChildProcessWithoutNullStreams {
  const isWin = process.platform === 'win32'
  const ext = extname(cmd).toLowerCase()
  const useShell = isWin || ext === '.bat' || ext === '.cmd'

  if (useShell) {
    const quotedCmd = `"${cmd.replace(/"/g, '')}"`
    const quotedArgs = args.map((a) => (/\s/.test(a) ? `"${a.replace(/"/g, '')}"` : a))
    const line = [quotedCmd, ...quotedArgs].join(' ')
    return spawn(line, [], {
      cwd,
      windowsHide: false,
      shell: true,
      detached: false,
      stdio: 'ignore'
    })
  }

  return spawn(cmd, args, {
    cwd,
    windowsHide: false,
    shell: false,
    detached: false,
    stdio: 'ignore'
  })
}

function startPlaytimeTick(gameId: string, entry: RunningEntry): void {
  const library = loadLibrary()
  if (library.settings.trackPlaytime === false) return
  entry.tick = setInterval(() => {
    const live = loadLibrary()
    const g = live.games.find((x) => x.id === gameId)
    if (!g) return
    const liveAdd = (Date.now() - entry.startedAt) / 60000
    const minutes = Math.round((g.playtimeMinutes + liveAdd) * 100) / 100
    broadcast('playtime:tick', { gameId, minutes })
  }, 30000)
}

function finalizePlaytime(gameId: string, entry: RunningEntry): void {
  if (entry.tick) clearInterval(entry.tick)
  const library = loadLibrary()
  const game = library.games.find((g) => g.id === gameId)
  if (!game) return

  const elapsedMs = Date.now() - entry.startedAt
  const addMinutes = Math.max(elapsedMs / 60000, elapsedMs > 0 ? 1 / 60 : 0)
  if (library.settings.trackPlaytime !== false) {
    game.playtimeMinutes = Math.round((game.playtimeMinutes + addMinutes) * 100) / 100
  }
  game.lastPlayedAt = new Date().toISOString()
  saveLibrary(library)
  broadcast('playtime:tick', { gameId, minutes: game.playtimeMinutes })
  broadcast('game:exited', { gameId })
}

function registerRunning(gameId: string, process: ChildProcessWithoutNullStreams | null): void {
  const entry: RunningEntry = {
    process,
    startedAt: Date.now(),
    sticky: !process
  }
  startPlaytimeTick(gameId, entry)
  running.set(gameId, entry)

  if (!process) return

  process.on('exit', () => {
    const current = running.get(gameId)
    if (!current || current !== entry) return
    // En Windows el shell suele cerrarse al instante y el juego sigue → sticky
    const elapsed = Date.now() - current.startedAt
    if (elapsed < 8000 || process.platform === 'win32') {
      current.process = null
      current.sticky = true
      return
    }
    running.delete(gameId)
    finalizePlaytime(gameId, current)
  })

  process.on('error', (err) => {
    const current = running.get(gameId)
    if (current?.tick) clearInterval(current.tick)
    running.delete(gameId)
    broadcast('game:exited', { gameId })
    broadcast('game:launch-failed', {
      gameId,
      error: err.message || 'No se pudo lanzar el juego'
    })
    console.error('Launch error', err)
  })
}

export function getRunningGameIds(): string[] {
  return [...running.keys()]
}

export async function launchGame(gameId: string): Promise<{ ok: boolean; error?: string }> {
  if (running.has(gameId) || launching.has(gameId)) {
    return { ok: false, error: 'El juego ya está en ejecución' }
  }

  launching.add(gameId)
  try {
    const library = loadLibrary()
    const game = library.games.find((g) => g.id === gameId)
    if (!game) return { ok: false, error: 'Juego no encontrado' }

    const { cmd, args, cwd } = resolveLaunch(game, library)
    if (!existsSync(cmd)) {
      return { ok: false, error: 'No se encuentra el .exe (¿se movió o borró?)' }
    }
    if (cwd && !existsSync(cwd)) {
      return { ok: false, error: 'No se encuentra la carpeta del juego' }
    }

    let child: ChildProcessWithoutNullStreams | null = null
    try {
      child = spawnGame(cmd, args, cwd)
      await waitForSpawn(child)
    } catch (spawnErr) {
      const openErr = await shell.openPath(cmd)
      if (openErr) {
        const detail = spawnErr instanceof Error ? spawnErr.message : 'Error al lanzar'
        return { ok: false, error: openErr || detail }
      }
      child = null
    }

    registerRunning(gameId, child)
    game.lastPlayedAt = new Date().toISOString()
    saveLibrary(library)
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'No se pudo lanzar' }
  } finally {
    launching.delete(gameId)
  }
}

export function stopGame(gameId: string): boolean {
  const entry = running.get(gameId)
  if (!entry) return false
  try {
    entry.process?.kill()
  } catch {
    /* ignore */
  }
  running.delete(gameId)
  finalizePlaytime(gameId, entry)
  return true
}
