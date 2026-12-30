# Ajar

**When a contract you once approved gets hacked, find out if your wallet is still exposed. Free, no wallet connection.**

*Ajar* means a door left slightly open. An old token approval is one: you let a contract in, and never closed the door. (This project was called StillExposed until 25 December 2026.)

> **Early stage.** Started on 24 December 2026. The wallet check works, on a web page and in the terminal. A Telegram bot watches wallets and writes when one is exposed. Early detection runs silently while we measure it, and alerts nobody.

## The problem

DeFi users give smart contracts permission to move their tokens. These approvals do not expire. When a contract is hacked, the attacker can use old approvals to take tokens from wallets, sometimes years later.

Public warnings do not reach everyone. In the PoolTogether hack on 15 December 2026, one transaction moved USDC from 55 addresses to a single receiver. When we checked 9 days later, **54 of them still had an approval to a hacked contract**. USDC they receive can be taken again, up to the amount they approved.

You can reproduce that number from live chain data with `npm run demo`. It covers one transaction, so it shows that the problem exists, not how common it is.

NFT approvals show how common it is. On 25 December 2026 we read every collection-wide NFT approval given on Ethereum since 2018 to the hacked contracts on our list, and checked the 121,469 that fall in the collections we cover. **86,537 of them are still open, from 55,004 wallets.** At least 2,938 of those wallets hold an NFT in such a collection right now; 5% of the balances could not be read. "Open" means the approval was never removed. We did not test whether each one can still be used. One listed contract, with 28 open approvals, was paused after its hack. The one with the most, 71,507, could not be paused, according to [the researcher who reported it](https://x.com/0xQuit/status/2103410682368512505).

## Try it

**On the web:** https://ajar-five.vercel.app

**Are the subnets working right now?** https://ajar-five.vercel.app/status shows whether each one answers, and how often we really called it.

Or run it yourself.

You need Node.js 22.18 or newer. No API keys are needed.

```bash
npm install
npm run dev      # the web page, on http://localhost:3000
npm run demo     # reproduces the finding above
npm run check -- 0xYourWalletAddress
```

The check is read-only. It never asks you to connect a wallet or sign anything. The address you enter is sent to Subnet 19's public RPC endpoints to read its approvals. Reads that Subnet 19 does not answer are sent to PublicNode, a public RPC. This tool does not store the address.

Output of `npm run demo` on 24 December 2026, shortened:

```
In the PoolTogether hack on 15 December 2026, one transaction moved USDC from 55 addresses to a single receiver.
Right now, 54 of them still allow a hacked contract to take their USDC.

Ethereum   EXPOSED
  PoolTogether Pod Hack, 2026-12-15
  Contract 0x6F5587E191C8b222F634C78111F97c4851663ba4 can take all your USDC.
  You hold 0 USDC now. Any USDC you receive later is at risk.
Optimism   no exposure found
BNB Chain  no exposure found
Polygon    no exposure found
Base       no exposure found
Arbitrum   no exposure found
```

`npm run check` exits with 1 if an exposure is found, 2 if a chain could not be checked, and 0 otherwise.

## How it uses Bittensor

| Subnet | Role | Status |
|---|---|---|
| [blockmachine, SN19](https://blockmachine.io) | Reads approvals and balances on Ethereum, Optimism, BNB Chain, Polygon, Base and Arbitrum | **Working** |
| Desearch, SN22 | Finds the first public reports of a new hack | Trial run, a person approves every result |
| Harnyx, SN67 | Researches a report and proposes the hacked contract, with sources. An on-chain check or a person confirms it | Trial run, a person approves every result |
| [Hippius, SN75](https://hippius.com) | Keeps a locked record of every hack we proved ourselves. The site reads it when our database is down | **Working** |

One wallet check is about 30,000 on-chain reads, in about 18 requests. On 30 December 2026 we ran 6 checks in a row on the live site. The first took 3.5 seconds and the others between 1.1 and 2.0, and Subnet 19 answered every read.

From one computer without a key, SN19 allows 60 requests a minute, which is about 3 wallets. Beyond that it refuses, and PublicNode answers instead for the next 30 seconds. The result always says who answered.

### When a part is down

We took each part away on 30 December 2026, and looked at what a visitor gets. `BLOCK=blockmachine.io npm run drill` repeats this on your computer after a build; `scripts/drill.ts` has the other names. The rows for Desearch and Harnyx come from the hourly job, run against stand-ins for both services.

| Down | What happens |
|---|---|
| Subnet 19 | PublicNode answers, and the result says so |
| Subnet 19 and PublicNode | "We could not check this wallet", with a button for each chain. Never an all-clear |
| One chain | "No exposure found so far, but Polygon could not be checked" |
| Desearch, for 3 hours | The public list still works. The first search afterwards reaches back, and found the hack that was reported meanwhile |
| Harnyx, for 2 hours | The report waits. It was researched once when Harnyx was back, and paid for once |
| Hippius | The site works, and a decision of the owner still counts. The next hourly run writes what is missing |
| Our database | Approved hacks come from the record on Hippius. The status page says what it cannot know. Telegram alerts stop until it is back, and the scheduler gets an error |
| GitHub | The site keeps the list it has, and the scheduler gets an error |

## What it does not check yet

- NFT approvals outside Ethereum
- Less common NFT collections, beyond the 3,000 most approved to each hacked contract
- Approvals of one single NFT, and Permit2 approvals
- Tokens outside a list of about 50 common ones per chain, and the tokens taken in the hacks we added ourselves
- One incident with more than 6,000 contracts (`arcadia-finance`)
- Chains other than the six above, such as Avalanche, Unichain and Fantom
- NFT approvals to a hack added since our last NFT scan. The page names these hacks
- In the terminal, hacks added to the [public list](https://github.com/RevokeCash/approval-exploit-list) after the date shown in the report. Run `npm run sync`, then `npm run sync:nfts`, to get a newer copy. The website refreshes its list by itself
- Incidents the public list marks as fixed

If a chain cannot be read, the tool says so. It never treats a failed check as good news.

## Design and roadmap

The full design, with the measurements behind each decision, is in [docs/design.md](docs/design.md). The rules for colour, type, buttons and motion are in [docs/design-system.md](docs/design-system.md).

1. Desearch and Harnyx are tested. Desearch found a report for 17 of 18 hacks from 2025 and 2026, without being told which post to look for. Harnyx is weaker: it named a correct contract in all 14 past hacks where its research completed, but its sources did not always hold up, so it proposes and never confirms
2. The wallet page and Telegram alerts are done. Next: reading many wallets at once, so the hourly run can grow beyond about 100
3. Early detection, run silently first and measured against how long the public list takes today (median 16.5 hours after the first cited post, over 18 incidents)

## Development

```bash
npm test            # unit tests, no network needed
npm run typecheck
npm run build && npm start   # production build
npm run sync        # refresh the incident list, and add tokens to the token list
npm run sync:nfts   # rebuild the NFT list from Ethereum's history, about 20 minutes
```

### Keeping the hack list current

The website reads the public list while it runs, so a new hack appears without a deploy. `GET` or `POST /api/refresh` with the header `Authorization: Bearer <CRON_SECRET>` does this now; a scheduler such as [cron-job.org](https://cron-job.org) should call it every hour. Set `CRON_SECRET` to a long random text on the server. Without it the endpoint refuses every call, and visits refresh the list instead, at most once an hour.

If the source is down, has an entry we cannot read, or lost a hack we know, the endpoint answers 502 and the site keeps the list it has.

### Telegram alerts

A person sends the bot a wallet, or presses the button under a check. `POST /api/alerts`, with the same header as above, then checks every watched wallet once an hour. The bot writes when a hacked contract can take tokens, reminds after 24 and 72 hours while there is something to take, and says once when the approval is gone. A chain that did not answer is never reported as clear.

We store the chat id, the wallet and what we sent. `/delete`, or blocking the bot, erases it.

To run your own: create a bot with [@BotFather](https://t.me/BotFather), set `DATABASE_URL`, `TELEGRAM_BOT_TOKEN` and `TELEGRAM_BOT_NAME`, then run `npm run db:setup`. After the site is deployed, run `npm run telegram:setup -- https://your-site`.

### Hacks we add ourselves

Some hacks are on our site before the public list has them. An entry needs an on-chain proof: at least three wallets that approved the contract and lost tokens in transactions that somebody else sent. When the public list gets the same contract, its entry replaces ours. The tokens that were taken go in too, because we only see tokens on our list.

When Harnyx names a contract, the app reads the transactions in its sources through Subnet 19 and counts these wallets. The owner gets the result on Telegram, with the numbers, and decides: **nothing goes on the site without a person's approval**. Tried on 16 past hacks and 9 traps, this proves 5 of the hacks and none of the traps. For the others, the owner can send a transaction with `/proof`.

To use this, send `/id` to your bot and set the number as `TELEGRAM_OWNER_ID`. `npm run sync:own` copies approved hacks from the database into `data/own.json`, so that a build has them too.

The first one is Velo Protocol, on 29 December 2026. Desearch found the posts, Harnyx named the contracts, and we confirmed three of its four on BNB Chain.

### The locked record

A decision of the owner is also written to Hippius, Subnet 75: one file for each hack we proved ourselves. The bucket uses [Object Lock](https://docs.hippius.com/storage/s3/object-lock) in COMPLIANCE mode, so for a year nobody can change or delete a version, not even we. A mistake gets a new version that says `removed`. The time on it comes from Hippius; it is not a proof on a blockchain. The record holds no wallet and no text of a post.

It has two uses. When the database is down, the site reads these hacks from the record, so an exposed wallet is not called clear. And anyone can open the file from the page of the hack and see when we published it.

Set `HIPPIUS_BUCKET`, `HIPPIUS_ACCESS_KEY_ID` and `HIPPIUS_SECRET_ACCESS_KEY`, then run `npm run record:setup -- 365` once. Without these settings the app works as before. `/api/alerts` writes what is missing every hour.

### Early detection, trial run

`GET` or `POST /api/watch`, with the same header, looks for new reports of approval hacks. Every hour it searches X through Desearch, groups the posts it finds by project, asks Harnyx to research at most three of them a day, and saves everything with its time. **It alerts nobody but the owner, who decides what is shown on the site.** We compare its times with the public list first.

It needs a PostgreSQL database and three settings: `DATABASE_URL`, `DESEARCH_API_KEY` and `HARNYX_API_KEY`. `npm run db:setup` creates the tables. The endpoint answers before the work is done, and answers 502 when the run before it failed. At 0:00 and 12:00 UTC it answers without an error even then, so that a scheduler does not switch the job off during a long outage.

## Data and licence

The code is under the [MIT licence](LICENSE). Incident data comes from Revoke.cash's approval-exploit-list, also MIT. See [NOTICE](NOTICE).
