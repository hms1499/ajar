import { CHAIN_IDS } from '../../chains.ts'
import { main } from '../styles.ts'
import { ChainPanel, Skeleton } from '../ui.tsx'
import { CHAIN_NUMBERS, CHAIN_ROW, SERVICE_ROW, ServicePanel, SERVICES } from './service.tsx'

// The same page without its answers, so nothing jumps when they come.
export default function Loading() {
  return (
    <main className={main}>
      <div className="flex flex-col gap-3">
        <h1 className="text-title">Asking the four Bittensor subnets</h1>
        <p className="text-soft">We call each of them now, so this can take a few seconds. Every number here is counted from real calls. We count calls and approvals, never wallets.</p>
      </div>
      <div className={SERVICE_ROW}>
        {SERVICES.map(service => (
          <ServicePanel key={service.subnet} {...service} state="waiting" words="Asking…">
            {service.subnet === 19 && (
              <ul aria-hidden="true" className={CHAIN_ROW}>
                {CHAIN_IDS.map(id => <ChainPanel key={id} id={id} tone="plain" line={<span className={`${CHAIN_NUMBERS} h-9 items-center`}><Skeleton className="h-3 w-24" /></span>} />)}
              </ul>
            )}
          </ServicePanel>
        ))}
      </div>
    </main>
  )
}
