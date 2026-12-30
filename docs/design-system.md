# Ajar design system

The tokens live in `src/app/globals.css`, the button styles in `src/app/styles.ts`, the door in `src/app/door/`, and the other components next to the pages that use them. This page explains the rules behind them.

## Character

A public record with one door in it. A visitor should see real hacks, real amounts and dated sources before any claim we make about ourselves.

1. **Data first.** Every screen shows something true about a hack, a chain or a wallet. No slogans, testimonials or numbers we did not measure.
2. **Red means one thing.** The hot colour appears only when a hacked contract can take something from the wallet now. An approval that is open while the wallet holds none of the token is `ink`: it still has to go, but nothing is lost today. It is never decoration, and never used for "new" or "popular". The light behind the door follows the same rule: red, or warm white when nothing can be taken today.
3. **Unknown is loud.** A chain that could not be read gets a dashed border and its own tint, and its row on the wall goes dark. It must never look like good news, and never like a row of shut doors.
4. **Motion tells the story or reports work.** The door shows what an old approval is. Everything else moves because the system is reading or has just answered. A result never waits for it.
5. **A shut door is not "safe".** One door is one hack on one chain, never the whole wallet. No locks, no shields, no check marks.

## Name and mark

**Ajar** is a door left slightly open, which is what an old approval is. Write it with a capital A in text, never in all capitals.

The mark is that door: an `ink` frame with a solid door standing open. The gap stays empty. It never uses the hot colour. Keep it at least 20px wide, so the gap stays visible. The browser icon is the same door in white on `brand`.

## The door

On `/` the page is a wall, and there is a door in it. It is our signature.

| Moment | What happens |
|---|---|
| Home | The door of a real hack stands ajar. It can be pushed shut, and opens again: an old approval does not close by itself |
| Check | The camera moves back. The wall is the hack matrix: one column per hack, oldest on the left, one row per chain, drawn from the real list. A torch tries the doors while we read |
| Result | It goes to the first door that is open, and to a red one before a warm one. Without one it stays at the wall |
| After a revoke | We read the chain again. When the approval is gone, the door shuts and its light goes out |

- **Day and night** follow the theme. By day the room behind the door is dark. By night its light falls into ours.
- **One place only.** The door belongs to the home page and its result. Other pages stay plain.
- **It never carries the message alone.** Everything it shows is also in words next to it. Without WebGL there is a picture, and the words stay the same.
- **It costs 152 kB**, loaded after the text. It stops drawing after 8 seconds without a visitor's hand, and draws fewer pixels on a slow machine.

## Colour

Both themes use the same names. The page follows the visitor's system setting until they choose with the toggle.

| Token | Light | Dark | Use |
|---|---|---|---|
| `ground` | `#ffffff` | `#0e1413` | Page |
| `surface` | `#f5f7f7` | `#151c1b` | Cards, table headers, hover |
| `ink` | `#14201f` | `#e6ecea` | Main text |
| `soft` | `#3a4745` | `#cdd6d3` | Longer text |
| `quiet` | `#51605e` | `#9aa9a6` | Labels, notes |
| `line` | `#dde3e2` | `#27312f` | Dividers |
| `edge` | `#84928f` | `#647572` | Borders of fields and buttons |
| `brand` | `#0f5c5a` | `#7cc4be` | Main button, links, focus |
| `hot` | `#c8321b` | `#ff7d60` | Can be taken now, and form errors |
| `hot-tint` | `#fbede9` | `#291814` | Header of a hack that can take something now |
| `warn-tint` | `#faf0cf` | `#2b2512` | Could not check |
| `cell-off`, `cell-on`, `cell-done`, `bar` | | | Hack matrix and progress bars |

Text reaches at least 4.5:1 on every background it is used on. Tailwind's default colours are switched off, so a colour outside this table has no effect.

## Type

**Schibsted Grotesk** for reading, **Geist Mono** for anything a machine produced or a person will press. Both are open source and served from our own domain.

