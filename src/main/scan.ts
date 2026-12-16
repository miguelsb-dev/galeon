import { existsSync, readdirSync, statSync } from 'fs'
import { basename, extname, join } from 'path'
import type { LibraryData, ScanResult } from '../shared/types'

const EXEC_EXTS = new Set(['.exe', '.bat', '.cmd'])
const SKIP = [
  'unitycrashhandler',
  'crashreport',
  'unins',
  'uninstall',
  'vcredist',
  'dxsetup',
  'redist',
  'dotnet',
  'setup',
  'install'
]

function shouldSkip(name: string): boolean {
  const lower = name.toLowerCase()
  return SKIP.some((s) => lower.includes(s))
}

export function scanFolderForGames(folder: string, library: LibraryData): ScanResult[] {
  if (!folder || !existsSync(folder)) return []

  const results: ScanResult[] = []
  const known = new Set(library.games.map((g) => g.executablePath.toLowerCase()).filter(Boolean))

  const walk = (dir: string, depth: number): void => {
    if (depth > 4) return
    let entries
    try {
      entries = readdirSync(dir)
    } catch {
      return
    }

    for (const entry of entries) {
      const full = join(dir, entry)
      let st
      try {
        st = statSync(full)
      } catch {
        continue
      }

      if (st.isDirectory()) {
        if (!shouldSkip(entry)) walk(full, depth + 1)
        continue
      }

      const ext = extname(entry).toLowerCase()
      if (!EXEC_EXTS.has(ext) || shouldSkip(entry)) continue

      results.push({
        path: full,
        name: basename(entry, ext),
        alreadyInLibrary: known.has(full.toLowerCase())
      })
    }
  }

  walk(folder, 0)
  return results.sort((a, b) => a.name.localeCompare(b.name))
}
