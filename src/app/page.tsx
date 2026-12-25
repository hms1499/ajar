import { loadDataset } from '../data.ts'
import { Checker } from './checker.tsx'

export default function Page() {
  const { skipped } = loadDataset()
  const tooLarge = skipped.length ? `, and hacks with more than 500 contracts (${skipped.join(', ')})` : ''
  return (
    <Checker notChecked={`NFT approvals, Permit2 approvals, less common tokens${tooLarge}.`}>
      <figure className="flex max-w-110 flex-[1_1_min(380px,100%)] flex-col gap-5">
        <div className="grid grid-cols-11 gap-1.5" role="img" aria-label="55 tags. 54 are filled, one is empty.">
          {Array.from({ length: 55 }, (_, i) => (
            <span key={i} className={`flex aspect-3/4 justify-center rounded border-2 border-exposed pt-1 ${i < 54 ? 'bg-exposed' : ''}`}>
              <span className={`size-1.5 rounded-full ${i < 54 ? 'bg-ground' : 'bg-exposed'}`} />
            </span>
          ))}
        </div>
        <figcaption className="text-soft">
          <strong className="mb-1.5 block text-2xl leading-tight text-ink">54 of 55 were still exposed nine days later</strong>
          One transaction in the PoolTogether hack took USDC from 55 addresses on 15 December 2026. Each filled tag is an address that still allowed a hacked contract to take more on 24 December.
        </figcaption>
      </figure>
    </Checker>
  )
}
