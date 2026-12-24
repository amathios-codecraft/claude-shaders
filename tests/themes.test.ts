import { describe, expect, test } from 'claude-code/testing'

import { chosen, findTheme, nextTheme, THEMES } from '../hooks/themes'
import * as abyss from '../hooks/themes/abyss'
import * as aurora from '../hooks/themes/aurora'
import * as flame from '../hooks/themes/flame'
import * as hexes from '../hooks/themes/hexes'
import * as horizon from '../hooks/themes/horizon'
import * as abyssStill from '../hooks/themes/abyss/still'
import * as auroraStill from '../hooks/themes/aurora/still'
import * as flameStill from '../hooks/themes/flame/still'
import * as hexesStill from '../hooks/themes/hexes/still'
import * as horizonStill from '../hooks/themes/horizon/still'

const ALL = {
  abyss,
  aurora,
  flame,
  hexes,
  horizon,
}
const STILLS = {
  abyss: abyssStill,
  aurora: auroraStill,
  flame: flameStill,
  hexes: hexesStill,
  horizon: horizonStill,
}

describe('themes', () => {
  test("Desktop paints every theme's colors", () => {
    expect(Object.keys(ALL).sort()).toEqual(Object.keys(THEMES).sort())
    for (const { problems } of Object.values(ALL)) {
      expect(problems.filter(line => line.startsWith("Desktop won't paint"))).toEqual([])
    }
  })

  test('every theme is dark', () => {
    for (const { look } of Object.values(THEMES)) expect(look.overrideColorScheme).toBe('dark')
  })

  test('each still image is within what the app draws', () => {
    // Many short tags can double in length when the app writes them out again.
    expect(Object.keys(STILLS).sort()).toEqual(Object.keys(THEMES).sort())
    for (const { STILL } of Object.values(STILLS)) expect(STILL.length < 55_000).toBe(true)
    // One tree may hold 100,000 characters, and the picker shows every face in one.
    const faces = Object.values(THEMES).reduce((sum, { face }) => sum + face.length + 600, 0)
    expect(faces < 90_000).toBe(true)
  })

  test('the next theme goes round, and starts from off', () => {
    const names = Object.keys(THEMES)
    expect(nextTheme('off')).toBe(names[0])
    expect(nextTheme(names.at(-1)!)).toBe(names[0])
    expect(new Set(names.map(nextTheme)).size).toBe(names.length)
  })

  test("each theme's scene is its own name", () => {
    for (const [name, theme] of Object.entries(THEMES)) {
      expect(theme.look.backdrop).toMatchObject({ scene: name })
    }
  })

  test("the pick wins until the setting changes after it", () => {
    expect(chosen(undefined, undefined)).toBe('aurora')
    expect(chosen(undefined, 'off')).toBe('off')
    expect(chosen({ theme: 'off', over: 'aurora' }, 'aurora')).toBe('off')
    expect(chosen({ theme: 'aurora', over: 'aurora' }, 'off')).toBe('off')
    expect(chosen({ theme: 'gone', over: 'aurora' }, 'aurora')).toBe('aurora')
    expect(chosen('nonsense', 'aurora')).toBe('aurora')
  })

  test('a choice saved under an old name still holds', () => {
    expect(chosen({ theme: 'hearth', over: 'aurora' }, 'aurora')).toBe('flame')
    expect(chosen(undefined, 'hearth')).toBe('flame')
    expect(findTheme('hearth')).toBe('flame')
    // Ink is gone.
    expect(chosen({ theme: 'ink', over: 'aurora' }, 'aurora')).toBe('aurora')
  })

  test('a theme is found by the start of its name', () => {
    expect(findTheme('aur')).toBe('aurora')
    expect(findTheme('event')).toBe('horizon')
    expect(findTheme('zzz')).toBe(undefined)
  })
})
