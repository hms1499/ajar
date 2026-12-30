'use client'
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import type { Address } from 'viem'
import { CHAIN_IDS, CHAINS, type ChainId, OTHER_CHAINS } from '../chains.ts'
import { type ChainView, type ExposureView, formatDate, heldFirst, readSummary, REVOKE_NOTE, stolenText, summarize } from '../view.ts'
import { INVALID_WALLET, parseWallet } from '../wallet.ts'
import { Arrow, External } from './icons.tsx'
import { ChainLogo, TokenLogo } from './logos.tsx'
import { type HackMark, Matrix } from './matrix.tsx'
import { requestCheck } from './request-check.ts'
import { button, label, link, mono, page } from './styles.ts'

type Props = { hacks: HackMark[]; notChecked: string; example: Found[]; bot?: string; figure: ReactNode; children: ReactNode }

export function Checker({ hacks, notChecked, example, bot, figure, children }: Props) {
  const [run, setRun] = useState<{ wallet: Address; id: number } | null>(null)
  const [showExample, setShowExample] = useState(false)
  const check = (wallet: Address) => setRun(previous => ({ wallet, id: (previous?.id ?? 0) + 1 }))

  // A new key starts from nothing, so answers for an earlier wallet can never appear under this one.
  if (run) return <Results key={run.id} wallet={run.wallet} hacks={hacks} notChecked={notChecked} bot={bot} onCheck={check} />
  if (showExample) return <Example found={example} onCheck={check} />

  return (
    <main className={`${page} flex flex-col gap-11 pt-9 pb-16 sm:pt-14`}>
      <div className="flex flex-wrap items-center gap-x-18 gap-y-11">
        <div className="flex min-w-0 flex-[1_1_min(560px,100%)] flex-col gap-6">
          <h1 className="text-display text-balance">Find out if a hacked contract can still take your tokens or NFTs</h1>
          <WalletForm onCheck={check} onExample={example.length ? () => setShowExample(true) : undefined} />
        </div>
        {figure}
      </div>
      {children}
    </main>
  )
}

function WalletForm({ wallet, onCheck, onExample }: { wallet?: Address; onCheck: (wallet: Address) => void; onExample?: () => void }) {
  const [invalid, setInvalid] = useState(false)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const parsed = parseWallet((event.currentTarget.elements.namedItem('wallet') as HTMLInputElement).value)
    setInvalid(!parsed)
    if (parsed) onCheck(parsed)
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-2.5">
      <label htmlFor="wallet" className={wallet ? 'sr-only' : 'font-medium'}>Wallet address</label>
      <div className="flex rounded-md border border-edge p-1 transition-colors duration-150 focus-within:border-brand hover:border-ink">
        <input
          id="wallet"
          type="text"
          placeholder="0x…"
          defaultValue={wallet}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          aria-invalid={invalid}
          aria-describedby={invalid ? 'wallet-error' : undefined}
          className="h-11 min-w-0 flex-1 bg-transparent px-3 font-mono text-[15px] text-ellipsis outline-none"
        />
        <button type="submit" className={button.primary}>{wallet ? 'Check again' : <>Check <Arrow /></>}</button>
      </div>
      {invalid && <p id="wallet-error" role="alert" className="font-medium text-hot">{INVALID_WALLET}</p>}
      {!wallet && <p className="text-quiet">Free and read-only. We never ask you to connect or sign.</p>}
      {onExample && <button type="button" onClick={onExample} className={`${link} min-h-11 cursor-pointer self-start font-medium`}>See an example result</button>}
    </form>
  )
}

type Found = ExposureView & { chainId: ChainId }

