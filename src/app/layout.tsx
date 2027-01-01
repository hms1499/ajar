import type { Metadata } from 'next'
import { Geist_Mono, Instrument_Sans } from 'next/font/google'
import type { ReactNode } from 'react'
import { SITE } from '../alerts/messages.ts'
import { toHacks } from '../hacks.ts'
import { liveDataset } from '../live.ts'
import { formatDate } from '../view.ts'
import { stillScript } from './door/frame.ts'
import { GitHub, Mark } from './icons.tsx'
import { Nav } from './nav.tsx'
import { Palette } from './palette.tsx'
import { iconButton, navLink, page } from './styles.ts'
import { ThemeToggle, themeScript } from './theme-toggle.tsx'
import './globals.css'

const sans = Instrument_Sans({ subsets: ['latin'], variable: '--instrument' })
const mono = Geist_Mono({ subsets: ['latin'], variable: '--geist-mono' })
const REPO = 'https://github.com/hms1499/ajar'

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: 'Ajar: can a hacked contract still take your tokens?', template: '%s | Ajar' },
  description: 'Paste a wallet to see if a hacked contract can still take your tokens or NFTs. Free, no wallet connection.',
}

export default async function Layout({ children }: { children: ReactNode }) {
  const { incidents, listDate } = await liveDataset()
  const groups: [string, [string, string][]][] = [
    ['Ajar', [['Check a wallet', '/'], ['Hacks', '/hacks'], ...(process.env.TELEGRAM_BOT_NAME ? [['Alerts', '/alerts'] as [string, string]] : []), ['Status', '/status']]],
    ['Learn', [['How Ajar works', '/#how'], ['Questions', '/#questions'], ['Example result', '/check#example']]],
    ['Sources', [['Source code', REPO], ['Hack list', 'https://github.com/RevokeCash/approval-exploit-list']]],
  ]
  const notes: Record<string, string> = { '/alerts': 'On Telegram', '/status': 'Bittensor subnets' }
  const pages = groups.slice(0, 2).flatMap(([, links]) => links.map(([name, href]) => ({ name, href, note: notes[href] })))
  const hacks = toHacks(incidents).map(h => ({ name: h.name, href: `/hacks/${h.slug}`, note: formatDate(h.date) }))
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        {/* Two scripts, because themeScript comes from a client file: here it is a reference, and not yet a string. */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script dangerouslySetInnerHTML={{ __html: stillScript }} />
      </head>
      <body className="flex min-h-screen flex-col bg-ground font-sans text-body text-ink tabular-nums antialiased">
        {/* Not on a very low window, such as a phone on its side or a page at 400%: there it would cover too much. */}
        <header className="relative top-0 z-20 border-b border-line bg-ground [@media(height>=30rem)]:sticky">
          <div className={`${page} flex min-h-16 flex-wrap items-center gap-x-6 sm:grid sm:grid-cols-[1fr_auto_1fr] lg:min-h-18`}>
            <a href="/" className="flex min-h-11 items-center gap-2 justify-self-start text-wordmark"><Mark />Ajar</a>
            <Nav alerts={!!process.env.TELEGRAM_BOT_NAME} />
            <div className="ml-auto flex items-center gap-1 sm:gap-2">
              <Palette pages={pages} hacks={hacks} />
              <ThemeToggle />
              <a href={REPO} target="_blank" rel="noopener noreferrer" title="GitHub" aria-label="GitHub. Opens in a new tab" className={`${iconButton} -mr-3 max-sm:hidden`}><GitHub /></a>
            </div>
          </div>
        </header>
        {children}
        <footer className="border-t border-line">
          <div className={`${page} flex flex-wrap justify-between gap-x-16 gap-y-6 py-8 text-sm text-quiet`}>
            <p>Ajar means a door left slightly open. An old approval is one. We store a wallet only if you ask for Telegram alerts. To read its approvals, we send it to Bittensor Subnet 19, or to PublicNode if Subnet 19 does not answer. Hack list from Revoke.cash and our own on-chain checks, updated {formatDate(listDate)}.</p>
            <nav aria-label="Footer" className="flex flex-wrap gap-x-12 gap-y-4 sm:gap-x-16">
              {groups.map(([name, links]) => (
                <div key={name}>
                  <h2 className="text-ink">{name}</h2>
                  <ul>{links.map(([text, href]) => <li key={href}><a href={href} className={`${navLink} lg:min-h-8`}>{text}</a></li>)}</ul>
                </div>
              ))}
            </nav>
          </div>
        </footer>
      </body>
    </html>
  )
}
