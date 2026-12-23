import { describe, expect, test } from 'claude-code/testing'

import { chosen, findTheme, nextTheme, THEMES } from '../hooks/themes'
import * as abyss from '../hooks/themes/abyss'
import { STILL as abyssStill } from '../hooks/themes/abyss/still'
import * as aurora from '../hooks/themes/aurora'
import { STILL as auroraStill } from '../hooks/themes/aurora/still'
import * as hearth from '../hooks/themes/hearth'
import { STILL as hearthStill } from '../hooks/themes/hearth/still'
import * as horizon from '../hooks/themes/horizon'
import { STILL as horizonStill } from '../hooks/themes/horizon/still'
import * as ink from '../hooks/themes/ink'
import { STILL as inkStill } from '../hooks/themes/ink/still'

const ALL = { abyss, aurora, hearth, horizon, ink }
const STILLS = { abyssStill, auroraStill, hearthStill, horizonStill, inkStill }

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
    for (const still of Object.values(STILLS)) expect(still.length < 55_000).toBe(true)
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

  test('a theme is found by the start of its name', () => {
    expect(findTheme('aur')).toBe('aurora')
    expect(findTheme('zzz')).toBe(undefined)
  })
})
