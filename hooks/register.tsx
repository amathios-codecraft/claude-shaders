import type { EngineInterface, Register } from 'claude-code'

import { type Host, LEAVING, Mood } from './mood'
import { picker, pickerButton } from './picker'
import { chosen, findTheme, menu, nextTheme, type Pick, THEMES } from './themes'

const COMMAND = 'shader'
const STORE_PICK = 'pick'

/** How long a scene takes to close (scenes/parts/door.ts). */
const LEAVE_MS = 850
/** The app plays nothing of a new theme for this long. */
const START_MS = 1000
/** How long a session stays at Off first: a scene that starts while the app still loads can come up corrupted. */
const SETTLE_MS = 3000

/** What shows in this session, and the settings' theme that /shader picks over. */
type Shown = {
  /** What was picked, and what the app was last given: they differ while a scene closes. */
  theme: string
  standing: string
  /** When `standing` was given. */
  since: number
  /** The closing under way: another object for each one. */
  leaving: object | undefined
  /** Still at Off as the session starts, and nothing was picked meanwhile. */
  isSettling: boolean
  readonly configured: string | undefined
}

async function show($: EngineInterface, shown: Shown, name: string) {
  const theme = THEMES[name]
  if (theme === undefined) return
  const { sound, ...silent } = theme.look
  // A build that takes no sound refuses the whole look: it still gets the rest,
  // unless another theme was picked while it was asked.
  const set = await $.theme.set({ ...silent, sound }).catch(() => (shown.theme === name ? $.theme.set(silent) : null))
  if (set?.isDrawn === false) $.ui.log(set.reason, { to: 'debug' })
}

/** Hands the app what is picked by now. */
async function put($: EngineInterface, shown: Shown) {
  shown.leaving = undefined
  shown.standing = shown.theme
  shown.since = await $.clock.now()
  await (shown.theme === 'off' ? $.theme.clear() : show($, shown, shown.theme))
  // The new scene may have been drawn before this knew it stands.
  $.ui.invalidate('ui.render')
}

/**
 * The app stops a scene as soon as another theme is set, then takes a second or
 * more to start that one. So the scene closes first, while it still plays, and
 * the wait passes on the calm frame it ends on. The new one opens by itself.
 */
async function swap($: EngineInterface, shown: Shown) {
  const now = await $.clock.now()
  if (shown.theme === shown.standing) {
    // Picked again on its way out: it comes back.
    shown.leaving = undefined
    $.ui.invalidate('ui.render')
    return
  }
  // The closing under way ends on whatever is picked by then.
  if (shown.leaving !== undefined) return
  // One theme stands per session, whoever set it: this clears only its own.
  if (shown.standing === 'off' || now - shown.since < START_MS) return put($, shown)
  const leaving = {}
  shown.leaving = leaving
  $.ui.invalidate('ui.render')
  $.clock.after(LEAVE_MS, () => (shown.leaving === leaving ? put($, shown) : undefined))
}

async function choose($: EngineInterface, shown: Shown, name: string) {
  shown.theme = name
  shown.isSettling = false
  const pick: Pick = { theme: name, over: shown.configured ?? null }
  // The picker's mark and the right-click row move at once, and saving holds nothing up.
  $.ui.invalidate('ui.render')
  await Promise.all([swap($, shown), $.store.set(STORE_PICK, pick)])
}

export const register: Register = (on, options) => {
  const configured = typeof options.theme === 'string' ? options.theme : undefined
  const shown: Shown = { theme: 'off', standing: 'off', since: 0, leaving: undefined, isSettling: true, configured }
  // Both are wired once the session starts, when there is a clock and a screen.
  const host: Host = { after: () => {}, changed: () => {} }
  const mood = new Mood(host)
  // The row above the input: whether the picker is open in it, and whether it would be seen.
  let isPicking = false
  let isPickerSeen = false

  on('session.start', async ($, e, next) => {
    host.after = (ms, fn) => void $.clock.after(ms, fn)
    host.changed = () => {
      if (shown.theme !== 'off') $.ui.invalidate('ui.render')
    }
    const theme = chosen(await $.store.get(STORE_PICK), configured)
    await $.command.register({
      name: COMMAND,
      description: 'Pick the living background, or turn it off',
      argumentHint: '[theme|next|on|off]',
      immediate: true,
    })
    // Then it is a switch from Off like any other.
    $.clock.after(SETTLE_MS, () => {
      if (!shown.isSettling) return
      shown.isSettling = false
      shown.theme = theme
      return swap($, shown)
    })
    return next(e)
  })

  on('command.run', { command: COMMAND }, async ($, e) => {
    const want = e.args.trim().toLowerCase()
    if (want === '') {
      if (!isPickerSeen) return { text: menu(shown.theme) }
      // The app may queue it while Claude works, so two of them must not open and close it.
      isPicking = true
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
    if (theme === undefined) return next(e)
    // The app may ask for the old scene once more after the new theme is set.
    const isLeaving = shown.leaving !== undefined || e.props.scene !== shown.standing
    return theme.draw($.ui.resolve(e), isLeaving ? { ...mood.signals(), error: LEAVING } : mood.signals())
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
    if (!isPickerSeen) return next(e)
    const turn = (isOpen: boolean) => () => {
      isPicking = isOpen
      $.ui.invalidate('ui.render')
    }
    const elements = $.ui.resolve(e)
    return isPicking
      ? picker(elements, shown.theme, name => choose($, shown, name), turn(false))
      : pickerButton(elements, shown.theme, turn(true))
  })
}
