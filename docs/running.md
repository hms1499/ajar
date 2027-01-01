# Running Ajar yourself

The wallet check runs without any key: `npm install`, then `npm run dev`. Everything below is for alerts, early detection and the locked record. Copy `.env.example` to `.env` and fill in the parts you want. A part without its settings stays off.

| Settings | For |
|---|---|
| `CRON_SECRET` | The scheduler that calls the hourly jobs |
| `DATABASE_URL` | Alerts, early detection and the status page. Any PostgreSQL. Create the tables with `npm run db:setup` |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_NAME` | Alerts |
| `TELEGRAM_OWNER_ID` | The person who approves new hacks |
| `DESEARCH_API_KEY`, `HARNYX_API_KEY` | Early detection |
| `HIPPIUS_BUCKET`, `HIPPIUS_ACCESS_KEY_ID`, `HIPPIUS_SECRET_ACCESS_KEY` | The locked record |

## Commands

```bash
npm test                       # unit tests, no network needed
npm run typecheck
npm run build && npm start     # production build
npm run check -- 0xWallet      # check a wallet in the terminal
npm run sync                   # refresh the hack list, and add tokens to the token list
npm run sync:nfts              # rebuild the NFT list from Ethereum's history, about 20 minutes
npm run sync:own               # copy approved hacks from the database into the build
BLOCK=blockmachine.io npm run drill   # run the build with a service out of reach
```

`npm run check` exits with 1 if an exposure is found, 2 if a chain could not be checked, and 0 otherwise.

## Keeping the hack list current

The website reads the public list while it runs, so a new hack appears without a deploy. `GET` or `POST /api/refresh` with the header `Authorization: Bearer <CRON_SECRET>` does this now; a scheduler such as [cron-job.org](https://cron-job.org) should call it every hour. Set `CRON_SECRET` to a long random text on the server. Without it the endpoint refuses every call, and visits refresh the list instead, at most once an hour.

If the source is down, has an entry we cannot read, or lost a hack we know, the endpoint answers 502 and the site keeps the list it has.

## Telegram alerts

A person sends the bot a wallet, or presses the button under a check. `POST /api/alerts`, with the same header as above, then checks every watched wallet once an hour. The bot writes when a hacked contract can take tokens, reminds after 24 and 72 hours while there is something to take, and says once when the approval is gone. A chain that did not answer is never reported as clear. The address of a hacked contract is refused, with a link to its hack, because it would read as clear for ever.

We store the chat id, the wallet and what we sent. `/delete`, or blocking the bot, erases it.

One person can watch 5 wallets, and everyone together 100, which is about what one hourly run can check. When all places are taken, the bot says so to new people and links to the web page, and the owner gets a message. The people who are watched keep their hourly check. The bot reads at most 20 messages a minute from one person, and checks at most 10 wallets.

To run your own: create a bot with [@BotFather](https://t.me/BotFather), set `DATABASE_URL`, `TELEGRAM_BOT_TOKEN` and `TELEGRAM_BOT_NAME`, then run `npm run db:setup`. After the site is deployed, run `npm run telegram:setup -- https://your-site`.

## Early detection

`GET` or `POST /api/watch`, with the same header, looks for new reports of approval hacks. Every hour it searches X through Desearch, groups the posts it finds by project, asks Harnyx to research at most three of them a day, and saves everything with its time. **It alerts nobody but the owner, who decides what is shown on the site.** Until 17 January 2027 we compare its times with the public list.

It needs a PostgreSQL database and three settings: `DATABASE_URL`, `DESEARCH_API_KEY` and `HARNYX_API_KEY`. `npm run db:setup` creates the tables. The endpoint answers before the work is done, and answers 502 when the run before it failed. At 0:00 and 12:00 UTC it answers without an error even then, so that a scheduler does not switch the job off during a long outage.

## Hacks we add ourselves

Some hacks are on our site before the public list has them. An entry needs an on-chain proof: at least three wallets that approved the contract and lost tokens in transactions that somebody else sent. When the public list gets the same contract, its entry replaces ours. The tokens that were taken go in too, because we only see tokens on our list.

When Harnyx names a contract, the app reads the transactions in its sources through Subnet 19 and counts these wallets. The owner gets the result on Telegram, with the numbers, and decides: **nothing goes on the site without a person's approval**. Tried on 16 past hacks and 9 traps, this proves 5 of the hacks and none of the traps. For the others, the owner can send a transaction with `/proof`.

To use this, send `/id` to your bot and set the number as `TELEGRAM_OWNER_ID`. `npm run sync:own` copies approved hacks from the database into `data/own.json`, so that a build has them too.

