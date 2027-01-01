import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'
import { CHAIN_IDS, CHAINS, type ChainId, OTHER_CHAINS } from '../../../chains.ts'
import type { Incident } from '../../../data.ts'
import { liveDataset, recordOf } from '../../../live.ts'
import type { Lock } from '../../../record.ts'
import { formatDate, formatStolen, formatTime, sourceOf } from '../../../view.ts'
import { Copy } from '../../copy.tsx'
import { Arrow, Down, External } from '../../icons.tsx'
import { ChainLogo, ChainLogos } from '../../logos.tsx'
import { iconButton, label, link, linkAlone, main, mono, navLink, rowLink } from '../../styles.ts'
import { Figures, Panel, Section } from '../../ui.tsx'
import { WalletForm } from '../../wallet-form.tsx'

const SHOWN = 10 // a hack can have a hundred contracts

type Props = { params: Promise<{ slug: string }> }

const find = async ({ params }: Props) => {
  const { slug } = await params
  return (await liveDataset()).incidents.find(i => i.slug === slug)
}

export const generateStaticParams = async () => (await liveDataset()).incidents.map(({ slug }) => ({ slug }))

export async function generateMetadata(props: Props): Promise<Metadata> {
  const incident = await find(props)
  return { title: incident?.name, description: incident?.description }
}

const external = { target: '_blank', rel: 'noopener noreferrer' }
const LIST = 'https://github.com/RevokeCash/approval-exploit-list'

export default async function Page(props: Props) {
  const incident = await find(props)
  if (!incident) notFound()
  const { name, date, stolen, description, contracts, sources } = incident
  const chains = CHAIN_IDS.filter(id => contracts.some(c => c.chainId === id))
  const record = incident.checked ? await recordOf(incident.slug) : null

  return (
    <main className={main}>
      {/* What differs in length is in the wide column, and what is always short beside it. On phones the question comes before the story. */}
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:grid-rows-[auto_auto_1fr]">
        <div className="flex flex-col gap-5">
          <div>
            <a className={`${navLink} group w-fit gap-2`} href="/hacks"><span className="rotate-180"><Arrow /></span>All hacks</a>
            <h1 className="text-title">{name}</h1>
          </div>
          <Figures
            figures={[
              ['Hacked', formatDate(date)],
              ['Stolen', formatStolen(stolen)],
              [contracts.length === 1 ? 'Contract' : 'Contracts', contracts.length],
              chains.length === 1 ? ['Chain', CHAINS[chains[0]].name] : ['Chains', <span key="chains" className="flex h-[1.25em] items-center"><ChainLogos ids={chains} /></span>],
            ]}
            className="grid grid-cols-2 sm:flex sm:flex-wrap sm:gap-x-12"
          />
        </div>
        {/* Its upper edge stands beside the name, under the way back. */}
        <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:pt-12">
          <Panel className="flex flex-col gap-3">
            <h2 className="text-heading">Can it still take your tokens?</h2>
            <WalletForm />
          </Panel>
        </div>
        <div className="flex min-w-0 flex-col gap-8 lg:col-start-1 lg:row-span-2 lg:row-start-2">
          <Section title="What happened">
            <p className="text-soft">{description}</p>
          </Section>
          <Contracts contracts={contracts} />
          {sources.length > 0 && (
            <Section title="Sources">
              <ul className="border-t border-line">{sources.map(url => <li key={url} className="border-b border-line"><Source url={url} /></li>)}</ul>
            </Section>
          )}
        </div>
        <div className="lg:col-start-2 lg:row-start-3"><Origin incident={incident} record={record} /></div>
      </div>
    </main>
  )
}

