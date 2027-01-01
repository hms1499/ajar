# Ajar: product and technical design

- **Status:** design of 24 December 2026, brought up to date on 30 December. The wallet check, Telegram alerts, early detection with review, the locked record and the status page are built and live. Section 11 says what is not.
- **Name:** Ajar, chosen on 25 December 2026. Earlier documents and Checkpoint #2 call it StillExposed. No trademark search has been done.

---

## 1. Summary

DeFi users give smart contracts permission (an *approval*) to move their tokens. These approvals do not expire. If the contract is hacked later, an attacker can use the old approval to take the tokens.

Ajar watches for this kind of hack, checks each wallet on chain, and messages only the people who are still exposed. It then reminds them until the approval is revoked.

> **Promise to users:** *When a contract you once approved gets hacked, we tell you if your wallet is still exposed. Free, no wallet connection.*

The promise deliberately does **not** say "within minutes". The measurements in section 2 show that this would be an overclaim.

---

## 2. What we measured, and how it changed the design

Everything below was measured on 24 December 2026 with public data and no API keys. The reference dataset is Revoke.cash's [approval-exploit-list](https://github.com/RevokeCash/approval-exploit-list) (MIT licence, 76 incidents since 2020).

| # | Question | Result | Design consequence |
|---|---|---|---|
| E1 | How often does this happen? | 13 incidents in 2026, about $25M stolen; 3 of them in December | The product behaves like insurance and is silent most of the time. It must be useful the moment a wallet is pasted |
| E2 | Do four chains give enough coverage? | Ethereum, BNB Chain, Base and Arbitrum touch 71 of 76 incidents, and all 13 from 2026 | Launch on these four. Optimism and Polygon were added on 30 December |
| E3 | Do victims revoke on their own? | In one PoolTogether drain transaction (15 December), USDC was taken from 55 addresses. **54 of them still had the approval 9 days later**; the other one is a contract. Those 54 now hold 0 USDC | Keep reminding until it is fixed. Separate "funds at risk now" from "future deposits at risk" |
| E4 | How fast does public news arrive? | For the 5 incidents with a transaction to compare: the first cited post came 2.8 h, 11 h, 20 h, 20 h and 9 days after the attack | Never promise to beat the first wave. Polling every hour is enough |
| E5 | How fast is the best public list? | From the first cited post to the Revoke.cash listing: **median 16.5 h** (18 incidents since 2025; 5 took over 24 h, 3 were listed before the cited post) | This is the baseline to beat, and also our safety net |
| E6 | Do posts contain the contract address? | Full text of 26 posts on 17 incidents: 14 posts contain an address, covering 11 of 17 incidents. **4 posts include an address in the wrong role**, such as the attacker's wallet | AI cannot be the source of truth. Read the thread and linked pages, then verify on chain |
| E7 | Who posts first? | Of 18 incidents: the project itself 8, security accounts 8, individuals 2 | A trusted-account list is not enough. A keyword query is needed too |
| E8 | Can the chain confirm a drain? | Take the wallets drained in a transaction and read their approval to the suspect contract: 54 of 55 match (PoolTogether) and 5 of 7 (Kreatorhood). The other transactions tried did not give enough proof | Very strong evidence when present, but not always present. Several confidence levels are needed |
| E9 | How long does one wallet check take? | **24,300 combinations on 4 chains, 14 calls, 3.3–4.1 s**, and it found the PoolTogether exposure | "Paste a wallet, see the answer" is feasible |
| E10 | How much fits in one SN19 call? | 2,000 checks in 1.5–2.4 s. 5,000 is rejected for exceeding 2 MB | Use batches of 2,000 |
| E11 | Does the same method work for NFTs? | Yes: it found one NFT owner still exposed to NiftyConnect. 6 of the 13 incidents in 2026 involve NFTs | The checking engine must support NFTs from the start |
| E12 | Can we detect drains from the chain alone? | 28 Ethereum transactions in 3.2 h had 15 or more senders paying one receiver. A simple filter separated one real drain from all 5 normal cases compared | Promising, but the sample is far too small. Run it silently only, never as an alert source |

