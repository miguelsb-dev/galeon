export function mediaUrl(path?: string | null): string | undefined {
  if (!path) return undefined
  if (path.startsWith('galeon-media://') || path.startsWith('data:') || path.startsWith('http')) {
    return path
  }
  const normalized = path.replace(/\\/g, '/')
  return `galeon-media://local/${encodeURIComponent(normalized).replace(/%3A/g, ':').replace(/%2F/g, '/')}`
}

export function formatPlaytime(minutes: number): string {
  const total = Math.max(0, minutes || 0)
  if (total <= 0) return '0 h'
  if (total < 1) return '< 1 min'
  if (total < 60) return `${Math.round(total)} min`
  const h = Math.floor(total / 60)
  const m = Math.round(total % 60)
  if (h >= 100) return `${h} h`
  return m ? `${h} h ${m} min` : `${h} h`
}

export function formatRelativeDate(iso?: string): string {
  if (!iso) return 'Nunca'
  const d = new Date(iso)
  const diff = Date.now() - d.getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'Ahora'
  if (mins < 60) return `Hace ${mins} min`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `Hace ${hours} h`
  const days = Math.floor(hours / 24)
  if (days < 14) return `Hace ${days} d`
  return d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })
}

export function titleFromPath(filePath: string): string {
  const base = filePath.split(/[/\\]/).pop() ?? 'Juego'
  return base.replace(/\.(exe|bat|cmd|lnk)$/i, '').replace(/[_\-.]+/g, ' ').trim()
}
