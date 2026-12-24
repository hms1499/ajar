# StillExposed: product and technical design

- **Status:** design approved on 24 December 2026. A proof of concept of the wallet check exists; everything else is planned.
- **"StillExposed" is a working name.**
- **"P1"** marks work that comes after the first complete version.

---

## 1. Summary

DeFi users give smart contracts permission (an *approval*) to move their tokens. These approvals do not expire. If the contract is hacked later, an attacker can use the old approval to take the tokens.

StillExposed watches for this kind of hack, checks each wallet on chain, and messages only the people who are still exposed. It then reminds them until the approval is revoked.

> **Promise to users:** *When a contract you once approved gets hacked, we tell you if your wallet is still exposed. Free, no wallet connection.*

The promise deliberately does **not** say "within minutes". The measurements in section 2 show that this would be an overclaim.

---

## 2. What we measured, and how it changed the design

Everything below was measured on 24 December 2026 with public data and no API keys. The reference dataset is Revoke.cash's [approval-exploit-list](https://github.com/RevokeCash/approval-exploit-list) (MIT licence, 76 incidents since 2020).

| # | Question | Result | Design consequence |
|---|---|---|---|
| E1 | How often does this happen? | 13 incidents in 2026, about $25M stolen; 3 of them in December | The product behaves like insurance and is silent most of the time. It must be useful the moment a wallet is pasted |
| E2 | Do four chains give enough coverage? | Ethereum, BNB Chain, Base and Arbitrum touch 71 of 76 incidents, and all 13 from 2026 | Launch on these four |
| E3 | Do victims revoke on their own? | In one PoolTogether drain transaction (15 December), USDC was taken from 55 addresses. **54 of them still had the approval 9 days later**; the other one is a contract. Those 54 now hold 0 USDC | Keep reminding until it is fixed. Separate "funds at risk now" from "future deposits at risk" |
| E4 | How fast does public news arrive? | For the 5 incidents with a transaction to compare: the first cited post came 2.8 h, 11 h, 20 h, 20 h and 9 days after the attack | Never promise to beat the first wave. Polling every 5 minutes is enough |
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
| A new incident, and the wallet is exposed | Incident name, chain, tokens that can be taken, confidence level, revoke button, evidence button |
| After 24 h and 72 h if still exposed | A reminder, at most two |
| The approval is gone | "✅ Clear", sent once |
| User commands | `/list`, `/check`, `/remove`, `/delete` (erases all stored data) |

People who are not affected receive nothing. Message text comes from **fixed templates in code**. No AI-written text is inserted.

### 4.3 Two other public pages
- **Incident page:** contracts, chains, confidence level, timeline, original posts, transactions.
- **`/status` page:** whether each subnet is up, its latency, and the number of real calls. Anyone can see that the integrations are real.

---

## 5. Architecture

### 5.1 Approaches considered

| Approach | Strengths | Weaknesses | Decision |
|---|---|---|---|
| **A. Public reports plus on-chain verification** | Covers many incident types; explainable, with sources | Later than the attack itself (E4) | **Chosen** |
| B. On-chain detection only | Potentially the fastest | Sample too small (E12); hard to explain to users | Run silently after the MVP |
| C. Import the Revoke.cash list only | Simple and accurate | Median delay of 16.5 h (E5); does not use Desearch or Chutes | **Safety net under A** |

Combining A and C gives the product a **floor**. Even if AI detection fails completely, users are still messaged about every incident on the public list.

### 5.2 Diagram

```
   X posts, web                 Revoke.cash list (MIT)
        │                               │
        ▼                               │ hourly
 ┌─────────────┐                        │
 │ 1 INGEST    │ Desearch SN22, 5 min   │
 └──────┬──────┘                        │
        ▼                               │
 ┌─────────────┐                        │
 │ 2 TRIAGE    │ Chutes SN64            │
 └──────┬──────┘ schema-checked JSON    │
        ▼                               │
 ┌─────────────┐                        │
 │ 3 VERIFY    │ blockmachine SN19      │
 └──────┬──────┘                        │
        ▼                               ▼
 ┌──────────────────────────────────────────┐
 │ 4 INCIDENTS  PROVEN · REPORTED · REVIEW  │──► operator approval (REVIEW)
 └──────┬───────────────────────────────────┘
        ▼
 ┌─────────────┐      ┌───────────────────┐
 │ 5 EXPOSURE  │◄─────│ Web: paste wallet │
 │ SN19, 2k    │      └───────────────────┘
 └──────┬──────┘
        ▼
 ┌─────────────┐      ┌───────────────────┐
 │ 6 NOTIFY    │─────►│ Telegram          │
 └──────┬──────┘      └───────────────────┘
        ▼
   7 RECHECK every 6 h until the approval is 0

 State: PostgreSQL. Processes: web (Next.js) + worker (Node).
```