function Results({ wallet, hacks, notChecked, bot, onCheck }: { wallet: Address; hacks: HackMark[]; notChecked: string; bot?: string; onCheck: (wallet: Address) => void }) {
  const [views, setViews] = useState<Partial<Record<ChainId, ChainView>>>({})
  const heading = useRef<HTMLHeadingElement>(null)
  const controller = useRef<AbortController>(null)

  function retry(chainId: ChainId) {
    heading.current?.focus() // the button that was pressed is about to disappear
    check(chainId, controller.current!.signal)
  }

  async function check(chainId: ChainId, signal: AbortSignal) {
    setViews(v => ({ ...v, [chainId]: undefined }))
    const view = await requestCheck(wallet, chainId, signal)
    if (!signal.aborted) setViews(v => ({ ...v, [chainId]: view }))
  }

  useEffect(() => {
    heading.current?.focus()
    const current = new AbortController()
    controller.current = current
    for (const id of CHAIN_IDS) check(id, current.signal)
    return () => current.abort()
  }, [wallet])

  const done = CHAIN_IDS.flatMap(id => views[id] ?? [])
  const finished = done.length === CHAIN_IDS.length
  const { heading: summary } = summarize(done)
  const found: Found[] = heldFirst(done.flatMap(v => v.exposures.map(e => ({ ...e, chainId: v.chainId }))))
  const slugs = [...new Set(found.map(e => e.slug))]
  const unknown = done.filter(v => v.state === 'unknown')
  const rows = Object.fromEntries(
    CHAIN_IDS.map(id => {
      const view = views[id]
      const state = !view ? 'loading' : view.state === 'unknown' ? 'unknown' : 'done'
      const exposures = view?.exposures ?? []
      return [id, { state, open: exposures.map(e => e.slug), now: exposures.filter(e => !e.empty).map(e => e.slug) }]
    }),
  ) as Record<ChainId, { state: 'loading' | 'done' | 'unknown'; open: string[]; now: string[] }>

  return (
    <main className={`${page} flex flex-col gap-8 py-6 sm:py-8`}>
      <WalletForm wallet={wallet} onCheck={onCheck} />
      <div className="order-1 flex flex-col gap-6 lg:order-2">
        <div>
          <h1 ref={heading} tabIndex={-1} aria-live="polite" className="text-title text-balance outline-none [word-spacing:0.06em]">
            {finished ? summary : `Checking ${hacks.length} hacks on six chains`}
          </h1>
          {finished && !slugs.length && !unknown.length && (
            <p className="mt-3 max-w-[62ch] animate-enter text-soft">None of the hacked contracts we know about can take the tokens or NFTs we checked. {OTHER_CHAINS} Approvals do not expire, so a future hack could still affect this wallet.</p>
          )}
          {finished && slugs.length > 0 && found.every(e => e.empty) && (
            <p className="mt-3 max-w-[62ch] animate-enter text-soft">You hold none of what these contracts can take, so we found nothing to take today. Revoke before you receive any again.</p>
          )}
        </div>
        {slugs.map(slug => <HackPanel key={slug} found={found.filter(e => e.slug === slug)} />)}
        {unknown.length > 0 && (
          <section className="flex animate-enter flex-col items-start gap-3.5 rounded-lg border border-dashed border-ink bg-warn-tint p-5 sm:p-6">
            <h2 className="text-heading">This is not an all-clear</h2>
            <p className="max-w-[62ch] text-soft">{new Intl.ListFormat('en').format(unknown.map(v => CHAINS[v.chainId].name))} did not answer, so we do not know if this wallet is exposed there. If it fails again, wait a minute.</p>
            <div className="flex flex-wrap gap-2.5">
              {unknown.map(v => (
                <button key={v.chainId} type="button" className={button.secondary} onClick={() => retry(v.chainId)}>Check {CHAINS[v.chainId].name} again</button>
              ))}
            </div>
          </section>
        )}
        {finished && <TelegramAlerts wallet={wallet} bot={bot} />}
      </div>
      <ul aria-label="Chains checked" className="order-2 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:order-1 lg:grid-cols-6">
        {CHAIN_IDS.map(id => <ChainCard key={id} id={id} view={views[id]} hacks={hacks.filter(h => h.chains.includes(id)).length} />)}
      </ul>
      <section className="order-3 flex flex-col gap-3.5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h2 className="text-heading">{finished && !unknown.length ? `Checked against all ${hacks.length} hacks` : `${hacks.length} hacks to check against`}</h2>
          <p className="text-sm text-quiet">Each column is one hack, oldest on the left.{found.length > 0 && ' The highlighted marks are still open for this wallet.'}</p>
        </div>
        <Matrix hacks={hacks} rows={rows} label={finished ? summary : 'Checking'} />
        <p className="max-w-[90ch] text-sm text-quiet">{finished && `${readSummary(done)} `}Not checked: {notChecked}</p>
      </section>
    </main>
  )
}

