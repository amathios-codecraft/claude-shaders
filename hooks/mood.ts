/**
 * What Claude is doing, boiled down to the numbers every theme's shader reads.
 *
 * It knows nothing of the app: register.tsx tells it what happened, and it says
 * through its host when the numbers changed. It never sees any text.
 */

/** The values a shader file declares, under these names and ranges. */
export type Signals = {
  /** 1 while Claude thinks, or is yet to answer. */
  think: number
  /** 1 while the reply streams. */
  write: number
  /** 1 while a tool runs. */
  tool: number
  /** 1 while a permission prompt or a question waits on the person. */
  wait: number
  /** 0.45 for a few seconds after a tool fails, 1 once a turn failed, and LEAVING while the scene makes way. */
  error: number
  /** 1 from the turn's answer to the next turn. */
  done: number
  /** Flips between 0 and 1 at each beat: a shader starts a ring when it crosses 0.5. */
  pulse: number
  /** Subagents at work, 4 at most. */
  agents: number
}

export type Host = {
  /** Runs `fn` once after `ms`. */
  after: (ms: number, fn: () => void) => void
  /** The numbers changed: draw again. */
  changed: () => void
}

export type TurnEnd = 'answer' | 'aborted' | 'refusal' | 'error'

/** The app stops a shader that flashes over three times a second, so beats keep well apart. */
export const BEAT_MS = 1000
export const STUMBLE_MS = 3500
export const STUMBLE = 0.45
/** What `error` is while another theme is on its way: all eight values a shader may have are taken. */
export const LEAVING = -1
const MAX_AGENTS = 4

type Phase = 'idle' | 'thinking' | 'writing'

export class Mood {
  private phase: Phase = 'idle'
  private readonly tools = new Set<string>()
  private readonly agents = new Set<string>()
  private isWaiting = false
  private outcome: 'none' | 'answered' | 'failed' = 'none'
  private pulse = 0
  /** Counts stumbles, so an old one's timer can't end a newer one. */
  private stumble = 0
  private isStumbling = false
  private isBeatHeld = false
  private isBeatOwed = false
  private shown = ''

  constructor(private readonly host: Host) {}

  signals(): Signals {
    const isTooling = this.tools.size > 0
    return {
      think: this.phase === 'thinking' && !isTooling ? 1 : 0,
      write: this.phase === 'writing' && !isTooling ? 1 : 0,
      tool: isTooling ? 1 : 0,
      wait: this.isWaiting ? 1 : 0,
      error: this.outcome === 'failed' ? 1 : this.isStumbling ? STUMBLE : 0,
      done: this.outcome === 'answered' ? 1 : 0,
      pulse: this.pulse,
      agents: Math.min(this.agents.size, MAX_AGENTS),
    }
  }

  turnStarted() {
    this.phase = 'thinking'
    this.outcome = 'none'
    this.calm()
    this.tools.clear()
    this.tell()
  }

  thinking() {
    this.enter('thinking')
  }

  writing() {
    this.enter('writing')
  }

  toolStarted(id: string) {
    this.tools.add(id)
    this.beat()
    this.tell()
  }

  toolEnded(id: string, hasFailed: boolean) {
    // One that outlived its turn has nothing more to say.
    if (!this.tools.delete(id)) return
    if (this.phase === 'writing') this.phase = 'thinking'
    if (hasFailed) this.trip()
    this.tell()
  }

  agentStarted(id: string) {
    this.agents.add(id)
    this.tell()
  }

  agentEnded(id: string) {
    this.agents.delete(id)
    this.tell()
  }

  turnEnded(reason: TurnEnd) {
    this.phase = 'idle'
    this.tools.clear()
    this.calm()
    this.outcome = reason === 'answer' ? 'answered' : reason === 'error' ? 'failed' : 'none'
    this.tell()
  }

  session(status: 'busy' | 'waiting' | 'idle') {
    this.isWaiting = status === 'waiting'
    if (status === 'idle') {
      // Nothing runs now, whatever ends went unheard.
      this.phase = 'idle'
      this.tools.clear()
      this.agents.clear()
    }
    this.tell()
  }

  private enter(phase: Phase) {
    if (this.phase === phase) return
    this.phase = phase
    this.tell()
  }

  private calm() {
    this.stumble += 1
    this.isStumbling = false
  }

  private trip() {
    this.calm()
    this.isStumbling = true
    const mine = this.stumble
    this.host.after(STUMBLE_MS, () => {
      if (mine !== this.stumble) return
      this.isStumbling = false
      this.tell()
    })
  }

  /** A beat now, or, close behind another, one owed for all that came meanwhile. */
  private beat() {
    if (this.isBeatHeld) {
      this.isBeatOwed = true
      return
    }
    this.pulse = 1 - this.pulse
    this.isBeatHeld = true
    this.host.after(BEAT_MS, () => {
      this.isBeatHeld = false
      if (!this.isBeatOwed) return
      this.isBeatOwed = false
      this.beat()
      this.tell()
    })
  }

  /** Asks for a redraw only when a number moved: chunks arrive far faster than moods. */
  private tell() {
    const now = JSON.stringify(this.signals())
    if (now === this.shown) return
    this.shown = now
    this.host.changed()
  }
}
