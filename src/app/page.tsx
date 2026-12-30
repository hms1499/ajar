import { CHAIN_IDS, CHAINS } from '../chains.ts'
import { exampleResult } from '../example.ts'
import { toHacks } from '../hacks.ts'
import { liveDataset } from '../live.ts'
import { formatDate, formatStolen } from '../view.ts'
import { WalletForm } from './checker.tsx'
import { Door } from './door/door.tsx'
import { HackList } from './hack-list.tsx'
import { Arrow } from './icons.tsx'
import { ChainLogo } from './logos.tsx'
import { button, label, page } from './styles.ts'

export default async function Page() {
  const data = await liveDataset()
  const { incidents, listDate } = data
  const hacks = toHacks(incidents)
  const marks = hacks.map(({ slug, name, chains }) => ({ slug, name, chains }))
  const bot = process.env.TELEGRAM_BOT_NAME
  const stats = [
    [hacks.length, 'Known hacks'],
    [formatStolen(hacks.reduce((sum, h) => sum + (h.stolen ?? 0), 0)), 'Stolen in them'],
    [hacks.reduce((sum, h) => sum + h.contracts, 0), 'Hacked contracts'],
    [formatDate(listDate), 'List updated'],
  ]
  return (
    <main data-wall className="relative grid grid-cols-[minmax(0,1fr)] *:col-start-1 lg:-mt-[65px] lg:grid-rows-[auto_1fr_auto]">
      {/* Text on the wall. It lets the mouse through to the door beside it. */}
      <div className={`${page} pointer-events-none relative z-10 row-start-1 flex flex-col gap-6 pt-9 *:pointer-events-auto sm:pt-12 lg:pt-[clamp(104px,17svh,168px)] lg:*:max-w-[min(620px,52vw)]`}>
        <h1 className="text-display text-balance">Find out if a hacked contract can still take your tokens or NFTs</h1>
        <WalletForm example={exampleResult(data).length > 0} />
      </div>
      <Door hacks={marks} />
      <div className={`${page} row-start-4 flex flex-col gap-11 pt-6 pb-16 lg:row-start-3`}>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-5 border-b border-line pb-5 lg:grid-cols-4">
          {stats.map(([value, name]) => (
            <div key={name} className="flex flex-col-reverse">
              <dt className={label}>{name}</dt>
              <dd className="text-[22px] leading-snug font-medium tracking-tight sm:text-[26px]">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-wrap items-start gap-x-14 gap-y-11">
          <section className="flex min-w-0 flex-[999_1_min(620px,100%)] flex-col gap-4">
            <h2 className="text-heading">Latest hacks</h2>
            <HackList hacks={hacks.slice(0, 8)} />
            <a href="/hacks" className={`${button.secondary} self-start`}>All {hacks.length} hacks <Arrow /></a>
          </section>
          <section className="min-w-0 flex-[1_1_290px]">
            <h2 className="mb-4 text-heading">Hacks by chain</h2>
            <ul>
              {CHAIN_IDS.map(id => {
                const count = hacks.filter(h => h.chains.includes(id)).length
                return (
                  <li key={id} className="flex flex-col gap-2.5 border-t border-line py-3.5">
                    <div className="flex items-center gap-2.5 font-medium"><ChainLogo id={id} />{CHAINS[id].name}<span className="ml-auto font-mono text-sm font-normal">{count} of {hacks.length}</span></div>
                    <div className="h-1 rounded-full bg-cell-off"><div className="h-full rounded-full bg-bar" style={{ width: `${(count / hacks.length) * 100}%` }} /></div>
                  </li>
                )
              })}
            </ul>
            <p className="border-t border-line pt-3.5 text-sm text-quiet">A hack can be on several chains. One check covers all six. Amounts are estimates, most of them by the Revoke.cash list.</p>
          </section>
        </div>
        {bot && (
          <section className="flex flex-wrap items-center justify-between gap-x-10 gap-y-4 rounded-lg border border-line bg-surface p-5 sm:px-6">
            <div className="max-w-[62ch]">
              <h2 className="text-heading">Hear about the next hack</h2>
              <p className="text-soft">Our Telegram bot writes to you only when a hacked contract can take tokens from your wallet. Free, and you can stop at any time.</p>
            </div>
            <a className={button.secondary} href="/alerts">How alerts work <Arrow /></a>
          </section>
        )}
      </div>
    </main>
  )
}
