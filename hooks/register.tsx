import type { EngineInterface, Register } from 'claude-code'

import { type Host, Mood } from './mood'
import { picker } from './picker'
import { chosen, findTheme, menu, nextTheme, type Pick, THEMES } from './themes'

const COMMAND = 'shader'
const STORE_PICK = 'pick'

/** What shows in this session, and the settings' theme that /shader picks over. */
type Shown = { theme: string; readonly configured: string | undefined }

async function show($: EngineInterface, shown: Shown, name: string) {
  const theme = THEMES[name]
  if (theme === undefined) return
  const { sound, ...silent } = theme.look
  // A build that takes no sound refuses the whole look: it still gets the rest,
  // unless another theme was picked while it was asked.
  const set = await $.theme.set({ ...silent, sound }).catch(() => (shown.theme === name ? $.theme.set(silent) : null))
  if (set?.isDrawn === false) $.ui.log(set.reason, { to: 'debug' })
}

async function choose($: EngineInterface, shown: Shown, name: string) {
  const wasOn = shown.theme !== 'off'
  shown.theme = name
  const pick: Pick = { theme: name, over: shown.configured ?? null }
  // The picker's mark and the right-click row move at once, and saving holds nothing up.
  $.ui.invalidate('ui.render')
  await Promise.all([
    // One theme stands per session, whoever set it: clear only when it was ours.
    name !== 'off' ? show($, shown, name) : wasOn ? $.theme.clear() : undefined,
    $.store.set(STORE_PICK, pick),
  ])
}

export const register: Register = (on, options) => {
  const configured = typeof options.theme === 'string' ? options.theme : undefined
  const shown: Shown = { theme: chosen(undefined, configured), configured }
  // Both are wired once the session starts, when there is a clock and a screen.
  const host: Host = { after: () => {}, changed: () => {} }
  const mood = new Mood(host)
  // The row above the input: whether /shader opened it, and whether it would be seen.
  let isPicking = false
  let isPickerSeen = false

  on('session.start', async ($, e, next) => {
    host.after = (ms, fn) => void $.clock.after(ms, fn)
    host.changed = () => {
      if (shown.theme !== 'off') $.ui.invalidate('ui.render')
    }
    shown.theme = chosen(await $.store.get(STORE_PICK), configured)
    await $.command.register({
      name: COMMAND,
      description: 'Pick the living background, or turn it off',
      argumentHint: `[${[...Object.keys(THEMES), 'next', 'off'].join('|')}]`,
      immediate: true,
    })
    await show($, shown, shown.theme)
    return next(e)
  })

  on('command.run', { command: COMMAND }, async ($, e) => {
    const want = e.args.trim().toLowerCase()
    if (want === '') {
      if (!isPickerSeen) return { text: menu(shown.theme) }
      isPicking = !isPicking
      $.ui.invalidate('ui.render')
      // Typed on a phone, the row opens on the desktop: say it there too.
      return e.origin.kind === 'bridge' ? { text: menu(shown.theme) } : {}
    }

    // Bare "on" goes back to the settings' theme, or the first one if that is off.
    const fallback = chosen(undefined, configured)
    const name =
      want === 'off'
        ? 'off'
        : want === 'on'
          ? fallback === 'off' ? nextTheme('off') : fallback
          : want === 'next' ? nextTheme(shown.theme) : findTheme(want)
    if (name === undefined) return { text: `No theme called "${want}".\n${menu(shown.theme)}` }

    await choose($, shown, name)
    return {
      text:
        name === 'off'
          ? `The living background is off. /${COMMAND} on brings it back.`
          : `The background is now ${THEMES[name]?.label}.`,
    }
  })

  // --- What Claude is doing ------------------------------------------------

  on('turn.start', ($, e, next) => {
    if (e.agentId === undefined) {
      mood.turnStarted()
      // A message sent is a theme settled on.
      if (isPicking) {
        isPicking = false
        $.ui.invalidate('ui.render')
      }
    } else mood.agentStarted(e.agentId)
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

  on('ui.render', { component: 'ContextMenu' }, ($, e, next) => {
    // Only on bare ground: a menu on a link, code or a selection is about that.
    const { link, code, selection } = e.props
    if (link !== undefined || code !== undefined || selection !== undefined) return next(e)
    const { Button, Text } = $.ui.resolve(e)
    const name = nextTheme(shown.theme)
    return (
      <Button key="next-background" onPress={() => choose($, shown, name)}>
        {shown.theme === 'off' ? 'Show the living background' : 'Next background'} <Text dimColor>{THEMES[name]?.label}</Text>
      </Button>
    )
  })

  on('ui.render', { component: 'AbovePrompt' }, ($, e, next) => {
    if (e.surface !== 'desktop') return next(e)
    isPickerSeen = !e.props.hasSurvey && !e.props.isCollapsed
    if (!isPicking || !isPickerSeen) return next(e)
    const close = () => {
      isPicking = false
      $.ui.invalidate('ui.render')
    }
    return picker($.ui.resolve(e), shown.theme, name => choose($, shown, name), close)
  })
}
