import type { Metadata } from 'next'
import { toHacks } from '../../hacks.ts'
import { liveDataset } from '../../live.ts'
import { formatDate, formatStolen, nameOf } from '../../view.ts'
import { HackSearch } from '../hack-search.tsx'
import { Arrow } from '../icons.tsx'
import { button, label, main } from '../styles.ts'

export const metadata: Metadata = { title: 'All known approval hacks', description: 'Every hack that took tokens through old approvals, with contracts and sources.' }

export default async function Page() {
  const { incidents, skipped, listDate } = await liveDataset()
  const hacks = toHacks(incidents)
  return (
    <main className={main}>
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="flex flex-col gap-3">
          <h1 className="text-title">{hacks.length} hacks that used old approvals</h1>
          <p className="text-soft">
            Together they took about {formatStolen(hacks.reduce((sum, h) => sum + (h.stolen ?? 0), 0))}. Any wallet that approved one of these contracts may still lose tokens until it revokes.
            {skipped.length > 0 && ` Not listed: ${skipped.map(nameOf).join(', ')}, which has more than 500 contracts.`}
          </p>
        </div>
        <a href="/" className={button.primary}>Check a wallet <Arrow /></a>
      </div>
      <HackSearch hacks={hacks} />
      <p className={`${label} max-w-none`}>Amounts are estimates, most of them by the Revoke.cash list. List updated {formatDate(listDate)}.</p>
    </main>
  )
}
