import type { ThemeSetArgs, ThemeSound } from 'claude-code'

import { makeColors } from '../make-colors.js'

type Anchors = {
  'surface-0': string
  'surface-1': string
  'surface-2': string
  'surface-3': string
  'text-primary': string
  'text-secondary': string
  'text-muted': string
}
type Roles = { accent: string; danger: string; success: string; warning: string; pro: string }

/** How a theme's three cues sound: what they are played on, and how high. */
type Voice = { wave: 'sine' | 'triangle' | 'bell'; done: readonly string[]; ask: readonly string[]; error: readonly string[] }

/**
 * Three quiet cues: an answer is ready, Claude needs you, the turn failed. The
 * app plays none of them until the person presses the speaker in the title bar.
 */
function cues({ wave, done, ask, error }: Voice): ThemeSound {
  const soft = { type: 'lowpass', hz: 2400 } as const
  return {
    cues: {
      done: { layers: [{ wave, notes: done, step: 0.13, attack: 0.01, release: 1.1, gain: 0.22, filter: soft }], reverb: 0.4 },
      ask: { layers: [{ wave, notes: ask, step: 0.2, attack: 0.02, release: 0.8, gain: 0.24, filter: soft }], reverb: 0.3 },
      error: { layers: [{ wave: 'sine', notes: error, step: 0.18, attack: 0.02, release: 0.9, gain: 0.26, filter: soft }], reverb: 0.2 },
    },
  }
}

export type LookSpec = {
  /** The theme's name for /shader, and its scene's. */
  name: string
  label: string
  anchors: Anchors
  roles: Roles
  /**
   * How opaque the panels are over the scene. `bun run preview` says how readable
   * muted text stays over the scene's worst moment: keep that at 4.5 or better.
   */
  glass: number
  /** How far the panels blur the scene, in points: less where it is made of small things. */
  blur?: number
  voice: Voice
}

/** A theme's whole look, always dark, and what the design system says of its colors. */
export function defineLook({ name, label, anchors, roles, glass, blur = 20, voice }: LookSpec) {
  const { theme, problems } = makeColors({ label, only: 'dark', roles, dark: { gray: { anchors } } })
  const look: ThemeSetArgs = {
    colors: theme,
    backdrop: { scene: name, glass: { blur, tint: anchors['surface-0'], opacity: glass } },
    overrideColorScheme: 'dark',
    sound: cues(voice),
  }
  return { look, problems }
}
