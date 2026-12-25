// Written by scripts/scenes.ts from scenes/aurora.ts. Change that, then run `bun run scenes`.
import { abs, buffer, clamp, composer, dot, dt, exp, floor, fract, length, log, max, min, mix, picture, pow, range, shader, sin, size, smoothstep, step, time, values, vec2, vec3, vec4 } from 'claude-code/shader'
import type { Buffer } from 'claude-code/shader'

// What each number means: ../../mood.ts.
const v = values({
  think: [0, 1],
  write: [0, 1],
  tool: [0, 1],
  wait: [0, 1],
  // Below 0 the scene is on its way out: another one was picked.
  error: [-1, 1],
  done: [0, 1],
  pulse: [0, 1],
  agents: [0, 4],
})

/**
 * The message box: left, bottom, right, top, each 0 to 1. The app doesn't say where it is to a scene that
 * starts while a question or a menu is open, and all four are 0: then it is where the box mostly stands.
 */
const messageBox = () => vec4(mix(vec4(0.27, 0.04, 0.73, 0.15), composer, step(0.001, composer.z)))

const LONG_AGO = 9
/** Seconds since the last frame, but never a leap. */
const tick = () => min(dt, 0.05)
const aspect = () => size.x / max(size.y, 1)

// --- What lasts between frames ---------------------------------------------
// The app may clear these now and then, so all of them start from what the
// values say, and never with a ring or a bloom under way.

/** think, write, error, wait: eased slowly, so a mood drifts in. */
const mood: Buffer = buffer({ size: [1, 1], float: 32, filter: 'nearest' }, () => {
  const now = vec4(v.think, v.write, max(v.error, 0), v.wait)
  if (flow.at(vec2(0)).z < 0.5) return now
  return vec4(mix(now, mood.at(vec2(0)), exp(-dt * 1.6)))
})

/** Extra drift gathered by work, energy, and 1 once it has run. */
const flow: Buffer = buffer({ size: [1, 1], float: 32, filter: 'nearest' }, () => {
  const was = flow.at(vec2(0))
  const want = clamp(v.think * 0.55 + v.write * 0.75 + v.tool, 0, 1)
  if (was.z < 0.5) return vec4(0, want, 1, 0)
  const energy = mix(want, was.y, exp(-dt * 1.1))
  return vec4(was.x + dt * energy * 0.22, energy, 1, 0)
})

/** Which side of a half pulse and done are on (1 or 2), and the time since each crossed up or over. */
const marks: Buffer = buffer({ size: [1, 1], float: 32, filter: 'nearest' }, () => {
  const was = marks.at(vec2(0))
  const beat = 1 + step(0.5, v.pulse)
  const done = 1 + step(0.5, v.done)
  if (was.x < 0.5) return vec4(beat, LONG_AGO, done, LONG_AGO)
  const beatAge = abs(beat - was.x) > 0.5 ? 0 : min(was.y + dt, LONG_AGO)
  const doneAge = done - was.z > 0.5 ? 0 : min(was.w + dt, LONG_AGO)
  return vec4(beat, beatAge, done, doneAge)
})

/** Half an error is already plainly red. */
const redness = (error: number) => 1 - (1 - error) * (1 - error) * (1 - error)
/** A finished answer swells once, then rests. */
const swelling = (age: number) => v.done * smoothstep(0, 0.7, age) * exp(-age * 0.9)
/** Waiting breathes, about once in five seconds. */
const breathing = (wait: number) => 1 - 0.3 * wait * (0.5 + 0.5 * sin(time * 1.25))

/** A theme's own color as the mood has it: gold once done, amber while it waits, red in trouble. */
const toned = (c: vec3, m: vec4) => {
  const light = dot(c, vec3(0.3, 0.55, 0.15))
  const gold = mix(c, vec3(vec3(1.85, 1.2, 0.26) * light), v.done * 0.84)
  const amber = mix(gold, vec3(vec3(1.8, 0.84, 0.24) * light), m.w * 0.88)
  return vec3(mix(amber, vec3(vec3(2.4, 0.3, 0.3) * light), redness(m.z) * 0.94))
}

// --- Noise -----------------------------------------------------------------

const hash = (p: vec2) => fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453)

/** Random dots, drawn once: reading between them is far cheaper than hashing each time. */
const DOTS = 256
const dots = buffer({ size: [DOTS, DOTS], wrap: 'repeat', once: true }, p => vec4(hash(p.cell), hash(vec2(p.cell + 31)), 0, 1))

