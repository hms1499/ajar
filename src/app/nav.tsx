'use client'
import { usePathname } from 'next/navigation'
import { navLink } from './styles.ts'

export function Nav({ alerts }: { alerts: boolean }) {
  const path = usePathname()
  const item = (href: string, text: string, here: boolean, more = '') => <a href={href} aria-current={here ? 'page' : undefined} className={`${navLink} ${more}`}>{text}</a>
  return (
    <nav aria-label="Main" className="flex gap-x-6">
      {/* On phones the logo leads there. */}
      {item('/', 'Check a wallet', path === '/' || path === '/check', 'max-sm:hidden')}
      {item('/hacks', 'Hacks', path.startsWith('/hacks'))}
      {alerts && item('/alerts', 'Alerts', path === '/alerts')}
    </nav>
  )
}
