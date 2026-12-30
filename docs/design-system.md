# Ajar design system

The tokens live in `src/app/globals.css`, the button styles in `src/app/styles.ts`, the door in `src/app/door/`, and the other components next to the pages that use them. This page explains the rules behind them.

## Character

A public record with one door in it. A visitor should see real hacks, real amounts and dated sources before any claim we make about ourselves.

1. **Data first.** Every screen shows something true about a hack, a chain or a wallet. No slogans, testimonials or numbers we did not measure.
2. **Red means one thing.** The hot colour appears only when a hacked contract can take something from the wallet now. An approval that is open while the wallet holds none of the token is `ink`: it still has to go, but nothing is lost today. It is never decoration, and never used for "new" or "popular". The light behind the door follows the same rule: red, or warm white when nothing can be taken today.
3. **Unknown is loud.** A chain that could not be read gets a dashed border and its own tint. It must never look like good news, and while one is missing no door shuts.
4. **Motion tells the story or reports work.** The door shows what an old approval is. Everything else moves because the system is reading or has just answered. A result never waits for it.
5. **A shut door is not "safe".** One door is one hack on one chain, never the whole wallet. No locks, no shields, no check marks.

## Name and mark

**Ajar** is a door left slightly open, which is what an old approval is. Write it with a capital A in text, never in all capitals.

The mark is that door: an `ink` frame with a solid door standing open. The gap stays empty. It never uses the hot colour. Keep it at least 20px wide, so the gap stays visible. The browser icon is the same door in white on `brand`.

## The door

The door is our signature. It is in two places, and nowhere else.

| Moment | What happens |
|---|---|
| Home | The door of a real hack stands ajar. It can be pushed shut, and opens again: an old approval does not close by itself |
| A revoke is confirmed | A wall comes in behind the headline. The door stands open for a second, red if something could be taken and warm if not. Then it shuts, and its light goes out |

- **One loud moment.** It is good news, and rare. A result with open approvals is plain, because bad news needs facts and a button. We looked at how other products carry one idea before we decided this.
- **It shuts only when it is true.** Nothing of that hack may be left open, and every chain must have answered. If only a part is gone, the headline says so and no door shuts.
- **Never scenery.** No houses, no doors as icons for other things, no controls that look like parts of a door.
- **Day and night** follow the theme. By day the room behind the front door is dark. By night its light falls into ours.
- **It never carries the message alone.** Everything it shows is also in words, and the words never wait. On the home page a picture of the door and its words are there from the start, and stay when there is no WebGL. After a revoke there is only the headline then.
- **It costs 150 kB**, loaded after the text: on the home page, after a press on Revoke, and with the example. No other page loads it. It stops drawing after 8 seconds without a visitor's hand, and draws fewer pixels on a slow machine.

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

These are all the text styles there are. Each is a token in `globals.css` with its line height, letter spacing and, where it says one, its weight. Sizes are shown in pixels at the browser's normal setting, and written in `rem`.

| Style | Size / line | Weight | Letter spacing | Font | Use |
|---|---|---|---|---|---|
| `text-display` | 36–56 / 1.06 | 500 | -0.045em | Sans | Home heading, once |
| `text-title` | 28–36 / 1.14 | 500 | -0.03em | Sans | Page heading, verdict |
| `text-figure` | 22–26 / 1.35 | 500 | -0.025em | Sans | The key figures of a page |
| `text-heading` | 22 / 1.3 | 500 | -0.025em | Sans | Sections, and the name of a panel |
| `text-wordmark` | 20 / 1.4 | 600 | -0.025em | Sans | "Ajar" in the header, nothing else |
| `text-amount` | 18 / 1.4 | 500 | -0.01em | Sans | The value a panel is about: what can be taken, a figure of a service |
| `text-field` | 16 / 1.5 | 400 | 0 | Both | Fields on touch screens. Below 16px, Safari on iPhones zooms in |
| `text-body` | 15 / 1.625 | 400 | 0 | Sans | Text, and fields with a mouse |
| `text-sm` | 14 / 1.43 | 400 | 0 | Sans | Notes. Together with `quiet`, because one pixel alone is not a difference |
| `text-code` | 13 / 1.625 | 400 | 0 | Mono | Addresses, counts and amounts in lists, commands |
| `text-button` | 13 / 1.5 | 400 | 0.02em | Mono, capitals | Buttons |
| `text-label` | 12 / 1.5 | 400 | 0.02em | Mono | Table headers and names of figures, in capitals. Counts inside a small card, without |

