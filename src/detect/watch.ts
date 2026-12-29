// The hourly run of early detection. It finds posts, groups them into leads, has them researched, looks for proof and asks the owner. It alerts nobody else.
import { type Db, transaction } from '../db.ts'
import { propose } from '../alerts/review.ts'
import type { Attempt } from '../hourly.ts'
import { newestCommit } from '../list.ts'
import { QUERIES, searchPosts } from './desearch.ts'
import { isDone, readResearch, startResearch } from './harnyx.ts'
import { leadKey, type Post } from './leads.ts'

const TASKS_PER_DAY = 3 // each costs $0.10

// Every part is tried, even when an earlier one failed: one service that is down must not hide what the others know.
export async function watch(db: Db, hour: Date, attempt: Attempt): Promise<void> {
  const start = Date.now() // the server stops a run after 300 seconds
  const { rows: running } = await db.query(`select id, task_id from leads where task_id is not null and collected_at is null and started_at > now() - interval '2 days' order by id`)
  for (const lead of running) await attempt(`research of lead ${lead.id}`, () => collect(db, lead))

  await attempt('hack list', async () => {
    const { sourceCommit } = await newestCommit()
    await db.query('update runs set list_commit = $2 where hour = $1', [hour, sourceCommit])
  })

  for (const name of ['accounts', 'keywords'] as const) await attempt(name, () => search(db, hour, name))

  // A lead that could not be started stays open for the next run.
  const { rows: open } = await db.query(
    `select l.id, l.report from leads l join posts p on p.lead_id = l.id
     where l.task_id is null and l.opened_at > now() - interval '72 hours'
     group by l.id order by count(distinct p.author) desc, max(p.likes) desc, l.id
     limit greatest(0, $1 - (select count(*) from leads where started_at >= date_trunc('day', now(), 'UTC')))`,
    [TASKS_PER_DAY],
  )
  for (const lead of open) {
    await attempt(`start of lead ${lead.id}`, async () => {
      const task = await startResearch(String(lead.id), lead.report)
      await db.query('update leads set task_id = $2, started_at = now() where id = $1', [lead.id, task.id])
    })
  }

  // Last, because it can wait for Subnet 19.
  await propose(db, attempt, start + 270_000)
}

async function collect(db: Db, lead: { id: unknown; task_id: string }) {
  const task = await readResearch(lead.task_id)
  if (isDone(task)) await db.query('update leads set result = $2, collected_at = now() where id = $1', [lead.id, JSON.stringify(task)])
}

// Reads the last 24 hours again every time: the keyword query asks for 5 likes, and a new post gets those later.
// After an outage it reaches back to the last search that worked.
async function search(db: Db, hour: Date, name: keyof typeof QUERIES) {
  const { rows: [{ since }] } = await db.query(
    `select least(coalesce(max(hour) filter (where searches @> $1::jsonb), min(hour)), now() - interval '24 hours') as since from runs`,
    [JSON.stringify([{ name, error: null }])],
  )
  const { posts, ...figures } = await searchPosts(name, since.toISOString())
  // All or nothing: a post that is saved without its lead would never become one.
  await transaction(db, async () => {
    let added = 0
    for (const post of posts.toSorted((a, b) => a.postedAt.localeCompare(b.postedAt))) if (await save(db, name, post)) added++
    await db.query('update runs set searches = searches || $2::jsonb where hour = $1', [hour, JSON.stringify([{ name, since, posts: posts.length, new: added, ...figures }])])
  })
  if (figures.error) throw new Error(figures.error)
}

async function save(db: Db, query: string, post: Post): Promise<boolean> {
  const { rows: [added] } = await db.query(
    'insert into posts (id, author, text, likes, posted_at, query) values ($1, $2, $3, $4, $5, $6) on conflict do nothing returning id',
    [post.id, post.author, post.text, post.likes, post.postedAt, query],
  )
  if (!added) return false
  const key = leadKey(post)
  if (!key) return true
  const { rows: [known] } = await db.query(`select id from leads where key = $1 and opened_at > now() - interval '72 hours' order by id desc limit 1`, [key])
  const { rows: [lead] } = known ? { rows: [known] } : await db.query('insert into leads (key, report) values ($1, $2) returning id', [key, post.text])
  await db.query('update posts set lead_id = $2 where id = $1', [post.id, lead.id])
  return true
}
