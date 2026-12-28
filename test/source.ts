// A stand-in for GitHub, the only thing replaced in the tests of the hack list.
export const COMMIT = 'a'.repeat(40)
export const HACKED = '0x6F5587E191C8b222F634C78111F97c4851663ba4'
export const exploit = (o = {}) => ({ name: 'X Hack', date: '2026-12-26', amount: 1.5, description: 'What happened.', addresses: [{ chainId: 1, address: HACKED }], ...o })

const feed = (commit: string) => `<feed><updated>2020-01-01T00:00:00Z</updated>
  <entry><id>tag:github.com,2008:Grit::Commit/${commit}</id><title>Add X</title><updated>2026-12-27T20:21:53Z</updated></entry>
  <entry><id>tag:github.com,2008:Grit::Commit/${'b'.repeat(40)}</id><updated>2026-12-01T00:00:00Z</updated></entry></feed>`

export const github = (entries: Record<string, unknown>, { commit = COMMIT, index = Object.keys(entries) as unknown } = {}) => async (input: string | URL | Request) => {
  const url = String(input)
  const root = `https://raw.githubusercontent.com/RevokeCash/approval-exploit-list/${commit}`
  if (url === 'https://github.com/RevokeCash/approval-exploit-list/commits/main.atom') return new Response(feed(commit))
  if (url === `${root}/index.json`) return Response.json(index)
  const slug = Object.keys(entries).find(s => url === `${root}/exploits/${s}.json`)
  return slug ? Response.json(entries[slug]) : new Response('Not found', { status: 404 })
}
