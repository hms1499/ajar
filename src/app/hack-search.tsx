'use client'
import { useState } from 'react'
import { CHAIN_IDS, CHAINS, type ChainId } from '../chains.ts'
import { findHacks, type Hack } from '../hacks.ts'
import { HackList } from './hack-list.tsx'
import { Down } from './icons.tsx'
import { field } from './styles.ts'

// The whole list comes with the page, so it is there without a script, and this only narrows it.
export function HackSearch({ hacks }: { hacks: Hack[] }) {
  const [name, setName] = useState('')
  const [chain, setChain] = useState<ChainId>()
  const found = findHacks(hacks, name, chain)
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-x-3 gap-y-4">
        <label className="flex min-w-0 flex-[1_1_220px] flex-col gap-2 font-medium sm:max-w-[360px]">
          Find a hack
          <input type="text" enterKeyHint="search" value={name} onChange={e => setName(e.target.value)} placeholder="SushiSwap" autoComplete="off" spellCheck={false} className={field} />
        </label>
        <label className="flex flex-col gap-2 font-medium">
          Chain
          <span className="relative flex items-center">
            <select value={chain ?? ''} onChange={e => setChain((Number(e.target.value) || undefined) as ChainId | undefined)} className={`${field} cursor-pointer appearance-none pr-9`}>
              <option value="">All six</option>
              {CHAIN_IDS.map(id => <option key={id} value={id}>{CHAINS[id].name}</option>)}
            </select>
            <span className="pointer-events-none absolute right-3"><Down /></span>
          </span>
        </label>
        <p role="status" className="flex h-11 items-center text-sm text-quiet">{found.length === hacks.length ? `${hacks.length} hacks` : `${found.length} of ${hacks.length} hacks`}</p>
      </div>
      {found.length > 0 ? <HackList hacks={found} /> : (
        <p className="rounded-lg border border-line bg-surface p-5 text-soft">No hack on our list matches this. It can still have been hacked: we list only hacks that took tokens through old approvals, on six chains.</p>
      )}
    </div>
  )
}
