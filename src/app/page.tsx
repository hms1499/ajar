import { CHAIN_IDS, CHAINS } from '../chains.ts'
import { coverage } from '../data.ts'
import { exampleResult } from '../example.ts'
import { toHacks } from '../hacks.ts'
import { liveDataset } from '../live.ts'
import { formatDate, formatStolen } from '../view.ts'
import { Door } from './door/door.tsx'
import { HackList } from './hack-list.tsx'
import { Arrow } from './icons.tsx'
import { Compared, Features, HowItWorks, Part, Questions, Risk } from './landing.tsx'
import { ChainLogo } from './logos.tsx'
import { button, label, page } from './styles.ts'
import { Notice } from './ui.tsx'
import { WalletForm } from './wallet-form.tsx'

export default async function Page() {
  const data = await liveDataset()
  const { incidents, listDate } = data
  const hacks = toHacks(incidents)
  const example = exampleResult(data)
  const bot = process.env.TELEGRAM_BOT_NAME
  const contracts = hacks.reduce((sum, h) => sum + h.contracts, 0)
  const stats = [
    [hacks.length, 'Known hacks'],
    [formatStolen(hacks.reduce((sum, h) => sum + (h.stolen ?? 0), 0)), 'Stolen in them'],
    [contracts, 'Hacked contracts'],
    [formatDate(listDate), 'List updated'],
  ]
  return (
    <main data-wall className="relative grid grid-cols-[minmax(0,1fr)] *:col-start-1 lg:-mt-[73px] lg:grid-rows-[auto_1fr_auto]">
      {/* Text on the wall. It lets the mouse through to the door beside it. */}
      <div className={`${page} pointer-events-none relative z-10 row-start-1 flex flex-col gap-6 pt-8 *:pointer-events-auto sm:pt-12 lg:pt-[clamp(104px,17svh,168px)] lg:*:max-w-[min(620px,52vw)]`}>
        <h1 className="text-display">Find out if a hacked contract can still take your tokens or NFTs</h1>
        <WalletForm example={example.length > 0} />
      </div>
      <Door hack={hacks.find(h => h.slug === 'pooltogether') ?? hacks[0]} />
      <div className={`${page} row-start-4 flex flex-col gap-8 pt-6 pb-16 lg:row-start-3 lg:gap-16`}>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-4 border-b border-line pb-5 lg:grid-cols-4">
          {stats.map(([value, name]) => (
            <div key={name} className="flex flex-col-reverse">
              <dt className={label}>{name}</dt>
              <dd className="text-heading">{value}</dd>
            </div>
          ))}
        </dl>
        <Risk />
        <div className="flex flex-wrap items-start gap-x-12 gap-y-8">
          <Part title="Latest hacks" className="flex-[999_1_min(620px,100%)]">
            {/* Phones show three: the page is long there, and the button leads to all of them. */}
            <div className="max-sm:[&_li:nth-child(n+4)]:hidden"><HackList hacks={hacks.slice(0, 8)} /></div>
            <a href="/hacks" className={`${button.secondary} self-start`}>All {hacks.length} hacks <Arrow /></a>
          </Part>
          <Part title="Hacks by chain" className="flex-[1_1_290px] max-sm:hidden">
            <ul className="border-b border-line">
              {CHAIN_IDS.map(id => {
                const count = hacks.filter(h => h.chains.includes(id)).length
                return (
                  <li key={id} className="flex flex-col gap-2 border-t border-line py-3">
                    <div className="flex items-center gap-2"><ChainLogo id={id} />{CHAINS[id].name}<span className="ml-auto">{count} of {hacks.length}</span></div>
                    <div className="h-1 rounded-full bg-cell-off"><div className="h-full rounded-full bg-bar" style={{ width: `${(count / hacks.length) * 100}%` }} /></div>
                  </li>
                )
              })}
            </ul>
            <p className="text-sm text-quiet">A hack can be on several chains. One check covers all six. Amounts are estimates, most of them by the Revoke.cash list.</p>
          </Part>
        </div>
        <Features example={example[0]} bot={bot} velo={incidents.some(i => i.slug === 'velo-farm-bridge')} />
        <HowItWorks hacks={hacks.length} contracts={contracts} bot={!!bot} />
        <Compared />
        <Questions covers={coverage(data)} />
        <Notice title="Is one of your doors still open?" action={<a href="#wallet" className={button.primary}>Check a wallet</a>}>
          It takes a few seconds. There is nothing to connect, and nothing to sign.
        </Notice>
      </div>
    </main>
  )
}
