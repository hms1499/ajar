import { BaseError, ContractFunctionRevertedError } from 'viem'
import { afterEach, expect, test, vi } from 'vitest'
import { askName } from '../src/app/ask-name.ts'
import type { Ask } from '../src/ens.ts'

const W = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045'
const asked = vi.hoisted(() => vi.fn())
vi.mock('../src/ens.ts', async original => ({ ...(await original<typeof import('../src/ens.ts')>()), lookUp: asked }))
const { lookUp: real } = await vi.importActual<typeof import('../src/ens.ts')>('../src/ens.ts')
const { POST } = await import('../src/app/api/name/route.ts')
afterEach(() => vi.unstubAllGlobals())

const offchain = () => {
  const cause = new ContractFunctionRevertedError({ abi: [], functionName: 'resolve' })
  cause.signature = '0x556f1830'
  return new BaseError('reverted', { cause })
}

test('a name is written the way ENS compares names, and one that cannot exist is never asked for', async () => {
  const ask = vi.fn<Ask>(async () => W)
  expect(await real('Vitalik.ETH', ask)).toBe(W)
  expect(ask.mock.calls[0][1]).toBe('vitalik.eth')
  expect(await real('bad name.eth', ask)).toBe('none')
  expect(ask).toHaveBeenCalledTimes(1)
})

test('the backup is asked only when Subnet 19 does not answer, and silence is never "no such name"', async () => {
  const down = async () => { throw new Error('down') }
  const ask = vi.fn<Ask>().mockImplementationOnce(down).mockResolvedValueOnce(W)
  expect(await real('a.eth', ask)).toBe(W)
  expect(ask.mock.calls.map(([url]) => new URL(url).host)).toEqual(['rpc-eth.blockmachine.io', 'ethereum-rpc.publicnode.com'])
  expect(await real('a.eth', vi.fn<Ask>(async () => null))).toBe('none')
  expect(await real('a.eth', vi.fn<Ask>(down))).toBe('down')
})

// Following it would let the owner of a name make our server open any address on the web.
test('a name that points to a server is refused, not followed', async () => {
  const ask = vi.fn<Ask>(async () => { throw offchain() })
  expect(await real('jesse.base.eth', ask)).toBe('offchain')
  expect(ask).toHaveBeenCalledTimes(1)
})

const post = (body: unknown) => POST(new Request('http://localhost/api/name', { method: 'POST', body: JSON.stringify(body), headers: { 'x-forwarded-for': '10.7.7.7' } }))

test('the name API answers with a wallet or with a reason, and refuses what is not a name', async () => {
  asked.mockResolvedValueOnce(W).mockResolvedValueOnce('none').mockResolvedValueOnce('down')
  expect(await (await post({ name: 'vitalik.eth' })).json()).toEqual({ wallet: W })
  for (const [body, status] of [[{ name: 'nobody.eth' }, 404], [{ name: 'a.eth' }, 502], [{ name: 5 }, 400], [{ name: `${'a'.repeat(300)}.eth` }, 400], [null, 400]] as const) {
    const res = await post(body)
    expect(res.status).toBe(status)
    expect(await res.json()).toEqual({ error: expect.any(String) })
  }
  expect(asked).toHaveBeenCalledTimes(3)
})

test('the page sends a name in the body, and a broken answer is a reason, never a wallet', async () => {
  const fetch = vi.fn<typeof globalThis.fetch>(async () => Response.json({ wallet: W }))
  vi.stubGlobal('fetch', fetch)
  expect(await askName('vitalik.eth')).toEqual({ wallet: W })
  expect(fetch.mock.calls[0][0]).toBe('/api/name')
  vi.stubGlobal('fetch', async () => new Response('<html>'))
  expect(await askName('vitalik.eth')).toEqual({ error: expect.stringContaining('could not look up') })
})
