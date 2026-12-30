import type { ChainView, ExposureView } from '../view.ts'

type Approval = Pick<ExposureView, 'contract' | 'asset'>
const same = (a: Approval, b: Approval) => a.contract === b.contract && a.asset === b.asset

// After a visit to Revoke.cash: reads a chain until the approvals that were to go are gone. A revoke can take a minute to confirm.
// A failed or partial answer proves nothing, so it is not passed on, and what the page showed before stays.
export async function readAgain(pressed: Approval[], read: () => Promise<ChainView>, onAnswer: (view: ChainView) => void, waits = [0, 8_000, 15_000]): Promise<'gone' | 'open' | 'failed'> {
  let result: 'open' | 'failed' = 'failed'
  for (const ms of waits) {
    await new Promise(done => setTimeout(done, ms))
    const view = await read()
    if (view.state === 'unknown' || view.incomplete) continue
    onAnswer(view)
    if (!view.exposures.some(e => pressed.some(p => same(p, e)))) return 'gone'
    result = 'open'
  }
  return result
}