- **Weight.** 400 is for reading. 500 is for headings, and for the one thing in a row or a field that a visitor looks for: the name of a hack or a chain, a label, a text link that stands alone. 600 is the wordmark. There is no bold.
- **Never two signals at once for the same step.** Size makes the level, 500 marks a name inside a level, `quiet` marks what can be skipped.
- **Follows the browser.** A visitor can set a larger font size, and every style grows with it by the same amount. A size in pixels would stay small while the notes around it grow.
- **Measure.** A paragraph is at most `58ch`, which is about 75 characters in this font. That is set once, for every `p`. A paragraph that is a band or a box says `max-w-none`.
- **Line breaks.** Headings are balanced and paragraphs avoid a last word alone. Both are set once too.
- **Locked.** Tailwind's own sizes, weights, line heights and letter spacings are switched off, as with colour, and `test/type.test.ts` refuses a size typed by hand. A new style needs a row here first.

## Buttons

`text-button`, 4px corners, 1px border, colour change in 150 ms.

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
- On `/` and after a revoke, the text stands on the wall. From 1024px it takes the left side, at most 620px wide. Below that the order is headline, door, details.
- A result: the field and the verdict, then the hacks on the left and the six chain cards on the right, then alerts and the matrix. On phones it is one column: verdict, hacks, chain cards, alerts, matrix.
- The menu has the three things a visitor comes for. The page they are on is `ink`, the others are `quiet`.

## Addresses

Every state a visitor can be in has an address, so Back, reload and a copied link work.

| Address | Question it answers |
|---|---|
| `/` | Am I exposed? |
| `/check#0x…`, `/check#example` | What is open in this wallet, and how do I close it? |
| `/hacks`, `/hacks/[slug]` | What happened, and does it concern me? |
| `/alerts` | How do I hear about the next one, and is this bot real? |
| `/status` | Do the subnets work? |

The wallet stands after `#`, because a browser never sends that part to a server. Never put a wallet into a path or a query. `/incidents/…` was the address of a hack until December 2026, and redirects for good.

## Components

| Component | File | States |
|---|---|---|
| Wallet field | `wallet-form.tsx` | Empty, filled, focus, looking up a name, invalid (red border, and the field gets the focus), checking again. Takes an address or an ENS name. 16px on touch screens, because Safari on iPhones zooms in below that. A press on Check before the script has loaded is kept. The field has no name, so the wallet cannot get into the URL |
| Chain card | `checker.tsx` | Reading, nothing found, could not check, open approvals |
| Hack panel | `checker.tsx` | One per hack, with one row and one Revoke button per approval. After a visit to Revoke.cash: reading again, still open, could not read |
| Door, closing door | `door/door.tsx` | Loading and no WebGL: a picture and the words. Ready: the door can be pushed. The place of the door is in `door/frame.ts` and in `globals.css`; change both together |
| Share image | `opengraph-image.jpg` | One for every page: the headline and the door at night |
| Menu | `nav.tsx` | With Alerts only when a bot is set |
| Telegram alerts | `checker.tsx` | Under a finished check, only when a bot is set. Names our only bot |
| Example | `checker.tsx`, `example.ts` | The whole way, with real hacks, made-up balances, and a label that says so from the start. Its Revoke opens nothing, and it shows no number of reads. Never a real exposed wallet |
| Hack matrix | `matrix.tsx` | One column per hack, one row per chain, under a result: reading, done, unknown, open |
| Hack list | `hack-list.tsx` | Table on wide screens, stacked rows on phones |
| Hack search | `hack-search.tsx` | All, some, none. Narrows the list by name and chain. An empty answer never says that a project was not hacked |
| Whose result it is | `checker.tsx` | The whole address under the verdict, with Copy. The field above can be changed and cuts it on phones |
| Service panel | `status/page.tsx` | Working, or a dashed border with the reason. Never red: red is for exposure |
| Theme toggle | `theme-toggle.tsx` | Follows the system until used |

## Motion

| What | How | Why |
|---|---|---|
| Hover | Colour, 150 ms | Shows what can be pressed |
| Arrow | 3px, 180 ms | Points at the next step |
| Door | Swings on its hinge, passes its goal a little, and bumps on the frame | It has weight |
| Closing door | The wall opens in 500 ms, the door is seen open for 1 s, then it shuts | The one reward we give |
| Reading | A wave over the matrix and a sliding bar in each chain card, until that chain answers | The bar has no percentage, because we do not know one |
| Answer | Each row settles from left to right, 300 ms per mark | Shows which chain just finished |
| Result | Fades in and rises 10px, 300 ms | Draws the eye once |

With "reduce motion" on, all of it is off. The door is still there, and changes at once.

## Words

- Say what was found, never "safe". Clear reads "No exposure found", and says at once how many tokens on each chain we ask about and which chains we do not read. The number comes from the data, never from a text.
- Every Revoke button comes with the warning about fake copies of Revoke.cash.
- After a revoke, name the hack that "can no longer take your USDC" only when nothing of it is left open and every chain answered.
- Name the source that answered. If PublicNode answered part of a check, the page says how much.
- Dates are written `24 Dec 2026`. Amounts are `$165k` or `$3.2M`, and are the list's estimates.
