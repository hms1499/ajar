// Asks Harnyx, Bittensor subnet 67, which contract a report is about. It proposes and never confirms: in our tests its sources did not always hold up.
const API = 'https://api.harnyx.ai/v1/research/tasks'

type Contract = { address: string; chain: string; source_marker: string }
export type Task = {
  id: string
  status: string
  output: { is_approval_incident: boolean; protocol: string; contracts: Contract[]; attacker_addresses: string[]; summary: string } | null
  citations: ({ url: string; excerpts: string[] } | null)[] | null
  note?: string | null
}

// The prompt and the schema are the ones that were tested. Only Optimism and Polygon were added later.
const prompt = (report: string) => `A security report says that a smart contract was compromised and that users should revoke token approvals to it.

Report: "${report}"

Find which contract addresses users must stop approving, and on which chains.
Use primary sources: the project's own statement, security firms, and block explorers.
Do not list the attacker's wallet as a contract to revoke.
If the sources do not name an address, return an empty list. Do not guess.
In source_marker and summary, cite sources with inline markers such as [[1]].`

const object = (properties: object) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false })
const string = { type: 'string' }
const schema = object({
  is_approval_incident: { type: 'boolean' },
  protocol: string,
  contracts: {
    type: 'array',
    items: object({
      address: string,
      chain: { type: 'string', enum: ['ethereum', 'optimism', 'bnb', 'polygon', 'base', 'arbitrum', 'other'] },
      source_marker: { type: 'string', pattern: '\\[\\[\\d+\\]\\]' },
    }),
  },
  attacker_addresses: { type: 'array', items: string },
  summary: { type: 'string', maxLength: 300 },
})

async function call(url: string, init: RequestInit = {}): Promise<Task> {
  const key = process.env.HARNYX_API_KEY
  if (!key) throw new Error('HARNYX_API_KEY is not set.')
  const res = await fetch(url, { ...init, cache: 'no-store', headers: { ...init.headers, authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(30_000) })
  if (!res.ok) throw new Error(`Harnyx answered ${res.status}: ${(await res.text()).slice(0, 200)}`)
  return res.json()
}

// Calling this again for the same lead gives the task that already exists, and costs nothing.
export const startResearch = (leadId: string, report: string) =>
  call(API, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'idempotency-key': `ajar-lead-${leadId}` },
    body: JSON.stringify({ input: prompt(report), output_schema: schema, runtime: 'network', fallback: 'hosted' }),
  })

export const readResearch = (taskId: string) => call(`${API}/${encodeURIComponent(taskId)}`)

export const isDone = (task: Task) => task.status === 'completed' || task.status === 'failed'

// Nothing counts unless Harnyx says this is an approval hack. Then an address counts only if it is word for word in the source it cites, or in the report.
export function supportedContracts(task: Task, report: string): { chain: string; address: string }[] {
  if (task.output?.is_approval_incident !== true) return []
  return task.output.contracts
    .filter(c => {
      const cited = [...c.source_marker.matchAll(/\[\[(\d+)\]\]/g)].flatMap(m => task.citations?.[Number(m[1]) - 1]?.excerpts ?? [])
      return /^0x[0-9a-f]{40}$/i.test(c.address) && [report, ...cited].join('\n').toLowerCase().includes(c.address.toLowerCase())
    })
    .map(({ chain, address }) => ({ chain, address }))
}
