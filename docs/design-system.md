# Ajar design system

The tokens live in `src/app/globals.css`, the looks of buttons, links and fields in `src/app/styles.ts`, the shared components in `src/app/ui.tsx`, the door in `src/app/door/`, and what only one page needs next to that page. This page explains the rules behind them.

Building something new: take it from `ui.tsx` and `styles.ts` first. If it is not there, use the steps and styles on this page. `test/type.test.ts`, `test/space.test.ts` and `test/motion.test.ts` refuse anything else.

How the buttons, the fields, the header and the motion work was learned from [metadao.fi](https://metadao.fi) on 31 December 2026. The colours, the fonts, the door and the words are our own.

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
| Home | The door of a real hack stands ajar. It can be pushed shut, and opens again: an old approval does not close by itself. Who scrolls opens it and goes through it, the way the thief went, to what that led to |
| A revoke is confirmed | A wall comes in behind the headline. The door stands open for a second, red if something could be taken and warm if not. Then it shuts, and its light goes out |

- **One loud moment.** It is good news, and rare. A result with open approvals is plain, because bad news needs facts and a button. We looked at how other products carry one idea before we decided this.
- **It shuts only when it is true.** Nothing of that hack may be left open, and every chain must have answered. If only a part is gone, the headline says so and no door shuts.
- **The page is what is inside.** Behind the front door there is no drawn room. Its light fades, and the first words stand there and grow to their real size. Who did not walk in does not see them, because they would not be true.
- **Nobody has to walk.** The check is on the first screen and works at once. With "reduce motion", without scripts, on paper and in a window lower than 34rem, the first section stands under the wall. The question is `WALK` in `door/frame.ts`, and `globals.css` asks the same.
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
| `fill` | `#ecf0ef` | `#1d2625` | Fields without a border, the track of a choice, and what we are waiting for |
| `brand` | `#0f5c5a` | `#7cc4be` | Main button, links, focus |
| `ours`, `on-ours` | `#0f5c5a`, `#ffffff` | `#17413f`, `#e6ecea` | Ajar itself, and the panel about alerts: the colour of the door by day and by night |
| `hot` | `#c8321b` | `#ff7d60` | Can be taken now, and form errors |
| `hot-tint` | `#fbede9` | `#291814` | A panel about something that can be taken now |
| `warn-tint` | `#faf0cf` | `#2b2512` | Could not check |
| `cell-off`, `cell-on`, `cell-done`, `bar` | | | Hack matrix and progress bars |

Text reaches at least 4.5:1 on every background it is used on. Tailwind's default colours are switched off, so a colour outside this table has no effect.

## Type

**Instrument Sans** for everything a person reads. **Geist Mono** only for what is compared letter by letter or typed: addresses and commands. Both are open source and served from our own domain.

How the text is set was learned from [near.org](https://www.near.org/blog/near-hackathon-build-beyond-boundaries) on 31 December 2026: few sizes with large steps between them, no capitals, no letter spacing. Their font, FK Grotesk, is sold under a licence. Instrument Sans is the open one that comes closest.

These are all the text styles there are. Each is a token in `globals.css` with its line height. Sizes are shown in pixels at the browser's normal setting, and written in `rem`.

| Style | Size / line | Use |
|---|---|---|
| `text-display` | 32–52 / 1.09, weight 500 | Home: the heading, and what we found, under the door |
| `text-title` | 28–40 / 1.2, weight 500 | Page heading, verdict, the parts of the home page |
| `text-heading` | 24 / 1.25, weight 500 | Sections, the name of a panel, the key figures of a page |
| `text-amount` | 20 / 1.25, weight 500 | The value a panel is about, the name of a small panel |
| `text-wordmark` | 20 / 1.4, weight 600, -0.025em | "Ajar" in the header, nothing else |
| `text-body` | 16 / 1.5 | Text, names, fields and buttons |
| `text-sm` | 14 / 1.43 | Notes, table headers, names of figures. Together with `quiet`, because two pixels alone are not a difference |
| `text-code` | 13 / 1.625 | Addresses and commands, in mono |

- **Weight.** 500 for what leads: the four large styles have it built in, and so has a word that leads the text after it, a state that needs attention, and an error. 400 for the rest. 600 is the wordmark. There is no bold. Headings had 400 at first, and then a long page had no levels.
- **Size and colour make the other levels.** A name is `ink`, what belongs to it is `soft`, what can be skipped is `quiet`.
- **No capitals and no letter spacing.** A label is a short word in sentence case.
- **Figures** all have one width (`tabular-nums`, set once for the page). They line up in a column without a mono font, and a 1 does not stick to the word after it.
- **Links** have a thin line 5px below the words, at 40% of their colour. Under the mouse the line is full.
- **Follows the browser.** A visitor can set a larger font size, and every style grows with it by the same amount. A size in pixels would stay small while the notes around it grow.
- **Measure.** A paragraph is at most `58ch`, which is about 75 characters in this font. That is set once, for every `p`. A paragraph that is a band or a box says `max-w-none`.
- **Line breaks.** Headings are balanced and paragraphs avoid a last word alone. Both are set once too.
- **Locked.** Tailwind's own sizes, weights, line heights and letter spacings are switched off, as with colour, and `test/type.test.ts` refuses a size typed by hand. A new style needs a row here first.

## Space

These are all the steps there are. The number is the one in the class name: `gap-3`, `p-5`.

| Step | Size | Use |
|---|---|---|
| `1` | 4px | A name and the line that belongs to it |
| `2` | 8px | An icon and its word, a label and its field |
| `3` | 12px | A heading and what follows it, cards in a row, the space inside a small card |
| `4` | 16px | Rows of a list, panels in a stack |
| `5` | 20px | Side of the page and of every panel on phones |
| `6` | 24px | The same from 640px up, columns of figures |
| `8` | 32px | Between the blocks of a page, and above the first one on phones |
| `12` | 48px | Between two columns, and above the first block from 640px up |
| `16` | 64px | Below the last block, and between the parts of the home page from 1024px up |

- **Closer means related.** The space inside a thing is never larger than the space around it.
- **One left edge.** Text in a panel starts at `inset`, the same distance as at the side of the page. So the words of two panels in a stack line up.
- **The parent sets the space** with `gap`. A heading or a paragraph has no margin of its own.
- **Corners** are `rounded-xl` (12px) for panels, buttons and fields, `rounded-lg` (8px) for what stands 4px inside one of them, and `rounded-sm` (4px) for logos. `rounded-full` is for bars and round token logos. Tailwind's others are switched off.
- **Not on this scale:** the door and the words beside it, because their place comes from `door/frame.ts`, and the first screen of the home page, which moves with the window.
- **Locked.** `test/space.test.ts` reads the steps from this table and refuses any other. A new step needs a row here first.

## Buttons

`text-body`, 12px corners, 44px high. The 36px ones use `text-sm`.

| Style | Look | Use |
|---|---|---|
| `primary` | Solid brand, raised | One per screen: check a wallet |
| `onOurs` | `on-ours` with words in `ours` | The button on a panel in the colour of the door, and nowhere else |
| `inField` | The same with 8px corners | The button inside the wallet field |
| `secondary` | Outline. Turns to `ink` under the mouse | Next best step, retry |
| `dense` | The outline, 36px on wide screens | Revoke when there is nothing to take now |
| `danger` | Solid hot, raised, 36px on wide screens | Revoke when something can be taken now, and nothing else |

- **Raised** is light on the upper edge and shade on the lower one (`raised` in `globals.css`). Only a filled button has it. It is the one place where we use a shadow, because a button is the one thing that goes in.
- **Pressed**: a raised button goes down 1.5px and its shade moves inside. An outline shrinks to 98%.
- **Waiting**: an outline with `quiet` words, whatever it was before, so a button that cannot be pressed never looks like one that can.
- Labels are one to three words, in sentence case.
- An arrow means "go on" and slides 3px on hover. A diagonal arrow means the button leaves our site.
- A text link is `link`: sentence case, brand coloured and underlined. On a line of its own it is `linkAlone`: 44px high, so a finger can hit it.

## Fields

- 44px high, 12px corners, a magnifying glass on the left. While someone types, a 2px `ink` line stands inside the edge, so nothing moves.
- `field` is a filter: `fill`, and no border. Its words stand in it, and its label is there for screen readers.
- `fieldBox` is the wallet field: `ground` with an `edge` border, and the button inside. It has a border because it is the one thing we ask for, and because it stands on the wall.

## Header

- 72px high from 1024px up, 64px below. The mark is on the left, the menu in the middle, the theme and GitHub on the right. GitHub is a quiet link: it leads away, so it must not be the loudest thing there.
- It stays in view while the page moves, except on a window lower than 30rem, where it would cover too much.
- The page a visitor is on is `ink` with a line under it. The line grows from the left under the mouse.
- On the home page it is clear, because the wall reaches up behind it. It fills when the door reaches it, or within the first 80px when nobody walks or the wall is higher than the window.
- The menu is Check a wallet, Hacks, Alerts, Status. On phones the mark leads to the check and Status is in the footer, so two are left and there is no menu to open.

## Layout

- Content is at most 1280px wide, with 20px at the sides on phones and 24px above that.
- Lines, not shadows, separate things. Only a filled button has a shadow.
- Below 1024px, tables become stacked rows with every value still visible. Nothing scrolls sideways.
- On `/` the wall is as high as the window, or higher when its text needs that. What is inside stands in the middle of the window.
- On `/` and after a revoke, the text stands on the wall. From 1024px it takes the left side, at most 620px wide. Below that the order is headline, door, details.
- A result: the field and the verdict, then the hacks on the left and the six chain cards on the right, then alerts and the matrix. On phones it is one column: verdict, hacks, chain cards, alerts, matrix. When nothing was found, alerts are the next step and come before the chain cards.
- **The home page tells one story, and the visitor is in it.** They open a door that was left ajar and walk in, and read "You just walked in. So did the thief." Then: what the thief took and that nearly nobody closed the door (two days), why it was open, that it keeps happening, the one we found ourselves, which of your doors are open, how you hear about the next hack. Then comes how Ajar works, which plays in the order of the work, and what is there to be read: Ajar and Revoke.cash, questions. It ends with "Is one of your doors still open?", set like the first words inside. Its button leads back out through the door, to the check. An earlier order was learned from [revoke.cash](https://revoke.cash), and showing instead of telling from [altana.network](https://www.altana.network), both on 31 December 2026. Not taken: quotes and numbers of users, because we have none to show.
- **The door does not shut at the end of the page.** It shuts only when an approval is really gone.
- **One picture for each part of the home page**, with a heading (`text-title`) and at most two short lines. What needs more words goes to Questions, or to a page of its own.
- **The strongest measured fact comes first and is the largest.** Each has its day and what was counted. A figure that only describes our list (how many hacks, when updated) belongs to the list.
- **Two loud moments on the home page:** the door, and the panel about alerts in the colour of the door. The rest is quiet, so these two are seen.
- **The pictures share one language.** A circle is somebody or something, and a line is what connects them: an approval, or work that is handed on, with an arrow where it has a direction. Whole is open, broken is gone, `hot` is a hacked contract that can take something. `brand` is a subnet, `ours` is Ajar. No doors, no locks, no shields.
- **A picture of the product is made of its real parts** (`exposure.tsx`, the text of the bot), and is `inert`. So it always looks like the product. When it shows a button, a link lies over the whole picture, so a press leads to the example and is never lost.
- The home page shows four hacks. The rest, and the choice of a chain, are on `/hacks`.
- No page is a dead end. One without a list or a result ends with a `Notice` that leads to the check, and the home page with a scene of its own.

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

## Shared components

All of them are in `ui.tsx`. A page may give them a place (`className` with a width or a column), never other colours or another space inside.

| Component | Use |
|---|---|
| `Panel` | Every box with a border. Without `head`, the whole box has the tint. With `head`, only the head has it, and what follows reaches the border |
| `Notice` | A panel that says one thing and has one button for it: alerts, "This is not an all-clear" |
| `Section` | A heading and what belongs to it |
| `ChainPanel` | One chain in a row of six: under a result and on `/status` |
| `Row` | One thing in a list, with a border of its own in the colour of its tone |
| `Choice` | One of a few, such as the chain on `/hacks`. The light part slides to what was chosen. Below 1024px an option with a logo shows only the logo |
| `Bar` | A part of a whole, with its words in it. What is gone stays as a broken line |
| `Skeleton` | Stands where an answer will be, with the same size |

A panel has one of five tones, and the tone always means the same:

| Tone | Look | Meaning |
|---|---|---|
| `plain` | `line`, `surface` | Nothing to act on |
| `open` | `edge`, `surface` | An approval is open, and there is nothing to take now |
| `now` | `hot`, `hot-tint` | Something can be taken now |
| `unknown` | Dashed `ink`, `warn-tint` | We could not read it |
| `ours` | `ours`, with text in `on-ours` | Ajar itself, in the picture of how it works, and the alerts on the home page. Nowhere else |

A chain card and a row with the tone `now` have only its border, because there can be many of them.

From `styles.ts`: `button`, `iconButton`, `link`, `linkAlone`, `field`, `fieldBox`, `input`, `label`, `mono`, `inset`, and `main` for a whole page.

## Components

| Component | File | States |
|---|---|---|
| Wallet field | `wallet-form.tsx` | Empty, filled, focus, looking up a name, invalid (red border, and the field gets the focus. A press on an empty field asks for an address, and does not call it wrong), checking again. Takes an address or an ENS name. 16px, because Safari on iPhones zooms in below that. A press on Check before the script has loaded is kept. The field has no name, so the wallet cannot get into the URL |
| Chain card | `checker.tsx` | Reading, nothing found, could not check, open approvals |
| Hack with its approvals | `checker.tsx` | A heading, one row for each approval, and what happened. After a visit to Revoke.cash: reading again, still open, could not read. More than ten rows open on request |
| Door, closing door | `door/door.tsx` | Says that an old approval is like this door, before anybody touches it. Loading and no WebGL: a picture and the words. Ready: the door can be pushed. The place of the door is in `door/frame.ts` and in `globals.css`; change both together |
| Share image | `opengraph-image.jpg` | One for every page: the headline and the door at night |
| Menu | `nav.tsx` | With Alerts only when a bot is set |
| Two days | `landing.tsx` | The day of the PoolTogether theft and two weeks later, as two bars of nearly one length. Under them how many NFT approvals are open on Ethereum. Counted by us; `running.md` says how. Every figure has its day |
| Why the door was open | `landing.tsx` | Approved, hacked, revoked: the same two circles three times. The cards play one after the other |
| It keeps happening | `page.tsx`, `hack-list.tsx` | The four latest hacks, and the way to all |
| Ajar shows you which doors are open | `landing.tsx` | The two hacks of the example side by side, equally large, under one link to the example |
| Hear about the next hack | `landing.tsx` | A panel in the colour of the door: the button, and a message of the bot. Only when a bot is set |
| A hack we found ourselves | `landing.tsx` | The days of the Velo hack on a line, up to how many wallets were still open when we told about it. That is why three days later still helps. Says that it is one case |
| How Ajar works | `landing.tsx` | What goes into the list, the list, and who gets it, each with the subnet that does it. The names come from `status/service.tsx` |
| Ajar and Revoke.cash | `landing.tsx` | What each one does, with the day on which the prices were read. Says what we cannot do |
| Is one of your doors still open? | `landing.tsx` | The end of the story: one question in the middle, 70% of the window high, and the button. It is a control, so it never waits for a picture |
| Questions | `landing.tsx` | Shut, and slides open. Never promises that a wallet is safe |
| One approval | `exposure.tsx` | One row: the token with its chain, what the wallet holds, what can be taken, the contract, and the button. Names stand over values, so rows can be compared. The address is short, and the whole one is under "What happened", to compare it with Revoke.cash. Shared by the result and the home page |
| Failed page | `error.tsx` | Says that the fault is ours, and nothing about the wallet. Try again, or check a wallet |
| Telegram alerts | `checker.tsx` | Under a finished check, only when a bot is set. Names our only bot |
| Example | `checker.tsx`, `example.ts` | The whole way, with real hacks, made-up balances, and a label that says so from the start. Its Revoke opens nothing, and it shows no number of reads. Never a real exposed wallet |
| Hack matrix | `matrix.tsx` | One column per hack, one row per chain, under a result: reading, done, unknown, open |
| Hack list | `hack-list.tsx` | Table on wide screens, stacked rows on phones |
| Hack search | `hack-search.tsx` | All, some, none, and the chain in words, because on phones the choice shows only logos. Narrows the list by name and chain. An empty answer never says that a project was not hacked |
| Whose result it is | `checker.tsx` | The whole address under the verdict, with Copy. The field above can be changed and cuts it on phones |
| Service panel | `status/service.tsx` | Asking, working, or a dashed border with the reason. Never red: red is for exposure |
| Theme toggle | `theme-toggle.tsx` | Follows the system until used |

## Motion

These are all the times and curves there are. `test/motion.test.ts` refuses any other.

| Time | Length | Use |
|---|---|---|
| `duration-instant` | 90 ms | An answer to the hand: hover, press |
| `duration-fast` | 160 ms | A small thing that moves: the arrow, the line in the menu, a choice, and what closes |
| `duration-base` | 240 ms | What comes in or opens, and what changes its state |

| Curve | Use |
|---|---|
| `ease-hover` | A change of colour |
| `ease-move` | From one place to another |
| `ease-enter` | What comes in: fast at first, then it settles |

| What | How | Why |
|---|---|---|
| Hover | Colour, instant | Shows what can be pressed |
| Press | Goes in, instant | Shows that the press arrived |
| Arrow | 3px, fast | Points at the next step |
| Choice | The light part slides, fast | Shows what changed, and from what |
| More text | Opens in base, closes in fast. The arrow turns over | Shows where the text came from |
| Door | Swings on its hinge, passes its goal a little, and bumps on the frame | It has weight |
| Going through the door | Follows the scroll, over two heights of the window. First the door opens and its light goes on, then the camera goes in. The words inside come in two beats and make room for the first section, over 1.2 more. Scrolling up leads back out. A link in or out is a walk too, of about a second | The one long movement we have. It has no clock, so nobody waits for it |
| A part of the home page | Rises 56px and fades in over the first 260px of its way into the window. What stands side by side comes 70px later, one after the other (`arrive` in `globals.css`) | Leads the eye down the page, one thing at a time |
| Closing door | The wall opens in 500 ms, the door is seen open for 1 s, then it shuts | The one reward we give |
| Reading | A wave over the matrix and a sliding bar in each chain card, until that chain answers | The bar has no percentage, because we do not know one |
| A picture | Plays once when it comes into view, then it stands still (`in-view.tsx`, `play-…` in `globals.css`): a line draws itself in 480 ms, a colour turns in base, a thing comes in 400 ms, a token runs along its line three times. Three cards take turns of 500 ms on wide screens. How Ajar works goes from the first subnet to the wallet | Tells what the picture means, in the order in which it happens. The story is told within 2 s and all is still within 5 s. Words never wait for it |
| Waiting | `Skeleton` fades in and out, 1.2 s | The page has its size before it has its answers |
| Answer | Each row settles from left to right, base per mark | Shows which chain just finished |
| Result | Fades in and rises 8px, base. Each hack comes 45 ms after the one before, at most 8 of them | Draws the eye once, from the top |

The door and the wall that comes with it have their own times. Closing is faster than opening, because the visitor is done with it.

With "reduce motion" on, all of it is off. The door is still there, changes at once, and is not gone through.

## Words

- Say what was found, never "safe". Clear reads "No exposure found", and says at once how many tokens on each chain we ask about and which chains we do not read. The number comes from the data, never from a text.
- Every list with a Revoke button has the warning about fake copies of Revoke.cash under it, once.
- After a revoke, name the hack that "can no longer take your USDC" only when nothing of it is left open and every chain answered.
- Name the source that answered. If PublicNode answered part of a check, the page says how much.
- Dates are written `24 Dec 2026`. Amounts are `$165k` or `$3.2M`, and are the list's estimates.
