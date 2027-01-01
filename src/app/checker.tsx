'use client'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { Address } from 'viem'
import { CHAIN_IDS, CHAINS, type ChainId, OTHER_CHAINS } from '../chains.ts'
import { type ChainView, closedHacks, goneSince, goneText, heldFirst, readSummary, REVOKE_NOTE, summarize, unread } from '../view.ts'
import { asked } from './check/asked.ts'
import { Copy } from './copy.tsx'
import { ClosingDoor } from './door/door.tsx'
import { contractUrl, Exposure, type Found, HackHead } from './exposure.tsx'
import { Arrow, Down, External } from './icons.tsx'
import { ChainLogo } from './logos.tsx'
import { type HackMark, Matrix } from './matrix.tsx'
import { readAgain } from './read-again.ts'
import { requestCheck } from './request-check.ts'
import { button, label, link, linkAlone, main, mono, page } from './styles.ts'
import { after, ChainPanel, Notice, type Tone } from './ui.tsx'
import { WalletForm } from './wallet-form.tsx'

type Props = { hacks: HackMark[]; covers: string; notChecked: string; example: Found[]; bot?: string }

const onHash = (changed: () => void) => {
  addEventListener('hashchange', changed)
  return () => removeEventListener('hashchange', changed)
}

// The result that the address asks for. The page that comes from the server cannot know it yet, so it has only the field.
export function Check(props: Props) {
  const hash = useSyncExternalStore(onHash, () => location.hash, () => undefined)
  const what = hash === undefined ? undefined : asked(hash)
  const nothing = what === null || (what === 'example' && !props.example.length)
  useEffect(() => {
    if (nothing) location.replace('/')
  }, [nothing])
  if (!what || nothing || what === 'invalid') {
    return (
      <main className={`${main} ${tall}`}>
        <h1 className="text-title">Check a wallet</h1>
        <div className="max-w-[620px]"><WalletForm key={hash} invalid={what === 'invalid'} /></div>
      </main>
    )
  }
  // A new key starts from nothing, so answers for an earlier wallet can never appear under this one.
  return <Result key={hash} wallet={what === 'example' ? null : what} {...props} />
}

// The footer starts under the window, so nothing that comes in later moves it.
const tall = 'min-h-svh'

type Views = Partial<Record<ChainId, ChainView>>
export type Again = Partial<Record<ChainId, 'reading' | 'open' | 'failed'>> // chains read again after a visit to Revoke.cash

