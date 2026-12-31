import { coverage } from '../data.ts'
import { exampleResult } from '../example.ts'
import { toHacks } from '../hacks.ts'
import { liveDataset } from '../live.ts'
import { formatDate } from '../view.ts'
import { Door } from './door/door.tsx'
import { HackList } from './hack-list.tsx'
import { Arrow } from './icons.tsx'
import { Alerts, Compared, HowItWorks, Part, Questions, Risk, Tells, TwoDays, Velo } from './landing.tsx'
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
  return (
    <main>
      <Door
        hack={hacks.find(h => h.slug === 'pooltogether') ?? hacks[0]}
        line={['You just walked in.', 'So did the thief.']}
        hero={<>
          <h1 className="text-display">Find out if a hacked contract can still take your tokens or NFTs</h1>
          <WalletForm example={example.length > 0} alerts={!!bot} />
        </>}
      >
        <TwoDays />
      </Door>
      <div className={`${page} arrive relative flex flex-col gap-16 pt-6 pb-16`}>
        <Risk />
        <Part title="It keeps happening" text={`These are the latest of the ${hacks.length} hacks we check against.`}>
          <HackList hacks={hacks.slice(0, 4)} />
          <div className="flex flex-wrap items-center justify-between gap-x-12 gap-y-3">
            <p className={`${label} max-w-none`}>Amounts are estimates, most of them by the Revoke.cash list. List updated {formatDate(listDate)}.</p>
            <a href="/hacks" className={button.secondary}>All {hacks.length} hacks <Arrow /></a>
          </div>
        </Part>
        {incidents.some(i => i.slug === 'velo-farm-bridge') && <Velo />}
        {example.length > 0 && <Tells example={example} />}
        {example.length > 0 && bot && <Alerts example={example} bot={bot} />}
        <HowItWorks hacks={hacks.length} contracts={contracts} bot={!!bot} />
        <Compared />
        <Questions covers={coverage(data)} />
        <Notice title="Is one of your doors still open?" action={<a href="#check" className={button.primary}>Check a wallet</a>}>
          It takes a few seconds. There is nothing to connect, and nothing to sign.
        </Notice>
      </div>
    </main>
  )
}
