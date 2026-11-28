import { useEffect, useState } from 'react'

export function TitleBar() {
  const [maximized, setMaximized] = useState(false)

  useEffect(() => {
    if (!window.galeon?.isMaximized) return
    void window.galeon.isMaximized().then(setMaximized)
    return window.galeon.onMaximizedChange(setMaximized)
  }, [])

  const api = window.galeon

  return (
    <header className="titlebar">
      <div className="titlebar-brand">
        <div className="brand-mark-frame">
          <img className="brand-mark" src="./icon.png" alt="" />
        </div>
        <span>GALEON</span>
      </div>
      <div className="titlebar-controls">
        <button className="titlebar-btn" title="Minimizar" onClick={() => api?.minimize()}>
          <svg width="10" height="10" viewBox="0 0 10 10">
            <rect y="4" width="10" height="1.5" fill="currentColor" />
          </svg>
        </button>
        <button
          className="titlebar-btn"
          title={maximized ? 'Restaurar' : 'Maximizar'}
          onClick={() => api?.maximize()}
        >
          {maximized ? (
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.2">
              <path d="M2.5 3.5h5v5h-5z" />
              <path d="M3.5 2.5h5v5" />
            </svg>
          ) : (
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.2">
              <rect x="1.5" y="1.5" width="7" height="7" />
            </svg>
          )}
        </button>
        <button className="titlebar-btn close" title="Cerrar" onClick={() => api?.close()}>
          <svg width="10" height="10" viewBox="0 0 10 10" stroke="currentColor" strokeWidth="1.3">
            <path d="M2 2l6 6M8 2L2 8" />
          </svg>
        </button>
      </div>
    </header>
  )
}
