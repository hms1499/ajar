'use client'
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import type { Address } from 'viem'
import { CHAIN_IDS, CHAINS, type ChainId, OTHER_CHAINS } from '../chains.ts'
import { type ChainView, type ExposureView, formatDate, goneText, heldFirst, readSummary, REVOKE_NOTE, stolenText, summarize } from '../view.ts'
import { INVALID_WALLET, parseWallet } from '../wallet.ts'
import { Door } from './door/door.tsx'
import { goneSince, homeCell, type Look, lookOf } from './door/look.ts'
import { Arrow, External } from './icons.tsx'
import { ChainLogo, TokenLogo } from './logos.tsx'
import { type HackMark, Matrix } from './matrix.tsx'
import { readAgain } from './read-again.ts'
import { requestCheck } from './request-check.ts'
import { button, label, link, mono, page } from './styles.ts'

type Found = ExposureView & { chainId: ChainId }
type Props = { hacks: HackMark[]; notChecked: string; example: Found[]; bot?: string; children: ReactNode }

// Text on the wall. It lets the mouse through to the door beside it.
const onWall = `${page} pointer-events-none relative z-10 flex flex-col *:pointer-events-auto lg:*:max-w-[min(620px,52vw)]`

export function Checker({ hacks, notChecked, example, bot, children }: Props) {
  const [run, setRun] = useState<{ wallet: Address | null; id: number } | null>(null) // without a wallet it is the example
  const [look, setLook] = useState<Look>({ act: 'home', focus: homeCell(hacks) ?? { col: 0, row: 0 }, open: [], dark: [] })
  const start = (wallet: Address | null) => setRun(previous => ({ wallet, id: (previous?.id ?? 0) + 1 }))

  return (
    <main data-wall className="relative grid grid-cols-[minmax(0,1fr)] *:col-start-1 lg:-mt-[65px] lg:grid-rows-[auto_1fr_auto]">
      {run ? (
        // A new key starts from nothing, so answers for an earlier wallet can never appear under this one.
        <Results key={run.id} wallet={run.wallet} example={example} hacks={hacks} notChecked={notChecked} bot={bot} onCheck={start} onLook={setLook} />
      ) : (
        <>
          <div className={`${onWall} row-start-1 gap-6 pt-9 sm:pt-12 lg:pt-[clamp(104px,17svh,168px)]`}>
            <h1 className="text-display text-balance">Find out if a hacked contract can still take your tokens or NFTs</h1>
            <WalletForm onCheck={start} onExample={example.length ? () => start(null) : undefined} />
          </div>
          <div className={`${page} row-start-4 flex flex-col gap-11 pt-6 pb-16 lg:row-start-3`}>{children}</div>
        </>
      )}
      <Door hacks={hacks} look={look} />
    </main>
  )
}

function WalletForm({ wallet, again, onCheck, onExample }: { wallet?: Address; again?: boolean; onCheck: (wallet: Address) => void; onExample?: () => void }) {
  const [invalid, setInvalid] = useState(false)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const parsed = parseWallet((event.currentTarget.elements.namedItem('wallet') as HTMLInputElement).value)
    setInvalid(!parsed)
    if (parsed) onCheck(parsed)
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-2.5">
      <label htmlFor="wallet" className={again ? 'sr-only' : 'font-medium'}>Wallet address</label>
      <div className="flex rounded-md border border-edge bg-ground/85 p-1 transition-colors duration-150 focus-within:border-brand hover:border-ink">
        <input
          id="wallet"
          type="text"
          placeholder={again ? 'Your own wallet, 0x…' : '0x…'}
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
      {!again && <p className="text-quiet">Free and read-only. We never ask you to connect or sign.</p>}
      {onExample && <button type="button" onClick={onExample} className={`${link} min-h-11 cursor-pointer self-start font-medium`}>See an example result</button>}
    </form>
  )
}

type Views = Partial<Record<ChainId, ChainView>>
export type Again = Partial<Record<ChainId, 'reading' | 'open' | 'failed'>> // chains read again after a visit to Revoke.cash

type ResultsProps = { wallet: Address | null; example: Found[]; hacks: HackMark[]; notChecked: string; bot?: string; onCheck: (wallet: Address) => void; onLook: (look: Look) => void }