const noise = (p: vec2) => {
  const f = vec2(fract(p))
  const eased = vec2(floor(p) + f * f * (3 - 2 * f))
  return dots.sample(vec2((eased + 0.5) / DOTS)).x
}

/** Noise that also changes with `z`, such as time. */
const churn = (p: vec2, z: number) => {
  const f = fract(z)
  return mix(noise(vec2(p + floor(z) * 37.3)), noise(vec2(p + floor(z) * 37.3 + 37.3)), f * f * (3 - 2 * f))
}

/** `pow` is no good for this: a graphics card may refuse a number below 0. */
const squared = (x: number) => x * x
/** A soft line, or a ring: 1 where `x` is 0, gone past `width`. */
const bump = (x: number, width: number) => exp(-squared(x / width))

// --- Coming and going -------------------------------------------------------
// The app stops a scene as soon as another is asked for, and takes a second or
// more to start that one. So the mod tells a scene first that it has to go: it is
// drawn into the message box, which leaves a dark, calm frame to wait on. The new
// one starts from the same dark and opens out of the box.

/** Seconds since it was told to go: the app slides a value there at a known pace, which is undone here. */
const leaving = () => -0.3 * log(1 - clamp(-v.error, 0, 0.99))
/** How open the scene is, 0 to 1: `time` starts with it. */
const open = () => min(smoothstep(0.1, 1.5, time), 1 - smoothstep(0, 0.8, leaving()))
/** How far a spot is from the top of the message box, in window heights. */
const fromBox = (uv: vec2) => length(vec2((uv - vec2((messageBox().x + messageBox().z) * 0.5, messageBox().w)) * vec2(aspect(), 1)))
/** 1 where the scene shows, 0 where it is gone or yet to come. Things drawn over a view ask it too. */
const shows = (uv: vec2) => {
  const edge = open() * 1.75
  const ragged = min(edge * 0.4, 0.2) * noise(vec2(uv.x * aspect() * 5 + 7, uv.y * 5 - time * 0.3))
  return smoothstep(edge, edge - min(edge * 0.35, 0.13) - 0.001, fromBox(uv) + ragged)
}

/** The scene as the door leaves it to see. Its edge burns with the scene's own light, and a little stays over the box. */
const doored = (c: vec3, uv: vec2) => {
  const here = shows(uv)
  const isMoving = 1 - squared(2 * open() - 1)
  const rim = 4 * here * (1 - here) * isMoving
  const rest = vec3(vec3(0.007, 0.009, 0.016) + vec3(0.07, 0.09, 0.16) * exp(-fromBox(uv) * 4.5))
  return vec3(mix(rest, c, here) + (c * 1.6 + vec3(0.1, 0.13, 0.22)) * rim * 0.8)
}

/** The last step of a scene: the door, a soft shoulder, and a grain of noise so the dark gradients don't band. */
const shown = (c: vec3, uv: vec2, at: vec2) => vec4(vec3(1 - exp(-doored(c, uv) * 1.35) + (hash(at) - 0.5) / 255), 1)