The first one is Velo Protocol, on 29 December 2026. Desearch found the posts, Harnyx named four contracts, and we proved three of them on BNB Chain by hand. Since that day the app looks for the proof itself.

## The locked record

A decision of the owner is also written to Hippius, Subnet 75: one file for each hack we proved ourselves. The bucket uses [Object Lock](https://docs.hippius.com/storage/s3/object-lock) in COMPLIANCE mode, so for a year nobody can change or delete a version, not even we. A mistake gets a new version that says `removed`. The time on it comes from Hippius; it is not a proof on a blockchain. The record holds no wallet and no text of a post.

It has two uses. When the database is down, the site reads these hacks from the record, so an exposed wallet is not called clear. And anyone can open the file from the page of the hack and see when we published it.

Set `HIPPIUS_BUCKET`, `HIPPIUS_ACCESS_KEY_ID` and `HIPPIUS_SECRET_ACCESS_KEY`, then run `npm run record:setup -- 365` once. Without these settings the app works as before. `/api/alerts` writes what is missing every hour.

## When a part is down

We took each part away on 30 December 2026, and looked at what a visitor gets. `BLOCK=blockmachine.io npm run drill` repeats this on your computer after a build; `scripts/drill.ts` has the other names. The rows for Desearch and Harnyx come from the hourly job, run against stand-ins for both services.

| Down | What happens |
|---|---|
| Subnet 19 | PublicNode answers, and the result says so |
| Subnet 19 and PublicNode | "We could not check this wallet", with a button for each chain. Never an all-clear |
| One chain | "We found nothing so far, but Polygon could not be checked" |
| Desearch, for 3 hours | The public list still works. The first search afterwards reaches back, and found the hack that was reported meanwhile |
| Harnyx, for 2 hours | The report waits. It was researched once when Harnyx was back, and paid for once |
| Hippius | The site works, and a decision of the owner still counts. The next hourly run writes what is missing |
| Our database | Approved hacks come from the record on Hippius. The status page says what it cannot know. Telegram alerts stop until it is back, and the scheduler gets an error |
| GitHub | The site keeps the list it has, and the scheduler gets an error |

## Speed and limits of Subnet 19

One wallet check is about 30,000 reads, in about 18 requests. On 30 December 2026 we ran 6 checks in a row on the live site. The first took 3.5 seconds and the others between 1.1 and 2.0, and Subnet 19 answered every read.

From one computer without a key, Subnet 19 allows 60 requests a minute, which is about 3 wallets. Beyond that it refuses, and PublicNode answers instead for the next 30 seconds. The result always says who answered.

## What it does not check

- NFT approvals outside Ethereum
- Less common NFT collections, beyond the 3,000 most approved to each hacked contract
- Approvals of one single NFT, and Permit2 approvals
- Tokens outside a list of common ones: 51 on Ethereum and Base, 50 on BNB Chain, 28 on Arbitrum, 24 on Optimism and 21 on Polygon (30 December 2026). The list includes the tokens taken in the hacks we added ourselves
- One incident with more than 6,000 contracts (`arcadia-finance`)
- ENS names that are kept outside Ethereum, such as `name.base.eth`. The address still works
- Chains other than the six above, such as Avalanche, Unichain and Fantom
- NFT approvals to a hack added since our last NFT scan. The page names these hacks
- In the terminal, hacks added to the [public list](https://github.com/RevokeCash/approval-exploit-list) after the date shown in the report. Run `npm run sync`, then `npm run sync:nfts`, to get a newer copy. The website refreshes its list by itself
- Incidents the public list marks as fixed

If a chain cannot be read, the tool says so. It never treats a failed check as good news.

## The numbers in the README

- **PoolTogether.** `npm run demo` reads one transaction, and then the approvals of every address in it. It shows that the problem exists, not how common it is. On 24 December 2026, 54 of the 55 were still exposed; on 30 December, 53.
- **NFT approvals.** On 25 December 2026 we read every collection-wide NFT approval given on Ethereum since 2018 to the hacked contracts on our list, and checked the 121,469 that fall in the collections we cover. 86,537 were still open, from 55,004 wallets. At least 2,938 of those wallets held an NFT in such a collection; 5% of the balances could not be read. "Open" means the approval was never removed. We did not test whether each one can still be used. One listed contract, with 28 open approvals, was paused after its hack. The one with the most, 71,507, could not be paused, according to [the researcher who reported it](https://x.com/0xQuit/status/2103410682368512505).
- **Desearch and Harnyx.** See section 9 of [the design](design.md#9-quality-measurement-the-replay-benchmark).
