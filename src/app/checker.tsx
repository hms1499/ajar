'use client'
import Link from 'next/link'
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import type { Address } from 'viem'
import { CHAIN_IDS, CHAINS, type ChainId } from '../chains.ts'
import { type ChainView, type ExposureView, formatDate, summarize } from '../view.ts'
import { INVALID_WALLET, parseWallet } from '../wallet.ts'
import { requestCheck } from './request-check.ts'
import { button, dangerButton, display, link, mono, page, title } from './styles.ts'

export function Checker({ notChecked, children }: { notChecked: string; children: ReactNode }) {
  const [wallet, setWallet] = useState<Address | null>(null)
  const [invalid, setInvalid] = useState(false)

  if (wallet) return <Results wallet={wallet} notChecked={notChecked} onReset={() => setWallet(null)} />

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const parsed = parseWallet((event.currentTarget.elements.namedItem('wallet') as HTMLInputElement).value)
    setInvalid(!parsed)
    setWallet(parsed)
  }

  return (
    <main className={`${page} flex flex-wrap items-start gap-x-18 gap-y-14`}>
      <div className="flex min-w-0 flex-[999_1_min(560px,100%)] flex-col gap-7">
        <h1 className={display}>Are you still exposed to a past hack?</h1>
        <p className="max-w-[58ch] text-[19px] text-soft">If a contract you once approved gets hacked, it can still take your tokens. Paste a wallet to see if that applies to you.</p>
        <form onSubmit={submit} noValidate className="flex flex-col gap-2.5">
          <label htmlFor="wallet" className="font-semibold">Wallet address</label>
          <div className="flex flex-wrap gap-2.5">
            <input
              id="wallet"
              type="text"
              placeholder="0x…"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              aria-invalid={invalid}
              aria-describedby={invalid ? 'wallet-error' : 'wallet-note'}
              className="h-14 min-w-0 flex-[1_1_240px] rounded-md border-2 border-ink bg-paper px-4 font-mono text-base placeholder:text-quiet"
            />
            <button type="submit" className={`${button} min-h-14 px-8 text-lg max-sm:w-full`}>Check</button>
          </div>
          {invalid && <p id="wallet-error" role="alert" className="font-semibold text-exposed-dark">{INVALID_WALLET}</p>}
          <p id="wallet-note" className="text-quiet">Read-only. We never ask you to connect or sign.</p>
        </form>
      </div>
      {children}
    </main>
  )
}

function Results({ wallet, notChecked, onReset }: { wallet: Address; notChecked: string; onReset: () => void }) {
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
    // An aborted request belongs to a wallet that is no longer shown.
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
  const exposures = done.flatMap(v => v.exposures.map(e => ({ ...e, chain: CHAINS[v.chainId].name })))
  const hacks = [...new Set(exposures.map(e => e.slug))]
  const unknown = done.filter(v => v.state === 'unknown')

  return (
    <main className={`${page} flex flex-col gap-8`}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 max-w-215">
          <p className={`${mono} mb-1.5 text-soft`}>Wallet {wallet}</p>
          <h1 ref={heading} tabIndex={-1} aria-live="polite" className={`${title} outline-none`}>{finished ? summary : 'Checking four chains…'}</h1>
        </div>
        <button type="button" className={`${link} min-h-11 cursor-pointer font-semibold`} onClick={onReset}>Check another wallet</button>
      </div>
      <div className="flex flex-wrap items-start gap-x-12 gap-y-8">
        <div className="flex min-w-0 flex-[999_1_min(560px,100%)] flex-col gap-6">
          {hacks.map(slug => <Hack key={slug} slug={slug} exposures={exposures.filter(e => e.slug === slug)} />)}
          {hacks.length > 0 && <p className="text-[15px] text-quiet">Revoking opens another site, where you connect your wallet and pay a small network fee.</p>}
          {unknown.length > 0 && (
            <section className="flex flex-col items-start gap-3.5 rounded-xl border-2 border-dashed border-ink bg-paper p-5 sm:p-7">
              <h2 className="text-[26px] leading-tight font-bold">This is not an all-clear</h2>
              <p className="max-w-[58ch] text-soft">{new Intl.ListFormat('en').format(unknown.map(v => CHAINS[v.chainId].name))} did not answer, so we do not know if this wallet is exposed there. If it fails again, wait a minute.</p>
              <div className="flex flex-wrap gap-2.5">
                {unknown.map(v => (
                  <button key={v.chainId} type="button" className={button} onClick={() => retry(v.chainId)}>Check {CHAINS[v.chainId].name} again</button>
                ))}
              </div>
            </section>
          )}
          {finished && !hacks.length && !unknown.length && <p className="max-w-[58ch] text-[19px] text-soft">None of the hacked contracts we know about can take the tokens we checked. Approvals do not expire, so a future hack could still affect this wallet.</p>}
        </div>
        <section className="flex min-w-0 flex-[1_1_320px] flex-col gap-2">
          <h2 className="text-xl font-bold">Chains checked</h2>
          <ul className="mb-5 border-t border-line">
            {CHAIN_IDS.map(id => <ChainRow key={id} name={CHAINS[id].name} view={views[id]} />)}
          </ul>
          <h2 className="text-xl font-bold">Not checked</h2>
          <p className="text-[15px] text-quiet">{notChecked}</p>
        </section>
      </div>
    </main>
  )
}

