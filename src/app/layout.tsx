import type { Metadata } from 'next'
import { Geist_Mono, Schibsted_Grotesk } from 'next/font/google'
import type { ReactNode } from 'react'
import { SITE } from '../alerts/messages.ts'
import { liveDataset } from '../live.ts'
import { formatDate } from '../view.ts'
import { Mark } from './icons.tsx'
import { Nav } from './nav.tsx'
import { button, navLink } from './styles.ts'
import { ThemeToggle, themeScript } from './theme-toggle.tsx'
import './globals.css'

const sans = Schibsted_Grotesk({ subsets: ['latin'], variable: '--schibsted' })
const mono = Geist_Mono({ subsets: ['latin'], variable: '--geist-mono' })
const REPO = 'https://github.com/hms1499/ajar'

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: 'Ajar: can a hacked contract still take your tokens?', template: '%s | Ajar' },
  description: 'Paste a wallet to see if a hacked contract can still take your tokens or NFTs. Free, no wallet connection.',
}

export default async function Layout({ children }: { children: ReactNode }) {
  const { listDate } = await liveDataset()
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body className="flex min-h-screen flex-col bg-ground font-sans text-[15px] leading-relaxed text-ink antialiased">
        <header className="relative z-20 border-b border-line">
          <div className="mx-auto flex min-h-16 max-w-[1328px] items-center gap-x-6 px-5 sm:gap-x-7 sm:px-6">
            <a href="/" className="flex min-h-11 items-center gap-2.5 text-xl font-semibold tracking-tight"><Mark />Ajar</a>
            <Nav alerts={!!process.env.TELEGRAM_BOT_NAME} />
            <div className="ml-auto flex items-center gap-1 sm:gap-2">
              <ThemeToggle />
              <a href={REPO} className={`${button.dense} max-sm:hidden`}>GitHub</a>
            </div>
          </div>
        </header>
        {children}
        <footer className="border-t border-line">
          <div className="mx-auto flex max-w-[1328px] flex-wrap justify-between gap-x-16 gap-y-6 px-5 py-8 text-sm text-quiet sm:px-6">
            <p className="max-w-[58ch]">Ajar means a door left slightly open. An old approval is one. We store a wallet only if you ask for Telegram alerts. To read its approvals, we send it to Bittensor Subnet 19, or to PublicNode if Subnet 19 does not answer. Hack list from Revoke.cash and our own on-chain checks, updated {formatDate(listDate)}.</p>
            <nav aria-label="Footer" className="flex flex-wrap gap-x-6">
              <a href="/hacks" className={navLink}>All hacks</a>
              {process.env.TELEGRAM_BOT_NAME && <a href="/alerts" className={navLink}>Alerts</a>}
              <a href="/status" className={navLink}>Status</a>
              <a href="https://github.com/RevokeCash/approval-exploit-list" className={navLink}>List source</a>
              <a href={REPO} className={navLink}>Source code</a>
            </nav>
          </div>
        </footer>
      </body>
    </html>
  )
}