| Style | Size / line | Weight | Letter spacing | Use |
|---|---|---|---|---|
| `text-display` | 36–56 / 1.06 | 500 | -0.045em | Home heading |
| `text-title` | 28–36 / 1.14 | 500 | -0.03em | Page heading, verdict |
| `text-heading` | 22 / 1.3 | 500 | -0.025em | Sections |
| body | 15 / 1.625 | 400 | 0 | Text |
| small | 14 | 400 | 0 | Notes |
| `label` | 12, mono, capitals | 400 | 0.02em | Table headers, figure names |
| `mono` | 13 | 400 | 0 | Addresses, counts, amounts |

Hierarchy comes from size, not weight. Nothing is heavier than 600, and only the wordmark uses that.

## Buttons

Geist Mono 13px, capitals, 4px corners, 1px border, colour change in 150 ms.

| Style | Look | Use |
|---|---|---|
| `primary` | Solid brand | One per screen: check a wallet |
| `secondary` | Outline | Next best step, retry |
| `dense` | Outline, 36px on wide screens | Header, and Revoke when there is nothing to take now |
| `danger` | Solid hot, 36px on wide screens | Revoke when something can be taken now, and nothing else |

- 44px high. The two dense styles drop to 36px from 768px up.
- Labels are one to three words. Capitals are for buttons and labels only, never for sentences.
- An arrow means "go on" and slides 3px on hover. A diagonal arrow means the button leaves our site.
- A text link is sentence case, brand coloured and underlined.

## Layout

- Content is at most 1280px wide, with 20px at the sides on phones and 24px above that.
- Lines, not shadows, separate things. Corners: 4px for buttons and logos, 6px for the wallet field, 8px for cards.
- Below 1024px, tables become stacked rows with every value still visible. Nothing scrolls sideways.
- On `/` the text stands on the wall. From 1024px it takes the left side, at most 620px wide, and the door stays in view while it scrolls. Below that the order is headline, door, details.
- The verdict comes first, then the hacks, then the chain cards.

## Components

| Component | File | States |
|---|---|---|
| Wallet field | `checker.tsx` | Empty, filled, invalid, checking again |
| Chain card | `checker.tsx` | Reading, nothing found, could not check, open approvals |
| Hack panel | `checker.tsx` | One per hack, with one row and one Revoke button per approval. After a visit to Revoke.cash: reading again, still open, could not read |
| Door | `door/door.tsx` | Loading, ready, no WebGL |
| Telegram alerts | `checker.tsx` | Under a finished check, only when a bot is set. Names our only bot |
| Example | `checker.tsx`, `example.ts` | The whole way, with real hacks, made-up balances, and a label that says so from the start. Its Revoke opens nothing. Never a real exposed wallet |
| Hack matrix | `matrix.tsx` | The plan of the wall, under a result: reading, done, unknown, open |
| Hack list | `hack-list.tsx` | Table on wide screens, stacked rows on phones |
| Service panel | `status/page.tsx` | Working, or a dashed border with the reason. Never red: red is for exposure |
| Theme toggle | `theme-toggle.tsx` | Follows the system until used |

## Motion

| What | How | Why |
|---|---|---|
| Hover | Colour, 150 ms | Shows what can be pressed |
| Arrow | 3px, 180 ms | Points at the next step |
| Door | Swings on its hinge, passes its goal a little, and bumps on the frame | It has weight |
| Camera | 1.15 s from the wall to a door | Shows that the door is one of many |
| Reading | A torch over the wall, a wave over the matrix and a sliding bar in each chain card, until that chain answers | The bar has no percentage, because we do not know one |
| Answer | Each row settles from left to right, 300 ms per mark | Shows which chain just finished |
| Result | Fades in and rises 10px, 300 ms | Draws the eye once |

With "reduce motion" on, all of it is off. The door is still there, and changes at once.

## Words

- Say what was found, never "safe". Clear reads "No exposure found", and names chains we do not read.
- Every Revoke button comes with the warning about fake copies of Revoke.cash.
- After a revoke, name the hack that "can no longer take your USDC" only when nothing of it is left open and every chain answered.
- Name the source that answered. If PublicNode answered part of a check, the page says how much.
- Dates are written `24 Dec 2026`. Amounts are `$165k` or `$3.2M`, and are the list's estimates.
