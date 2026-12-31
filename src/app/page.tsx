import { coverage } from '../data.ts'
import { exampleResult } from '../example.ts'
import { toHacks } from '../hacks.ts'
import { liveDataset } from '../live.ts'
import { formatDate } from '../view.ts'
import { Door } from './door/door.tsx'
import { HackList } from './hack-list.tsx'
import { Arrow } from './icons.tsx'
import { Alerts, Compared, HowItWorks, Questions, Risk, Tells, TwoDays, Velo } from './landing.tsx'
import { button, label, page } from './styles.ts'
import { Notice, Section } from './ui.tsx'
import { WalletForm } from './wallet-form.tsx'

export default async function Page() {
  const data = await liveDataset()
  const { incidents, listDate } = data
  const hacks = toHacks(incidents)
  const example = exampleResult(data)
  const bot = process.env.TELEGRAM_BOT_NAME
  const contracts = hacks.reduce((sum, h) => sum + h.contracts, 0)
  return (
    <main data-wall className="relative grid grid-cols-[minmax(0,1fr)] *:col-start-1 lg:-mt-[73px] lg:grid-rows-[auto_1fr_auto]">
      {/* Text on the wall. It lets the mouse through to the door beside it. */}
      <div className={`${page} pointer-events-none relative z-10 row-start-1 flex flex-col gap-6 pt-8 *:pointer-events-auto sm:pt-12 lg:pt-[clamp(104px,17svh,168px)] lg:*:max-w-[min(620px,52vw)]`}>
        <h1 className="text-display">Find out if a hacked contract can still take your tokens or NFTs</h1>
        <WalletForm example={example.length > 0} alerts={!!bot} />
      </div>
      <Door hack={hacks.find(h => h.slug === 'pooltogether') ?? hacks[0]} />
      <div className={`${page} row-start-4 flex flex-col gap-8 pt-6 pb-16 lg:row-start-3 lg:gap-16`}>
        <TwoDays />
        <Risk />
        {example.length > 0 && <Tells example={example} />}
        {example.length > 0 && bot && <Alerts example={example} bot={bot} />}
        {incidents.some(i => i.slug === 'velo-farm-bridge') && <Velo />}
        <Section title="Latest hacks">
          <HackList hacks={hacks.slice(0, 4)} />
          <div className="flex flex-wrap items-center justify-between gap-x-12 gap-y-3">
            <p className={`${label} max-w-none`}>Amounts are estimates, most of them by the Revoke.cash list. List updated {formatDate(listDate)}.</p>
            <a href="/hacks" className={button.secondary}>All {hacks.length} hacks <Arrow /></a>
          </div>
        </Section>
        <Compared />
        <HowItWorks hacks={hacks.length} contracts={contracts} bot={!!bot} />
        <Questions covers={coverage(data)} />
        <Notice title="Is one of your doors still open?" action={<a href="#wallet" className={button.primary}>Check a wallet</a>}>
          It takes a few seconds. There is nothing to connect, and nothing to sign.
        </Notice>
      </div>
    </main>
  )
}
