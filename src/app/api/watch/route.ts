import { watch } from '../../../detect/watch.ts'
import { hourly } from '../../../hourly.ts'

export const maxDuration = 300

export const GET = (request: Request) => hourly(request, 'runs', watch)

// cron-job.org sends either method, depending on the job.
export const POST = GET
