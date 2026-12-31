import type { ReactNode } from 'react'

const Icon = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`shrink-0 ${className}`}>
    {children}
  </svg>
)

export const Arrow = () => (
  <Icon className="transition-transform duration-fast ease-enter group-hover:translate-x-[3px]"><path d="M1.5 7h11M8 2.5 12.5 7 8 11.5" /></Icon>
)
// Turns over when what it belongs to is open.
export const Down = () => <Icon className="transition-transform duration-fast ease-move group-open/more:rotate-180"><path d="M3 5l4 4 4-4" /></Icon>
export const Search = () => <Icon><circle cx="6" cy="6" r="4.6" /><path d="M9.4 9.4 12.6 12.6" /></Icon>
export const External = () => <Icon><path d="M3.5 10.5l7-7M4.5 3.5h6v6" /></Icon>
export const Moon = () => <Icon><path d="M12 8.4A5.3 5.3 0 0 1 5.6 2a5.3 5.3 0 1 0 6.4 6.4z" /></Icon>
export const Sun = () => <Icon><circle cx="7" cy="7" r="2.5" /><path d="M7 .8v1.4M7 11.8v1.4M.8 7h1.4M11.8 7h1.4M2.6 2.6l1 1M10.4 10.4l1 1M2.6 11.4l1-1M10.4 3.6l1-1" /></Icon>

const Big = ({ children }: { children: ReactNode }) => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
)
export const Person = () => <Big><circle cx="12" cy="8" r="4" /><path d="M4.5 20.5c.8-4 3.700-6 7.500-6s6.700 2 7.500 6" /></Big>
export const Lens = () => <Big><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5 20.5 20.5" /></Big>
export const Linked = () => <Big><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></Big>
export const Contract = () => <Big><path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6" /></Big>

// A door left ajar: the frame, the gap, and the door.
export const Mark = () => (
  <svg width="20" height="24" viewBox="0 0 20 24" aria-hidden="true" className="shrink-0">
    <path d="M2 2h16v20H2z" className="fill-none stroke-ink" strokeWidth="2" />
    <path d="M1 1l11.5 4.5v13L1 23z" className="fill-ink" />
    <circle cx="9.4" cy="12" r="1.4" className="fill-ground" />
  </svg>
)
