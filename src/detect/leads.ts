// Decides with plain code which posts may report a hack that abuses token approvals.
// The rules were fixed before they were tested on the hacks of 2025 and 2026. Changing them makes that test worthless.
// One difference: the test knew only the security accounts of 2024. With today's, a post naming one of them is no longer a lead about it.
export type Post = { id: string; author: string; text: string; likes: number; postedAt: string }

// The security accounts we search.
export const ACCOUNTS = [
  'BeosinAlert', 'PeckShieldAlert', 'SlowMist_Team', 'realScamSniffer', 'CertiKAlert', 'CyversAlerts', 'Phalcon_xyz', 'RevokeCash',
  'zachxbt', 'HypernativeLabs', '0xQuit', 'blockaid_', 'GoPlusSecurity', 'DefimonAlerts', 'exvulsec',
]
// Security accounts left out of the search, because a query has a maximum length.
const OTHER_ACCOUNTS = ['Beosin_com', 'peckshield', 'ChainAegis', 'BlockSecTeam', 'spreekaway', '0xfoobar', 'Rabby_io', 'AnciliaInc']
const security = new Set([...ACCOUNTS, ...OTHER_ACCOUNTS].map(a => a.toLowerCase()))
const tools = new Set(['revokecash', 'etherscan', 'rabby_io', 'debankdefi', 'wallet_guard', 'tornadocash', 'metamask'])

const revoke = /\brevok(e|es|ed|ing)\b/i
const approval = /\b(approv(e|ed|al|als)|allowances?)\b/i
const address = /0x[0-9a-f]{40}\b/i
const attack = /\b(exploit(ed|er|ing)?|hack(ed)?|drain(ed|ing)?|compromised|vulnerab(le|ility)|attack(ed|er)?|stolen|breach)\b/i

// Two of three signs: a call to revoke an approval, a contract address, a word for an attack. Advice has only the first.
// Answers to users start with a mention, so they count only from a security account.
const isReport = ({ text, author }: Post) =>
  [revoke.test(text) && approval.test(text), address.test(text), attack.test(text)].filter(Boolean).length >= 2 &&
  (!text.startsWith('@') || security.has(author.toLowerCase()))

// Posts with the same key are about the same hack: the first account named that is not a tool or a security account, or else the first address.
export function leadKey(post: Post): string | undefined {
  if (!isReport(post)) return
  const named = [...post.text.matchAll(/@(\w+)/g)].map(m => m[1].toLowerCase())
  return named.find(a => !tools.has(a) && !security.has(a)) ?? post.text.match(address)?.[0].toLowerCase()
}