function Results({ wallet, example, hacks, notChecked, bot, onCheck, onLook }: ResultsProps) {
  const [views, setViews] = useState<Views>({})
  const [gone, setGone] = useState<Found[]>([]) // what the last revoke closed
  const [again, setAgain] = useState<Again>({})
  const heading = useRef<HTMLHeadingElement>(null)
  const controller = useRef<AbortController>(null)
  const known = useRef(views)
  known.current = views
  const pressed = useRef(new Map<ChainId, Found[]>()) // Revoke buttons that were used since the last read

  function retry(chainId: ChainId) {
    heading.current?.focus() // the button that was pressed is about to disappear
    check(chainId, controller.current!.signal)
  }

  async function check(chainId: ChainId, signal: AbortSignal) {
    if (!wallet) return
    setGone([])
    setViews(v => ({ ...v, [chainId]: undefined }))
    const view = await requestCheck(wallet, chainId, signal)
    if (!signal.aborted) setViews(v => ({ ...v, [chainId]: view }))
  }

  // A complete answer replaces what we showed. What is missing from it was revoked.
  function update(chainId: ChainId, view: ChainView) {
    const before = known.current[chainId]
    const closed = before ? goneSince(before, view).map(e => ({ ...e, chainId })) : []
    setViews(v => ({ ...v, [chainId]: view }))
    if (!closed.length) return
    setGone(closed)
    heading.current?.focus({ preventScroll: true })
  }

  async function lookAgain(chainId: ChainId, signal: AbortSignal) {
    const approvals = pressed.current.get(chainId) ?? known.current[chainId]?.exposures ?? []
    pressed.current.delete(chainId)
    setAgain(a => ({ ...a, [chainId]: 'reading' }))
    const result = await readAgain(approvals, () => requestCheck(wallet!, chainId, signal), view => !signal.aborted && update(chainId, view))
    if (!signal.aborted) setAgain(a => ({ ...a, [chainId]: result === 'gone' ? undefined : result }))
  }

  function revoke(e: Found) {
    if (wallet) return void pressed.current.set(e.chainId, [...(pressed.current.get(e.chainId) ?? []), e])
    setAgain(a => ({ ...a, [e.chainId]: 'reading' }))
    setTimeout(() => {
      const before = known.current[e.chainId]!
      const exposures = before.exposures.filter(x => x.slug !== e.slug)
      setAgain(a => ({ ...a, [e.chainId]: undefined }))
      update(e.chainId, { ...before, state: exposures.length ? 'exposed' : 'clear', exposures })
    }, 700)
  }

  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    const current = new AbortController()
    controller.current = current
    if (!wallet) {
      // The example answers like six chains do, one after the other.
      const timers = CHAIN_IDS.map((chainId, i) => {
        const exposures = example.filter(e => e.chainId === chainId)
        return setTimeout(() => setViews(v => ({ ...v, [chainId]: { chainId, state: exposures.length ? 'exposed' : 'clear', incomplete: false, reads: 0, backup: 0, exposures } })), 1100 + i * 130)
      })
      return () => timers.forEach(clearTimeout)
    }
    for (const id of CHAIN_IDS) check(id, current.signal)
    const back = () => {
      if (document.visibilityState === 'visible') for (const id of [...pressed.current.keys()]) lookAgain(id, current.signal)
    }
    document.addEventListener('visibilitychange', back)
    addEventListener('focus', back) // Revoke.cash in a second window never hides this one
    return () => {
      current.abort()
      document.removeEventListener('visibilitychange', back)
      removeEventListener('focus', back)
    }
  }, [wallet])

  const look = lookOf(hacks, views)
  useEffect(() => onLook(look), [JSON.stringify(look)])

  const done = CHAIN_IDS.flatMap(id => views[id] ?? [])
  const finished = done.length === CHAIN_IDS.length
  const { heading: summary } = summarize(done)
  const found: Found[] = heldFirst(done.flatMap(v => v.exposures.map(e => ({ ...e, chainId: v.chainId }))))
  const slugs = [...new Set(found.map(e => e.slug))]
  const unknown = done.filter(v => v.state === 'unknown')
  const news = finished && gone.length > 0

  return (
    <>
      <div className={`${onWall} row-start-1 gap-6 pt-6 lg:pt-28`}>
        <WalletForm wallet={wallet ?? undefined} again onCheck={onCheck} />
        <div className="flex flex-col gap-2">
          {!wallet && <p className={label}>Example, not a real wallet</p>}
          <h1 ref={heading} tabIndex={-1} aria-live="polite" className="text-title text-balance outline-none [word-spacing:0.06em]">
            {!finished ? `Checking ${hacks.length} hacks on six chains` : news ? goneText(gone, found, !unknown.length) : summary}
          </h1>
          {!finished && <p className="text-soft">Each door is one hack on one chain.</p>}
          {news && <p className="text-soft">{summary}.</p>}
          {finished && !slugs.length && !unknown.length && (
            <p className="max-w-[62ch] animate-enter text-soft">None of the hacked contracts we know about can take the tokens or NFTs we checked. {OTHER_CHAINS} Approvals do not expire, so a future hack could still affect this wallet.</p>
          )}
          {finished && slugs.length > 0 && found.every(e => e.empty) && (
            <p className="max-w-[62ch] animate-enter text-soft">You hold none of what these contracts can take, so we found nothing to take today. Revoke before you receive any again.</p>
          )}
        </div>
      </div>
      <div className={`${onWall} row-start-3 gap-4 pt-6 pb-10 lg:row-start-2 lg:pb-16`}>
        {slugs.map(slug => <HackPanel key={slug} found={found.filter(e => e.slug === slug)} example={!wallet} again={again} onRevoke={revoke} onRead={id => lookAgain(id, controller.current!.signal)} />)}
        {unknown.length > 0 && (
          <section className="flex animate-enter flex-col items-start gap-3.5 rounded-lg border border-dashed border-ink bg-warn-tint p-5">
            <h2 className="text-heading">This is not an all-clear</h2>
            <p className="text-soft">{new Intl.ListFormat('en').format(unknown.map(v => CHAINS[v.chainId].name))} did not answer, so we do not know if this wallet is exposed there. If it fails again, wait a minute.</p>
            <div className="flex flex-wrap gap-2.5">
              {unknown.map(v => (
                <button key={v.chainId} type="button" className={button.secondary} onClick={() => retry(v.chainId)}>Check {CHAINS[v.chainId].name} again</button>
              ))}
            </div>
          </section>
        )}
      </div>
      {wallet && (
        <div className={`${page} row-start-4 flex flex-col gap-8 pt-2 pb-16 lg:row-start-3`}>
          {finished && <TelegramAlerts wallet={wallet} bot={bot} />}
          <ul aria-label="Chains checked" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {CHAIN_IDS.map(id => <ChainCard key={id} id={id} view={views[id]} hacks={hacks.filter(h => h.chains.includes(id)).length} />)}
          </ul>
          <section className="flex flex-col gap-3.5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
              <h2 className="text-heading">{finished && !unknown.length ? `Checked against all ${hacks.length} hacks` : `${hacks.length} hacks to check against`}</h2>
              <p className="text-sm text-quiet">Each column is one hack, oldest on the left.{found.length > 0 && ' The highlighted marks are still open for this wallet.'}</p>
            </div>
            <Matrix hacks={hacks} rows={rowsOf(views)} label={finished ? summary : 'Checking'} />
            <p className="max-w-[90ch] text-sm text-quiet">{finished && `${readSummary(done)} `}Not checked: {notChecked}</p>
          </section>
        </div>
      )}
    </>
  )
}

