import { useEffect, useState } from 'react'

interface SplashProps {
  onDone: () => void
}

export function Splash({ onDone }: SplashProps) {
  const [phase, setPhase] = useState<'row' | 'title' | 'out'>('row')

  useEffect(() => {
    const t1 = window.setTimeout(() => setPhase('title'), 900)
    const t2 = window.setTimeout(() => setPhase('out'), 2400)
    const t3 = window.setTimeout(onDone, 3100)
    return () => {
      window.clearTimeout(t1)
      window.clearTimeout(t2)
      window.clearTimeout(t3)
    }
  }, [onDone])

  return (
    <div className={`splash ${phase === 'out' ? 'splash-out' : ''}`} aria-hidden={phase === 'out'}>
      <div className="splash-stage">
        <div className="splash-wake" />
        <div className="splash-logo-wrap">
          <img className="splash-logo" src="./icon.png" alt="" />
        </div>
        <div className={`splash-title ${phase !== 'row' ? 'show' : ''}`}>
          <span>GALEON</span>
        </div>
      </div>
    </div>
  )
}
