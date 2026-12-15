import { useEffect, useState } from 'react'
import './StartupAnimation.css'

export default function StartupAnimation() {
  const [closing, setClosing] = useState(false)
  const [visible, setVisible] = useState(true)

  useEffect(() => {
    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches

    const closeTimer = window.setTimeout(
      () => setClosing(true),
      reducedMotion ? 200 : 1900,
    )

    const removeTimer = window.setTimeout(
      () => setVisible(false),
      reducedMotion ? 300 : 2400,
    )

    return () => {
      window.clearTimeout(closeTimer)
      window.clearTimeout(removeTimer)
    }
  }, [])

  if (!visible) return null

  return (
    <div
      className={`startup-screen${closing ? ' startup-screen--closing' : ''}`}
      aria-label="VYRO is loading"
      role="status"
    >
      <div className="startup-content">
        <svg
          className="startup-logo"
          viewBox="0 0 120 120"
          role="img"
          aria-label="VYRO logo"
        >
          <g className="startup-orbit">
            <circle
              cx="60"
              cy="60"
              r="42"
              fill="none"
              stroke="currentColor"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray="230 34"
              transform="rotate(-45 60 60)"
            />
            <circle cx="90" cy="30" r="5.5" fill="#f4f8fc" />
            <circle cx="30" cy="90" r="5.5" fill="#f4f8fc" />
          </g>

          <path
            className="startup-spark"
            d="M60 39 C63 51 69 57 81 60 C69 63 63 69 60 81 C57 69 51 63 39 60 C51 57 57 51 60 39Z"
            fill="#f4f8fc"
          />
        </svg>

        <div className="startup-wordmark">VYRO</div>
        <p className="startup-tagline">Your health, in rhythm.</p>
      </div>
    </div>
  )
}