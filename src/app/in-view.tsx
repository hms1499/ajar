'use client'
import { type ReactNode, useEffect, useRef, useState } from 'react'

// Marks a picture once somebody can see it, so it plays then and not before (`play-…` in globals.css). Without a script it stands still, and says the same.
export function InView({ className = '', children }: { className?: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<'wait' | 'seen'>()
  useEffect(() => {
    setState('wait')
    const watch = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      setState('seen')
      watch.disconnect()
    }, { rootMargin: '-30% 0px' })
    watch.observe(box.current!)
    return () => watch.disconnect()
  }, [])
  return <div ref={box} data-wait={state === 'wait' || undefined} data-seen={state === 'seen' || undefined} className={`group/view ${className}`}>{children}</div>
}
