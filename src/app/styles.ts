// Buttons are 44px high, or 36px in dense places on wide screens.
// The two filled ones stand up from the page and go in when they are pressed (`raised` in globals.css). The outline turns to ink under the mouse.
const base =
  'group inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 border text-body whitespace-nowrap transition-[color,background-color,border-color,box-shadow,translate,scale] duration-instant ease-hover disabled:cursor-progress disabled:border-edge disabled:bg-transparent disabled:text-quiet'
const regular = 'h-11 rounded-xl px-5'
const inField = 'h-11 rounded-lg px-5'
const dense = 'h-11 rounded-xl px-4 md:h-9 md:text-sm'
const brand = 'raised border-transparent bg-brand text-on-brand hover:bg-brand-hover'
const outline = 'border-edge bg-ground text-ink hover:border-ink hover:bg-ink hover:text-ground active:scale-98 disabled:scale-100'

export const button = {
  primary: `${base} ${regular} ${brand}`,
  inField: `${base} ${inField} ${brand}`,
  secondary: `${base} ${regular} ${outline}`,
  dense: `${base} ${dense} ${outline}`,
  danger: `${base} ${dense} raised border-transparent bg-hot text-on-hot hover:bg-hot-hover`,
}
// A picture of a button in a chat, which cannot be pressed.
export const chatButton = 'grid min-h-9 place-items-center rounded-lg bg-fill px-3 text-sm text-brand'
export const iconButton = 'grid size-11 cursor-pointer place-items-center rounded-xl text-quiet transition-colors duration-instant ease-hover hover:bg-fill hover:text-ink active:bg-fill active:shadow-sunken active:*:translate-y-px'
export const link = 'group text-brand underline decoration-current/40 decoration-1 underline-offset-5 transition-colors duration-instant ease-hover hover:text-brand-hover hover:decoration-current'
// A link on a line of its own is as high as a button, so a finger can hit it.
export const linkAlone = `${link} inline-flex min-h-11 cursor-pointer items-center gap-2`
export const navLink = 'flex min-h-11 items-center text-quiet transition-colors duration-instant ease-hover hover:text-ink aria-[current]:text-ink'
export const label = 'text-sm text-quiet'
// Only for what is compared letter by letter or typed: addresses and commands.
export const mono = 'font-mono text-code'
// A whole row that leads somewhere: a hack in the list, a source on its page.
export const rowLink = 'transition-colors duration-instant ease-hover hover:bg-surface active:bg-fill active:shadow-sunken'
// A field is a box with an icon and an input in it. It is sunk into the page, because something is put in. The line of the one that is being typed in is drawn inside, so nothing moves.
const box = 'flex items-center rounded-xl shadow-sunken outline-0 -outline-offset-1 outline-ink has-[input:focus-visible]:outline-2'
export const field = `${box} h-11 bg-fill pl-4`
// The wallet field has a border too: it is the one thing we ask for, and it stands on the wall.
export const fieldBox = `${box} border bg-ground p-1 transition-colors duration-instant ease-hover`
// Never below 16px: Safari on iPhones zooms into the page when a smaller field is pressed.
export const input = 'h-11 min-w-0 flex-1 bg-transparent px-3 text-ellipsis outline-none'
// The one window that opens over a page. How it comes in is in globals.css.
export const sheet = 'mx-auto mt-5 w-[calc(100%-2.5rem)] max-w-[620px] rounded-xl border border-edge bg-ground text-ink sm:mt-16'
// A line in it that can be chosen with the arrows or the mouse, with one mark for both.
export const option = 'flex min-h-11 w-full cursor-pointer items-center justify-between gap-4 rounded-lg px-3 text-left active:bg-fill active:shadow-sunken aria-selected:bg-fill'
// Where text starts: at the sides of the page, and in every panel.
export const inset = 'px-5 sm:px-6'
export const page = `mx-auto w-full max-w-[1328px] grow ${inset}`
// A whole page of blocks. Home and a result have a wall behind them, so they set their own.
export const main = `${page} flex flex-col gap-8 py-8 sm:py-12`
