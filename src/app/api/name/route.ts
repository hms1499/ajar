import { lookUp } from '../../../ens.ts'
import { allow, callerOf, TOO_MANY } from '../../../rate-limit.ts'

const REFUSED = {
  none: [404, 'No wallet is set for that name. Check it for a typo, or paste the wallet address.'],
  offchain: [404, 'That name is kept outside Ethereum, where Ajar cannot read it. Paste the wallet address instead.'],
  down: [502, 'We could not look up that name. Try again in a minute, or paste the wallet address.'],
} as const

export async function POST(request: Request) {
  if (!allow(callerOf(request))) return Response.json({ error: TOO_MANY }, { status: 429, headers: { 'retry-after': '60' } })
  const body = await request.json().catch(() => null)
  const name = body?.name
  if (typeof name !== 'string' || name.length > 255) return Response.json({ error: REFUSED.none[1] }, { status: 400 })
  const found = await lookUp(name)
  if (!(found in REFUSED)) return Response.json({ wallet: found })
  const [status, error] = REFUSED[found as keyof typeof REFUSED]
  return Response.json({ error }, { status })
}
