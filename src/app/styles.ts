// Buttons are 44px high, or 36px in dense places on wide screens. Their text is short, in capitals and in the mono font.
const base =
  'group inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-sm border font-mono text-button whitespace-nowrap uppercase transition-colors duration-150'
const regular = 'h-11 px-5'
const dense = 'h-11 px-4 md:h-9 md:px-3'

export const button = {
  primary: `${base} ${regular} border-brand bg-brand text-on-brand hover:border-brand-hover hover:bg-brand-hover`,
  secondary: `${base} ${regular} border-edge text-ink hover:border-ink hover:bg-surface`,
  dense: `${base} ${dense} border-edge text-ink hover:border-ink hover:bg-surface`,
  danger: `${base} ${dense} border-hot bg-hot text-on-hot hover:border-hot-hover hover:bg-hot-hover`,
}
export const link = 'group text-brand underline decoration-1 underline-offset-4 hover:text-brand-hover'
export const navLink = 'flex min-h-11 items-center text-quiet transition-colors duration-150 hover:text-ink aria-[current]:text-ink'
export const label = 'font-mono text-label text-quiet uppercase'
export const mono = 'font-mono text-code'
// 16px on touch screens: below that, Safari on iPhones zooms into the page when the field is pressed.
export const fieldText = 'text-body pointer-coarse:text-field'
export const field = `h-11 min-w-0 rounded-md border border-edge bg-ground px-3 font-normal transition-colors duration-150 hover:border-ink ${fieldText}`
export const page = 'mx-auto w-full max-w-[1328px] grow px-5 sm:px-6'
