import { checkAll } from '../../../alerts/subscriptions.ts'
import { ownerDecisions } from '../../../detect/proposal.ts'
import { hourly } from '../../../hourly.ts'
import { liveDataset } from '../../../live.ts'
import { hasRecord, writeRecord } from '../../../record.ts'

export const maxDuration = 300

// A minute less than the limit, so the last wallet can finish.
export const GET = (request: Request) => hourly(request, 'alert_runs', async (db, _hour, attempt) => {
  await checkAll(db, await liveDataset(), attempt, Date.now() + 240_000)
  if (hasRecord()) await attempt('Record on Hippius', async () => writeRecord(await ownerDecisions(db)))
})

// cron-job.org sends either method, depending on the job.
export const POST = GET
