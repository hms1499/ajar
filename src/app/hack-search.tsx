'use client'
import { useState } from 'react'
import { CHAIN_IDS, CHAINS, type ChainId } from '../chains.ts'
import { findHacks, type Hack } from '../hacks.ts'
import { HackList } from './hack-list.tsx'
import { Search } from './icons.tsx'
import { ChainLogo } from './logos.tsx'
import { field, input } from './styles.ts'
import { Choice, Panel } from './ui.tsx'

const OPTIONS = [{ value: '', name: 'All' }, ...CHAIN_IDS.map(id => ({ value: String(id), name: CHAINS[id].name, mark: <ChainLogo id={id} /> }))]

// The whole list comes with the page, so it is there without a script, and this only narrows it.
export function HackSearch({ hacks }: { hacks: Hack[] }) {
  const [name, setName] = useState('')
  const [chain, setChain] = useState<ChainId>()
  const found = findHacks(hacks, name, chain)
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <label className={`${field} min-w-0 flex-[1_1_220px] sm:max-w-[320px]`}>
          <span className="sr-only">Find a hack</span>
          <span className="text-quiet"><Search /></span>
          <input type="text" enterKeyHint="search" value={name} onChange={e => setName(e.target.value)} placeholder="Find a hack" autoComplete="off" spellCheck={false} className={input} />
        </label>
        <Choice label="Chain" options={OPTIONS} value={String(chain ?? '')} onChange={v => setChain((Number(v) || undefined) as ChainId | undefined)} />
        <p role="status" className="w-full max-w-none text-sm text-quiet">{found.length === hacks.length ? `${hacks.length} hacks` : `${found.length} of ${hacks.length} hacks`}{chain && ` on ${CHAINS[chain].name}`}</p>
      </div>
      {found.length > 0 ? <HackList hacks={found} /> : (
        <Panel><p className="text-soft">No hack on our list matches this. It can still have been hacked: we list only hacks that took tokens through old approvals, on six chains.</p></Panel>
      )}
    </div>
  )
}
