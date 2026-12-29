// Copies the hacks the owner approved from the database into data/own.json, so the next build has them even when the database is down.
// A hack that the owner took off again is dropped.
import { writeFileSync } from 'node:fs'
import own from '../data/own.json' with { type: 'json' }
import { withDb } from '../src/db.ts'
import { ownerDecisions } from '../src/detect/proposal.ts'

const { approved, hidden } = await withDb(ownerDecisions)
const kept = own.incidents.filter(i => !hidden.includes(i.slug))
const added = approved.filter(h => !kept.some(i => i.slug === h.incident.slug))
const next = {
  incidents: [...kept, ...added.map(h => h.incident)],
  tokens: [...own.tokens, ...added.flatMap(h => h.tokens)],
  nfts: [...own.nfts, ...added.flatMap(h => h.nfts)],
}
writeFileSync(new URL('../data/own.json', import.meta.url), `${JSON.stringify(next, null, 1)}\n`)
console.log(`Added: ${added.map(h => h.incident.name).join(', ') || 'none'}. Dropped: ${own.incidents.length - kept.length}.`)
if (added.some(h => h.incident.contracts.some(c => c.chainId === 1))) console.log('A new hack is on Ethereum: run `npm run sync:nfts` too. Until then its NFT approvals are checked only for the collections that were taken.')