**Claims we avoid**
- "Over 350 hacks in 2026" counts every type of hack. Only 13 incidents on the list above are the type this product handles.
- "Know within minutes" has no evidence behind it. The real value is reaching people who are **still exposed** days later.

**Limits of these numbers:** a cited post is not always the first post on X. Listing times come from GitHub history. E3 and E8 rest on a small number of transactions.

---

## 3. Product scope

**Primary user:** someone who uses or once used DeFi or NFTs on EVM chains and has an older wallet with forgotten approvals.

**Goals**
1. Paste a wallet and immediately see which known hacks it is still exposed to.
2. Receive a personal message when a new incident affects the wallet.
3. Be reminded, and be told when the wallet is clear.
4. Every alert carries evidence the user can check.

**Not in the MVP**
- Preventing hacks, revoking automatically, or recovering stolen funds.
- Checking funds deposited inside a protocol. This is worth doing but has not been tested.
- Solana and Tron (not supported by SN19), mobile apps, accounts, payments.

**What would make this a failure even if the code works**
- Saying "clear" when the check did not actually run.
- Sending a dangerous link, or training users in the "click and sign" habit that scams rely on.
- Sending so many messages that users mute the bot.

---

## 4. User experience

### 4.1 Paste a wallet (web, no login)
The result has an address of its own, `/check#0x…`. A browser never sends what stands after `#`, so the wallet is not in our access log.

```
┌───────────────────────────────────────────────────────────┐
│ Are you still exposed to a past hack?                     │
│ [ 0x… paste any wallet address              ] [ Check ]   │
│ Read-only. We never ask you to connect or sign.           │
├───────────────────────────────────────────────────────────┤
│ 0x12…ab   Ethereum ✓  Base ✓  BNB Chain ✓  Arbitrum ⚠     │
│                                                           │
│ 1 open exposure                                           │
│  PoolTogether Pods · hacked 15 Dec 2026 · Ethereum        │
│  Can take: all your USDC   (you hold 0 USDC now)          │
│  Any USDC you receive later is at risk.                   │
│  [ Revoke on Revoke.cash ]  [ See evidence ]              │
│                                                           │
│ ⚠ Arbitrum could not be checked. This is NOT an all-clear.│
│                                                           │
│ [ Get alerts for this wallet on Telegram ]                │
└───────────────────────────────────────────────────────────┘
```

### 4.2 Telegram
| When | Message |
|---|---|
| A new incident, and the wallet is exposed | Incident name, chain, tokens that can be taken, revoke button, evidence button |
| After 24 h and 72 h if still exposed | A reminder, at most two |
| The approval is gone | "✅ Clear", sent once |
| User commands | `/list`, `/check`, `/remove`, `/delete` (erases all stored data) |

People who are not affected receive nothing. Message text comes from **fixed templates in code**. No AI-written text is inserted.

### 4.3 Other public pages
- **`/hacks` and `/hacks/[slug]`:** all hacks, and for each one the wallet field, contracts, chains, what happened, transactions and posts, and since when a hack of ours is on the locked record.
- **`/alerts`:** when the bot writes, what a message looks like, what we store, and the name of our only bot.
- **`/status`:** whether each subnet is up, its latency, and the number of real calls. Anyone can see that the integrations are real.

---

## 5. Architecture

### 5.1 Approaches considered

| Approach | Strengths | Weaknesses | Decision |
|---|---|---|---|
| **A. Public reports plus on-chain verification** | Covers many incident types; explainable, with sources | Later than the attack itself (E4) | **Chosen** |
| B. On-chain detection only | Potentially the fastest | Sample too small (E12); hard to explain to users | Run silently after the MVP |
| C. Import the Revoke.cash list only | Simple and accurate | Median delay of 16.5 h (E5); does not use Desearch or Harnyx | **Safety net under A** |

Combining A and C gives the product a **floor**. Even if AI detection fails completely, users are still messaged about every incident on the public list.

### 5.2 Diagram