### 5.3 Role of each subnet

| Subnet | Job | If removed | On failure |
|---|---|---|---|
| **Desearch (22)** | Finds X posts, reads threads and linked pages | No early detection | Fall back to the public list |
| **Chutes (64)** | Drops irrelevant posts; identifies the protocol, chain and role of each address | Cannot tell the hacked contract from the attacker's wallet (E6) | Posts wait in the queue and are retried |
| **blockmachine (19)** | Verifies the hack, checks wallets, confirms revocation | The product stops working | Public RPC fallback in batches of 200 (tested on all 4 chains) |
| **Hippius (75)**, P1 | Stores evidence snapshots and hashes, because posts can be deleted | No historical proof | Keep in PostgreSQL and upload later |

### 5.4 Incident confidence levels

| Level | Condition | Action |
|---|---|---|
| **PROVEN** | In a drain transaction, at least 3 different source wallets had an approval to the suspect contract, read at the block just before the transaction or now | Message exposed wallets |
| **REPORTED** | The project's official account names the address, **or** at least 2 independent trusted sources name it, **or** it is on the Revoke.cash list | Message exposed wallets, labelled "reported, not yet proven on-chain" |
| **REVIEW** | Everything else | Message the operator only, with approve and reject buttons |

REPORTED is acceptable because the action we recommend is revoking one approval. A false alert costs the user a small gas fee. A missed alert can cost them their tokens.

The threshold of 3 wallets is a starting proposal and will be tuned with the replay results (section 9).

**How we know an account is official:** we match it against the `twitter` field in DefiLlama's public protocol list. In our test, that list contained 10 of the 11 project accounts that had posted in the dataset. An account that is not on it counts as an ordinary source.

---

## 6. Key technical decisions

**D1. Check by incident instead of indexing wallet history.** SN19 allows 10,000 blocks per log query. Reading one wallet's full history on four chains would take about 78,000 calls. Asking the reverse question, "does this wallet still approve a contract known to be hacked?", takes 14.
- *Trade-off for tokens:* we only see tokens on the checklist. It holds about 50 common tokens per chain, plus every token seen in the attack transactions.
- *Trade-off for NFTs:* we must know which collections to ask about. We take them from attack transactions, but only 4 of the 10 NFT-related incidents in the dataset link to one. The rest use a list of popular collections, and the interface says "NFT approvals only partly checked" instead of "clear".

**D2. Every result has three states: `exposed`, `clear`, `unknown`.** A failed call is `unknown`, never `clear`. This is the most important safety rule in the product.

**D3. Poll X ourselves every 5 minutes.** Desearch Monitors run once an hour at most. We use two queries: one for trusted accounts, and one by keyword to catch the affected project's own account (E7). X limits a query to 512 characters.

**D4. AI labels facts; it does not create them.** Every address the model returns must appear word for word in the source, or it is dropped. The model has no tools, never sees user wallets, and does not write messages.

**D5. Never ask for a wallet connection.** The revoke button opens `revoke.cash/address/{wallet}?chainId={id}&spenderSearch={contract}`. Their source code reads both parameters. Each message also prints the contract address, so users can open the site themselves and check.
- *Trade-off:* this sends users to a partly competing product. In return, we never become a template for phishing pages that ask for a signature.

**D6. One TypeScript package, two processes, one PostgreSQL database.** The queue is a PostgreSQL table read with `FOR UPDATE SKIP LOCKED`. Telegram uses long polling, so no public webhook is needed. Anyone can run everything with `docker compose up`.
- *Not serverless,* because the product needs loops that run all the time.
- *No Redis or queue library,* because the load is small.

**D7. No USD values, and limited approvals are shown as limits.** Some approvals are effectively unlimited, and others are capped: one wallet in E3 had approved only 91.19 USDC. An approval of a quadrillion tokens or more reads "can take all your USDC". Anything smaller reads "can take up to 91.19 USDC". Without USD values, no price source is needed.

### Stack

| Part | Choice | Notes (npm versions on 24 December 2026) |
|---|---|---|
| Web | Next.js 16.5 | Wallet page, incident pages, `/status` |
| Chain access | viem 2.58 | Multicall3 support included |
| Database | PostgreSQL + Drizzle 0.45 | |
| Telegram | grammY 1.48 | |
| Validation | Zod 4.6 | Shared by the API and the AI output |
| Chutes client | `fetch` | OpenAI-compatible API, no SDK needed |
| Tests | Vitest 5.1 | Needs Node 22.12 or newer |

---

## 7. Data model

