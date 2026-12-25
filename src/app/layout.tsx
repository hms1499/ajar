import type { Metadata } from 'next'
import { Archivo, IBM_Plex_Mono } from 'next/font/google'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { loadDataset } from '../data.ts'
import { formatDate } from '../view.ts'
import './globals.css'

const sans = Archivo({ subsets: ['latin'], axes: ['wdth'], variable: '--archivo' })
const mono = IBM_Plex_Mono({ subsets: ['latin'], weight: '400', variable: '--plex-mono' })

export const metadata: Metadata = {
  title: { default: 'StillExposed: are you still exposed to a past hack?', template: '%s | StillExposed' },
  description: 'Paste a wallet to see if a hacked contract can still take your tokens. Free, no wallet connection.',
}

export default function Layout({ children }: { children: ReactNode }) {
  const { incidents, listDate } = loadDataset()
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body className="flex min-h-screen flex-col bg-ground font-sans text-[17px] leading-normal text-ink">
        <header className="border-b border-line px-gutter py-6"><Link href="/" className="wide text-xl font-bold">StillExposed</Link></header>
        {children}
        <footer className="border-t border-line px-gutter py-5 text-[15px] text-quiet">
          <p>Checks {incidents.length} known hacks on Ethereum, BNB Chain, Base and Arbitrum. List from Revoke.cash, dated {formatDate(listDate)}.</p>
          <p>We do not store the wallet you paste. To read its approvals, we send it to Bittensor Subnet 19, or to PublicNode if Subnet 19 does not answer.</p>
        </footer>
      </body>
    </html>
  )
}