```
   X posts                      Revoke.cash list (MIT)
        │ hourly                        │ hourly
        ▼                               │
 ┌─────────────┐                        │
 │ 1 INGEST    │ Desearch SN22          │
 └──────┬──────┘                        │
        ▼                               │
 ┌─────────────┐                        │
 │ 2 FILTER    │ plain code             │
 └──────┬──────┘ at most 3 leads a day  │
        ▼                               │
 ┌─────────────┐                        │
 │ 3 RESEARCH  │ Harnyx SN67            │
 └──────┬──────┘ JSON with citations    │
        ▼                               │
 ┌─────────────┐                        │
 │ 4 VERIFY    │ blockmachine SN19      │
 └──────┬──────┘                        │
        ▼                               ▼
 ┌──────────────────────────────────────────┐    ┌──────────────┐
 │ 5 INCIDENTS  PROVEN · REPORTED · REVIEW  │───►│ Evidence     │
 └──────┬───────────────────────────────────┘    │ Hippius SN75 │
        │            REVIEW waits for operator   └──────────────┘
        ▼
 ┌─────────────┐      ┌───────────────────┐
 │ 6 EXPOSURE  │◄─────│ Web: paste wallet │
 │ SN19, 2k    │      └───────────────────┘
 └──────┬──────┘
        ▼
 ┌─────────────┐      ┌───────────────────┐
 │ 7 NOTIFY    │─────►│ Telegram          │
 └──────┬──────┘      └───────────────────┘
        ▼
   8 RECHECK every hour until the approval is 0

 State: PostgreSQL. One Next.js app. A scheduler calls its job endpoint every hour.
```

### 5.3 Role of each subnet

| Subnet | Job | If removed | On failure |
|---|---|---|---|
| **Desearch (22)** | Finds new X posts about approval hacks | No early signal | Fall back to the public list |
| **Harnyx (67)** | Researches one lead and proposes which contract, on which chain, according to which sources. It never confirms one | A lead stays a rumour with no address to check (E6) | Harnyx's own hosted copy takes over, then the lead goes to REVIEW |
| **blockmachine (19)** | Verifies the hack, checks wallets, confirms revocation | The product stops working | Public RPC fallback in batches of 500 (tested on all 6 chains) |
| **Hippius (75)** | Keeps a locked record of every hack we proved ourselves | With the database down, an approved hack can be missing from the site; and nobody can check when we published it | The database answers, and the hourly job writes what is missing |

**Why Harnyx instead of Chutes:** a chat model can only label the text it is given, and a cited post has a correct address in only 11 of 17 incidents. Harnyx searches for the missing address and returns the sources with it. It also has starter credits, and Chutes has no free tier that we could find.

### 5.4 Incident confidence levels

**As built:** every hack that we add ourselves waits for a person, also a proven one, and only a proven one can be approved. So the middle level is used only for the Revoke.cash list.

| Level | Condition | Action |
|---|---|---|
| **PROVEN** | In a drain transaction, at least 3 different source wallets had an approval to the suspect contract, read at the block just before the transaction or now | Message exposed wallets |
| **REPORTED** | The project's official account names the address, **or** at least 2 trusted X accounts name it independently, **or** it is on the Revoke.cash list | Message exposed wallets, labelled "reported, not yet proven on-chain" |
| **REVIEW** | Everything else, including an address that only Harnyx names | Message the operator only, with approve and reject buttons |

REPORTED is acceptable because the action we recommend is revoking one approval. A false alert costs the user a small gas fee. A missed alert can cost them their tokens.

**Why Harnyx cannot confirm:** on 25 December 2026 we gave it 16 past hacks and 9 traps, through SN67 miners. All 14 research tasks on real hacks that completed named at least one correct contract, but only 11 of the 16 hacks passed our source check, and one trap got through before we tightened the rules. It finds candidates well and ties them to sources poorly. So the on-chain check or a person confirms.

The threshold of 3 wallets is a starting proposal and will be tuned with the replay results (section 9).

**How we know an account is official:** we match it against the `twitter` field in DefiLlama's public protocol list. In our test, that list contained 10 of the 11 project accounts that had posted in the dataset. An account that is not on it counts as an ordinary source.

