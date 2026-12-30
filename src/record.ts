// The record of what Ajar published: one file on Hippius, Subnet 75, for each hack we proved ourselves.
// The bucket locks every version (scripts/record-setup.ts): nobody can change or delete it before its date, not even we.
// So never write a wallet or the text of a post here.
import { createHash } from 'node:crypto'
import { AwsClient } from 'aws4fetch'
import own from '../data/own.json' with { type: 'json' }
import type { OwnHack } from './data.ts'

export type Decisions = { approved: OwnHack[]; hidden: string[] }
export type Lock = { writtenAt: string; lockedUntil: string }
type Entry = { state: 'published' | 'removed'; hack: OwnHack }

const settings = () => {
  const { HIPPIUS_BUCKET: bucket, HIPPIUS_ACCESS_KEY_ID: accessKeyId, HIPPIUS_SECRET_ACCESS_KEY: secretAccessKey } = process.env
  return bucket && accessKeyId && secretAccessKey ? { root: `https://s3.hippius.com/${bucket}/`, accessKeyId, secretAccessKey } : null
}
export const hasRecord = () => settings() !== null

function connect() {
  const set = settings()
  if (!set) throw new Error('Hippius is not set up.')
  return { root: set.root, client: new AwsClient({ ...set, service: 's3', region: 'decentralized', retries: 2 }) }
}

export async function call(method: string, path: string, body?: string, headers: Record<string, string> = {}): Promise<Response> {
  const { root, client } = connect()
  // S3 asks for the checksum of everything that goes into a locked bucket.
  const checksum = body === undefined ? undefined : { 'content-md5': createHash('md5').update(body).digest('base64') }
  const res = await client.fetch(root + path, { method, body, headers: { ...checksum, ...headers }, cache: 'no-store', signal: AbortSignal.timeout(8_000) })
  if (!res.ok) {
    const [, reason = ''] = (await res.text()).match(/<Code>(\w+)<\/Code>/) ?? []
    throw new Error(`Hippius answered ${res.status} ${reason} to ${method} ${path}`)
  }
  return res
}

const fileOf = (slug: string) => `hacks/${slug}.json`
const slugOf = (e: Entry) => e.hack.incident.slug

// shortcut: reads one page of the listing, which is 1,000 hacks. Follow its token when there are more.
async function slugs(): Promise<string[]> {
  const listing = await (await call('GET', '?list-type=2&prefix=hacks/')).text()
  if (!listing.includes('<ListBucketResult')) throw new Error('Hippius did not answer with a listing.')
  return [...listing.matchAll(/<Key>hacks\/([a-z0-9-]+)\.json<\/Key>/g)].map(m => m[1])
}
const entries = async (): Promise<Entry[]> => Promise.all((await slugs()).map(async slug => (await call('GET', fileOf(slug))).json()))

// What the owner decided, for when the database is down.
export async function readRecord(): Promise<Decisions> {
  const all = await entries()
  return { approved: all.filter(e => e.state === 'published').map(e => e.hack), hidden: all.filter(e => e.state === 'removed').map(slugOf) }
}

// Writes only what is new or changed, because every version stays until its date.
export async function writeRecord({ approved, hidden }: Decisions): Promise<void> {
  const known = new Map((await entries()).map(e => [slugOf(e), e]))
  const inBuild = (own.incidents as OwnHack['incident'][])
    .filter(i => !hidden.includes(i.slug) && !approved.some(h => h.incident.slug === i.slug))
    .map(incident => ({ incident, tokens: own.tokens, nfts: own.nfts }) as OwnHack)
  const wanted: Entry[] = [
    ...[...inBuild, ...approved].map(hack => ({ state: 'published' as const, hack })),
    // A hack that was rejected before anyone saw it is not named here.
    ...hidden.flatMap(slug => (known.has(slug) ? [{ state: 'removed' as const, hack: known.get(slug)!.hack }] : [])),
  ]
  const content = (e?: Entry) => e && JSON.stringify([e.state, e.hack.incident])
  const changed = wanted.filter(e => content(e) !== content(known.get(slugOf(e))))
  await Promise.all(changed.map(e => call('PUT', fileOf(slugOf(e)), JSON.stringify(e, null, 1), { 'content-type': 'application/json' })))
}

export async function lockOf(slug: string): Promise<Lock> {
  const { headers } = await call('HEAD', fileOf(slug))
  const [written, until] = [headers.get('last-modified'), headers.get('x-amz-object-lock-retain-until-date')]
  if (!written || !until || headers.get('x-amz-object-lock-mode') !== 'COMPLIANCE') throw new Error(`The record of ${slug} is not locked.`)
  return { writtenAt: new Date(written).toISOString(), lockedUntil: new Date(until).toISOString() }
}
export const locks = async (): Promise<Lock[]> => Promise.all((await slugs()).map(lockOf))

// A link to the file at Hippius itself, so a reader does not have to trust our copy.
export async function recordUrl(slug: string): Promise<string> {
  const { root, client } = connect()
  return (await client.sign(`${root}${fileOf(slug)}?X-Amz-Expires=300`, { aws: { signQuery: true } })).url
}
