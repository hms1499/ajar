import { liveDataset } from '../../../../live.ts'
import { hasRecord, recordUrl } from '../../../../record.ts'

// The bucket is private, so each click gets its own link for five minutes.
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  // Only a hack that we proved ourselves has one.
  if (!hasRecord() || !(await liveDataset()).incidents.some(i => i.slug === slug && i.checked)) return Response.json({ error: 'There is no such record.' }, { status: 404 })
  return new Response(null, { status: 307, headers: { location: await recordUrl(slug), 'cache-control': 'no-store' } })
}
