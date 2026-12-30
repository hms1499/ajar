import type { Metadata } from 'next'
import { OTHER_CHAINS } from '../../chains.ts'
import { exampleResult } from '../../example.ts'
import { toHacks } from '../../hacks.ts'
import { liveDataset, withoutNftScan } from '../../live.ts'
import { Check } from '../checker.tsx'

export const metadata: Metadata = { title: 'A wallet, checked', robots: { index: false } }

export default async function Page() {
  const data = await liveDataset()
  const { incidents, skipped } = data
  const marks = toHacks(incidents).map(({ slug, name, chains }) => ({ slug, name, chains }))
  const tooNew = withoutNftScan(incidents).map(i => i.name)
  const newest = tooNew.length ? `, NFT approvals to hacks added since our last NFT scan (${tooNew.join(', ')})` : ''
  const tooLarge = skipped.length ? `, and hacks with more than 500 contracts (${skipped.join(', ')})` : ''
  return <Check hacks={marks} notChecked={`NFT approvals outside Ethereum, less common NFT collections, approvals of a single NFT, Permit2 approvals, less common tokens${newest}${tooLarge}. ${OTHER_CHAINS}`} example={exampleResult(data)} bot={process.env.TELEGRAM_BOT_NAME} />
}
