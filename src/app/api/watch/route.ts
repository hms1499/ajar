import { after } from 'next/server'
import { withDb } from '../../../db.ts'
import { startRun, watch } from '../../../detect/watch.ts'
import { isScheduler } from '../../../scheduler.ts'

export const maxDuration = 300

// Called every hour by a scheduler that waits 30 seconds at most, and a run can take minutes. So the answer comes first,
// and it is an error when the run before this one failed: that is how the scheduler learns that it has to send an e-mail.
export async function GET(request: Request) {
  if (!isScheduler(request)) return Response.json({ error: 'Not allowed.' }, { status: 401 })
  const { hour, previousFailed } = await withDb(startRun)
  if (!hour) return Response.json({ started: false })
  after(() => withDb(db => watch(db, hour)))
  // cron-job.org switches a job off after 25 failures in a row. Two answers a day without an error keep it running.
  const status = previousFailed && hour.getUTCHours() % 12 ? 502 : 202
  return Response.json({ started: true, ...(previousFailed && { previousFailed }) }, { status })
}

// cron-job.org sends either method, depending on the job.
export const POST = GET
