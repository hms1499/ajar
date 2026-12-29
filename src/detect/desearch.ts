// Finds X posts through Desearch, Bittensor subnet 22.
import { ACCOUNTS, type Post } from './leads.ts'

export const QUERIES = {
  accounts: { query: `(${ACCOUNTS.map(a => `from:${a}`).join(' OR ')}) (revoke OR approval OR approvals OR allowance OR exploit OR exploited)` },
  keywords: { query: 'revoke (approval OR approvals OR allowance OR allowances)', min_likes: '5' },
}

const MAX_PAGES = 3
const MAX_TRIES = 6
const PAUSE = 3_100 // the free tier allows 20 searches a minute
const sleep = (ms: number) => new Promise(done => setTimeout(done, ms))

type Tweet = { id: string; text: string; like_count: number; created_at: string; user: { username: string }; quote?: { text?: string } | null; is_retweet?: boolean }

const toPost = (t: Tweet): Post => ({
  id: t.id,
  author: t.user.username,
  text: [t.text, t.quote?.text].filter(Boolean).join('\n').replaceAll('\0', ''), // PostgreSQL refuses this character
  likes: t.like_count,
  postedAt: new Date(t.created_at).toISOString(),
})

function readPage(body: unknown): Post[] {
  try {
    const tweets = (body as Tweet[]).filter(t => !t.is_retweet)
    if (tweets.some(t => typeof t.text !== 'string')) throw new Error('A post has no text.')
    return tweets.map(toPost)
  } catch (cause) {
    throw new Error('Desearch sent an answer with an unexpected shape.', { cause })
  }
}

// About half of all calls are refused with "at capacity". A refusal is free and passes within seconds, and it must never look like "no news".
// So a search that fails says so in `error`, next to the posts of the pages it had already paid for.
export async function searchPosts(name: keyof typeof QUERIES, since: string) {
  const key = process.env.DESEARCH_API_KEY
  if (!key) throw new Error('DESEARCH_API_KEY is not set.')
  const result = { posts: [] as Post[], cost: 0, pages: 0, refused: 0, truncated: false, error: null as string | null }
  let cursor: string | null = null
  try {
    do {
      const params = new URLSearchParams({ ...QUERIES[name], sort: 'Latest', start_date: since, ...(cursor && { cursor }) })
      let res: Response
      for (let tries = 1; ; tries++) {
        await sleep(PAUSE)
        res = await fetch(`https://api.desearch.ai/twitter?${params}`, { cache: 'no-store', headers: { authorization: key, 'user-agent': 'node' }, signal: AbortSignal.timeout(30_000) })
        if (res.ok) break
        const text = await res.text()
        if (res.status !== 429) throw new Error(`Desearch answered ${res.status}: ${text.slice(0, 200)}`)
        result.refused++
        if (tries === MAX_TRIES) throw new Error(`Desearch answered 429 to ${MAX_TRIES} tries.`)
        const seconds = Number(text.match(/"retry_after_seconds":\s*(\d+)/)?.[1] ?? 30)
        await sleep((seconds + 5 * (tries - 1)) * 1000)
      }
      result.cost += Number(res.headers.get('x-desearch-cost-usd') ?? 0)
      result.posts.push(...readPage(await res.json()))
      result.pages++
      // Nearly every page names a next one. When that one is empty it is free.
      cursor = res.headers.get('x-desearch-next-cursor')
    } while (cursor && result.pages < MAX_PAGES)
  } catch (error) {
    result.error = error instanceof Error ? error.message : String(error)
  }
  return { ...result, truncated: cursor !== null }
}
