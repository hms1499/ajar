// Copies the hacks the owner approved from the database into data/own.json, so the next build has them even when the database is down.
import { writeFileSync } from 'node:fs'
import own from '../data/own.json' with { type: 'json' }
import { withDb } from '../src/db.ts'
import { approvedHacks } from '../src/detect/proposal.ts'

const slugs = new Set(own.incidents.map(i => i.slug))
const added = (await withDb(approvedHacks)).filter(h => !slugs.has(h.incident.slug))
const next = {
  incidents: [...own.incidents, ...added.map(h => h.incident)],
  tokens: [...own.tokens, ...added.flatMap(h => h.tokens)],
  nfts: [...own.nfts, ...added.flatMap(h => h.nfts)],
}
writeFileSync(new URL('../data/own.json', import.meta.url), `${JSON.stringify(next, null, 1)}\n`)
console.log(added.length ? `Added: ${added.map(h => h.incident.name).join(', ')}` : 'Nothing new.')
