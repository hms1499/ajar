'use client'
import { usePathname } from 'next/navigation'
import { navLink } from './styles.ts'

const line = 'relative after:absolute after:inset-x-0 after:bottom-2 after:h-px after:origin-left after:scale-x-0 after:bg-ink after:transition-transform after:duration-fast after:ease-move hover:after:scale-x-100 aria-[current]:after:scale-x-100'

export function Nav({ alerts }: { alerts: boolean }) {
  const path = usePathname()
  const item = (href: string, text: string, here: boolean, more = '') => <a href={href} aria-current={here ? 'page' : undefined} className={`${navLink} ${line} ${more}`}>{text}</a>
  return (
    <nav aria-label="Main" className="flex gap-x-6 lg:gap-x-12">
      {/* On phones the logo leads there. */}
      {item('/', 'Check a wallet', path === '/' || path === '/check', 'max-sm:hidden')}
      {item('/hacks', 'Hacks', path.startsWith('/hacks'))}
      {alerts && item('/alerts', 'Alerts', path === '/alerts')}
      {/* On phones it is in the footer. */}
      {item('/status', 'Status', path === '/status', 'max-sm:hidden')}
    </nav>
  )
}
