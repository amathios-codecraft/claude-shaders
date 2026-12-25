import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On, Register } from 'claude-code'

import { LEAVING, STUMBLE } from '../hooks/mood'
import { THEMES } from '../hooks/themes'

const PLUGIN = 'living-shaders'
const TURN = { turnId: 't1' } as const

/** The engine beneath the mod: a clock, a store, and a record of the themes set. */
function engine(on: On, stored: Record<string, unknown> = {}) {
  const clock = mock.clock(on)
  mock.store(on, stored)
  const themes: unknown[] = []
  on('command.register', () => ({ value: { command: 'shader' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('theme.set', (_, e) => {
    themes.push(e)
    return { value: { isDrawn: true, requestId: 'backdrop' } }
  })
  on('theme.clear', () => {
    themes.push('cleared')
    return { value: { isDrawn: false, reason: 'cleared' } }
  })
  on('session.state', (_, e) => ({ status: e.status }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  return { clock, themes }
}

type Clock = ReturnType<typeof mock.clock>

/** A session stays at Off for its first seconds. */
const SETTLE_MS = 3000
const begin = ($: Engine) => $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
const start = async ($: Engine, clock: Clock) => {
  await begin($)
  await clock.advance(SETTLE_MS)
}

const mount = ($: Engine, plugin = PLUGIN) =>
  $.ui.mount({
    plugin,
    component: 'Backdrop',
    requestId: 'backdrop',
    surface: 'desktop',
    props: { scene: 'aurora', plugin, glass: false },
  })

const run = ($: Engine, args: string) =>
  $.command.run({
    command: 'shader',
    args,
    origin: { kind: 'composer' },
    presentation: { isFullscreen: false, columns: 80 },
  })

const END = { answer: 'Hi', durationMs: 1, isAborted: false, ...TURN } as const

test('the backdrop follows a turn from thought to answer', async ($, on) => {
  const { clock } = engine(on)
  on('tool.call', () => ({ result: {}, text: 'no such file', isError: true }) as never)
  on('turn.step', async function* (_, e) {
    yield { kind: 'thinking', index: 0, text: 'hm' } as never
    yield { kind: 'text', index: 1, text: 'Hi' } as never
    return { turnId: e.turnId, index: e.index, answer: 'Hi', toolUses: [], stopReason: 'end_turn', usage: null }
  })
  await start($, clock)
  const ui = await mount($)
  const values = async () => (await ui.find({ type: 'Shader' }))?.props.values as Record<string, number>
  expect(await values()).toMatchObject({ think: 0, write: 0, done: 0 })

  await $.turn.start({ text: 'hello', ...TURN })
  await clock.settle()
  expect(await values()).toMatchObject({ think: 1, done: 0 })

  await $.tool.call({ tool: 'Bash', command: 'cat nope' })
  await clock.settle()
  expect(await values()).toMatchObject({ think: 1, tool: 0, error: STUMBLE, pulse: 1 })
  await clock.advance(4000)
  expect(await values()).toMatchObject({ error: 0 })

  // Every chunk and the result come through as they were.
  const stream = $.turn.step({ ...TURN, index: 0, model: 'claude-opus-5-6', messageCount: 1 } as never)
  const kinds: string[] = []
  let step = await stream.next()
  for (; !step.done; step = await stream.next()) kinds.push(step.value.kind)
  expect(kinds).toEqual(['thinking', 'text'])
  expect(step.value).toMatchObject({ answer: 'Hi', stopReason: 'end_turn' })
  await clock.settle()
  expect(await values()).toMatchObject({ think: 0, write: 1 })

  await $.turn.complete({ ...END, reason: 'answer' })
  await clock.settle()
  expect(await values()).toMatchObject({ think: 0, write: 0, done: 1 })
  await ui.unmount()
})

test('a permission prompt and a failed turn show', async ($, on) => {
  const { clock } = engine(on)
  await start($, clock)
  const ui = await mount($)
  const values = async () => (await ui.find({ type: 'Shader' }))?.props.values
  await $.turn.start({ text: 'hello', ...TURN })
  await $.session.state({ status: 'waiting', waitingFor: 'permission prompt' })
  await clock.settle()
  expect(await values()).toMatchObject({ wait: 1 })
  await $.session.state({ status: 'busy' })
  await $.turn.complete({ ...END, reason: 'error' })
  await clock.settle()
  expect(await values()).toMatchObject({ wait: 0, error: 1, done: 0 })
  await ui.unmount()
})

test('/shader lists, turns off, turns on, and remembers', async ($, on) => {
  const { clock, themes } = engine(on)
  await start($, clock)
  expect(themes).toHaveLength(1)
  expect((await run($, '')).text).toMatch(/▸ aurora/)
  expect((await run($, 'nope')).text).toMatch(/No theme called "nope"/)
  await run($, 'off')
  expect(themes.at(-1)).toBe('cleared')
  await run($, 'off')
  expect(themes).toHaveLength(2)
  await run($, 'aur')
  expect(themes.at(-1)).toMatchObject({ backdrop: { scene: 'aurora' } })
})

test('a session starts at Off, then switches to its theme', async ($, on) => {
  const { clock, themes } = engine(on, { pick: { theme: 'flame', over: 'aurora' } })
  emptyBand(on)
  await begin($)
  const ui = await band($)
  const label = async () => (await ui.find({ key: 'open' }))?.props.label
  await clock.advance(SETTLE_MS - 1)
  expect(themes).toHaveLength(0)
  expect(await label()).toBe('Background: Off')
  const picture = async () => String((await ui.find({ type: 'Svg' }))?.props.source)
  const off = await picture()
  await clock.advance(1)
  await clock.settle()
  expect(themes).toHaveLength(1)
  expect(themes.at(-1)).toMatchObject({ backdrop: { scene: 'flame' } })
  expect(await label()).toBe('Background: Flame')
  expect(await picture()).not.toBe(off)
  await ui.unmount()
})

for (const [name, sets] of [['wind', 1], ['off', 0]] as const) {
  test(`a pick in the first seconds stands: ${name}`, async ($, on) => {
    const { clock, themes } = engine(on)
    await begin($)
    await run($, name)
    await clock.advance(SETTLE_MS * 2)
    expect(themes).toHaveLength(sets)
    if (sets > 0) expect(themes.at(-1)).toMatchObject({ backdrop: { scene: name } })
  })
}

test('a session that was turned off sets no theme', async ($, on) => {
  const { clock, themes } = engine(on, { pick: { theme: 'off', over: 'aurora' } })
  await start($, clock)
  expect(themes).toHaveLength(0)
})

test('a right click on bare ground moves to the next theme', async ($, on) => {
  const { clock, themes } = engine(on)
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })
  await start($, clock)
  const open = (props: object) =>
    $.ui.mount({ plugin: PLUGIN, component: 'ContextMenu', requestId: 'menu', surface: 'desktop', props })

  const menu = await open({})
  expect((await menu.find({ key: 'next-background' }))?.text).toMatch(/Next background Hexes/)
  await menu.press({ key: 'next-background' })
  await clock.settle()
  expect(themes.at(-1)).toMatchObject({ backdrop: { scene: 'hexes' } })
  expect((await menu.find({ key: 'next-background' }))?.text).toMatch(/Abyss/)
  await menu.unmount()

  const onLink = await open({ link: { href: 'https://example.com/' } })
  expect(await onLink.find({ key: 'next-background' })).toBe(undefined)
  await onLink.unmount()
})

test('a build that takes no sound still gets the look', async ($, on) => {
  const seen: { sound?: unknown }[] = []
  on('theme.set', (_, e, next) => {
    seen.push(e as { sound?: unknown })
    if ((e as { sound?: unknown }).sound !== undefined) throw new Error('unknown attribute sound')
    return { value: { isDrawn: true, requestId: 'backdrop' } }
  })
  on('command.register', () => ({ value: { command: 'shader' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  mock.store(on)
  const clock = mock.clock(on)
  await start($, clock)
  expect(seen.at(-1)?.sound).toBe(undefined)
  expect(seen.at(-1)).toMatchObject({ backdrop: { scene: 'aurora' } })
})

test('a scene closes before the next theme is set, and before Off', async ($, on) => {
  const { clock, themes } = engine(on)
  await start($, clock)
  const ui = await mount($)
  const error = async () => ((await ui.find({ type: 'Shader' }))?.props.values as Record<string, number>).error
  await clock.advance(5000)
  expect(await error()).toBe(0)

  await run($, 'flame')
  await clock.settle()
  expect(await error()).toBe(LEAVING)
  expect(themes).toHaveLength(1)
  // The pick changes on the way: only the last one is set.
  await run($, 'smoke')
  await clock.advance(1000)
  expect(themes).toHaveLength(2)
  expect(themes.at(-1)).toMatchObject({ backdrop: { scene: 'smoke' } })
  // The old scene stays closed if it is drawn once more.
  expect(await error()).toBe(LEAVING)

  // Nothing of Smoke plays yet, so there is nothing to close.
  await run($, 'aurora')
  await clock.settle()
  expect(themes.at(-1)).toMatchObject({ backdrop: { scene: 'aurora' } })
  expect(await error()).toBe(0)

  await clock.advance(5000)
  await run($, 'off')
  await clock.settle()
  expect(await error()).toBe(LEAVING)
  expect(themes).toHaveLength(3)
  // Back before it was gone.
  await run($, 'aurora')
  await clock.settle()
  expect(await error()).toBe(0)
  await clock.advance(5000)
  expect(themes).toHaveLength(3)

  await run($, 'off')
  await clock.advance(1000)
  expect(themes.at(-1)).toBe('cleared')
  await ui.unmount()
})

test('every theme draws its own shader over its own still', async ($, on) => {
  const { clock } = engine(on)
  await start($, clock)
  const stills = new Set<unknown>()
  for (const scene of Object.keys(THEMES)) {
    const ui = await $.ui.mount({
      plugin: PLUGIN,
      component: 'Backdrop',
      requestId: 'backdrop',
      surface: 'desktop',
      props: { scene, plugin: PLUGIN, glass: false },
    })
    expect(await ui.find({ type: 'Shader' })).toBeDefined()
    stills.add((await ui.find({ type: 'Svg' }))?.props.source)
    await ui.unmount()
  }
  expect(stills.size).toBe(Object.keys(THEMES).length)
})

/** The space above the input, over what the engine and other mods answer there. */
const band = ($: Engine, props: object = {}) =>
  $.ui.mount({
    plugin: PLUGIN,
    component: 'AbovePrompt',
    requestId: 'band',
    surface: 'desktop',
    props: {
      hasSurvey: false,
      isCollapsed: false,
      isWorking: false,
      maxRows: 20,
      bodyColumns: 100,
      scroll: { offset: 0, bodyRows: 20 },
      view: {},
      ...props,
    },
  } as never)

const emptyBand = (on: On) =>
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })

test('/shader opens a picker above the input, and a click switches', async ($, on) => {
  const { clock, themes } = engine(on)
  emptyBand(on)
  await start($, clock)
  const ui = await band($)
  const pictures = async () => (await ui.findAll({ type: 'Svg' })).length
  // The button has one of its own.
  expect(await pictures()).toBe(1)

  expect((await run($, '')).text).toBe(undefined)
  await clock.settle()
  expect(await pictures()).toBe(Object.keys(THEMES).length + 1)
  // Off comes first, in its own place.
  expect((await ui.findAll({ type: 'Svg' }))[0]?.props.alt).toBe('Off')
  const current = async () => (await ui.findAll({ type: 'Svg' })).map(found => String(found.props.alt)).filter(alt => alt.includes('showing now'))
  expect(await current()).toEqual(['Aurora, showing now'])

  await ui.press({ key: 'abyss' })
  await clock.settle()
  expect(themes.at(-1)).toMatchObject({ backdrop: { scene: 'abyss' } })
  expect(await current()).toEqual(['Abyss, showing now'])
  await ui.press({ key: 'off' })
  await clock.settle()
  expect(themes.at(-1)).toBe('cleared')
  expect(await current()).toEqual(['Off, showing now'])

  await ui.press({ key: 'close' })
  await clock.settle()
  expect(await pictures()).toBe(1)
  await ui.unmount()
})

test('the picker stays open while Claude works, and a click there switches at once', async ($, on) => {
  const { clock, themes } = engine(on)
  emptyBand(on)
  await start($, clock)
  const ui = await band($)
  const isOpen = async () => (await ui.find({ key: 'close' })) !== undefined
  // The app queues what is typed while Claude works: two in a row still open it.
  await run($, '')
  await run($, '')
  await clock.settle()
  expect(await isOpen()).toBe(true)
  await $.turn.start({ text: 'hello', ...TURN })
  await clock.advance(5000)
  expect(await isOpen()).toBe(true)
  await ui.press({ key: 'wind' })
  await clock.advance(1000)
  expect(themes.at(-1)).toMatchObject({ backdrop: { scene: 'wind' } })
  await ui.press({ key: 'close' })
  await clock.settle()
  expect(await isOpen()).toBe(false)
  await ui.unmount()
})

test('the button above the input names the theme, and opens the picker while Claude works', async ($, on) => {
  const { clock, themes } = engine(on)
  emptyBand(on)
  await start($, clock)
  const ui = await band($)
  const label = async () => (await ui.find({ key: 'open' }))?.props.label
  expect(await label()).toBe('Background: Aurora')
  await $.turn.start({ text: 'hello', ...TURN })

  await ui.press({ key: 'open' })
  await clock.settle()
  // The picker takes the button's place, and gives it back.
  expect(await label()).toBe(undefined)
  await ui.press({ key: 'wind' })
  await clock.advance(1000)
  expect(themes.at(-1)).toMatchObject({ backdrop: { scene: 'wind' } })
  await ui.press({ key: 'close' })
  await clock.settle()
  expect(await label()).toBe('Background: Wind')

  // Off keeps the button: it is the way back.
  await ui.press({ key: 'open' })
  await clock.settle()
  await ui.press({ key: 'off' })
  await clock.settle()
  await ui.press({ key: 'close' })
  await clock.settle()
  expect(await label()).toBe('Background: Off')
  await ui.unmount()
})

for (const props of [{ isCollapsed: true }, { hasSurvey: true }]) {
  test(`/shader lists the themes when the picker can't be seen: ${Object.keys(props)}`, async ($, on) => {
    const { clock } = engine(on)
    emptyBand(on)
    await start($, clock)
    const ui = await band($, props)
    expect((await run($, '')).text).toMatch(/▸ aurora/)
    await clock.settle()
    expect(await ui.find({ key: 'close' })).toBe(undefined)
    expect(await ui.find({ key: 'open' })).toBe(undefined)
    await ui.unmount()
  })
}

const neighbour: Register = on => {
  on('ui.render', { component: 'AbovePrompt' }, ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text key="story">a cartoon</Text>
  })
}

test("the picker shares the space with another mod's row", { plugins: [{ name: 'neighbour', register: neighbour }] }, async ($, on) => {
  const { clock } = engine(on)
  emptyBand(on)
  await start($, clock)
  const ui = await band($)
  await run($, '')
  await clock.settle()
  const texts = async () => (await ui.findAll({ type: 'Text' })).map(found => found.text)
  expect(await texts()).toContain('a cartoon')
  expect(await ui.find({ key: 'hexes' })).toBeDefined()
  await ui.press({ key: 'close' })
  await clock.settle()
  expect(await texts()).toContain('a cartoon')
  expect(await ui.find({ key: 'hexes' })).toBe(undefined)
  await ui.unmount()
})

test('a switch waits for neither the save nor the app', async ($, on) => {
  const asked: string[] = []
  const never = new Promise<never>(() => {})
  on('command.register', () => ({ value: { command: 'shader' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('store.get', () => ({ value: undefined }))
  on('store.set', () => never)
  on('theme.set', (_, e) => {
    asked.push((e as { backdrop: { scene: string } }).backdrop.scene)
    return asked.length === 1 ? { value: { isDrawn: true, requestId: 'backdrop' } } : never
  })
  const clock = mock.clock(on)
  emptyBand(on)
  await start($, clock)
  const ui = await band($)
  await run($, '')
  await clock.settle()
  void ui.press({ key: 'flame' }).catch(() => {})
  await clock.settle()
  expect(asked).toEqual(['aurora', 'flame'])
  const alts = (await ui.findAll({ type: 'Svg' })).map(found => found.props.alt)
  expect(alts).toContain('Flame, showing now')
  await ui.unmount()
})
