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
| Home | A door stands ajar. It can be pushed shut, and opens again: an old approval does not close by itself. Who scrolls opens it and goes through it, the way the thief went, to a shelf that tells what happened. At the end they walk back out, and stand before it again |
| A revoke is confirmed | A wall comes in behind the headline. The door stands open for a second, red if something could be taken and warm if not. Then it shuts, and its light goes out |

- **One loud moment.** It is good news, and rare. A result with open approvals is plain, because bad news needs facts and a button. We looked at how other products carry one idea before we decided this.
- **It shuts only when it is true.** Nothing of that hack may be left open, and every chain must have answered. If only a part is gone, the headline says so and no door shuts.
- **One shelf is what is inside, and nothing else.** Behind the front door there is a wall with one shelf, a phone and four coins (`story/room.ts`). It has the camera of the door, and the light on it comes through that door: a thin stripe while an approval is open, wide and red while somebody takes something, out after a revoke. No other rooms, no keys, safes, locks or shields: the door already is the approval, and Ajar warns but does not stop a thief. Who did not walk in does not read "You just walked in", because it would not be true.
- **Nobody has to walk.** The check is on the first screen and works at once. With "reduce motion", without scripts, on paper and in a window lower than 34rem (26rem from 64rem wide), the sentences of the story stand one under the other below the wall. The question is `walks` in `door/frame.ts`, and `globals.css` and `story/story.css` ask the same.
- **Who asked for less motion can still choose the walk.** Many Windows machines have "Animation effects" off, and their owners do not know it. The first screen then has the link "Play the story" in the place of "See a real hack". It holds until the page is loaded again. Nothing moves before it is pressed.
- **Never scenery.** No houses, no doors as icons for other things, no controls that look like parts of a door.
- **Day and night** follow the theme. By day the room behind the front door is dark. By night its light falls into ours.
- **It never carries the message alone.** Everything it shows is also in words, and the words never wait. On the home page a picture of the door and its words are there from the start, and stay when there is no WebGL. The story is then told by its sentences alone, also when the browser takes the canvas away. After a revoke there is only the headline then.
- **It costs 150 kB**, and the shelf 5 kB more, loaded after the text: on the home page, after a press on Revoke, and with the example. No other page loads it. It stops drawing after 8 seconds without a visitor's hand, and draws fewer pixels on a slow machine.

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
| `thumb` | `#ffffff` | `#33403d` | What was chosen in a choice. Lighter than its track in both themes, or it looks like a hole |
| `brand` | `#0f5c5a` | `#7cc4be` | Main button, links, focus |
| `ours`, `on-ours` | `#0f5c5a`, `#ffffff` | `#17413f`, `#e6ecea` | Ajar itself: the colour of the door by day and by night |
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
| `text-display` | 32–52 / 1.09, weight 500 | Home, on the wall and nowhere else: the heading, and the sentences of the story |
| `text-title` | 28–40 / 1.2, weight 500 | The heading of a page, a verdict, and the parts of the home page that are there to be read |
| `text-heading` | 24 / 1.25, weight 500 | Sections, the name of a panel, and the line under a sentence of the story |
| `text-amount` | 20 / 1.25, weight 500 | The name of one thing among others: a stop, a fact, a question, a kind of message. The figures of a panel |
| `text-wordmark` | 20 / 1.4, weight 600, -0.025em | "Ajar" in the header, nothing else |
| `text-body` | 16 / 1.5 | Text, names, fields and buttons |
| `text-sm` | 14 / 1.43 | Notes, table headers, names of figures. Together with `quiet`, because two pixels alone are not a difference |
| `text-code` | 13 / 1.625 | Addresses and commands, in mono |

- **One job, one size, on every page.** What does the same job has the same size, also on the home page: a heading is `text-title`, the line under it is `text-body` in `soft`, and a note is `text-sm` in `quiet`. Until 31 December 2026 the lower half of the home page had the sizes of the story, so its headings were larger than the heading of any other page. A cell or a sentence has one size, and weight and colour tell its parts apart. Only a heading may have a note beside it. `test/type.test.ts` checks it.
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
| `16` | 64px | Below the last block |

