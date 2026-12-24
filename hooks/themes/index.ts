import type { ThemeSetArgs } from 'claude-code'

import type { Signals } from '../mood'
import { abyss } from './abyss'
import { aurora } from './aurora'
import type { DesktopElements, Drawing } from './elements'
import { hearth } from './hearth'
import { horizon } from './horizon'
import { ink } from './ink'

export type Theme = {
  label: string
  /** One line for the /shader list. */
  hint: string
  /** The app's colors, glass and cues. Its scene is the theme's own name. */
  look: ThemeSetArgs
  /** The still picture: what shows where the shader can't play, and its face in the picker. */
  still: string
  draw: (elements: DesktopElements, signals: Signals) => Drawing
}

/** Every theme, by the name /shader takes. Add one here and in plugin.json's options. */
export const THEMES: Readonly<Record<string, Theme>> = { aurora, ink, abyss, horizon, hearth }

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

/** The theme after this one, round and round; the first when there is none. */
export function nextTheme(current: string): string {
  const names = Object.keys(THEMES)
  return names[(names.indexOf(current) + 1) % names.length] ?? DEFAULT_THEME
}

export function menu(current: string): string {
  const rows = Object.entries(THEMES).map(
    ([name, theme]) => `${name === current ? '▸' : ' '} ${name} · ${theme.hint}`,
  )
  return [...rows, `${current === 'off' ? '▸' : ' '} off · the app's own look`].join('\n')
}
