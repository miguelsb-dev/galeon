import { mediaUrl } from '../lib/media'
import { useLibraryStore } from '../store/library'

export function LaunchOverlay() {
  const { data, ui } = useLibraryStore()
  if (!ui.launching) return null

  const profile = data.profile
  const avatar = mediaUrl(profile?.avatarPath)
  const handle = ui.launching.handle.replace(/^@/, '')
  const name = profile?.displayName || handle

  return (
    <div className="launch-overlay" aria-live="polite">
      <div className="launch-card">
        <div className="launch-avatar">
          {avatar ? <img src={avatar} alt="" /> : <span>{name.slice(0, 1).toUpperCase()}</span>}
        </div>
        <div className="launch-copy">
          <span className="launch-kicker">Iniciando</span>
          <strong>{ui.launching.gameTitle}</strong>
          <p>
            como <span>@{handle}</span>
          </p>
        </div>
        <div className="launch-spinner" />
      </div>
    </div>
  )
}