- **Closer means related.** The space inside a thing is never larger than the space around it.
- **One left edge.** Text in a panel starts at `inset`, the same distance as at the side of the page. So the words of two panels in a stack line up.
- **The parent sets the space** with `gap`. A heading or a paragraph has no margin of its own.
- **Corners** are `rounded-xl` (12px) for panels, buttons and fields, `rounded-lg` (8px) for what stands 4px inside one of them, and `rounded-sm` (4px) for logos. `rounded-full` is for bars and round token logos. Tailwind's others are switched off.
- **Not on this scale:** the door and the words beside it, because their place comes from `door/frame.ts`, and the home page, which moves with the window (`story/story.css`).
- **Locked.** `test/space.test.ts` reads the steps from this table and refuses any other. A new step needs a row here first.

## Depth

Learned from our own buttons, which a visitor can feel: **what can be pressed stands up or goes in, and where something is put in is sunk.** Everything else is flat.

| Depth | Use |
|---|---|
| `raised` | Filled buttons |
| `shadow-lifted` | What was chosen in a `Choice`: it stands on its track |
| `shadow-sunken` | Fields and the track of a `Choice`, always. Icon buttons, rows that lead somewhere and lines of the search, only while they are pressed |

- **A card is never lifted.** Panels, chain cards and approvals are there to be read. If they stood up, somebody would press them, and nothing would happen. The same goes for the buttons in a picture of a message.
- **A row is not lifted under the mouse,** because it would lie on its neighbours. It changes its colour.
- **Locked.** Tailwind's own shadows are switched off, and `test/space.test.ts` refuses any other.

## Buttons

`text-body`, 12px corners, 44px high. The 36px ones use `text-sm`.

| Style | Look | Use |
|---|---|---|
| `primary` | Solid brand, raised | One per screen: check a wallet |
| `inField` | The same with 8px corners | The button inside the wallet field |
| `secondary` | Outline. Turns to `ink` under the mouse | Next best step, retry |
| `dense` | The outline, 36px on wide screens | Revoke when there is nothing to take now |
| `danger` | Solid hot, raised, 36px on wide screens | Revoke when something can be taken now, and nothing else |

- **Raised** is light on the upper edge and shade on the lower one (`raised` in `globals.css`). Only a filled button has it, so it is always the thing that stands out most.
- **Pressed**: a raised button goes down 1.5px and its shade moves inside. An outline shrinks to 98%.
- **Waiting**: an outline with `quiet` words, whatever it was before, so a button that cannot be pressed never looks like one that can.
- Labels are one to three words, in sentence case.
- An arrow means "go on" and slides 3px on hover. A diagonal arrow means the button leaves our site.
- An icon button is flat, has `fill` under the mouse, and goes in when it is pressed.
- A text link is `link`: sentence case, brand coloured and underlined. On a line of its own it is `linkAlone`: 44px high, so a finger can hit it.

## Fields

- 44px high, 12px corners, a magnifying glass on the left. Sunk into the page, so the button inside the wallet field stands out more. While someone types, a 2px `ink` line stands inside the edge, so nothing moves.
- `field` is a filter: `fill`, and no border. Its words stand in it, and its label is there for screen readers.
- `fieldBox` is the wallet field: `ground` with an `edge` border, and the button inside. Its name stands in it, and its label is there for screen readers. What is typed is in mono. Under it, except on a result, are one note and the logos of the chains we read. It has a border because it is the one thing we ask for, and because it stands on the wall.

## Header

- 72px high from 1024px up, 64px below. The mark is on the left, the menu in the middle, the search, the theme and GitHub on the right. GitHub is its mark in a quiet button, like the theme beside it, and opens in a new tab: it leads away, so it must not be the loudest thing there.
- It stays in view while the page moves, except on a window lower than 30rem, where it would cover too much.
- The page a visitor is on is `ink` with a line under it. The line grows from the left under the mouse.
- On the home page it is clear, because the wall reaches up behind it. It fills when the door reaches it, or within the first 80px when nobody walks or the wall is higher than the window.
- The menu is Check a wallet, Hacks, Alerts, Status. On phones the mark leads to the check and Status is in the footer, so two are left and there is no menu to open. Below 360px the search is not there, because the header would need two lines.

## Layout

