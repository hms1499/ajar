// A job that a scheduler starts every hour. Each run has one row, in `runs` or `alert_runs`.
import { after } from 'next/server'
import { type Db, withDb } from './db.ts'
import { isScheduler } from './scheduler.ts'

type Table = 'runs' | 'alert_runs'
// Tries one part of a run and notes its error. The other parts still get their turn.
export type Attempt = (part: string, work: () => Promise<unknown>) => Promise<void>

// Takes this hour for one run. `hour` is null when it is already taken, so a repeated call never pays twice.
export async function startRun(db: Db, table: Table): Promise<{ hour: Date | null; previousFailed: string | null }> {
  const { rows: [run] } = await db.query(`insert into ${table} (hour) values (date_trunc('hour', now())) on conflict do nothing returning hour`)
  if (!run) return { hour: null, previousFailed: null }
  const { rows: [previous] } = await db.query(`select finished_at, error from ${table} where hour < $1 order by hour desc limit 1`, [run.hour])
  const unfinished = previous && !previous.finished_at ? 'The previous run did not finish.' : null
  return { hour: run.hour, previousFailed: previous?.error ?? unfinished }
}

export async function finishRun(db: Db, table: Table, hour: Date, work: (attempt: Attempt) => Promise<void>): Promise<void> {
  const errors: string[] = []
  await work(async (part, tryIt) => {
    try {
      await tryIt()
    } catch (error) {
      console.error(`${part} failed.`, error)
      errors.push(`${part}: ${error instanceof Error ? error.message : error}`)
    }
  })
  await db.query(`update ${table} set finished_at = now(), error = $2 where hour = $1`, [hour, errors.join('\n') || null])
}

// The scheduler waits 30 seconds at most, and a run can take minutes. So the answer comes first,
// and it is an error when the run before this one failed: that is how the scheduler learns that it has to send an e-mail.
export async function hourly(request: Request, table: Table, work: (db: Db, hour: Date, attempt: Attempt) => Promise<void>): Promise<Response> {
  if (!isScheduler(request)) return Response.json({ error: 'Not allowed.' }, { status: 401 })
  const { hour, previousFailed } = await withDb(db => startRun(db, table))
  if (!hour) return Response.json({ started: false })
  after(() => withDb(db => finishRun(db, table, hour, attempt => work(db, hour, attempt))))
  // cron-job.org switches a job off after 25 failures in a row. Two answers a day without an error keep it running.
  const status = previousFailed && hour.getUTCHours() % 12 ? 502 : 202
  return Response.json({ started: true, ...(previousFailed && { previousFailed }) }, { status })
}