const rowsOf = (views: Views) =>
  Object.fromEntries(
    CHAIN_IDS.map(id => {
      const view = views[id]
      const state = !view ? 'loading' : view.state === 'unknown' ? 'unknown' : 'done'
      const exposures = view?.exposures ?? []
      return [id, { state, open: exposures.map(e => e.slug), now: exposures.filter(e => !e.empty).map(e => e.slug) }]
    }),
  ) as Record<ChainId, { state: 'loading' | 'done' | 'unknown'; open: string[]; now: string[] }>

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

const SHOWN = 10 // a wallet can have dozens of NFT approvals to one marketplace

function ExposureRow({ exposure: e, example, reading, onRevoke }: { exposure: Found; example: boolean; reading: boolean; onRevoke: (e: Found) => void }) {
  const chain = CHAINS[e.chainId]
  const look = `${e.empty ? button.dense : button.danger} max-sm:w-full disabled:cursor-progress disabled:border-edge disabled:bg-transparent disabled:text-quiet`
  const what = <span className="sr-only"> {e.symbol} on {chain.name}{!example && '. Opens Revoke.cash in a new tab'}</span>
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-line px-5 py-4">
      <TokenLogo symbol={e.symbol} />
      <div className="min-w-0 flex-1 basis-60">
        <p className={`text-lg leading-snug font-medium wrap-anywhere first-letter:uppercase ${e.empty ? '' : 'text-hot'}`}>{e.amount}</p>
        <p className="text-sm text-soft">{e.holding} {e.later}</p>
        <p className={`${mono} mt-1 flex items-start gap-2 text-quiet`}>
          <ChainLogo id={e.chainId} size={18} named />
          <a className={`${link} break-all`} href={`${chain.chain.blockExplorers?.default.url}/address/${e.contract}`} target="_blank" rel="noopener noreferrer">{e.contract}</a>
        </p>
      </div>
      {example ? (
        <button type="button" className={look} disabled={reading} onClick={() => onRevoke(e)}>Revoke{what}</button>
      ) : (
        <a className={look} href={e.revokeUrl} target="_blank" rel="noopener noreferrer" onClick={() => onRevoke(e)}>Revoke<External />{what}</a>
      )}
    </li>
  )
}

