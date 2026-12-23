import { describe, expect, test } from 'claude-code/testing'

import { chosen, findTheme, THEMES } from '../hooks/themes'
import { problems } from '../hooks/themes/aurora'
import { STILL } from '../hooks/themes/aurora/still'

describe('themes', () => {
  test("Desktop paints Aurora's colors", () => {
    expect(problems.filter(line => line.startsWith("Desktop won't paint"))).toEqual([])
  })

  test('the still image is within what the app draws', () => {
    // Many short tags can double in length when the app writes them out again.
    expect(STILL.length < 55_000).toBe(true)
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
