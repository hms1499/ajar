// The figures of the status page. Everything here is counted from real calls. What could not be read is unknown, and never "working".
import { after } from 'next/server'
import { CHAIN_IDS, CHAINS, type ChainId } from './chains.ts'
import { type Db, withDb } from './db.ts'
import { hasRecord, type Lock, locks } from './record.ts'
import type { ChainView } from './view.ts'

export type Probe = { chainId: ChainId; ms: number | null; block: number | null }
export type History = {
  subnet19: { since: string | null; checks: number; reads: number; backup: number }
  desearch: { since: string | null; calls: number; refused: number; posts: number; lastGood: string | null }
  harnyx: { asked: number; completed: number; medianSeconds: number | null; lastAnswer: string | null; lastOk: boolean | null }
  jobs: { name: string; good: number; due: number; lastGood: string | null }[]
}
export type State = 'working' | 'partly' | 'silent' | 'unused' | 'unknown'
// record: one lock for each hack on the record. null: Hippius did not answer. undefined: not set up.
export type Status = { at: string; chains: Probe[]; history: History | null; record?: Lock[] | null }

type Reads = Pick<ChainView, 'chainId' | 'reads' | 'backup'>

export async function countReads(db: Db, views: Reads[]): Promise<void> {
  for (const v of views) {
    await db.query(
      `insert into chain_reads (day, chain_id, checks, reads, backup) values (current_date, $1, 1, $2, $3)
       on conflict (day, chain_id) do update set checks = chain_reads.checks + 1, reads = chain_reads.reads + excluded.reads, backup = chain_reads.backup + excluded.backup`,
      [v.chainId, v.reads, v.backup],
    )
  }
}

// For the wallet page: the visitor does not wait for it, and a check never fails because of it.
export function countReadsLater(view: Reads): void {
  if (!process.env.DATABASE_URL) return
  after(() => withDb(db => countReads(db, [view])).catch(error => console.error('A check was not counted.', error)))
}

export const probe = (): Promise<Probe[]> =>
  Promise.all(CHAIN_IDS.map(async chainId => {
    const start = performance.now()
    try {
      const res = await fetch(CHAINS[chainId].rpcUrl, {
        method: 'POST',
        cache: 'no-store',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_blockNumber', params: [] }),
        signal: AbortSignal.timeout(4_000),
      })
      const block = Number((await res.json()).result)
      if (Number.isInteger(block) && block > 0) return { chainId, ms: Math.round(performance.now() - start), block }
    } catch {
      // No answer is an answer here.
    }
    return { chainId, ms: null, block: null }
  }))

const iso = (date: Date | null): string | null => date?.toISOString() ?? null

// The last 24 full hours, or fewer when the job is younger. An hour without a run counts as a bad one.
async function job(db: Db, table: 'runs' | 'alert_runs', name: string): Promise<History['jobs'][number]> {
  const { rows: [r] } = await db.query(
    `with span as (select case when count(*) > 0 then greatest(date_trunc('hour', now()) - interval '24 hours', min(hour)) end as first, date_trunc('hour', now()) as this from ${table})
     select count(*) filter (where hour >= first and hour < this and finished_at is not null and error is null)::int as good,
       coalesce(max(extract(epoch from this - first)) / 3600, 0)::int as due,
       max(finished_at) filter (where error is null) as last_good
     from span left join ${table} on true`,
  )
  return { name, good: r.good, due: r.due, lastGood: iso(r.last_good) }
}

export async function readHistory(db: Db): Promise<History> {
  const { rows: [reads] } = await db.query('select min(day)::text as since, coalesce(sum(checks), 0)::float as checks, coalesce(sum(reads), 0)::float as reads, coalesce(sum(backup), 0)::float as backup from chain_reads')
  const { rows: [x] } = await db.query(
    `select min(r.hour) as since, coalesce(sum((s->>'pages')::int + (s->>'refused')::int), 0)::int as calls, coalesce(sum((s->>'refused')::int), 0)::int as refused,
       coalesce(sum((s->>'new')::int), 0)::int as posts, max(coalesce(r.finished_at, r.started_at)) filter (where s->>'error' is null) as last_good
     from runs r, jsonb_array_elements(r.searches) s`,
  )
  // The answers are text, because they can hold a character that jsonb refuses. These fields come before any text from the web.
  const { rows: [h] } = await db.query(
    `with tasks as (
       select substring(result from '"status":"(\\w+)"') as status, substring(result from '"created_at":"([^"]+)"')::timestamptz as created, substring(result from '"finished_at":"([^"]+)"')::timestamptz as finished
       from leads where task_id is not null
     )
     select count(*)::int as asked, count(*) filter (where status = 'completed')::int as completed,
       percentile_cont(0.5) within group (order by extract(epoch from finished - created)) filter (where status = 'completed')::float as median,
       max(finished) as last_answer, (array_agg(status order by finished desc) filter (where finished is not null))[1] = 'completed' as last_ok
     from tasks`,
  )
  return {
    subnet19: { since: reads.since, checks: reads.checks, reads: reads.reads, backup: reads.backup },
    desearch: { since: iso(x.since), calls: x.calls, refused: x.refused, posts: x.posts, lastGood: iso(x.last_good) },
    harnyx: { asked: h.asked, completed: h.completed, medianSeconds: h.median, lastAnswer: iso(h.last_answer), lastOk: h.last_ok },
    jobs: [await job(db, 'runs', 'Look for new hacks'), await job(db, 'alert_runs', 'Check watched wallets')],
  }
}

const TWO_HOURS = 2 * 36e5

export function states(chains: Probe[], history: History | null, record?: Lock[] | null): Record<'subnet19' | 'desearch' | 'harnyx' | 'hippius', State> {
  const answering = chains.filter(c => c.block !== null).length
  const desearch = history?.desearch
  const harnyx = history?.harnyx
  return {
    subnet19: answering === chains.length ? 'working' : answering ? 'partly' : 'silent',
    // It is asked every hour, so two hours without a good search means that something is wrong.
    desearch: !desearch ? 'unknown' : !desearch.calls ? 'unused' : desearch.lastGood && Date.now() - Date.parse(desearch.lastGood) < TWO_HOURS ? 'working' : 'silent',
    // It is asked only when there is a report to research, so its last answer is all we know.
    harnyx: !harnyx ? 'unknown' : harnyx.lastOk === null ? 'unused' : harnyx.lastOk ? 'working' : 'silent',
    hippius: record === undefined ? 'unused' : record ? 'working' : 'silent',
  }
}

export async function readStatus(): Promise<Status> {
  const [chains, history, record] = await Promise.all([
    probe(),
    withDb(readHistory).catch(error => {
      console.error('The history could not be read.', error)
      return null
    }),
    hasRecord() ? locks().catch(error => {
      console.error('The record could not be read.', error)
      return null
    }) : undefined,
  ])
  return { at: new Date().toISOString(), chains, history, record }
}

// shortcut: kept for 30 seconds in one server instance, so that reloading does not use up our free calls. Use a shared cache with many visitors.
let last: { at: number; status: Promise<Status> } | null = null
export function currentStatus(): Promise<Status> {
  if (!last || Date.now() - last.at > 30_000) last = { at: Date.now(), status: readStatus() }
  return last.status
}