// Without a wallet it is the example.
function Result({ wallet, example, hacks, covers, notChecked, bot }: Props & { wallet: Address | null }) {
  const [views, setViews] = useState<Views>({})
  const [gone, setGone] = useState<Found[]>([]) // what the last revoke closed
  const [again, setAgain] = useState<Again>({})
  const [closed, setClosed] = useState<{ now: boolean } | null>(null) // the door that shuts for it
  const [revoked, setRevoked] = useState(false) // a Revoke button was used, so there may soon be a door to show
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
    setClosed(null)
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
    setRevoked(true)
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

  const done = CHAIN_IDS.flatMap(id => views[id] ?? [])
  const finished = done.length === CHAIN_IDS.length
  const { heading: summary } = summarize(done)
  const found: Found[] = heldFirst(done.flatMap(v => v.exposures.map(e => ({ ...e, chainId: v.chainId }))))
  const slugs = [...new Set(found.map(e => e.slug))]
  const notRead = unread(done)
  const hack = done.find(v => v.hack)?.hack // what was pasted is a contract
  const clear = finished && !hack && !found.length && !notRead.length
  const alerts = wallet && finished && bot ? <TelegramAlerts wallet={wallet} bot={bot} /> : null
  const news = finished && gone.length > 0
  const title = hack ? 'This is a hacked contract, not your wallet' : !finished ? `Checking ${hacks.length} hacks on six chains` : news ? goneText(gone, found, !notRead.length) : summary
  // From here on a result stands over the chains. What is under it comes in again at its new place (`key`), and is not pushed there. The hacks keep theirs, because somebody may be about to press Revoke.
  const moved = finished || slugs.length > 0 || notRead.length > 0

  useEffect(() => {
    const before = document.title
    document.title = `${title} | Ajar`
    return () => void (document.title = before)
  }, [title])

  useEffect(() => {
    const shut = closedHacks(gone, found, finished && !notRead.length)
    if (!shut.length) return
    setClosed({ now: gone.some(g => shut.includes(g.slug) && !g.empty) })
    scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }) // the news is up there
  }, [gone])

  return (
    <main className={`${tall} pb-16`}>
      <ClosingDoor load={revoked || (!wallet && finished)} closed={closed}>
        <div className={`${page} flex flex-col gap-6 pt-8 sm:pt-12 lg:*:max-w-[min(620px,52vw)]`}>
          <WalletForm wallet={wallet ?? undefined} again />
          <div className="flex flex-col gap-3">
            {!wallet && <p className={label}>Example, not a real wallet</p>}
            <h1 ref={heading} tabIndex={-1} aria-live="polite" className={`text-title outline-none ${finished ? '' : 'min-h-[2lh]'}`}>
              {title}
            </h1>
            {/* Below 1280px the field above is too short for an address, so there the result says whose it is. */}
            {wallet && (
              <p className={`${mono} flex flex-wrap items-center gap-x-4 text-soft xl:hidden`}><span className="break-all">{wallet}</span><Copy text={wallet} what="the wallet address" /></p>
            )}
            {news && <p className="text-soft">{summary}.</p>}
            {hack && <Hacked {...hack} />}
            {clear && (
              <div className="flex animate-enter flex-col items-start gap-1 text-soft">
                <p>None of the hacked contracts we know about can take the tokens or NFTs we checked. {covers} {OTHER_CHAINS} Approvals do not expire, so a future hack could still affect this wallet.</p>
                {wallet && <a className={linkAlone} href={`https://revoke.cash/address/${wallet}`} target="_blank" rel="noopener noreferrer">See every approval on Revoke.cash<External /></a>}
              </div>
            )}
            {finished && slugs.length > 0 && found.every(e => e.empty) && (
              <p className="animate-enter text-soft">You hold none of what these contracts can take, so we found nothing to take today. Revoke before you receive any again.</p>
            )}
          </div>
        </div>
      </ClosingDoor>
      {!hack && <div key={`clear ${clear}`} className={`${page} grid grid-cols-[minmax(0,1fr)] items-start gap-x-12 gap-y-8 pt-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:grid-rows-[auto_1fr]`}>
        {/* With nothing to revoke, alerts are the next step, so on phones they come before the chains. */}
        {clear && alerts}
        {(slugs.length > 0 || notRead.length > 0) && (
          <div className="flex min-w-0 flex-col gap-6">
            {slugs.length > 0 && <Exposures found={found} example={!wallet} again={again} onRevoke={revoke} onRead={id => lookAgain(id, controller.current!.signal)} />}
            {notRead.length > 0 && <Unread chains={notRead} enter={slugs.length} onRetry={() => notRead.forEach(v => retry(v.chainId))} />}
          </div>
        )}
        <ul key={`chains ${moved}`} aria-label="Chains checked" className={`${moved ? 'animate-enter ' : ''}grid grid-cols-2 gap-3 sm:grid-cols-3 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:grid-cols-2`}>
          {CHAIN_IDS.map(id => <ChainCard key={id} id={id} view={views[id]} hacks={hacks.filter(h => h.chains.includes(id)).length} />)}
        </ul>
        <div key={`checked ${moved}`} className={`${moved ? 'animate-enter ' : ''}flex flex-col gap-8 lg:col-start-1`}>
          {!clear && alerts}
          <div className="flex flex-col">
            {wallet && finished && <p className="text-sm text-quiet">{readSummary(done)}</p>}
            {/* Open while we read, because it shows which chains have answered. Then the result leads. */}
            <details open={!finished} className="group/more">
              <summary className={opener}>{finished ? 'What we checked' : 'What we check'}<Down /></summary>
              <div className="flex flex-col gap-3 pb-3">
                <p className="text-sm text-quiet">Each column is one of {hacks.length} hacks, oldest on the left.{found.length > 0 && ' The highlighted marks are still open for this wallet.'}</p>
                <Matrix hacks={hacks} rows={rowsOf(views)} label={finished ? summary : 'Checking'} />
                <p className="text-sm text-quiet">Not checked: {notChecked}</p>
              </div>
            </details>
          </div>
        </div>
      </div>}
    </main>
  )
}

