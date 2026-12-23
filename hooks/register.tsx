import type { EngineInterface, Register } from 'claude-code'

import { type Host, Mood } from './mood'
import { chosen, findTheme, menu, type Pick, THEMES } from './themes'

const COMMAND = 'shader'
const STORE_PICK = 'pick'

async function show($: EngineInterface, name: string) {
  const theme = THEMES[name]
  if (theme === undefined) return
  const set = await $.theme.set(theme.look)
  if (!set.isDrawn) $.ui.log(set.reason, { to: 'debug' })
}

export const register: Register = (on, options) => {
  const configured = typeof options.theme === 'string' ? options.theme : undefined
  let current = chosen(undefined, configured)
  // Both are wired once the session starts, when there is a clock and a screen.
  const host: Host = { after: () => {}, changed: () => {} }
  const mood = new Mood(host)

  on('session.start', async ($, e, next) => {
    host.after = (ms, fn) => void $.clock.after(ms, fn)
    host.changed = () => {
      if (current !== 'off') $.ui.invalidate('ui.render')
    }
    current = chosen(await $.store.get(STORE_PICK), configured)
    await $.command.register({
      name: COMMAND,
      description: 'Pick the living background, or turn it off',
      argumentHint: `[${[...Object.keys(THEMES), 'off'].join('|')}]`,
      immediate: true,
    })
    await show($, current)
    return next(e)
  })

  on('command.run', { command: COMMAND }, async ($, e) => {
    const want = e.args.trim().toLowerCase()
    if (want === '') return { text: menu(current) }

    // Bare "on" goes back to the settings' theme, or the first one if that is off.
    const fallback = chosen(undefined, configured)
    const name =
      want === 'off' ? 'off' : want === 'on' ? (fallback === 'off' ? Object.keys(THEMES)[0] : fallback) : findTheme(want)
    if (name === undefined) return { text: `No theme called "${want}".\n${menu(current)}` }

    const wasOn = current !== 'off'
    current = name
    const pick: Pick = { theme: name, over: configured ?? null }
    await $.store.set(STORE_PICK, pick)

    if (name === 'off') {
      // One theme stands per session, whoever set it: clear only when it was ours.
      if (wasOn) await $.theme.clear()
      return { text: `The living background is off. /${COMMAND} on brings it back.` }
    }
    await show($, current)
    return { text: `The background is now ${THEMES[name]?.label}.` }
  })

  // --- What Claude is doing ------------------------------------------------

  on('turn.start', ($, e, next) => {
    if (e.agentId === undefined) mood.turnStarted()
    else mood.agentStarted(e.agentId)
    return next(e)
  })

  on('turn.step', async function* ($, e, next) {
    // Every chunk goes on untouched. Only its kind is read.
    if (e.agentId !== undefined) return yield* next(e)
    const stream = next(e)
    for await (const chunk of stream) {
      if (chunk.kind === 'thinking') mood.thinking()
      else if (chunk.kind === 'text') mood.writing()
      yield chunk
    }
    return await stream.result
  })

  on('tool.call', async ($, e, next) => {
    if (e.agentId !== undefined) return next(e)
    mood.toolStarted(e.tool_use_id)
    try {
      const ran = await next(e)
      // A call the person or a rule refused is an answer, not a failure.
      mood.toolEnded(e.tool_use_id, ran.deny === undefined && ran.isError === true)
      return ran
    } catch (error) {
      mood.toolEnded(e.tool_use_id, true)
      throw error
    }
  })

  on('turn.complete', ($, e, next) => {
    if (e.agentId === undefined) mood.turnEnded(e.reason)
    else mood.agentEnded(e.agentId)
    return next(e)
  })

  on('session.state', ($, e, next) => {
    mood.session(e.status)
    return next(e)
  })

  // --- The drawing ---------------------------------------------------------

  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    if (e.surface !== 'desktop' || e.props.plugin !== $.plugin.name) return next(e)
    const theme = THEMES[e.props.scene]
    return theme === undefined ? next(e) : theme.draw($.ui.resolve(e), mood.signals())
  })
}
