import { hasRecord, recordUrl } from '../../../../record.ts'

// The bucket is private, so each click gets its own link for five minutes.
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  if (!hasRecord() || !/^[a-z0-9-]+$/.test(slug)) return Response.json({ error: 'There is no such record.' }, { status: 404 })
  return new Response(null, { status: 307, headers: { location: await recordUrl(slug), 'cache-control': 'no-store' } })
}
