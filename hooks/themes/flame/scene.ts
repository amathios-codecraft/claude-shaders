// Written by scripts/scenes.ts from scenes/flame.ts. Change that, then run `bun run scenes`.
import { abs, buffer, clamp, composer, dot, dt, exp, floor, fract, length, log, max, min, mix, picture, range, shader, sin, size, smoothstep, step, time, values, vec2, vec3, vec4 } from 'claude-code/shader'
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

// Fire standing on the bottom edge of the window, with nothing under it.
/** What is soft: how tall each sheet of flame stands along the edge, and the smoke. Coarse, so the view need not work them out. */
const wide = buffer({ scale: 0.2, float: 16 }, p => {
  const x = p.uv.x * aspect()
  const y = p.uv.y
  const drift = time * 0.035 + flow.at(vec2(0)).x
  const sheet = (i: number) => 0.42 + 1.05 * noise(vec2(x * (2.1 + (2 - i) * 0.7) + i * 9.3, drift * 2.2 + i * 4))
  return vec4(sheet(0), sheet(1), sheet(2), 0.6 * noise(vec2(x * 1.9 + drift, y * 2.2 - time * 0.1)) + 0.4 * noise(vec2(x * 4.7, y * 4.4 - time * 0.17)))
})

const view = picture(p => {
  const soft = wide.sample(p.uv)
  const m = mood.at(vec2(0))
  const f = flow.at(vec2(0))
  const k = marks.at(vec2(0))
  const energy = f.y
  const red = redness(m.z)
  const swell = swelling(k.w)
  const breath = breathing(m.w)

  const at = vec2(p.uv.x * aspect(), p.uv.y)
  const x = at.x
  const y = at.y
  const drift = time * 0.035 + f.x

  // The top edge of the message box, where words set out from.
  const left = messageBox().x * aspect()
  const right = messageBox().z * aspect()
  const above = y - messageBox().w
  const column = smoothstep(left - 0.12, left + 0.12, x) * smoothstep(right + 0.12, right - 0.12, x)

  // Orange by nature, with a violet edge in thought. Gold once done, dull red in trouble.
  const body1 = mix(vec3(1, 0.36, 0.07), vec3(1, 0.62, 0.14), v.done * 0.9)
  const edge1 = mix(vec3(0.62, 0.09, 0.02), vec3(0.4, 0.13, 0.78), m.x * 0.85)
  const edge2 = mix(edge1, vec3(0.85, 0.36, 0.04), v.done * 0.85)
  const body2 = mix(body1, vec3(1, 0.47, 0.07), m.w * 0.9)
  const edge3 = mix(edge2, vec3(0.85, 0.33, 0.03), m.w * 0.9)
  const body = vec3(mix(body2, vec3(0.86, 0.07, 0.05), red))
  const edge = vec3(mix(edge3, vec3(0.38, 0.02, 0.04), red))

  // Its light on the air.
  const warmth = (0.3 + 0.35 * energy + 0.9 * m.w + 0.4 * v.done + 0.6 * swell - 0.1 * red) * breath
  let c = vec3(vec3(0.011, 0.006, 0.007) + mix(edge, body, 0.35) * exp(-y * (3.6 - 1.1 * m.w - 0.8 * v.done)) * 0.3 * warmth)

  // A tool call: one tongue leaps where it lands. Each subagent keeps one of its own going.
  let leap = 0
  const struck = aspect() * (0.2 + 0.6 * fract(floor(time - k.y + 0.5) * 0.618))
  leap = leap + bump(x - struck, 0.14) * smoothstep(0, 0.16, k.y) * smoothstep(1.1, 0.3, k.y) * 0.2
  for (const i of range(4)) {
    leap = leap + clamp(v.agents - i, 0, 1) * bump(x - aspect() * (0.13 + 0.245 * i) - 0.05 * sin(time * 0.3 + i * 1.9), 0.07) * 0.26
  }

  // Three sheets of flame, the far ones taller and dimmer. All climb slowly: the app stops a flicker.
  const tall = 0.2 + 0.05 * m.x + 0.12 * m.y * (0.4 + 0.6 * column) + 0.09 * v.tool * (1 - m.w) + 0.16 * v.done + 0.14 * swell
  let glow = vec3(0)
  for (const i of range(3)) {
    const far = 2 - i
    const crowd = i < 0.5 ? soft.x : i < 1.5 ? soft.y : soft.z
    const height = (tall * crowd * (1 + far * 0.34) + leap) * (1 - 0.45 * red)
    // The higher it gets, the more it sways and the narrower it is.
    const up = y / max(height, 0.02)
    const sway = x + 0.035 * up * sin(y * 11 - time * (0.8 + 0.1 * i) + x * 4 + i * 2) + 0.03 * up * (noise(vec2(x * 5 + i * 3, y * 5 - time * 0.5)) - 0.5)
    const climbing =
      0.5 * noise(vec2(sway * (5.5 + far) + i * 13, y * 2 - time * 0.3)) +
      0.32 * noise(vec2(sway * 13 + 3 + i * 7, y * 4.4 - time * 0.5)) +
      0.18 * noise(vec2(sway * 29 + 7, y * 9 - time * 0.72))
    const heat = climbing * 1.35 + 0.34 - up * 0.92
    const flame = smoothstep(0.02, 0.62, heat)
    const core = smoothstep(0.38, 1.02, heat)
    const fire = vec3(mix(edge, body, smoothstep(0.15, 0.7, flame)) + vec3(1, 0.7, 0.26) * core * core * (0.75 - 0.6 * red))
    // Near sheets cover the ones behind.
    glow = vec3(mix(glow, fire * (1 - far * 0.26), flame * 0.86))
  }
  c = vec3(c + glow * (0.72 + 0.3 * energy + 0.15 * m.w + 0.25 * v.done - 0.15 * red) * breath)

  // Trouble: smoke rolls up over it.
  const smoke = smoothstep(0.34, 0.8, soft.w)
  c = vec3(mix(c, vec3(0.13, 0.06, 0.065) * exp(-y * 0.9), smoke * red * 0.6))

  // Sparks drift up, more of them while it writes.
  for (const i of range(2)) {
    const scale = 9 + i * 6
    const rise = vec2(x * scale + 0.4 * sin(y * 7 + drift * 5 + i), y * scale - time * (0.42 + 0.2 * i) - f.x * 3)
    const cell = vec2(floor(rise))
    const seed = hash(vec2(cell + i * 31))
    const spark = vec2(fract(rise) - vec2(0.25 + 0.5 * hash(vec2(cell + 7.3)), 0.25 + 0.5 * hash(vec2(cell + 3.1))))
    const dd = dot(spark, spark)
    const lit = step(0.74 - 0.26 * m.y * column, seed) * smoothstep(0.1, 0.34, y) * exp(-y * (2.4 - 0.8 * m.y)) * (0.35 + 0.8 * energy + 0.4 * v.done) * (1 - 0.6 * red)
    c = vec3(c + mix(body, vec3(1, 0.75, 0.4), 0.4) * (exp(-dd * 1100) + 0.12 * exp(-dd * 60)) * lit * 1.4)
  }

  return shown(c, p.uv, p.pixel)
})

export default shader({ fps: 30, passes: [mood, flow, marks, dots, wide, view] })