type PanelProps = { found: Found[]; example?: boolean; again?: Again; onRevoke?: (e: Found) => void; onRead?: (chainId: ChainId) => void }

export function HackPanel({ found, example = false, again = {}, onRevoke = () => {}, onRead = () => {} }: PanelProps) {
  const { slug, name, date, stolen, description } = found[0]
  const now = found.some(e => !e.empty) // red is only for what can be taken today
  const chains = [...new Set(found.map(e => e.chainId))].filter(id => again[id])
  const row = (e: Found) => <ExposureRow key={`${e.chainId}${e.contract}${e.asset}`} exposure={e} example={example} reading={again[e.chainId] === 'reading'} onRevoke={onRevoke} />
  return (
    <section className={`animate-enter overflow-hidden rounded-lg border bg-ground ${now ? 'border-hot' : 'border-edge'}`}>
      <div className={`px-5 py-3.5 ${now ? 'bg-hot-tint' : 'bg-surface'}`}>
        <h2 className="text-heading">{name}</h2>
        <p className="text-soft">Hacked {formatDate(date)}, {stolenText(stolen)}</p>
      </div>
      <ul>{found.slice(0, SHOWN).map(row)}</ul>
      {found.length > SHOWN && (
        <details>
          <summary className={`${link} cursor-pointer border-b border-line px-5 py-3.5 font-medium`}>Show {found.length - SHOWN} more</summary>
          <ul>{found.slice(SHOWN).map(row)}</ul>
        </details>
      )}
      <div role="status">
        {!example && chains.map(id => (
          <p key={id} className="flex flex-wrap items-center gap-x-3 border-b border-line bg-surface px-5 py-2.5 text-sm">
            {again[id] === 'reading' && `Reading ${CHAINS[id].name} again. A revoke can take a minute to confirm.`}
            {again[id] === 'open' && `Still open on ${CHAINS[id].name}. A revoke can take a minute to confirm.`}
            {again[id] === 'failed' && `We could not read ${CHAINS[id].name} just now, so this is what we knew before.`}
            {again[id] !== 'reading' && <button type="button" className={`${link} min-h-8 cursor-pointer font-medium`} onClick={() => onRead(id)}>Read again</button>}
          </p>
        ))}
      </div>
      <details className="border-b border-line">
        <summary className={`${link} cursor-pointer px-5 py-3 font-medium`}>What happened</summary>
        <div className="flex flex-col items-start gap-1 px-5 pb-3.5 text-sm text-soft">
          <p>{description}</p>
          <a className={`${link} inline-flex min-h-11 items-center gap-2 font-medium`} href={`/incidents/${slug}`} target="_blank">Contracts and sources<Arrow /><span className="sr-only">, opens a new tab</span></a>
        </div>
      </details>
      <p className="px-5 py-3 text-sm text-quiet">{example && 'This is an example, so nothing opens. With your own wallet: '}{REVOKE_NOTE}</p>
    </section>
  )
}
