import type { ThemeSetArgs } from 'claude-code'

import type { Signals } from '../mood'
import type { DesktopElements, Drawing } from './elements'
import { abyss } from './abyss'
import { aurora } from './aurora'
import { bioluminescence } from './bioluminescence'
import { bubbles } from './bubbles'
import { caustics } from './caustics'
import { clouds } from './clouds'
import { contours } from './contours'
import { embers } from './embers'
import { ferrofluid } from './ferrofluid'
import { flame } from './flame'
import { galaxies } from './galaxies'
import { glass } from './glass'
import { glyphs } from './glyphs'
import { hexes } from './hexes'
import { horizon } from './horizon'
import { lightning } from './lightning'
import { murmuration } from './murmuration'
import { oilslick } from './oilslick'
import { sand } from './sand'
import { smoke } from './smoke'
import { wind } from './wind'

export type Theme = {
  label: string
  /** One line for the /shader list. */
  hint: string
  /** The app's colors, glass and cues. Its scene is the theme's own name. */
  look: ThemeSetArgs
  /** A small still picture, for its tile in the picker. */
  face: string
  /** Its shader, over a still picture for where that can't play. */
  draw: (elements: DesktopElements, signals: Signals) => Drawing
}

/** Every theme, by the name /shader takes. Add one here and in plugin.json's options. */
export const THEMES: Readonly<Record<string, Theme>> = {
  aurora,
  hexes,
  abyss,
  horizon,
  flame,
  glass,
  smoke,
  contours,
  caustics,
  oilslick,
  ferrofluid,
  clouds,
  glyphs,
  lightning,
  sand,
  embers,
  wind,
  bubbles,
  bioluminescence,
  murmuration,
  galaxies,
}

/** Themes that go by another name now. A choice saved under the old one still holds. */
const RENAMED: Readonly<Record<string, string>> = { hearth: 'flame' }
const today = (name: string) => (Object.hasOwn(RENAMED, name) ? RENAMED[name]! : name)

export const DEFAULT_THEME = 'aurora'

/** What /shader last picked, and the settings' theme it was picked over. */
export type Pick = { theme: string; over: string | null }

const isKnown = (name: string) => name === 'off' || Object.hasOwn(THEMES, name)

/** The theme to show: /shader's pick, until the setting is changed after it. */
export function chosen(pick: unknown, configured: string | undefined): string {
  const { theme, over } = (typeof pick === 'object' && pick !== null ? pick : {}) as Partial<Pick>
  if (typeof theme === 'string' && isKnown(today(theme)) && over === (configured ?? null)) return today(theme)
  return configured !== undefined && isKnown(today(configured)) ? today(configured) : DEFAULT_THEME
}

/** A theme by its name, or the start of it or of its label. */
export function findTheme(want: string): string | undefined {
  const names = Object.keys(THEMES)
  return (
    names.find(name => name === today(want)) ??
    names.find(name => name.startsWith(want)) ??
    names.find(name => THEMES[name]!.label.toLowerCase().startsWith(want))
  )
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
