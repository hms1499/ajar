'use client'
import { useLayoutEffect, useRef, useState } from 'react'
import { CHAIN_IDS, CHAINS, type ChainId } from '../chains.ts'
import { type Filter, findHacks, type Hack, readFilter, writeFilter } from '../hacks.ts'
import { NOT_LISTED } from '../view.ts'
import { HackList } from './hack-list.tsx'
import { Search } from './icons.tsx'
import { ChainLogo } from './logos.tsx'
import { button, field, input } from './styles.ts'
import { Choice, Notice } from './ui.tsx'

const OPTIONS = [{ value: '', name: 'All' }, ...CHAIN_IDS.map(id => ({ value: String(id), name: CHAINS[id].name, mark: <ChainLogo id={id} /> }))]

// The whole list comes with the page, so it is there without a script, and this only narrows it.
export function HackSearch({ hacks }: { hacks: Hack[] }) {
  const [{ name, chain }, setFilter] = useState<Filter>({ name: '' })
  const search = useRef<HTMLInputElement>(null)
  const found = findHacks(hacks, name, chain)

  // What was chosen stands in the address, so Back from a hack, reload and a copied link show the same list.
  useLayoutEffect(() => {
    const read = () => setFilter(readFilter(location.hash))
    if (location.hash) read()
    addEventListener('hashchange', read)
    return () => removeEventListener('hashchange', read)
  }, [])
  function choose(filter: Filter) {
    setFilter(filter)
    history.replaceState(null, '', location.pathname + writeFilter(filter)) // last, because Safari refuses more than 100 of these in 10 seconds
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <label className={`${field} min-w-0 flex-[1_1_220px]`}>
          <span className="sr-only">Find a hack by its name or by the address of a contract</span>
          <span className="text-quiet"><Search /></span>
          <input ref={search} type="text" enterKeyHint="search" value={name} onChange={e => choose({ name: e.target.value, chain })} placeholder="Hack or contract address" autoComplete="off" spellCheck={false} className={input} />
        </label>
        <Choice label="Chain" options={OPTIONS} value={String(chain ?? '')} onChange={v => choose({ name, chain: (Number(v) || undefined) as ChainId | undefined })} />
        <p role="status" className="w-full max-w-none text-sm text-quiet">{found.length === hacks.length ? `${hacks.length} hacks` : `${found.length} of ${hacks.length} hacks`}{chain && ` on ${CHAINS[chain].name}`}</p>
      </div>
      {found.length > 0 ? <HackList hacks={found} /> : (
        <Notice title="No hack on our list matches this" action={<button type="button" className={button.secondary} onClick={() => { choose({ name: '' }); search.current?.focus() }}>Show all hacks</button>}>{NOT_LISTED}</Notice>
      )}
    </div>
  )
}