// Looks like a real result, and says that it is not one.
export function Example({ found, onCheck }: { found: Found[]; onCheck: (wallet: Address) => void }) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus(), [])
  const slugs = [...new Set(found.map(e => e.slug))]
  return (
    <main className={`${page} flex flex-col gap-8 py-6 sm:py-8`}>
      <WalletForm onCheck={onCheck} />
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <p className={label}>Example, not a real wallet</p>
          <h1 ref={heading} tabIndex={-1} className="text-title text-balance outline-none [word-spacing:0.06em]">This wallet is still exposed to {slugs.length} past hacks</h1>
          <p className="max-w-[62ch] text-soft">The hacks are real, the balances are made up. Red means that something can be taken now. Without red, only what the wallet receives later is at risk.</p>
        </div>
        {slugs.map(slug => <HackPanel key={slug} found={found.filter(e => e.slug === slug)} />)}
      </div>
    </main>
  )
}

export function TelegramAlerts({ wallet, bot }: { wallet: Address; bot?: string }) {
  if (!bot) return null
  return (
    <section className="flex animate-enter flex-wrap items-center justify-between gap-x-10 gap-y-4 rounded-lg border border-line bg-surface p-5 sm:px-6">
      <div className="max-w-[62ch]">
        <h2 className="text-heading">Hear about the next hack</h2>
        <p className="text-soft">Our Telegram bot writes to you only when a hacked contract can take tokens from this wallet. Free, and you can stop at any time. Our only bot is @{bot}, and it never asks you to sign anything.</p>
      </div>
      <a className={button.secondary} href={`https://t.me/${bot}?start=${wallet}`} target="_blank" rel="noopener noreferrer">Telegram alerts<External /><span className="sr-only">. Opens Telegram in a new tab, with this wallet filled in</span></a>
    </section>
  )
}

export function ChainCard({ id, view, hacks }: { id: ChainId; view?: ChainView; hacks: number }) {
  const state = view?.state ?? 'loading'
  const count = view?.exposures.length ?? 0
  const later = state === 'exposed' && view!.exposures.every(e => e.empty)
  const text = {
    loading: 'Reading…',
    clear: 'Nothing found',
    unknown: 'Could not check',
    exposed: `${count} open approval${count === 1 ? '' : 's'}${view?.incomplete ? ', maybe more' : ''}`,
  }[state]
  const look = {
    loading: ['border-line bg-surface', 'text-quiet', 'w-1/3 animate-slide bg-bar'],
    clear: ['border-line bg-surface', 'text-quiet', 'w-full bg-bar'],
    unknown: ['border-dashed border-ink bg-warn-tint', 'font-medium', 'w-0'],
    exposed: later ? ['border-edge bg-surface', 'font-medium', 'w-full bg-ink'] : ['border-hot bg-surface', 'font-medium text-hot', 'w-full bg-hot'],
  }[state]
  return (
    <li className={`flex flex-col gap-3 rounded-lg border p-3.5 transition-colors duration-300 sm:px-4 ${look[0]}`}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <span className="flex items-center gap-2 font-medium"><ChainLogo id={id} />{CHAINS[id].name}</span>
        <span className={`text-sm ${look[1]}`}>{text}</span>
      </div>
      <div className="mt-auto h-1 overflow-hidden rounded-full bg-cell-off"><div className={`h-full rounded-full ${look[2]}`} /></div>
      <div className="flex flex-wrap justify-between gap-x-3 font-mono text-xs text-quiet">
        <span>{view ? `${view.reads.toLocaleString('en-US')} reads` : ' '}</span>
        <span>{hacks} hacks</span>
      </div>
    </li>
  )
}