- Content is at most 1280px wide, with 20px at the sides on phones and 24px above that.
- Lines, not shadows, separate things. A shadow is for what a hand does ("Depth").
- Below 1024px, tables become stacked rows with every value still visible. Nothing scrolls sideways.
- On `/` the wall is as high as the window, or higher when its text needs that. What is inside stands in the middle of the window.
- The first screen asks one question in two lines, says in one line what we check, and has the field. We check common tokens and not every token, so the line says "common". It has one button and two links under it: an example result, and "See a real hack", which leads through the door. The second one says that the page goes on, so it is there on every window in which the door can be walked through.
- On `/` and after a revoke, the text stands on the wall. From 1024px it takes the left side, at most 620px wide. Below that the order is headline, door, details.
- A result: the field and the verdict, then the hacks on the left and the six chain cards on the right, then alerts and what we checked. On phones it is one column: verdict, hacks, chain cards, alerts, what we checked. When nothing was found, alerts are the next step and come before the chain cards.
- **An answer never pushes what is there.** On a result the footer starts under the window, and the headline has two lines from the start. What ends up under the verdict comes in again at its new place, like any result. A Revoke button stays where it came in.
- **The home page tells one story, and the visitor is in it.** They open a door that was left ajar and walk in, and read "You just walked in. So did the thief." One shelf stays in place, and the scroll changes what stands on it: you approve an app, the app is hacked and one transaction takes USDC from 55 wallets, the phone tells you about the next hack, you revoke. The coins are taken once. Then they walk back out, and the wallet field stands under a new question: "Is one of your doors still open?"
- **After the story comes how Ajar works**, told with the one hack that it found by itself: six stops, all there at once. It is the first part that is there to be read. Then what it does with your wallet, Ajar and Revoke.cash, questions. An earlier order was learned from [revoke.cash](https://revoke.cash), and showing instead of telling from [altana.network](https://www.altana.network), both on 31 December 2026. Not taken: quotes and numbers of users, because we have none to show.
- **We claim no more than the ledger says.** The Velo case has its times, says that we checked the proof by hand that day, and that it is one case. The phone says that its wallet is made up.
- **The door does not shut in the story.** Only its light goes out. The door shuts when a real approval is gone.
- **One sentence at a time in the story**, with its day over it and a line or two under it. One comes as soon as the one before it is gone, so nobody scrolls through a part that says nothing. The story had six sentences and the whole page twenty heights of the window until 31 December 2026, and that was too long. What needs more words goes to Questions, or to a page of its own.
- **The strongest measured fact comes first.** Each has its day and what was counted. A figure that only describes our list (how many hacks, when updated) belongs to the list.
- **One loud moment on the home page:** the door with its shelf. The rest is quiet.
- **The pictures share one language.** A circle is somebody or something, and a line is what connects them: an approval, or work that is handed on, with an arrow where it has a direction. Whole is open, broken is gone, `hot` is a hacked contract that can take something. `brand` is a subnet, `ours` is Ajar. No doors, no locks, no shields.
- **A picture of the product is made of its real parts:** the phone on the shelf shows the text and the buttons that the bot would send.
- No page is a dead end. One without a list or a result ends with a `Notice` that leads to the check. The story of the home page ends at the wallet field.

## Addresses

Every state a visitor can be in has an address, so Back, reload and a copied link work.

| Address | Question it answers |
|---|---|
| `/` | Am I exposed? |
| `/check#0x…`, `/check#example` | What is open in this wallet, and how do I close it? |
| `/hacks`, `/hacks/[slug]` | What happened, and does it concern me? What is chosen on the list stands after `#`: `/hacks#find=finance&chain=1` |
| `/alerts` | How do I hear about the next one, and is this bot real? |
| `/status` | Do the subnets work? |

The wallet stands after `#`, because a browser never sends that part to a server. Never put a wallet into a path or a query. What somebody types into a filter is after `#` too, because it can be a wallet. `/incidents/…` was the address of a hack until December 2026, and redirects for good.

## Shared components

All of them are in `ui.tsx`. A page may give them a place (`className` with a width or a column), never other colours or another space inside.

| Component | Use |
|---|---|
| `Panel` | Every box with a border. Without `head`, the whole box has the tint. With `head`, only the head has it, and what follows reaches the border |
| `Notice` | A panel that says one thing and has one button for it: alerts, "This is not an all-clear" |
| `Section` | A heading and what belongs to it |
| `ChainPanel` | One chain in a row of six: under a result and on `/status` |
| `Row` | One thing in a list, with a border of its own in the colour of its tone |
| `Choice` | One of a few, such as the chain on `/hacks`. The part that stands up slides to what was chosen. Below 1024px an option with a logo shows only the logo |
| `Skeleton` | Stands where an answer will be, with the same size |

A panel has one of four tones, and the tone always means the same:

| Tone | Look | Meaning |
|---|---|---|
| `plain` | `line`, `surface` | Nothing to act on |
| `open` | `edge`, `surface` | An approval is open, and there is nothing to take now |
| `now` | `hot`, `hot-tint` | Something can be taken now |
| `unknown` | Dashed `ink`, `warn-tint` | We could not read it |

A chain card and a row with the tone `now` have only its border, because there can be many of them.

From `styles.ts`: `button`, `iconButton`, `link`, `linkAlone`, `rowLink`, `field`, `fieldBox`, `input`, `label`, `mono`, `inset`, `sheet` and `option` for the search, and `main` for a whole page.

## Components

| Component | File | States |
|---|---|---|
| Wallet field | `wallet-form.tsx` | Empty, filled, focus, looking up a name, invalid (red border, and the field gets the focus. A press on an empty field asks for an address, and does not call it wrong), checking again. Takes an address or an ENS name. 16px, because Safari on iPhones zooms in below that. A press on Check before the script has loaded is kept. The field has no name, so the wallet cannot get into the URL |
| Chain card | `checker.tsx` | Reading, nothing found, could not check, open approvals. The bar is there only while we read, and then the number of hacks that were checked takes its place |
| Hack with its approvals | `checker.tsx` | A heading, one row for each approval, and what happened. After a visit to Revoke.cash: reading again, still open, could not read. More than ten rows open on request |
| Door, closing door | `door/door.tsx` | Says that an old approval is like this door, before anybody touches it. Loading and no WebGL: a picture and the words. Ready: the door can be pushed. The place of the door is in `door/frame.ts` and in `globals.css`; change both together |
| Share image | `opengraph-image.jpg` | One for every page: the headline and the door at night |
| Menu | `nav.tsx` | With Alerts only when a bot is set |
| The story on the shelf | `story/shelf-story.tsx` | The words. Without a walk one under the other, and the last question is among them. When no bot is set, the phone speaks of the check and not of Telegram |
| What the shelf shows | `story/story.ts`, `story/room.ts` | `story.ts` says for each moment which coins are there, how far the door is open and which sentence is said, and `test/story.test.ts` checks it. `room.ts` draws it. The light turns red once and never flashes |
| How Ajar found the Velo hack | `story/found.tsx` | Six stops on a line, down on phones and across on wide screens: who, when, and what they did. Nothing moves. Each time is in the ledger of the search |
| Then it looks at your wallet | `story/yours.tsx` | Three facts, and the ways to all hacks, the alerts and the status. The names of the subnets come from `status/service.tsx`. Under them how many NFT approvals are open on Ethereum. Counted by us; `running.md` says how |
| Ajar and Revoke.cash | `landing.tsx` | What each one does, with the day on which the prices were read. Says what we cannot do |
| Questions | `landing.tsx` | Shut, and slides open. Never promises that a wallet is safe |
| One approval | `exposure.tsx` | One row: the token with its chain, what the wallet holds, what can be taken, the contract, and the button. Names stand over values, so rows can be compared. The address is short, and the whole one is under "What happened", to compare it with Revoke.cash |
| Failed page | `error.tsx` | Says that the fault is ours, and nothing about the wallet. Try again, or check a wallet |
| Picture of an alert | `alerts/page.tsx` | Beside the heading, and on phones right under the button: what the bot writes, with the buttons it sends, from its own code. They look like the buttons of a chat (`chatButton`) and not like ours, because they cannot be pressed |
| Telegram alerts | `checker.tsx` | Under a finished check, only when a bot is set. Names our only bot |
| Example | `checker.tsx`, `example.ts` | The whole way, with real hacks, made-up balances, and a label that says so from the start. Its Revoke opens nothing, and it shows no number of reads. Never a real exposed wallet |
| Hack matrix | `matrix.tsx` | One column per hack, one row per chain: reading, done, unknown, open. It stands under "What we checked", with what we did not check. That is open while the chains answer, and shuts when all have, so the result leads |
| Page of a hack | `hacks/[slug]/page.tsx` | What differs in length is in the wide column: what happened, the contracts, the sources. What is always short stands beside it: the question that matters to a visitor with the wallet field, and who put the hack on the list. On phones the question comes before the story. An address stands once, with a way to every chain it is on. Ten are shown, and the rest open on request |
| Copy | `copy.tsx` | A word, or in a list an icon. It answers with the word "Copied", never with a check mark, which beside a hacked contract would look like good news |
| Hack list | `hack-list.tsx` | Table on wide screens, stacked rows on phones. The names of the columns stay in view |
| Search | `palette.tsx` | Every page, the theme and every hack, from every page: Ctrl K, ⌘K, or the glass in the header. Arrows and Enter choose, Esc or a press beside it closes. A pasted address leads to its check, or to the list of hacks, because it can be a contract. An ENS name is looked up here, and leads to the check of its wallet. It is the only window that opens over a page, and the page behind it steps back under `ground` at 80%, with no shadow and no blur |
| Hack search | `hack-search.tsx` | All, some, none, and the chain in words, because on phones the choice shows only logos. Narrows the list by words of the name, by the whole address of a contract, and by chain. An empty answer never says that a project was not hacked, and has one button that shows all again |
| Not an all-clear | `checker.tsx` (`Unread`) | Names every chain that did not answer, or only in part, also when something was found there. Until it is read again, no hack is called closed and no door shuts |
| A contract in the wallet field | `checker.tsx` (`Hacked`) | The address of a hacked contract is no wallet, and would read as clear. So the headline says what it is, and nothing else of a result is shown |
| Whose result it is | `checker.tsx` | The whole address under the verdict, with Copy, below 1280px, where the field above cuts it. From 1280px up the field shows all of it |
| Service panel | `status/service.tsx` | Asking, working, or a dashed border with the reason. A full dot answers, an empty one does not or we do not know, and the word beside it says which. Never red: red is for exposure. blockmachine has the whole width and its figures in a row (`Figures`), the other three stand side by side with theirs in a list |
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
| Choice | The part that stands up slides, fast | Shows what changed, and from what |
| More text | Opens in base, closes in fast. The arrow turns over | Shows where the text came from |
| Search | Rises 8px and opens in base, closes in fast | It answers a key, so it can be typed into at once |
| A hack that was pressed | Its name fades in and out like `Skeleton`, until its page is there | On a slow line nothing else says that the press arrived |
| Door | Swings on its hinge, passes its goal a little, and bumps on the frame | It has weight |
| Going through the door | Follows the scroll, over two heights of the window. First the door opens and its light goes on, then the camera goes in. The words inside come in two beats and make room for the story, over 0.9 more. At the end of the story the same way leads back out, over 1.8. Scrolling up runs all of it back. A link in or out is a walk too, of about a second | It has no clock, so nobody waits for it |
| The story | Follows the scroll, over four and a half heights of the window: the light, the coins, the phone and the sentences (`story/story.ts`). It stays in the window with `position: sticky`, so the page keeps its own speed. | The hand tells the story. Nothing plays by itself |
| Closing door | The wall opens in 500 ms, the door is seen open for 1 s, then it shuts | The one reward we give |
| Reading | A wave over the matrix and a sliding bar in each chain card, until that chain answers | The bar has no percentage, because we do not know one |
| Waiting | `Skeleton` fades in and out, 1.2 s | The page has its size before it has its answers |
| Answer | Each row settles from left to right, base per mark | Shows which chain just finished |
| Result | Fades in and rises 8px, base. Each hack comes 45 ms after the one before, at most 8 of them | Draws the eye once, from the top |

The door and the wall that comes with it have their own times. Closing is faster than opening, because the visitor is done with it.

With "reduce motion" on, all of it is off. The door is still there, changes at once, and is not gone through, unless the visitor presses "Play the story".

## Words

- Say what was found, never "safe". Clear reads "We found no hacked contract that can take your tokens", and says at once how many tokens on each chain we ask about and which chains we do not read. The number comes from the data, never from a text.
- Every list with a Revoke button has the warning about fake copies of Revoke.cash over it, once, so it is read before the first button.
- A price of somebody else stands with what they give for free, in the same cell.
- A source says who it is, and beside it when or where: `Transaction 0x589f…2247` and its chain, `@blockaid_ on X` and the time of the post, which is in its number, or the name of the site. Never a long address.
- After a revoke, name the hack that "can no longer take your USDC" only when nothing of it is left open and every chain answered.
- Name the source that answered. If PublicNode answered part of a check, the page says how much.
- Dates are written `24 Dec 2026`. Amounts are `$165k` or `$3.2M`, and are the list's estimates.