---

## 6. Key technical decisions

**D1. Check by incident instead of indexing wallet history.** SN19 allows 10,000 blocks per log query, and without a key only the most recent 10,000 blocks. Reading one wallet's full history on four chains would take about 78,000 calls. Asking the reverse question, "does this wallet still approve a contract known to be hacked?", takes 14.
- *Trade-off for tokens:* we only see tokens on the checklist. It holds 21 to 51 common tokens per chain, plus every token seen in the attack transactions of the hacks we added ourselves. Every clear result says this number, on the site, in the bot and in the terminal.
- *Trade-off for NFTs:* we must know which collections to ask about. An NFT approval leaves an `ApprovalForAll` event that names the approved contract, so we read Ethereum's history once and list the collections that were really approved to each hacked contract. On 25 December 2026 the scan found 130,205 different approvals. We keep up to 3,000 collections per hacked contract, which covers 93% of them. Of those, 86,537 are still open, from 55,004 wallets, and at least 2,938 wallets hold an NFT in such a collection now (5% of the balances could not be read). The first version covers Ethereum only. A keyword search of the dataset finds 7 NFT hacks: all are on Ethereum, and two are also on other chains. The interface says that NFT approvals on other chains are not checked.

**D2. Every result has three states: `exposed`, `clear`, `unknown`.** A failed call is `unknown`, never `clear`. This is the most important safety rule in the product.

**D3. Poll X ourselves every hour.** Desearch Monitors also run hourly, but they add a paid AI screening step and decide relevance for us. Hourly polling costs little speed, because public reports arrive hours after an attack (E4). It also keeps the running cost low. We use two queries: one for trusted accounts, and one by keyword to catch the affected project's own account (E7). X limits a query to 512 characters, dates included. A post becomes a lead when it has two of three signs: a call to revoke an approval, a contract address, a word for an attack. Desearch often refuses a search because it is at capacity (140 refusals over 145 answers in our test, free of charge), so each search is retried, and a refusal is never read as "no news".

**D4. The AI researches, and code decides.** Harnyx returns JSON with citations. An address is kept only if it appears word for word in a cited excerpt or in the original post, and only if Harnyx says the report is an approval hack. This filters; it does not confirm (section 5.4). Harnyx sees public posts only. It never sees user wallets, and it does not write messages.

**D5. Never ask for a wallet connection.** The revoke button opens `revoke.cash/address/{wallet}?chainId={id}&spenderSearch={contract}`. Their source code reads both parameters. Each message also prints the contract address, so users can open the site themselves and check.
- *Trade-off:* this sends users to a partly competing product. In return, we never become a template for phishing pages that ask for a signature.

**D5b. An ENS name is looked up on Ethereum only.** `POST /api/name` asks Subnet 19, then PublicNode. Some names answer with "ask this server instead" (EIP-3668). We refuse those, because the owner of a name could then make our server open any address on the web.

**D6. One Next.js app, one PostgreSQL database, one hourly job.** The web page, the Telegram webhook and the job endpoint are parts of the same app. A scheduler calls the job endpoint with a secret. Each run does a small amount of work, saves its state and exits. Research tasks are started in one run and collected in a later one, so no request waits for them.
- *Changed from the first version,* which used an always-on worker. Hourly polling makes that unnecessary, and serverless hosting has a free tier.
- *Free hosting:* Vercel Hobby for the app, Neon for PostgreSQL, and cron-job.org as the scheduler.
- *Scheduler, changed on 28 December 2026:* it was GitHub Actions, whose scheduled runs can start late or be dropped under load. cron-job.org is free, calls a normal endpoint up to once a minute, and sends an e-mail when a call fails. It waits 30 seconds for an answer. Vercel Schedules, which can run every 15 minutes on Hobby, is the alternative; it is in beta.
- *Built:* three jobs. `/api/watch` looks for new hacks, `/api/alerts` checks the watched wallets, and `/api/refresh` updates the hack list. On 25 December 2026 the list gained a hack, and until our next deploy on 28 December the site said "clear" for wallets still exposed to it. The site now reads the list while it runs. It keeps the old list when the source is down, holds an entry of an unexpected shape, or lost a hack we know.
- *Self-hosting:* the app needs Node.js, a PostgreSQL and something that calls three addresses every hour. See [running.md](running.md).