const columns = 'lg:grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_minmax(0,0.95fr)_160px_104px] lg:items-center lg:gap-4'
const SHOWN = 10 // a wallet can have dozens of NFT approvals to one marketplace

function ExposureRow({ exposure: e }: { exposure: Found }) {
  return (
    <li className={`flex flex-col gap-3 border-b border-line px-5 py-4 sm:px-6 ${columns}`}>
      <span className="flex min-w-0 items-center gap-2.5 font-medium"><TokenLogo symbol={e.symbol} /><span className="min-w-0 wrap-anywhere">{e.symbol}</span></span>
      <span className={`min-w-0 text-lg font-medium wrap-anywhere first-letter:uppercase lg:text-base ${e.empty ? '' : 'text-hot'}`}>{e.amount}</span>
      <span className="text-sm text-soft">{e.holding} {e.later}</span>
      <span className={`${mono} flex items-start gap-2 text-quiet`}>
        <ChainLogo id={e.chainId} size={18} named />
        <a className={`${link} break-all`} href={`${CHAINS[e.chainId].chain.blockExplorers?.default.url}/address/${e.contract}`} target="_blank" rel="noopener noreferrer">{e.contract}</a>
      </span>
      <a className={`${e.empty ? button.dense : button.danger} sm:self-start lg:self-auto`} href={e.revokeUrl} target="_blank" rel="noopener noreferrer">Revoke<External /><span className="sr-only"> {e.symbol} on {CHAINS[e.chainId].name}. Opens Revoke.cash in a new tab</span></a>
    </li>
  )
}

function HackPanel({ found }: { found: Found[] }) {
  const { slug, name, date, stolen, description } = found[0]
  const now = found.some(e => !e.empty) // red is only for what can be taken today
  return (
    <section className="grid animate-enter items-stretch gap-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-6">
      <div className={`overflow-hidden rounded-lg border ${now ? 'border-hot' : 'border-edge'}`}>
        <div className={`px-5 py-4 sm:px-6 ${now ? 'bg-hot-tint' : 'bg-surface'}`}>
          <h2 className="text-heading">{name}</h2>
          <p className="text-soft">Hacked {formatDate(date)}, {stolenText(stolen)}</p>
        </div>
        <div aria-hidden="true" className={`hidden border-b border-line bg-surface px-6 py-2.5 ${columns} ${label}`}>
          <span>Token or NFT</span><span>Can be taken</span><span>You hold now</span><span>Contract</span>
        </div>
        <ul>{found.slice(0, SHOWN).map(e => <ExposureRow key={`${e.chainId}${e.contract}${e.asset}`} exposure={e} />)}</ul>
        {found.length > SHOWN && (
          <details>
            <summary className={`${link} cursor-pointer border-b border-line px-5 py-3.5 font-medium sm:px-6`}>Show {found.length - SHOWN} more</summary>
            <ul>{found.slice(SHOWN).map(e => <ExposureRow key={`${e.chainId}${e.contract}${e.asset}`} exposure={e} />)}</ul>
          </details>
        )}
        <p className="px-5 py-3.5 text-sm text-quiet sm:px-6">{REVOKE_NOTE}</p>
      </div>
      <aside className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-5">
        <h3 className="font-medium">What happened</h3>
        <p className="text-sm leading-relaxed text-soft">{description}</p>
        <a className={`${link} inline-flex min-h-11 items-center gap-2 font-medium`} href={`/incidents/${slug}`} target="_blank">Contracts and sources<Arrow /><span className="sr-only">, opens a new tab</span></a>
      </aside>
    </section>
  )
}
