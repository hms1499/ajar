// The hack list of the web site. It is refreshed while the site runs, so a new hack needs no deploy.
import { unstable_cache } from 'next/cache'
import { type Dataset, type Incident, loadDataset, publicList, withOwn } from './data.ts'
import { fetchList } from './list.ts'

export const HACK_LIST = 'hack-list'

const bundled = loadDataset()
const known = [...bundled.incidents.map(i => i.slug), ...bundled.skipped]

export const fetchLive = () => fetchList([...publicList.incidents.map(i => i.slug), ...publicList.skipped])

// /api/refresh keeps this current. The hour is for when nobody calls it: visits then refresh the list, one visit late.
const stored = unstable_cache(fetchLive, [HACK_LIST], { tags: [HACK_LIST], revalidate: 3600 })

export async function liveDataset(): Promise<Dataset> {
  try {
    return { ...bundled, ...withOwn(await stored()) }
  } catch (error) {
    console.error('Using the hack list of this build.', error)
    return bundled
  }
}

// Finding NFT collections takes a long scan (`npm run sync:nfts`), so a hack added since this build has none yet.
export const withoutNftScan = (incidents: Incident[]) =>
  incidents.filter(i => !known.includes(i.slug) && i.contracts.some(c => c.chainId === 1))