**D7. No USD values, and limited approvals are shown as limits.** Some approvals are effectively unlimited, and others are capped: one wallet in E3 had approved only 91.19 USDC. An approval of a quadrillion tokens or more reads "can take all your USDC", and so does 2^96 - 1, the most that tokens such as UNI can store. Anything smaller reads "can take up to 91.19 USDC". Without USD values, no price source is needed.

### Stack

| Part | Choice | Notes |
|---|---|---|
| App | Next.js 16.5, React 19.3, Tailwind CSS 4.3 | Wallet check, pages of hacks, `/alerts`, `/status`, Telegram webhook, job endpoints |
| Chain access | viem 2.58 | Multicall3 support included |
| Database | PostgreSQL, with `pg` and plain SQL | Eight tables do not need an ORM |
| Telegram, Harnyx, Desearch | `fetch` | Plain REST, a few calls each |
| Locked record | `aws4fetch` | Hippius is S3-compatible, and we need four kinds of request |
| Tests | Vitest 5.1, and PGlite | The SQL is tested on a real PostgreSQL inside the test process |

---

## 7. Data model

The tables are in [db/schema.sql](../db/schema.sql).

| Table | Holds | Key |
|---|---|---|
| `runs`, `alert_runs` | One row for each hour of a job: when it finished, and its error | The hour, so a repeated call never pays twice |
| `posts` | Posts that Desearch found | The post |
| `leads` | Posts about one project, and the answer of Harnyx | A number, which is also the idempotency key at Harnyx |
| `proposals` | The proof for a lead, and what the owner decided | The lead |
| `subscriptions` | Chat id and wallet, at most 5 wallets per chat and 100 in all | Chat and wallet |
| `alerts` | What we told a chat about one wallet and one hacked contract | Chat, wallet, chain and contract, which prevents duplicates |
| `chain_reads` | How many approvals each source answered. No wallets | Day and chain |

The hack list itself is not in the database. It comes from the public list, `data/own.json`, and the approved proposals.

A wallet pasted on the website is **not stored** unless the user subscribes to alerts.

---

## 8. Security and reliability

| Threat | Response |
|---|---|
| Fake hack news that lures people to a link | Links from posts are never forwarded. Messages only contain links built by our code, to Revoke.cash and our own pages |
| A trusted security account is hijacked | One trusted source alone is never enough to send an alert (section 5.4) |
| A project's official account is hijacked | It can trigger REPORTED alone. The worst case is an unnecessary revoke, because our links never come from the post |
| A post or web page contains instructions aimed at the AI | Harnyx has no access to our systems. Its output must match a schema, and addresses must appear in a cited source |
| Fake pages mislead the research | Two independent sources or an on-chain proof are still required (section 5.4) |
| Someone else calls the job endpoint | It requires a secret, and a lock stops two runs at once |
| A common contract is flagged by mistake | A list of sensitive contracts (Permit2, major routers) always goes to REVIEW |
| The server is tricked into fetching a URL | The server never opens URLs found in posts. Harnyx reads public pages for us |
| The link between a wallet and a person leaks | We store only the chat id and wallet. `/delete` erases both. We state that SN19 sees wallet addresses, and the other subnets do not |
| The wallet page is abused | Rate limit per IP address. No cache, because a user who has just revoked must see the new state |
| API keys leak | Keys stay on the server. `.env` is never committed; `.env.example` is provided |
| A process dies midway | Each step saves its state in PostgreSQL and can be run again |

**SN19 capacity:** one wallet check costs about 18 request units.

| Access | Limit | Wallet checks |
|---|---|---|
| No key | 60 units per minute per IP address | About 4 per minute |
| Free key | 10,000 units per month, 100 per minute | About 700 per month |
| $9 per month | 5 million units, 1,000 per minute | About 70 per minute |

