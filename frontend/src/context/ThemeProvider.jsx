import { useEffect, useMemo, useState } from 'react'
import { ThemeContext } from './ThemeContext'

const STORAGE_KEY = 'bengkelyu-theme'

const THEME_COLORS = {
  dark: '#0b0d10',
  light: '#f1eee8',
}

function readInitialTheme() {
  const current = document.documentElement.dataset.theme

  if (current === 'dark' || current === 'light') {
    return current
  }

  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)

    if (stored === 'dark' || stored === 'light') {
      return stored
    }
  } catch {
    // localStorage can be unavailable in private browsing.
  }

  return window.matchMedia?.('(prefers-color-scheme: light)').matches
    ? 'light'
    : 'dark'
}

export default function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(readInitialTheme)

  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = theme
    root.style.colorScheme = theme

    try {
      window.localStorage.setItem(STORAGE_KEY, theme)
    } catch {
      // Keep the theme in memory when storage is unavailable.
    }

    const meta = document.querySelector('meta[name="theme-color"]')

    if (meta) {
      meta.setAttribute('content', THEME_COLORS[theme] ?? THEME_COLORS.dark)
    }
  }, [theme])

  const value = useMemo(
    () => ({
      theme,
      setTheme,
      toggleTheme: () =>
        setTheme((current) => (current === 'dark' ? 'light' : 'dark')),
    }),
    [theme],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
