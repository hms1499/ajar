import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { isDone, readResearch, startResearch, supportedContracts, type Task } from '../src/detect/harnyx.ts'

const A = '0x' + 'aB'.repeat(20)
const B = '0x' + 'cd'.repeat(20)
const contract = (address: string, source_marker: string) => ({ address, chain: 'ethereum', source_marker })
const task = (contracts: ReturnType<typeof contract>[], o = {}): Task => ({
  id: 't1',
  status: 'completed',
  output: { is_approval_incident: true, protocol: 'FooSwap', contracts, attacker_addresses: [], summary: '' },
  citations: [{ url: 'https://a.example', excerpts: [`Revoke ${A.toLowerCase()} now`] }, null, { url: 'https://b.example', excerpts: ['none'] }],
  ...o,
})

test.each([
  ['its source contains it, in any letter case', task([contract(A, '[[1]]')]), ''],
  ['the original report contains it', task([contract(B, '')]), `see ${B}`],
])('keeps a contract when %s', (_label, t, report) => expect(supportedContracts(t, report)).toHaveLength(1))

test.each([
  ['its source does not contain it', task([contract(A, '[[3]]')]), ''],
  ['its source is empty', task([contract(A, '[[2]]')]), ''],
  ['it has no source', task([contract(A, '')]), ''],
  ['it is not an address', task([contract('0x', '[[1]]')]), '0x'],
  ['the task failed', task([], { status: 'failed', output: null, citations: null }), A],
  ['Harnyx says this is not an approval hack', task([], { output: { ...task([contract(A, '[[1]]')]).output, is_approval_incident: false } }), A],
])('drops a contract when %s', (_label, t, report) => expect(supportedContracts(t, report)).toEqual([]))

test('a task is done when it completed or failed', () => {
  expect(['queued', 'running', 'completed', 'failed'].filter(status => isDone(task([], { status })))).toEqual(['completed', 'failed'])
})

const network = vi.fn()
beforeEach(() => {
  vi.stubEnv('HARNYX_API_KEY', 'key')
  network.mockReset().mockImplementation(async () => Response.json(task([])))
  vi.stubGlobal('fetch', network)
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

test('sends the same key and body for the same lead, so a retry is not paid twice', async () => {
  await startResearch('7', 'text')
  await startResearch('7', 'text')
  const [first, second] = network.mock.calls.map(([, init]) => init)
  expect(first.headers['idempotency-key']).toBe('ajar-lead-7')
  expect(second.headers).toEqual(first.headers)
  expect(second.body).toBe(first.body)
  expect(JSON.parse(first.body)).toMatchObject({ runtime: 'network', fallback: 'hosted', input: expect.stringContaining('Report: "text"') })
})

test('reads a task by its id', async () => {
  expect(await readResearch('t1')).toMatchObject({ id: 't1' })
  expect(network.mock.calls[0][0]).toBe('https://api.harnyx.ai/v1/research/tasks/t1')
})

test('an error answer is an error', async () => {
  network.mockImplementation(async () => new Response('{"detail":"research_task_limit_exceeded"}', { status: 409 }))
  await expect(startResearch('7', 'text')).rejects.toThrow('409')
})

test('a missing key is an error before any call', async () => {
  vi.stubEnv('HARNYX_API_KEY', '')
  await expect(startResearch('7', 'text')).rejects.toThrow('HARNYX_API_KEY is not set.')
  expect(network).not.toHaveBeenCalled()
})
