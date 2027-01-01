# Ajar

**When a contract you once approved gets hacked, Ajar tells you if your wallet is still exposed. Free, no wallet connection.**

[Check a wallet](https://ajar-five.vercel.app) · [Telegram bot](https://t.me/ajar_alerts_bot) · [Are the subnets working right now?](https://ajar-five.vercel.app/status)

![After a revoke in the example: a hacked PoolTogether contract can no longer take the USDC, and a door with red light behind it is about to shut. Below it, the second open approval with its Revoke button](docs/images/example-result.jpg)

*No wallet at hand? [Open this example](https://ajar-five.vercel.app/check#example) and press Revoke.*

*Ajar* means a door left slightly open. An old token approval is one: you let a contract in, and never closed the door.

## The problem

To use a DeFi app, you give its contract permission to move your tokens. That approval does not expire. If the contract is hacked years later, the attacker can use it to empty your wallet, without a new signature from you.

- **People stay exposed.** One transaction of the PoolTogether hack on 15 December 2026 took USDC from 55 addresses. On 30 December, 53 of them still approved a hacked contract. `npm run demo` counts them again from live data.
- **It is common.** On 25 December we found 86,537 open NFT approvals to hacked contracts on Ethereum, from 55,004 wallets ([method](docs/design.md#6-key-technical-decisions)).
- **Few people check.** In [a study of 493 DeFi users](https://arxiv.org/abs/2406.15709), 10.8% of those worried about rug pulls regularly check and revoke approvals. Its authors suggest a reminder.

Ajar is for people who used DeFi or NFT apps, forgot what they approved, and do not follow security news.

## It found a hack before the public list did

On 26 December 2026, old approvals to Velo Protocol were used to take tokens from 730 wallets. [The project's warning](https://unchainedcrypto.com/crypto-payments-project-velo-says-220-million-of-its-tokens-were-taken-from-users-wallets) named neither the contract nor the network.

On 29 December, the first run of our search found the reports through Desearch. Harnyx named the contracts, and we proved three of them on the chain. Fifteen minutes after the search started, [the hack was on our site](https://ajar-five.vercel.app/hacks/velo-farm-bridge). On 1 January 2027, the public list we also use still did not have it.

This is one case, not a statistic. We are measuring the speed until 17 January.

## How it works

![Every hour, Desearch finds reports in posts on X, Harnyx names the contract, blockmachine looks for proof, and a person approves. Approved hacks go to our hack list, next to the public list of Revoke.cash, and to a locked record on Hippius, which replaces our database when it is down. blockmachine then reads the approvals of a wallet for the web page and the Telegram alerts.](docs/images/how-it-works.svg)

Green boxes are Bittensor subnets.

| Subnet | What it does here | Without it |
|---|---|---|
| [blockmachine, SN19](https://blockmachine.io) | Reads about 30,000 approvals for each wallet on six chains, and the transactions that prove a hack | No proof of new hacks. Checks depend on one public RPC |
| [Desearch, SN22](https://desearch.ai) | Searches X every hour for reports of new hacks | We wait for the public list. It takes a median of 16.5 hours after the first post it cites |
| [Harnyx, SN67](https://harnyx.ai) | Researches a report and names the hacked contract, with sources | A report stays a rumour without an address to check |
| [Hippius, SN75](https://hippius.com) | Keeps a record of the hacks we proved, locked for a year. Not even we can change it | With our database down, an approved hack can be missing |

**AI proposes, and never decides.** In our tests, Desearch found 17 of 18 past hacks. Harnyx named a correct contract in all 14 hacks where it finished, but its sources did not always hold up. So the app looks for proof on the chain, and a person approves every hack that we add.

**A failed check is never good news.** We took each part away to see what a visitor gets. With Subnet 19 down, PublicNode answers and the page says so. With both down, it reads "We could not check this wallet". [All eight cases](docs/running.md#when-a-part-is-down)

**It is fast.** On the live site a check takes 1 to 2 seconds, and about 3 for the first one after a pause. In our test on 30 December, Subnet 19 answered every read.

## Compared with Revoke.cash

Revoke.cash is a good tool. We use its public hack list, and our Revoke button opens it. Prices are from [its site](https://revoke.cash/premium) on 30 December 2026.

| | Ajar | Revoke.cash |
|---|---|---|
| Check past hacks on several chains at once | Free, six chains | $99 a year. Free for one chain at a time |
| Watch a wallet | Free alerts and reminders on Telegram | $199 a year, and it revokes for you |
| Hacks that are not on its list yet | Yes, after a proof and a review | – |
| All your approvals, on 70+ networks | No | Yes |
| Revoke | Opens Revoke.cash | Yes |

## Try it

You need Node.js 22.18 or newer. The wallet check needs no keys and no account.

```bash
npm install
npm run dev      # the web page, on http://localhost:3000
npm run demo     # counts the PoolTogether wallets that are still exposed
npm run check -- 0xYourWalletAddress
npm test         # needs no network
```

Alerts, early detection and the locked record need a database and keys: see [docs/running.md](docs/running.md).

**Privacy.** The check is read-only and stores no wallet. To read its approvals, we send the address to Subnet 19, or to PublicNode if Subnet 19 does not answer. The bot stores your chat id, your wallets and what it sent you. `/delete` erases all of it.

## What it cannot do

- It does not prevent a hack, and an alert can come too late for the first theft. It helps against the next one, and protects what you receive later.
- It reads Ethereum, Optimism, BNB Chain, Polygon, Base and Arbitrum. NFT approvals are checked on Ethereum only.
- It checks 21 to 51 common tokens per chain, not every token, and no Permit2 approvals. Every clear result says so.

[The full list](docs/running.md#what-it-does-not-check)

## More

- [docs/design.md](docs/design.md): the measurements and decisions behind it
- [docs/running.md](docs/running.md): run your own, outages, and all limits
- [docs/design-system.md](docs/design-system.md): colour, type, space, shared components and words

Everything here was written during the 2026 Bittensor Global Hackathon (Track 3), from 24 December 2026. Until 25 December the project was called StillExposed.

The code is under the [MIT licence](LICENSE). The hack list comes from Revoke.cash's [approval-exploit-list](https://github.com/RevokeCash/approval-exploit-list), also MIT. See [NOTICE](NOTICE).
