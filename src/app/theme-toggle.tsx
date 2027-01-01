'use client'
import { Moon, Sun } from './icons.tsx'
import { iconButton } from './styles.ts'

// Runs before the first paint, so the page never flashes in the wrong theme.
export const themeScript =
  "try{document.documentElement.dataset.theme=localStorage.theme||(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light')}catch{}"

export function toggleTheme() {
  const { dataset } = document.documentElement
  dataset.theme = dataset.theme === 'dark' ? 'light' : 'dark'
  try {
    localStorage.theme = dataset.theme
  } catch {} // Storage can be blocked. The theme then lasts for this page only.
}

export const ThemeToggle = () => (
  <button type="button" onClick={toggleTheme} aria-label="Switch between light and dark" className={iconButton}>
    <span className="dark:hidden"><Moon /></span>
    <span className="hidden dark:block"><Sun /></span>
  </button>
)