const Hacked = ({ slug, name }: NonNullable<ChainView['hack']>) => (
  <div className="flex animate-enter flex-col items-start gap-1 text-soft">
    <p>It belongs to the {name}. Check your own wallet to see if it can still take your tokens.</p>
    <a className={linkAlone} href={`/hacks/${slug}`}>Contracts and sources<Arrow /></a>
  </div>
)

// Whatever was found elsewhere, we cannot speak for these chains.
export function Unread({ chains, enter, onRetry }: { chains: ChainView[]; enter: number; onRetry: () => void }) {
  const names = (of: ChainView[]) => new Intl.ListFormat('en').format(of.map(v => CHAINS[v.chainId].name))
  const silent = chains.filter(v => v.state === 'unknown')
  const partly = chains.filter(v => v.state !== 'unknown')
  const limited = silent.some(v => v.limited)
  return (
    <Notice tone="unknown" title="This is not an all-clear" enter={enter} action={<button type="button" className={button.secondary} onClick={onRetry}>Check {chains.length === 1 ? names(chains) : `${chains.length} chains`} again</button>}>
      {silent.length > 0 && (limited ? `Your network asked for too many checks in the last minute, so we did not read ${names(silent)}. ` : `${names(silent)} did not answer, so we do not know if this wallet is exposed there. `)}
      {partly.length > 0 && `${names(partly)} could not be read completely, so more approvals may be open there. `}
      {limited ? 'Wait a minute, then check again.' : 'If it fails again, wait a minute.'}
    </Notice>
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
    <Notice title="Hear about the next hack" enter={0} action={<a className={button.secondary} href={`https://t.me/${bot}?start=${wallet}`} target="_blank" rel="noopener noreferrer">Telegram alerts<External /><span className="sr-only">. Opens Telegram in a new tab, with this wallet filled in</span></a>}>
      Our Telegram bot writes to you only when a hacked contract can take tokens from this wallet. Free, and you can stop at any time. Our only bot is @{bot}, and it never asks you to sign anything.
    </Notice>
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
  const [tone, words] = ({
    loading: ['plain', 'text-quiet'],
    clear: ['plain', 'text-quiet'],
    unknown: ['unknown', 'font-medium'],
    exposed: later ? ['open', 'font-medium'] : ['now', 'font-medium text-hot'],
  } satisfies Record<string, [Tone, string]>)[state]
  return (
    <ChainPanel id={id} tone={tone} line={<span className={`text-sm ${words}`}>{text}</span>}>
      {/* The bar stands where the number will be, so the card keeps its height. */}
      <div className="mt-auto flex h-5 items-center text-sm text-quiet">
        {view ? (state === 'exposed' && view.incomplete ? 'Partly checked' : `${hacks} hacks ${state === 'unknown' ? 'not checked' : 'checked'}`) : <div className="h-1 w-full overflow-hidden rounded-full bg-cell-off"><div className="h-full w-1/3 animate-slide rounded-full bg-bar" /></div>}
      </div>
    </ChainPanel>
  )
}

const SHOWN = 10 // a wallet can have dozens of NFT approvals to one marketplace

function ExposureRow({ exposure: e, example, reading, onRevoke }: { exposure: Found; example: boolean; reading: boolean; onRevoke: (e: Found) => void }) {
  const look = e.empty ? button.dense : button.danger
  const what = <span className="sr-only"> {e.symbol} on {CHAINS[e.chainId].name}{!example && '. Opens Revoke.cash in a new tab'}</span>
  return (
    <Exposure exposure={e} action={example ? (
      <button type="button" className={look} disabled={reading} onClick={() => onRevoke(e)}>Revoke{what}</button>
    ) : (
      <a className={look} href={e.revokeUrl} target="_blank" rel="noopener noreferrer" onClick={() => onRevoke(e)}>Revoke<External />{what}</a>
    )} />
  )
}

const opener = `${linkAlone} self-start`

type Hacks = { found: Found[]; example?: boolean; again?: Again; onRevoke?: (e: Found) => void; onRead?: (chainId: ChainId) => void }

function HackPanel({ found, enter, example = false, again = {}, onRevoke = () => {}, onRead = () => {} }: Hacks & { enter: number }) {
  const { slug, description } = found[0]
  const chains = [...new Set(found.map(e => e.chainId))].filter(id => again[id])
  const contracts = [...new Map(found.map(e => [`${e.chainId}${e.contract}`, e])).values()]
  const row = (e: Found) => <ExposureRow key={`${e.chainId}${e.contract}${e.asset}`} exposure={e} example={example} reading={again[e.chainId] === 'reading'} onRevoke={onRevoke} />
  return (
    <section style={after(enter)} className="flex animate-enter flex-col gap-2">
      <HackHead hack={found[0]} />
      <ul className="@container flex flex-col gap-2">{found.slice(0, SHOWN).map(row)}</ul>
      {found.length > SHOWN && (
        <details className="group/more">
          <summary className={opener}>Show {found.length - SHOWN} more<Down /></summary>
          <ul className="@container flex flex-col gap-2">{found.slice(SHOWN).map(row)}</ul>
        </details>
      )}
      <div role="status">
        {!example && chains.map(id => (
          <p key={id} className="flex min-h-11 max-w-none flex-wrap items-center gap-x-3 text-sm">
            {again[id] === 'reading' && `Reading ${CHAINS[id].name} again. A revoke can take a minute to confirm.`}
            {again[id] === 'open' && `Still open on ${CHAINS[id].name}. A revoke can take a minute to confirm.`}
            {again[id] === 'failed' && `We could not read ${CHAINS[id].name} just now, so this is what we knew before.`}
            {again[id] !== 'reading' && <button type="button" className={linkAlone} onClick={() => onRead(id)}>Read again</button>}
          </p>
        ))}
      </div>
      <details className="group/more">
        <summary className={opener}>What happened<Down /></summary>
        <div className="flex flex-col items-start gap-3 pb-3 text-soft">
          <p>{description}</p>
          {/* The rows show a short address. This is the whole one, to compare it with what Revoke.cash shows. */}
          <ul className="flex flex-col gap-1">{contracts.map(e => <li key={`${e.chainId}${e.contract}`} className="flex items-start gap-2"><ChainLogo id={e.chainId} size={18} named /><a className={`${link} ${mono} break-all`} href={contractUrl(e)} target="_blank" rel="noopener noreferrer">{e.contract}</a></li>)}</ul>
          <a className={linkAlone} href={`/hacks/${slug}`}>Contracts and sources<Arrow /></a>
        </div>
      </details>
    </section>
  )
}

// What to know before a Revoke, once, and under it every hack that is still open.
export const Exposures = ({ found, ...rest }: Hacks) => (
  <>
    <p className="animate-enter text-soft">{rest.example && 'This is an example, so nothing opens. With your own wallet: '}{REVOKE_NOTE}</p>
    {[...Map.groupBy(found, e => e.slug).values()].map((of, i) => <HackPanel key={of[0].slug} enter={i} found={of} {...rest} />)}
  </>
)
