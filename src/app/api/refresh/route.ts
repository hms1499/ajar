import { revalidateTag } from 'next/cache'
import { fetchLive, HACK_LIST, liveDataset, withoutNftScan } from '../../../live.ts'

export const maxDuration = 30

// Called every hour by a scheduler, which sends an e-mail when the answer is an error.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) return Response.json({ error: 'Not allowed.' }, { status: 401 })
  try {
    const current = await liveDataset()
    const newest = await fetchLive()
    const changed = current.sourceCommit !== newest.sourceCommit
    // Only on a change: from here to the next visit there is no stored list to fall back on.
    if (changed) revalidateTag(HACK_LIST, { expire: 0 })
    return Response.json({ changed, listDate: newest.listDate, hacks: newest.incidents.length, nftScanNeeded: withoutNftScan(newest.incidents).map(i => i.slug) })
  } catch (error) {
    console.error('The hack list was not refreshed.', error)
    return Response.json({ error: 'The hack list was not refreshed. The old one is still in use.' }, { status: 502 })
  }
}

// cron-job.org sends either method, depending on the job.
export const POST = GET
