'use client'

import Image from 'next/image'
import { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'

type SplashProps = {
  show: boolean
  onHidden?: () => void
  minDurationMs?: number
}

export default function Splash({ show, onHidden, minDurationMs = 600 }: SplashProps) {
  const [mountedAt] = useState(() => Date.now())
  const [visible, setVisible] = useState(show)

  useEffect(() => {
    if (!show) {
      const elapsed = Date.now() - mountedAt
      const wait = Math.max(0, minDurationMs - elapsed)
      const t = setTimeout(() => {
        setVisible(false)
        onHidden?.()
      }, wait)
      return () => clearTimeout(t)
    } else {
      setVisible(true)
    }
  }, [show, mountedAt, minDurationMs, onHidden])

  return (
    <div
      className={cn(
        'fixed inset-0 z-[9999] flex items-center justify-center bg-black',
        'transition-opacity duration-500',
        visible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none',
      )}
      aria-hidden={!visible}
    >
      <div className="flex flex-col items-center gap-4">
        <div className="relative h-64 w-64">
          <Image
            src="/icon.png"
            alt="Piggybank Logo"
            fill
            priority
            sizes="512px"
            className="drop-shadow-[0_0_20px_rgba(168,85,247,0.7)]"
          />
        </div>
        <div className="text-white/90 text-sm tracking-wide">Loading Piggybank...</div>
        <div className="flex gap-2 pt-1">
          <span className="h-2 w-2 rounded-full bg-white/80 animate-bounce [animation-delay:-200ms]" />
          <span className="h-2 w-2 rounded-full bg-white/80 animate-bounce [animation-delay:-100ms]" />
          <span className="h-2 w-2 rounded-full bg-white/80 animate-bounce" />
        </div>
      </div>
    </div>
  )
}