We start on the free tiers. Keyless limits are counted per IP address, and serverless hosts share addresses, so production falls back to the public RPC when Subnet 19 refuses. On 30 December 2026, Subnet 19 answered every read of 6 checks in a row on the live site. The paid plan is the first thing to buy if usage grows. Keyless access also serves only the latest 10,000 blocks, although older transaction receipts were still returned in our tests.

---

## 9. Quality measurement: the replay benchmark

This tells us whether the product is any good.

**Three separate tests, because one test cannot answer every question**

1. **Finding (replay):** can Desearch find a report within the first days, searching by date? Queries are tuned on incidents **from 2024 and earlier**. Incidents from 2025–2026 are held back for one final run.
2. **Research accuracy:** does Harnyx name the right contract? On past incidents it can also read articles written later, so this score is an **upper limit**, not a forecast.
3. **Speed (live):** the pipeline runs silently from late December to 17 January. Every lead is timestamped and compared with the Revoke.cash list. This is the only honest measure of speed.

| Metric | Measured baseline | Target |
|---|---|---|
| Held-out incidents where Desearch finds a relevant post | None before the test | At least 13 of 18. **Met on 28 December 2026:** 17 of 18, searched once with frozen queries, each result read by hand |
| Found hacks that pass the lead filter, and other leads a day | None before the test | All or explained, and at most 3. **Met:** 16 of 17, and 1.2 a day |
| Known incidents where Harnyx names a correct contract that passes our source check | 11 of 17, by scanning the cited posts for addresses | At least 9 of 10. **Missed:** 8 of 10, then 3 of 6 on harder cases |
| Wrong addresses accepted by our rules | 4 of 26 posts contain one | 0 |
| Live delay compared with the public list | The list takes a median of 16.5 h after the first cited post | Reported for every live incident |
| Wallet check time | 3.3–4.1 s, from one computer | ≤ 5 s at p95. **Met on 30 December 2026:** 1.1 to 3.5 s on the live site, over 6 checks |

About one incident a month reaches the list, so the live test may see only one to three. We will report them individually and draw no statistics from them.

**Against centralised services:** compare RPC limits and the cost per researched incident. First results: keyless SN19 allows batches of 2,000 checks, and log queries within the most recent 10,000 blocks. Of the three public Ethereum RPCs tried for logs, one required a token for old data, and two capped queries at 100 and 50 blocks.

The targets are proposals. **If we miss one, we will report the real number.**

---

## 10. Monthly running cost

| Item | Per month | Basis |
|---|---:|---|
| Desearch | $2–4 | Hourly, 2 queries, 10–20 posts each |
| Harnyx | about $6 | Two tasks a day at $0.10 |
| blockmachine | $0, or $9 | Free tiers, see section 8 |
| Hippius | $0 | 2 GiB of private storage with a Google or GitHub sign-in |
| Hosting, database, scheduler, Telegram | $0 | Free tiers |

These figures come from price lists, not from measured spend. Starter credits cover the first weeks.

---

## 11. Roadmap

1. **Done:** the wallet check, on a web page and in the terminal, for tokens and for NFT collections on Ethereum. The hack list refreshes without a deploy. Harnyx is tested (section 5.4).
2. **Done:** Desearch is tested on past incidents (section 9). For 15 of the 17 hacks it found, the first post is older than the entry in the public list, by a median of 16.4 hours. This is hindsight, for a post and not a confirmed contract. The live run will measure the real speed.
3. **Done:** Telegram alerts and reminders, on the web page and in the bot.
4. **Done, and still measured until 17 January 2027:** early detection with an on-chain proof and a review by a person. Its first find was Velo Protocol, on 29 December 2026 ([running.md](running.md#hacks-we-add-ourselves)).
5. **Done:** Optimism and Polygon, the locked record on Hippius, the status page, and a drill in which each part was taken away ([running.md](running.md#when-a-part-is-down)).
6. **Next:** NFT approvals outside Ethereum, and reading many wallets at once, so the hourly run can grow beyond about 100.

**Not tested yet:** Permit2 approvals, many visitors at once while Subnet 19 is down, and whether users want this. We have not interviewed any.
