'use client'
import { Moon, Sun } from './icons.tsx'

// Runs before the first paint, so the page never flashes in the wrong theme.
export const themeScript =
  "try{document.documentElement.dataset.theme=localStorage.theme||(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light')}catch{}"

function toggle() {
  const { dataset } = document.documentElement
  dataset.theme = dataset.theme === 'dark' ? 'light' : 'dark'
  try {
    localStorage.theme = dataset.theme
  } catch {} // Storage can be blocked. The theme then lasts for this page only.
}

export const ThemeToggle = () => (
  <button type="button" onClick={toggle} aria-label="Switch between light and dark" className="grid size-11 cursor-pointer place-items-center rounded-sm text-quiet transition-colors duration-150 hover:bg-surface hover:text-ink">
    <span className="dark:hidden"><Moon /></span>
    <span className="hidden dark:block"><Sun /></span>
  </button>
)