| Table | Main columns | Key constraint |
|---|---|---|
| `posts` | post id, author, text, time, matching query | `UNIQUE(post_id)` |
| `incidents` | slug, name, confidence level, state, attack / detection / activation times | `UNIQUE(slug)` |
| `incident_contracts` | incident, chain, address, `fixed` | `UNIQUE(chain, address)`, which merges duplicate incidents |
| `incident_assets` | incident, chain, token, kind (`erc20`, `nft`) | |
| `evidence` | incident, kind, URL, transaction, hash | |
| `subscriptions` | chat id, wallet | `UNIQUE(chat_id, wallet)`, at most 5 wallets per chat |
| `exposures` | wallet, contract, token, state, block, last check | `UNIQUE(wallet, chain, contract, token)` |
| `notifications` | subscription, incident, kind, delivery state | `UNIQUE(subscription, incident, kind)`, which prevents duplicates |
| `subnet_calls` | subnet, operation, latency, outcome, cost | Feeds `/status` and the comparison table |

A wallet pasted on the website is **not stored** unless the user subscribes to alerts.

---

## 8. Security and reliability

| Threat | Response |
|---|---|
| Fake hack news that lures people to a link | Links from posts are never forwarded. Messages only contain links built by our code, to Revoke.cash and our own pages |
| A trusted security account is hijacked | One trusted source alone is never enough to send an alert (section 5.4) |
| A project's official account is hijacked | It can trigger REPORTED alone. The worst case is an unnecessary revoke, because our links never come from the post |
| A post contains instructions aimed at the AI | The model has no tools, its output must match a schema, and addresses must appear in the source |
| A common contract is flagged by mistake | A list of sensitive contracts (Permit2, major routers) always goes to REVIEW |
| The server is tricked into fetching a URL | The server never opens URLs found in posts. Desearch reads them |
| The link between a wallet and a person leaks | We store only the chat id and wallet. `/delete` erases both. We state that SN19 sees wallet addresses, and Desearch and Chutes do not |
| The wallet page is abused | Rate limit per IP and a short cache |
| API keys leak | Keys stay on the server. `.env` is never committed; `.env.example` is provided |
| A process dies midway | Each step saves its state in PostgreSQL and can be run again |

**SN19 capacity:** one wallet check costs 14 request units. Keyless access (60 units/min) supports about 4 checks per minute, which is enough for development. The $9/month plan (1,000 units/min) supports about 71 and is **required before any public demo**. Keyless access also serves only the latest 10,000 blocks, although older transaction receipts were still returned in our tests.

---

## 9. Quality measurement: the replay benchmark

This tells us whether the product is any good.

**Data:** incidents from the Revoke.cash list. The trusted-account list and prompts may only be tuned on incidents **from 2024 and earlier**. Incidents from 2025–2026 are held back for the final test, so that we do not grade ourselves on answers we have already seen.

| Metric | Measured baseline | Target |
|---|---|---|
| Incidents found with the right address | 11 of 17, by scanning only the cited posts for addresses | ≥ 70% |
| Wrong addresses sent to users | 4 of 26 posts contain a wrong-role address | 0 |
| Delay from the first post we see to an alert being ready | Median 16.5 h (public list) | Median ≤ 1 h |
| False alerts on 30 random days with no incident | None yet | 0 messages sent |
| Wallet check time | 3.3–4.1 s | ≤ 5 s at p95 |

**Against centralised services:** run the same dataset through a centralised LLM and compare RPC limits. First results: keyless SN19 allows 10,000-block log queries and batches of 2,000 checks. Of the three public Ethereum RPCs tried for logs, one required a token for old data, and two capped queries at 100 and 50 blocks.

The targets are proposals. **If we miss one, we will report the real number.**

---

## 10. Monthly running cost

| Item | Estimate | Basis |
|---|---:|---|
| Desearch | $26–52 | 2 queries every 5 minutes, 10–20 posts each, $0.15 per 1,000 posts |
| Chutes | under $5 | Assumes about 100 posts a day on a low-cost model |
| blockmachine | $9 | Standard plan, 5 million request units |
| Hippius (P1) | $1–5 once | Minimum top-up |
| Server | not priced yet | |

Desearch gives $5 of credit when a card is attached. These figures come from price lists, not from measured spend.

---

## 11. Roadmap

1. **Now:** check a wallet from the command line against the public incident list.
2. **Next:** test Desearch and Chutes on past incidents, before building on them.
3. **Then:** the wallet page, Telegram alerts and reminders, running on the public list.
4. **After that:** early detection, with the replay benchmark deciding whether it is good enough to use.

**Not tested yet:** Desearch, Chutes, paid SN19 access, Hippius, Permit2 approvals, the Telegram flow, and whether users want this.
