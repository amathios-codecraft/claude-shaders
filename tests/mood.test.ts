import { describe, expect, test } from 'claude-code/testing'

import { BEAT_MS, Mood, STUMBLE, STUMBLE_MS } from '../hooks/mood'

/** A mood on a clock of its own, counting the redraws it asks for. */
function stage() {
  let now = 0
  let draws = 0
  let timers: { due: number; fn: () => void }[] = []
  const mood = new Mood({
    after: (ms, fn) => void timers.push({ due: now + ms, fn }),
    changed: () => void (draws += 1),
  })
  const advance = (ms: number) => {
    const until = now + ms
    for (;;) {
      const next = timers.filter(t => t.due <= until).sort((a, b) => a.due - b.due)[0]
      if (next === undefined) break
      timers = timers.filter(t => t !== next)
      now = next.due
      next.fn()
    }
    now = until
  }
  return { mood, advance, draws: () => draws }
}

describe('mood', () => {
  test('a turn thinks, writes, then is done until the next one', () => {
    const { mood } = stage()
    mood.turnStarted()
    expect(mood.signals().think).toBe(1)
    mood.writing()
    expect(mood.signals()).toEqual({ think: 0, write: 1, tool: 0, wait: 0, error: 0, done: 0, pulse: 0, agents: 0 })
    mood.turnEnded('answer')
    mood.session('idle')
    expect(mood.signals().write).toBe(0)
    expect(mood.signals().done).toBe(1)
    mood.turnStarted()
    expect(mood.signals().done).toBe(0)
  })

  test('a stream of chunks asks for one redraw', () => {
    const { mood, draws } = stage()
    mood.turnStarted()
    const before = draws()
    for (let i = 0; i < 500; i++) mood.writing()
    expect(draws() - before).toBe(1)
  })

  test('a failed tool shows for a while, and a newer one starts it over', () => {
    const { mood, advance } = stage()
    mood.turnStarted()
    mood.toolStarted('a')
    mood.toolEnded('a', true)
    expect(mood.signals().error).toBe(STUMBLE)
    advance(STUMBLE_MS - 500)
    mood.toolStarted('b')
    mood.toolEnded('b', true)
    advance(1000)
    expect(mood.signals().error).toBe(STUMBLE)
    advance(STUMBLE_MS)
    expect(mood.signals().error).toBe(0)
  })

  test('a failed turn stays red until the next one', () => {
    const { mood, advance } = stage()
    mood.turnStarted()
    mood.turnEnded('error')
    advance(60_000)
    expect(mood.signals().error).toBe(1)
    mood.turnStarted()
    expect(mood.signals().error).toBe(0)
  })

  test('a stopped turn just goes calm', () => {
    const { mood } = stage()
    mood.turnStarted()
    mood.toolStarted('a')
    mood.turnEnded('aborted')
    mood.toolEnded('a', true)
    expect(mood.signals()).toEqual({ think: 0, write: 0, tool: 0, wait: 0, error: 0, done: 0, pulse: 1, agents: 0 })
  })

  test('a burst of tools beats once now and once more, never faster', () => {
    const { mood, advance } = stage()
    mood.turnStarted()
    for (let i = 0; i < 20; i++) mood.toolStarted(`t${i}`)
    expect(mood.signals().pulse).toBe(1)
    advance(BEAT_MS - 1)
    expect(mood.signals().pulse).toBe(1)
    advance(1)
    expect(mood.signals().pulse).toBe(0)
    advance(BEAT_MS * 5)
    expect(mood.signals().pulse).toBe(0)
  })

  test('waiting shows over the tool that asked, and passes', () => {
    const { mood } = stage()
    mood.turnStarted()
    mood.toolStarted('a')
    mood.session('waiting')
    expect(mood.signals().wait).toBe(1)
    mood.session('busy')
    expect(mood.signals().wait).toBe(0)
    expect(mood.signals().tool).toBe(1)
  })

  test('shows four agents at most, and none once idle', () => {
    const { mood } = stage()
    for (const id of ['a', 'b', 'c', 'd', 'e', 'f']) mood.agentStarted(id)
    expect(mood.signals().agents).toBe(4)
    mood.agentEnded('a')
    mood.agentEnded('b')
    mood.agentEnded('c')
    expect(mood.signals().agents).toBe(3)
    mood.session('idle')
    expect(mood.signals().agents).toBe(0)
  })
})
