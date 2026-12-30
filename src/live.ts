// The hack list of the web site. It is refreshed while the site runs, so a new hack needs no deploy.
import { revalidateTag, unstable_cache } from 'next/cache'
import { CHAIN_IDS } from './chains.ts'
import { type Dataset, type Incident, loadDataset, publicList, withOwn } from './data.ts'
import { withDb } from './db.ts'
import { ownerDecisions } from './detect/proposal.ts'
import { fetchList } from './list.ts'
import { type Decisions, hasRecord, type Lock, lockOf, readRecord } from './record.ts'

export const HACK_LIST = 'hack-list'

const bundled = loadDataset()
const known = [...bundled.incidents.map(i => i.slug), ...bundled.skipped]

export const fetchLive = () => fetchList([...publicList.incidents.map(i => i.slug), ...publicList.skipped])

// /api/refresh keeps this current. The hour is for when nobody calls it: visits then refresh the list, one visit late.
// The chains are in the key, because a stored list has only the contracts of the chains it was read for, and it outlives a deploy.
const stored = unstable_cache(fetchLive, [HACK_LIST, ...CHAIN_IDS.map(String)], { tags: [HACK_LIST], revalidate: 3600 })

const OWN_HACKS = 'own-hacks'
const readDecisions = () => withDb(ownerDecisions).catch(error => {
  console.error('The decisions of the owner could not be read. Trying the record on Hippius.', error)
  return readRecord()
})
const decisions = unstable_cache(readDecisions, [OWN_HACKS], { tags: [OWN_HACKS], revalidate: 3600 })
// Call this when the owner approved or removed a hack: the next visit reads the database.
export const refreshOwnHacks = () => revalidateTag(OWN_HACKS, { expire: 0 })

// What this server last read. Without it, an exposed wallet would read as clear while the database and Hippius are down.
let lastRead: Decisions = { approved: [], hidden: [] }
async function ownHacks() {
  if (!process.env.DATABASE_URL) return { approved: [], hidden: [] }
  try {
    lastRead = await decisions()
  } catch (error) {
    console.error('The record could not be read either.', error)
  }
  return lastRead
}

// When the record of a hack was written, and until when it is locked. null: there is none, or Hippius does not answer.
const lock = unstable_cache(lockOf, ['record-lock'], { tags: [OWN_HACKS], revalidate: 3600 })
export async function recordOf(slug: string): Promise<Lock | null> {
  if (!hasRecord()) return null
  return lock(slug).catch(error => {
    console.error('The record of a hack could not be read.', error)
    return null
  })
}

export async function liveDataset(): Promise<Dataset> {
  const [list, own] = await Promise.all([
    stored().catch(error => {
      console.error('Using the hack list of this build.', error)
      return publicList
    }),
    ownHacks(),
  ])
  return withOwn({ ...bundled, ...list }, own.approved, own.hidden)
}

// Finding NFT collections takes a long scan (`npm run sync:nfts`), so a hack added since this build has none yet.
export const withoutNftScan = (incidents: Incident[]) =>
  incidents.filter(i => !known.includes(i.slug) && i.contracts.some(c => c.chainId === 1))
