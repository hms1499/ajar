// The hack list of the web site. It is refreshed while the site runs, so a new hack needs no deploy.
import { revalidateTag, unstable_cache } from 'next/cache'
import { type Dataset, type Incident, loadDataset, type OwnHack, publicList, withOwn } from './data.ts'
import { withDb } from './db.ts'
import { approvedHacks } from './detect/proposal.ts'
import { fetchList } from './list.ts'

export const HACK_LIST = 'hack-list'

const bundled = loadDataset()
const known = [...bundled.incidents.map(i => i.slug), ...bundled.skipped]

export const fetchLive = () => fetchList([...publicList.incidents.map(i => i.slug), ...publicList.skipped])

// /api/refresh keeps this current. The hour is for when nobody calls it: visits then refresh the list, one visit late.
const stored = unstable_cache(fetchLive, [HACK_LIST], { tags: [HACK_LIST], revalidate: 3600 })

const OWN_HACKS = 'own-hacks'
const approved = unstable_cache(() => withDb(approvedHacks), [OWN_HACKS], { tags: [OWN_HACKS], revalidate: 3600 })
// Call this when the owner approved or removed a hack: the next visit reads the database.
export const refreshOwnHacks = () => revalidateTag(OWN_HACKS, { expire: 0 })

// What this server last read. Without it, an exposed wallet would read as clear while the database is down.
let lastRead: OwnHack[] = []
async function ownHacks(): Promise<OwnHack[]> {
  if (!process.env.DATABASE_URL) return []
  try {
    lastRead = await approved()
  } catch (error) {
    console.error('The approved hacks could not be read.', error)
  }
  return lastRead
}

export async function liveDataset(): Promise<Dataset> {
  const [list, own] = await Promise.all([
    stored().catch(error => {
      console.error('Using the hack list of this build.', error)
      return publicList
    }),
    ownHacks(),
  ])
  return withOwn({ ...bundled, ...list }, own)
}

// Finding NFT collections takes a long scan (`npm run sync:nfts`), so a hack added since this build has none yet.
export const withoutNftScan = (incidents: Incident[]) =>
  incidents.filter(i => !known.includes(i.slug) && i.contracts.some(c => c.chainId === 1))
