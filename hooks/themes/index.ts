import type { ThemeSetArgs } from 'claude-code'

import type { Signals } from '../mood'
import { aurora } from './aurora'
import type { DesktopElements, Drawing } from './elements'

export type Theme = {
  label: string
  /** One line for the /shader list. */
  hint: string
  /** The app's colors and glass. Its scene is the theme's own name. */
  look: ThemeSetArgs
  draw: (elements: DesktopElements, signals: Signals) => Drawing
}

/** Every theme, by the name /shader takes. Add one here and in plugin.json's options. */
export const THEMES: Readonly<Record<string, Theme>> = { aurora }

export const DEFAULT_THEME = 'aurora'

/** What /shader last picked, and the settings' theme it was picked over. */
export type Pick = { theme: string; over: string | null }

const isKnown = (name: string) => name === 'off' || Object.hasOwn(THEMES, name)

/** The theme to show: /shader's pick, until the setting is changed after it. */
export function chosen(pick: unknown, configured: string | undefined): string {
  const { theme, over } = (typeof pick === 'object' && pick !== null ? pick : {}) as Partial<Pick>
  if (typeof theme === 'string' && isKnown(theme) && over === (configured ?? null)) return theme
  return configured !== undefined && isKnown(configured) ? configured : DEFAULT_THEME
}

/** A theme by its name or the start of it. */
export function findTheme(want: string): string | undefined {
  const names = Object.keys(THEMES)
  return names.find(name => name === want) ?? names.find(name => name.startsWith(want))
}

export function menu(current: string): string {
  const rows = Object.entries(THEMES).map(
    ([name, theme]) => `${name === current ? '▸' : ' '} ${name} · ${theme.hint}`,
  )
  return [...rows, `${current === 'off' ? '▸' : ' '} off · the app's own look`].join('\n')
}
