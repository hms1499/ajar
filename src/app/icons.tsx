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
export const Pages = () => <Icon><path d="M5 5h7.2v7.2H5zM9 5V1.8H1.8V9H5" /></Icon>
export const Close = () => <Icon><path d="M3 3l8 8M11 3l-8 8" /></Icon>
export const External = () => <Icon><path d="M3.5 10.5l7-7M4.5 3.5h6v6" /></Icon>
export const Moon = () => <Icon><path d="M12 8.4A5.3 5.3 0 0 1 5.6 2a5.3 5.3 0 1 0 6.4 6.4z" /></Icon>
export const Sun = () => <Icon><circle cx="7" cy="7" r="2.5" /><path d="M7 .8v1.4M7 11.8v1.4M.8 7h1.4M11.8 7h1.4M2.6 2.6l1 1M10.4 10.4l1 1M2.6 11.4l1-1M10.4 3.6l1-1" /></Icon>

// The mark of GitHub, as they draw it.
export const GitHub = () => (
  <svg width="18" height="18" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" className="shrink-0">
    <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z" />
  </svg>
)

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
