import type { Metadata } from 'next'
import { toHacks } from '../../hacks.ts'
import { liveDataset } from '../../live.ts'
import { formatStolen } from '../../view.ts'
import { HackList } from '../hack-list.tsx'
import { Arrow } from '../icons.tsx'
import { button, page } from '../styles.ts'

export const metadata: Metadata = { title: 'All known approval hacks', description: 'Every hack that took tokens through old approvals, with contracts and sources.' }

export default async function Page() {
  const { incidents, skipped } = await liveDataset()
  const hacks = toHacks(incidents)
  return (
    <main className={`${page} flex flex-col gap-8 py-9 sm:py-12`}>
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="flex max-w-[62ch] flex-col gap-3">
          <h1 className="text-title">{hacks.length} hacks that used old approvals</h1>
          <p className="text-soft">
            Together they took about {formatStolen(hacks.reduce((sum, h) => sum + (h.stolen ?? 0), 0))}. Any wallet that approved one of these contracts may still lose tokens until it revokes.
            {skipped.length > 0 && ` Not listed: ${skipped.join(', ')}, which has more than 500 contracts.`}
          </p>
        </div>
        <a href="/" className={button.primary}>Check a wallet <Arrow /></a>
      </div>
      <HackList hacks={hacks} />
    </main>
  )
}
