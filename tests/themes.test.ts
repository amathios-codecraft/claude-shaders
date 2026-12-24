import { describe, expect, test } from 'claude-code/testing'

import { chosen, findTheme, nextTheme, THEMES } from '../hooks/themes'
import * as abyss from '../hooks/themes/abyss'
import * as aurora from '../hooks/themes/aurora'
import * as bioluminescence from '../hooks/themes/bioluminescence'
import * as bubbles from '../hooks/themes/bubbles'
import * as caustics from '../hooks/themes/caustics'
import * as clouds from '../hooks/themes/clouds'
import * as contours from '../hooks/themes/contours'
import * as embers from '../hooks/themes/embers'
import * as ferrofluid from '../hooks/themes/ferrofluid'
import * as flame from '../hooks/themes/flame'
import * as galaxies from '../hooks/themes/galaxies'
import * as glass from '../hooks/themes/glass'
import * as glyphs from '../hooks/themes/glyphs'
import * as hexes from '../hooks/themes/hexes'
import * as horizon from '../hooks/themes/horizon'
import * as lightning from '../hooks/themes/lightning'
import * as murmuration from '../hooks/themes/murmuration'
import * as oilslick from '../hooks/themes/oilslick'
import * as sand from '../hooks/themes/sand'
import * as smoke from '../hooks/themes/smoke'
import * as wind from '../hooks/themes/wind'
import * as abyssStill from '../hooks/themes/abyss/still'
import * as auroraStill from '../hooks/themes/aurora/still'
import * as bioluminescenceStill from '../hooks/themes/bioluminescence/still'
import * as bubblesStill from '../hooks/themes/bubbles/still'
import * as causticsStill from '../hooks/themes/caustics/still'
import * as cloudsStill from '../hooks/themes/clouds/still'
import * as contoursStill from '../hooks/themes/contours/still'
import * as embersStill from '../hooks/themes/embers/still'
import * as ferrofluidStill from '../hooks/themes/ferrofluid/still'
import * as flameStill from '../hooks/themes/flame/still'
import * as galaxiesStill from '../hooks/themes/galaxies/still'
import * as glassStill from '../hooks/themes/glass/still'
import * as glyphsStill from '../hooks/themes/glyphs/still'
import * as hexesStill from '../hooks/themes/hexes/still'
import * as horizonStill from '../hooks/themes/horizon/still'
import * as lightningStill from '../hooks/themes/lightning/still'
import * as murmurationStill from '../hooks/themes/murmuration/still'
import * as oilslickStill from '../hooks/themes/oilslick/still'
import * as sandStill from '../hooks/themes/sand/still'
import * as smokeStill from '../hooks/themes/smoke/still'
import * as windStill from '../hooks/themes/wind/still'

const ALL = {
  abyss,
  aurora,
  bioluminescence,
  bubbles,
  caustics,
  clouds,
  contours,
  embers,
  ferrofluid,
  flame,
  galaxies,
  glass,
  glyphs,
  hexes,
  horizon,
  lightning,
  murmuration,
  oilslick,
  sand,
  smoke,
  wind,
}
const STILLS = {
  abyss: abyssStill,
  aurora: auroraStill,
  bioluminescence: bioluminescenceStill,
  bubbles: bubblesStill,
  caustics: causticsStill,
  clouds: cloudsStill,
  contours: contoursStill,
  embers: embersStill,
  ferrofluid: ferrofluidStill,
  flame: flameStill,
  galaxies: galaxiesStill,
  glass: glassStill,
  glyphs: glyphsStill,
  hexes: hexesStill,
  horizon: horizonStill,
  lightning: lightningStill,
  murmuration: murmurationStill,
  oilslick: oilslickStill,
  sand: sandStill,
  smoke: smokeStill,
  wind: windStill,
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
