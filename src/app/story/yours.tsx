// What the list is for. The other half of how Ajar works, in three facts.
import type { ReactNode } from 'react'
import { CHAIN_IDS } from '../../chains.ts'
import { Arrow } from '../icons.tsx'
import { Part } from '../landing.tsx'
import { ChainLogo } from '../logos.tsx'
import { SERVICES } from '../status/service.tsx'
import { label, linkAlone } from '../styles.ts'

const Fact = ({ title, children }: { title: string; children: ReactNode }) => (
  <li className="flex flex-col items-start gap-3 border-t border-edge pt-5"><h3 className="text-heading">{title}</h3>{children}</li>
)
const Subnet = ({ n }: { n: number }) => <><span className="text-brand">{SERVICES.find(s => s.subnet === n)!.name}</span> (Subnet {n})</>

export const Yours = ({ hacks, contracts, bot }: { hacks: number; contracts: number; bot: boolean }) => (
  <Part title="Then it looks at your wallet" text="With what we proved ourselves, and the public list of Revoke.cash.">
    <ul className="grid gap-x-12 gap-y-8 md:grid-cols-3">
      <Fact title={`${hacks} hacks, ${contracts} contracts`}>
        <p className="text-soft"><Subnet n={75} /> keeps a locked copy of what we proved.</p>
        <a href="/hacks" className={linkAlone}>See all hacks<Arrow /></a>
      </Fact>
      <Fact title="Six chains">
        <p className="text-soft"><Subnet n={19} /> reads your approvals.</p>
        <div className="flex flex-wrap gap-3">{CHAIN_IDS.map(id => <ChainLogo key={id} id={id} size={32} named />)}</div>
      </Fact>
      {bot && (
        <Fact title="Every hour">
          <p className="text-soft">Our bot looks again, and writes only when something can be taken.</p>
          <a href="/alerts" className={linkAlone}>Get alerts on Telegram<Arrow /></a>
        </Fact>
      )}
    </ul>
    {/* Counted with the scan of 25 December 2026. docs/running.md says how. Count again before you change the date. */}
    <p className={`${label} max-w-none`}>On 25 Dec 2026, 86,537 NFT approvals to hacked contracts were open on Ethereum, in the collections we cover.</p>
    <a href="/status" className={`${linkAlone} self-start`}>See if the subnets are working right now<Arrow /></a>
  </Part>
)
