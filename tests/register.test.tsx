import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'

import { STUMBLE } from '../hooks/mood'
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

const start = ($: Engine) => $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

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
  await start($)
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
  await start($)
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
  const { themes } = engine(on)
  await start($)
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

test('a session that was turned off sets no theme', async ($, on) => {
  const { themes } = engine(on, { pick: { theme: 'off', over: 'aurora' } })
  await start($)
  expect(themes).toHaveLength(0)
})

test('a right click on bare ground moves to the next theme', async ($, on) => {
  const { clock, themes } = engine(on)
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })
  await start($)
  const open = (props: object) =>
    $.ui.mount({ plugin: PLUGIN, component: 'ContextMenu', requestId: 'menu', surface: 'desktop', props })

  const menu = await open({})
  expect((await menu.find({ key: 'next-background' }))?.text).toMatch(/Next background Ink/)
  await menu.press({ key: 'next-background' })
  await clock.settle()
  expect(themes.at(-1)).toMatchObject({ backdrop: { scene: 'ink' }, overrideColorScheme: 'light' })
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
  mock.clock(on)
  await start($)
  expect(seen.at(-1)?.sound).toBe(undefined)
  expect(seen.at(-1)).toMatchObject({ backdrop: { scene: 'aurora' } })
})

test('every theme draws its own shader over its own still', async ($, on) => {
  engine(on)
  await start($)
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
