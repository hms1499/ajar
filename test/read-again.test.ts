import { expect, test } from 'vitest'
import { readAgain } from '../src/app/read-again.ts'
import { type ChainView, type ExposureView, goneText } from '../src/view.ts'

const usdc = { slug: 'a', name: 'PoolTogether Pod Hack', symbol: 'USDC', contract: '0x1', asset: '0xa' } as Partial<ExposureView> as ExposureView
const dai = { ...usdc, symbol: 'DAI', asset: '0xb' } as ExposureView
const answer = (exposures: ExposureView[], o: Partial<ChainView> = {}) => ({ chainId: 1, state: exposures.length ? 'exposed' : 'clear', incomplete: false, reads: 1, backup: 0, exposures, ...o }) as ChainView
const failed = answer([], { state: 'unknown', incomplete: true })

async function after(pressed: ExposureView[], ...answers: ChainView[]) {
  const passedOn: ChainView[] = []
  let reads = 0
  const result = await readAgain(pressed, async () => answers[reads++], view => passedOn.push(view), answers.map(() => 0))
  return { result, reads, passedOn }
}

test('stops as soon as the approval is gone', async () => {
  expect(await after([usdc], answer([usdc]), answer([]), answer([]))).toEqual({ result: 'gone', reads: 2, passedOn: [answer([usdc]), answer([])] })
})

test('another approval on the same chain does not keep it waiting', async () => {
  expect((await after([usdc], answer([dai]))).result).toBe('gone')
})

test('waits for both when both were pressed', async () => {
  expect(await after([usdc, dai], answer([dai]), answer([]))).toMatchObject({ result: 'gone', reads: 2 })
})

test('says that it is still open', async () => {
  expect((await after([usdc], answer([usdc]), answer([usdc]))).result).toBe('open')
})

test('a failed or partial answer never looks like a revoke', async () => {
  const partial = answer([], { incomplete: true })
  expect(await after([usdc], failed, partial)).toEqual({ result: 'failed', reads: 2, passedOn: [] })
  expect((await after([usdc], answer([usdc]), failed)).result).toBe('open')
})

test('names the hack only when nothing of it is left', () => {
  expect(goneText([usdc], [], true)).toBe('The PoolTogether Pod Hack can no longer take your USDC')
  expect(goneText([usdc, dai], [], true)).toBe('The PoolTogether Pod Hack can no longer take your USDC and DAI')
  expect(goneText([usdc], [dai], true)).toBe('One open approval is gone')
  expect(goneText([usdc], [], false)).toBe('One open approval is gone') // a chain could not be read, so the hack may be open there
  expect(goneText([usdc, { ...dai, slug: 'b' }], [], true)).toBe('2 open approvals are gone')
})
