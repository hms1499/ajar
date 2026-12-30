import { CHAIN_IDS, CHAINS, OTHER_CHAINS } from '../chains.ts'
import { exampleResult } from '../example.ts'
import { toHacks } from '../hacks.ts'
import { liveDataset, withoutNftScan } from '../live.ts'
import { formatDate, formatStolen } from '../view.ts'
import { Checker } from './checker.tsx'
import { HackList } from './hack-list.tsx'
import { Arrow } from './icons.tsx'
import { ChainLogo } from './logos.tsx'
import { Matrix } from './matrix.tsx'
import { button, label } from './styles.ts'

export default async function Page() {
  const data = await liveDataset()
  const { incidents, skipped, listDate } = data
  const hacks = toHacks(incidents)
  const marks = hacks.map(({ slug, name, chains }) => ({ slug, name, chains }))
  const tooNew = withoutNftScan(incidents).map(i => i.name)
  const newest = tooNew.length ? `, NFT approvals to hacks added since our last NFT scan (${tooNew.join(', ')})` : ''
  const tooLarge = skipped.length ? `, and hacks with more than 500 contracts (${skipped.join(', ')})` : ''
  const stats = [
    [hacks.length, 'Known hacks'],
    [formatStolen(hacks.reduce((sum, h) => sum + (h.stolen ?? 0), 0)), 'Stolen in them'],
    [hacks.reduce((sum, h) => sum + h.contracts, 0), 'Hacked contracts'],
    [formatDate(listDate), 'List updated'],
  ]
  const figure = (
    <figure className="flex min-w-0 flex-[1_1_min(460px,100%)] flex-col gap-3.5">
      <Matrix hacks={marks} label={`${hacks.length} hacks by chain, oldest on the left`} />
      <figcaption className="text-sm text-quiet">
        Every approval hack we know of since {hacks.at(-1)?.date.slice(0, 4)}, oldest on the left. A solid mark means its contracts are on that chain. We check your wallet against all of them.
      </figcaption>
    </figure>
  )
  return (
    <Checker hacks={marks} notChecked={`NFT approvals outside Ethereum, less common NFT collections, approvals of a single NFT, Permit2 approvals, less common tokens${newest}${tooLarge}. ${OTHER_CHAINS}`} example={exampleResult(data)} bot={process.env.TELEGRAM_BOT_NAME} figure={figure}>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-5 border-y border-line py-5 lg:grid-cols-4">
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
          <p className="border-t border-line pt-3.5 text-sm text-quiet">A hack can be on several chains. One check covers all four. Amounts are estimates, most of them by the Revoke.cash list.</p>
        </section>
      </div>
    </Checker>
  )
}