const STATE = {
  loading: 'text-quiet',
  clear: 'text-clear',
  exposed: 'font-bold text-exposed-dark',
  unknown: 'rounded-md border border-dashed border-ink bg-unknown px-2.5 py-0.5 font-semibold',
}

function ChainRow({ name, view }: { name: string; view?: ChainView }) {
  const count = view?.exposures.length ?? 0
  const text = !view
    ? 'Checking…'
    : view.state === 'clear'
      ? 'No exposure found'
      : view.state === 'unknown'
        ? 'Could not check'
        : `${count} open approval${count === 1 ? '' : 's'}${view.incomplete ? ', maybe more' : ''}`
  return (
    <li className="flex min-h-12 items-center justify-between gap-3 border-b border-line">
      <span className="font-semibold">{name}</span>
      <span className={STATE[view?.state ?? 'loading']}>{text}</span>
    </li>
  )
}

function Hack({ slug, exposures }: { slug: string; exposures: (ExposureView & { chain: string })[] }) {
  return (
    <section className="overflow-hidden rounded-xl border-2 border-exposed bg-paper">
      <header className="flex flex-wrap items-baseline justify-between gap-x-5 gap-y-1 bg-exposed px-5 py-4.5 text-paper sm:px-7">
        <h2 className="text-[22px] leading-tight font-bold">{exposures[0].name}</h2>
        <p>Hacked {formatDate(exposures[0].date)}</p>
      </header>
      {exposures.map(e => (
        <div key={`${e.chain}${e.contract}${e.symbol}`} className="flex flex-col items-start gap-3.5 border-b border-line px-5 py-6.5 sm:px-7">
          <h3 className="text-[26px] leading-tight font-bold wrap-anywhere">A hacked contract can take {e.amount}</h3>
          <p className="text-soft">{e.holding} {e.later}</p>
          <dl>
            <dt className="font-semibold">Contract you approved on {e.chain}</dt>
            <dd className={mono}>{e.contract}</dd>
          </dl>
          <a className={`${dangerButton} max-sm:w-full`} href={e.revokeUrl} target="_blank" rel="noopener noreferrer">Revoke on Revoke.cash<span className="sr-only"> for {e.symbol} on {e.chain}, opens a new tab</span></a>
        </div>
      ))}
      <Link className={`${link} inline-block px-5 py-3.5 font-semibold sm:px-7`} href={`/incidents/${slug}`} target="_blank" prefetch={false}>See evidence for this hack<span className="sr-only">, opens a new tab</span></Link>
    </section>
  )
}
