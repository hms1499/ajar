// A stand-in for the locked bucket on Hippius: every write adds a version, and nothing is ever lost.
import { vi } from 'vitest'

export const BUCKET = 'https://s3.hippius.com/record/'
export const WRITTEN = '2026-12-30T10:00:00.000Z'
export const LOCKED = '2027-12-30T10:00:00.000Z'

export function hippius() {
  const files = new Map<string, string[]>()
  const bucket = { files, down: false, writes: () => [...files.values()].flat().length, read: (slug: string) => JSON.parse(files.get(`hacks/${slug}.json`)!.at(-1)!) }
  const fetch = async (input: Request | string | URL, init?: RequestInit) => {
    const req = new Request(input, init)
    if (!req.url.startsWith(BUCKET)) throw new Error(`Not Hippius: ${req.url}`)
    if (bucket.down) return new Response('SlowDown', { status: 400 }) // not a 5xx, which is tried again
    if (!req.headers.get('authorization')?.includes('Credential=hip_key/')) return new Response('AccessDenied', { status: 403 })
    const url = new URL(req.url)
    const key = decodeURIComponent(url.pathname.slice('/record/'.length))
    if (req.method === 'PUT') {
      files.set(key, [...(files.get(key) ?? []), await req.text()])
      return new Response()
    }
    if (!key) return new Response(`<ListBucketResult><Name>record</Name>${[...files.keys()].filter(k => k.startsWith(url.searchParams.get('prefix')!)).map(k => `<Contents><Key>${k}</Key></Contents>`).join('')}</ListBucketResult>`)
    const body = files.get(key)?.at(-1)
    if (!body) return new Response('NoSuchKey', { status: 404 })
    return req.method === 'HEAD'
      ? new Response(null, { headers: { 'last-modified': new Date(WRITTEN).toUTCString(), 'x-amz-object-lock-mode': 'COMPLIANCE', 'x-amz-object-lock-retain-until-date': LOCKED } })
      : new Response(body)
  }
  return Object.assign(bucket, { fetch })
}

export function setUpHippius() {
  vi.stubEnv('HIPPIUS_BUCKET', 'record')
  vi.stubEnv('HIPPIUS_ACCESS_KEY_ID', 'hip_key')
  vi.stubEnv('HIPPIUS_SECRET_ACCESS_KEY', 'hidden')
}
