'use client'
import { type ReactNode, useEffect, useRef, useState } from 'react'

// Marks a picture once somebody can see it, so its lines run then and not before. Without a script it stands still, and says the same.
export function InView({ className = '', children }: { className?: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const watch = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      setSeen(true)
      watch.disconnect()
    }, { rootMargin: '-30% 0px' })
    watch.observe(box.current!)
    return () => watch.disconnect()
  }, [])
  return <div ref={box} data-seen={seen || undefined} className={`group/view ${className}`}>{children}</div>
}