// One address can be on several chains, and each of them is a contract. It stands once, with a way to every chain it is on.
function Contracts({ contracts }: Pick<Incident, 'contracts'>) {
  const all = [...Map.groupBy(contracts, c => c.address)].map(([address, on]) => ({ address, on: CHAIN_IDS.filter(id => on.some(c => c.chainId === id)) }))
  const row = ({ address, on }: (typeof all)[number]) => {
    const url = (id: ChainId) => `${CHAINS[id].chain.blockExplorers?.default.url}/address/${address}`
    return (
      <li key={address} className="flex flex-wrap items-center gap-x-2 border-b border-line py-1 pl-3">
        <span className={`${mono} wrap-anywhere`}>{address}</span>
        {/* On phones it stands under the address, and its picture starts where the address does. */}
        <span className="max-sm:-ml-4"><Copy text={address} what={address} icon /></span>
        <span className="ml-auto flex">
          {on.length === 1
            ? <a className={`${navLink} gap-2 pr-3 text-sm`} href={url(on[0])} {...external}><ChainLogo id={on[0]} size={18} />{CHAINS[on[0]].name}<External /></a>
            : on.map(id => <a key={id} className={iconButton} href={url(id)} title={CHAINS[id].name} {...external}><ChainLogo id={id} named /></a>)}
        </span>
      </li>
    )
  }
  return (
    <Section title={<span className="flex flex-wrap items-baseline gap-x-3">{contracts.length} hacked contract{contracts.length === 1 ? '' : 's'}{all.length < contracts.length && <span className={`${label} font-normal`}>at {all.length} address{all.length === 1 ? '' : 'es'}</span>}</span>}>
      <div>
        <div aria-hidden="true" className={`flex justify-between border-b border-line bg-surface px-3 py-2 ${label}`}><span>Address</span><span>Open on</span></div>
        <ul>{all.slice(0, SHOWN).map(row)}</ul>
        {all.length > SHOWN && (
          <details className="group/more">
            <summary className={linkAlone}>Show {all.length - SHOWN} more<Down /></summary>
            <ul className="border-t border-line">{all.slice(SHOWN).map(row)}</ul>
          </details>
        )}
      </div>
      <p className="text-sm text-quiet">A hack can have contracts on more chains than these. {OTHER_CHAINS}</p>
    </Section>
  )
}

function Source({ url }: { url: string }) {
  const { name, kind } = sourceOf(url)
  return (
    <a href={url} {...external} className={`flex min-h-11 items-center gap-3 px-3 py-2 ${rowLink}`}>
      <span className="flex min-w-0 grow flex-wrap items-baseline justify-between gap-x-4"><span className="wrap-anywhere">{name}</span><span className="text-sm text-quiet">{kind}</span></span>
      <span className="text-quiet"><External /></span>
    </a>
  )
}

const Line = ({ name, children }: { name: string; children: ReactNode }) => (
  <div className="flex items-baseline justify-between gap-4 border-t border-line py-2"><dt className={label}>{name}</dt><dd className="text-right font-medium">{children}</dd></div>
)

// Who put this hack on the list, and how anybody can check that.
function Origin({ incident: { slug, checked }, record }: { incident: Incident; record: Lock | null }) {
  if (!checked) {
    return (
      <Section title="Where this comes from">
        <p className="text-soft">The public <a className={link} href={LIST} {...external}>Revoke.cash exploit list</a>, MIT licence. We do not verify each entry ourselves yet.</p>
      </Section>
    )
  }
  return (
    <Section title="Proved by Ajar">
      <p className="text-soft">We checked the transactions under Sources on the chain. That day the hack was not on the public <a className={link} href={LIST} {...external}>Revoke.cash exploit list</a>.</p>
      <dl>
        <Line name="Checked">{formatDate(checked)}</Line>
        {record && <><Line name="Written down">{formatTime(record.writtenAt)}</Line><Line name="Locked until">{formatDate(record.lockedUntil)}</Line></>}
      </dl>
      {record && <p className="text-sm text-quiet">Until then nobody can change or delete this entry, not even Ajar. <a className={link} href={`/api/record/${slug}`} {...external}>Open it on Hippius, Bittensor Subnet 75</a></p>}
    </Section>
  )
}
