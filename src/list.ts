// Reads the public list of hacks. The live site and `npm run sync` both use it.
import { getAddress } from 'viem'
import { isChainId } from './chains.ts'
import type { Dataset, Incident } from './data.ts'

export type RawExploit = {
  name: string
  date: string
  fixed?: boolean
  description?: string
  amount: number
  metaArticleUrls?: string[]
  addresses: { chainId: number; address: string }[]
}
export type HackList = Omit<Dataset, 'tokens' | 'nfts'>

const REPO = 'RevokeCash/approval-exploit-list'
const MAX_CONTRACTS = 500

const isHttps = (url: string) => URL.parse(url)?.protocol === 'https:'

export function toIncidents(files: { slug: string; raw: RawExploit }[]) {
  const incidents: Incident[] = []
  const skipped: string[] = []
  for (const { slug, raw } of files) {
    if (raw.fixed) continue
    const contracts = raw.addresses.flatMap(({ chainId, address }) =>
      isChainId(chainId) ? [{ chainId, address: getAddress(address) }] : [],
    )
    if (contracts.length > MAX_CONTRACTS) skipped.push(slug)
    else if (contracts.length) {
      const sources = (raw.metaArticleUrls ?? []).filter(isHttps)
      incidents.push({ slug, name: raw.name, date: raw.date, description: raw.description ?? '', stolen: raw.amount, sources, contracts })
    }
  }
  return { incidents, skipped }
}

// An update is about 80 requests, and one that fails stops it. So each gets a second try, also when its text was cut off.
// Not a third: with GitHub down, /api/refresh has to answer within 30 seconds.
async function get(url: string, tries = 2): Promise<string> {
  try {
    const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(5_000) })
    if (!res.ok) throw new Error(`${res.status} for ${url}`)
    return await res.text()
  } catch (error) {
    if (tries === 1) throw error
    await new Promise(done => setTimeout(done, 1_000))
    return get(url, tries - 1)
  }
}

const isText = (value: unknown) => typeof value === 'string'

// The site shows this data without a person or a build in between, so an odd entry stops the whole update.
function readEntry(slug: string, raw: RawExploit): { slug: string; raw: RawExploit } {
  const fine =
    isText(raw?.name) && raw.name &&
    /^\d{4}-\d\d-\d\d$/.test(raw.date) && !Number.isNaN(Date.parse(raw.date)) &&
    Number.isFinite(raw.amount) &&
    isText(raw.description ?? '') &&
    Array.isArray(raw.metaArticleUrls ?? []) &&
    Array.isArray(raw.addresses) && raw.addresses.every(a => Number.isInteger(a?.chainId) && (!isChainId(a.chainId) || /^0x[0-9a-f]{40}$/i.test(a.address)))
  if (!fine) throw new Error(`The entry "${slug}" of the hack list has an unexpected shape.`)
  return { slug, raw }
}

export async function newestCommit(): Promise<{ sourceCommit: string; listDate: string }> {
  // The GitHub API also gives the newest commit, but allows 60 calls an hour per IP address, and hosts share addresses.
  const feed = await get(`https://github.com/${REPO}/commits/main.atom`)
  const [, sourceCommit, listDate] = feed.match(/Commit\/([0-9a-f]{40})<[\s\S]*?<updated>(\d{4}-\d\d-\d\d)T/) ?? []
  if (!sourceCommit) throw new Error('The newest commit of the hack list could not be read.')
  return { sourceCommit, listDate }
}

// A hack in `mustHave` that is gone from the source means the source is broken, or a person has to look.
export async function fetchList(mustHave: string[] = []): Promise<HackList> {
  const { sourceCommit, listDate } = await newestCommit()
  const root = `https://raw.githubusercontent.com/${REPO}/${sourceCommit}`
  const slugs: string[] = JSON.parse(await get(`${root}/index.json`))
  if (!Array.isArray(slugs) || !slugs.every(s => isText(s) && /^[a-z0-9-]+$/.test(s))) throw new Error('The index of the hack list has an unexpected shape.')
  const lost = mustHave.filter(slug => !slugs.includes(slug))
  if (lost.length) throw new Error(`The hack list no longer has: ${lost.join(', ')}`)

  const files = await Promise.all(slugs.map(async slug => readEntry(slug, JSON.parse(await get(`${root}/exploits/${slug}.json`)))))
  return { sourceCommit, listDate, ...toIncidents(files) }
}
