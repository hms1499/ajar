import type { ReactNode } from 'react'

const Icon = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`shrink-0 ${className}`}>
    {children}
  </svg>
)

export const Arrow = () => (
  <Icon className="transition-transform duration-180 group-hover:translate-x-[3px]"><path d="M1.5 7h11M8 2.5 12.5 7 8 11.5" /></Icon>
)
export const Down = () => <Icon><path d="M3 5l4 4 4-4" /></Icon>
export const External = () => <Icon><path d="M3.5 10.5l7-7M4.5 3.5h6v6" /></Icon>
export const Moon = () => <Icon><path d="M12 8.4A5.3 5.3 0 0 1 5.6 2a5.3 5.3 0 1 0 6.4 6.4z" /></Icon>
export const Sun = () => <Icon><circle cx="7" cy="7" r="2.5" /><path d="M7 .8v1.4M7 11.8v1.4M.8 7h1.4M11.8 7h1.4M2.6 2.6l1 1M10.4 10.4l1 1M2.6 11.4l1-1M10.4 3.6l1-1" /></Icon>

// A door left ajar: the frame, the gap, and the door.
export const Mark = () => (
  <svg width="20" height="24" viewBox="0 0 20 24" aria-hidden="true" className="shrink-0">
    <path d="M2 2h16v20H2z" className="fill-none stroke-ink" strokeWidth="2" />
    <path d="M1 1l11.5 4.5v13L1 23z" className="fill-ink" />
    <circle cx="9.4" cy="12" r="1.4" className="fill-ground" />
  </svg>
)
