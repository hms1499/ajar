import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import type { Address, Chain } from 'viem'
import { CHAIN_IDS, CHAINS, OTHER_CHAINS } from '../../../chains.ts'
import { liveDataset, recordOf } from '../../../live.ts'
import { formatDate, formatStolen, formatTime, sourceName } from '../../../view.ts'
import { Down } from '../../icons.tsx'
import { ChainLogo, ChainLogos } from '../../logos.tsx'
import { link, linkAlone, main, mono } from '../../styles.ts'
import { Figures, Section } from '../../ui.tsx'
import { WalletForm } from '../../wallet-form.tsx'

const SHOWN = 10 // a hack can have a hundred contracts on one chain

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

export default async function Page(props: Props) {
  const incident = await find(props)
  if (!incident) notFound()
  const record = incident.checked ? await recordOf(incident.slug) : null
  const chains = CHAIN_IDS.flatMap(id => {
    const contracts = incident.contracts.filter(c => c.chainId === id)
    return contracts.length ? [{ id, ...CHAINS[id], contracts }] : []
  })
  const external = { target: '_blank', rel: 'noopener noreferrer' }
  const row = (chain: Chain) => ({ address }: { address: Address }) => (
    <li key={address} className="border-b border-line">
      <a className={`${link} ${mono} block py-3 wrap-anywhere`} href={`${chain.blockExplorers?.default.url}/address/${address}`} {...external}>{address}</a>
    </li>
  )

  return (
    <main className={main}>
      <div>
        <a className={linkAlone} href="/hacks">All hacks</a>
        <div className="flex flex-col gap-5">
          <h1 className="text-title">{incident.name}</h1>
          <Figures
            figures={[
              ['Hacked', formatDate(incident.date)],
              ['Stolen', formatStolen(incident.stolen)],
              ['Contracts', incident.contracts.length],
              chains.length === 1 ? ['Chain', chains[0].name] : ['Chains', <span key="chains" className="flex h-[1.25em] items-center"><ChainLogos ids={chains.map(c => c.id)} /></span>],
            ]}
            className="grid grid-cols-2 sm:flex sm:flex-wrap sm:gap-x-12"
          />
        </div>
      </div>
      <div className="flex flex-wrap items-start gap-x-12 gap-y-8">
        <div className="flex min-w-0 flex-[999_1_min(520px,100%)] flex-col items-start gap-8">
          <Section title="Can it still take your tokens?" className="w-full max-w-[620px]">
            <WalletForm />
          </Section>
          <Section title="What happened">
            <p className="text-soft">{incident.description}</p>
          </Section>
          <Section title="Sources" className="max-w-full">
            <ul className="flex max-w-[620px] flex-col">
              {incident.sources.map(url => (
                <li key={url}>
                  <a className={`${link} block w-fit max-w-full truncate py-3`} href={url} {...external}>{sourceName(url)}</a>
                </li>
              ))}
            </ul>
            <p className="text-sm text-quiet">
              {incident.checked ? `Ajar added this hack after checking these transactions on-chain on ${formatDate(incident.checked)}. It was not on the public ` : 'Description, sources and contract list from the public '}
              <a className={link} href="https://github.com/RevokeCash/approval-exploit-list" {...external}>Revoke.cash exploit list</a>
              {incident.checked ? ' that day.' : ', MIT licence. We do not verify each entry ourselves yet.'}
            </p>
            {record && (
              <p className="text-sm text-quiet">
                This entry has been on our locked record since {formatTime(record.writtenAt)}. Until {formatDate(record.lockedUntil)} nobody can change or delete it, not even Ajar.{' '}
                <a className={link} href={`/api/record/${incident.slug}`} {...external}>Open it on Hippius, Bittensor Subnet 75</a>
              </p>
            )}
          </Section>
        </div>
        <div className="flex min-w-0 flex-[1_1_min(400px,100%)] flex-col gap-8">
          {chains.map(({ id, name, chain, contracts }) => (
            <Section key={name} title={<span className="flex items-center gap-2"><ChainLogo id={id} />{contracts.length} hacked contract{contracts.length === 1 ? '' : 's'} on {name}</span>}>
              <ul className="border-t border-line">{contracts.slice(0, SHOWN).map(row(chain))}</ul>
              {contracts.length > SHOWN && (
                <details className="group/more">
                  <summary className={`${linkAlone} self-start`}>Show {contracts.length - SHOWN} more<Down /></summary>
                  <ul className="border-t border-line">{contracts.slice(SHOWN).map(row(chain))}</ul>
                </details>
              )}
            </Section>
          ))}
          <p className="text-sm text-quiet">A hack can have contracts on more chains than these. {OTHER_CHAINS}</p>
        </div>
      </div>
    </main>
  )
}