// Northern lights and nothing else: curtains of light on an empty night.
const view = picture(p => {
  const m = mood.at(vec2(0))
  const f = flow.at(vec2(0))
  const k = marks.at(vec2(0))
  const think = m.x
  const write = m.y
  const error = m.z
  const wait = m.w
  const energy = f.y

  const at = vec2(p.uv.x * aspect(), p.uv.y)
  const x = at.x
  const y = at.y
  const drift = time * 0.035 + f.x

  // A finished answer swells once, then rests as a warm glow.
  const swell = v.done * smoothstep(0, 0.7, k.w) * exp(-k.w * 0.9)

  // The curtains' colors, low and high: green by nature, violet in thought.
  const nature = mix(vec3(0.12, 0.86, 0.56), vec3(0.3, 0.52, 1), think * 0.7)
  const crown = mix(vec3(0.12, 0.34, 0.72), vec3(0.62, 0.26, 0.95), 0.3 + 0.7 * think)
  // Done: a gold hem under emerald, so it can't be taken for waiting's amber.
  const goldLow = mix(nature, vec3(1, 0.76, 0.22), v.done * 0.92)
  const goldHigh = mix(crown, vec3(0.08, 0.74, 0.42), v.done * 0.85)
  const amberLow = mix(goldLow, vec3(1, 0.62, 0.2), wait * 0.85)
  const amberHigh = mix(goldHigh, vec3(0.75, 0.3, 0.12), wait * 0.8)
  // Half an error is already plainly red: halfway to it from violet is pink.
  const red = 1 - (1 - error) * (1 - error) * (1 - error)
  const low = vec3(mix(amberLow, vec3(0.98, 0.16, 0.18), red))
  const high = vec3(mix(amberHigh, vec3(0.5, 0.05, 0.24), red))

  // An empty night, darkest at the top and at the very bottom, so no ground seems to begin.
  let c = vec3(mix(vec3(0.022, 0.042, 0.085), vec3(0.008, 0.012, 0.032), smoothstep(0.05, 0.85, y)) * (0.35 + 0.65 * smoothstep(0, 0.3, y)))

  // Three curtains, near to far. Each has a hem that folds, rays above it, and gaps along it.
  const fold = 0.06 + 0.1 * energy + 0.05 * think
  const reach = 5.2 - 1.6 * energy - 1.4 * swell
  let light = vec3(0)
  for (const i of range(3)) {
    const far = i * 0.12
    const hem =
      0.42 + far + fold * 2 * (noise(vec2(x * 1.3 + drift * 1.4 + i * 7.7, drift + i * 3.1)) - 0.5) +
      0.03 * sin(x * 3.1 - drift * 3 + i * 2.1)
    const h = y - hem
    const rays = 0.4 + 0.6 * noise(vec2(x * (15 + i * 6) + i * 31 + h * 1.5, drift * 4 + i))
    const gaps = smoothstep(0.22, 0.78, noise(vec2(x * 1.05 - drift * 1.1 + i * 11.3, drift * 0.8 + i * 5)))
    const body = smoothstep(-0.03, 0.025, h) * exp(-max(h, 0) * reach)
    const tint = vec3(mix(low, high, smoothstep(0.02, 0.34, h)))
    light = vec3(light + tint * body * rays * (0.18 + gaps) * (1 - i * 0.24))
  }

  // Waiting breathes, about once in five seconds.
  const breath = 1 - 0.3 * wait * (0.5 + 0.5 * sin(time * 1.25))
  const strength = (0.42 + 0.42 * energy + 0.3 * wait + 0.35 * error + 0.24 * v.done + 0.55 * swell) * breath
  c = vec3(c + light * strength)

  // The air below takes the mood's color.
  c = vec3(c + low * 0.7 * exp(-squared((y - 0.24) * 5)) * (0.05 + 0.09 * strength + 0.16 * swell))

  // Where words come from: the top edge of the message box.
  const left = messageBox().x * aspect()
  const right = messageBox().z * aspect()
  const from = vec2((left + right) * 0.5, messageBox().w)
  const above = y - from.y

  // Writing lifts slow streaks of light off the box.
  const column = smoothstep(left - 0.12, left + 0.12, x) * smoothstep(right + 0.12, right - 0.12, x)
  const streaks = 0.5 * noise(vec2(x * 23, y * 2.2 - time * 0.45)) + 0.5 * noise(vec2(x * 57 + 9, y * 3.4 - time * 0.7))
  c = vec3(c + low * write * column * smoothstep(-0.02, 0.03, above) * exp(-max(above, 0) * 3.4) * pow(streaks, 2.5) * 0.8)

  // A tool call sends out one ring, gone within a second.
  const away = length(vec2(at - from))
  const ring = exp(-squared((away - 0.04 - k.y * 0.85) * 17)) * exp(-k.y * 2.4) * smoothstep(1, 0.7, k.y)
  c = vec3(c + mix(low, vec3(0.8, 0.95, 1), 0.35) * ring * 0.34)

  // Each subagent is a small light, wandering high up.
  for (const i of range(4)) {
    const here = vec2(
      aspect() * (0.16 + 0.225 * i) + 0.05 * sin(time * 0.23 + i * 1.9),
      0.83 + 0.05 * sin(time * 0.31 + i * 2.7),
    )
    const d = vec2(at - here)
    const dd = dot(d, d)
    c = vec3(c + mix(vec3(1, 0.93, 0.75), low, 0.3) * clamp(v.agents - i, 0, 1) * (exp(-dd * 14000) + 0.2 * exp(-dd * 700)))
  }

  return shown(c, p.uv, p.pixel)
})

export default shader({ fps: 30, passes: [mood, flow, marks, dots, view] })
