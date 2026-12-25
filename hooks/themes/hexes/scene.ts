// Written by scripts/scenes.ts from scenes/hexes.ts. Change that, then run `bun run scenes`.
import { abs, buffer, clamp, composer, cos, dot, dt, exp, floor, fract, length, log, max, min, mix, mod, picture, pow, range, shader, sin, size, smoothstep, step, time, values, vec2, vec3, vec4 } from 'claude-code/shader'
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

// A grid of thin hexagons lit by slow water light: the background of nikon-amathios.dev,
// from its own shader, answering to what Claude does.
/** Iterated water caustics, 0 to 1. */
const water = (uv: vec2, t: number) => {
  const p = vec2(uv * 6.2831853 - 250)
  let i = vec2(p)
  let c = 1
  for (const n of range(5)) {
    const tt = t * (1 - 3.5 / (n + 1))
    i = vec2(p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x)))
    const s = vec2(sin(i.x + tt), cos(i.y + tt))
    c = c + abs(s.x * s.y) / (0.005 * length(vec2(p.x * s.y, p.y * s.x)) + 0.000001)
  }
  return clamp(abs(1.17 - pow(c / 5, 1.4)), 0, 1)
}

/** Two hexes tile the plane: rows shifted by half a width. */
const RADIUS = 96

const view = picture(p => {
  const m = mood.at(vec2(0))
  const f = flow.at(vec2(0))
  const k = marks.at(vec2(0))
  const energy = f.y
  const red = redness(m.z)
  const swell = swelling(k.w)
  const breath = breathing(m.w)

  // Points from the top left, like the page.
  const at = vec2(p.uv.x * size.x, (1 - p.uv.y) * size.y)
  const s = vec2(vec2(1.7320508, 3) * RADIUS)
  const a = vec2(mod(at, s) - 0.5 * s)
  const b = vec2(mod(vec2(at - 0.5 * s), s) - 0.5 * s)
  const inside = dot(a, a) < dot(b, b) ? a : b
  const q = vec2(abs(inside))
  const edge = RADIUS * 0.8660254 - max(q.x, dot(q, vec2(0.5, 0.8660254)))
  const heart = vec2(at - inside)

  // The line, and a soft light around the brightest of it.
  const blur = 0.75 * p.px
  const line = 1 - smoothstep(0.6 - blur, 0.6 + blur, edge)
  const halo = exp(-edge * 0.085)

  // The site's own light, at its own pace, and quicker while there is work.
  const pace = time * 1.35 + f.x * 26
  const la = pow(water(vec2(at / 3200), pace * 0.03 + 23), 4)
  const lb = pow(water(vec2(at / 2000 + vec2(3.7, 1.9)), pace * 0.045 + 61), 5)
  let lit = clamp(0.7 * la + 0.7 * lb, 0, 1)

  const box = vec2((messageBox().x + messageBox().z) * 0.5 * size.x, (1 - messageBox().w) * size.y)
  const seed = hash(vec2(floor(heart / 7)))
  // A tool call lights a ring of hexes that runs out from the message box.
  const ring = bump(length(vec2(heart - box)) - 60 - k.y * size.y * 1.05, 95) * smoothstep(1.1, 0.55, k.y)
  // Writing: hexes over the box light up, one here, one there, and it climbs.
  const over = (box.y - heart.y) / size.y
  const column = smoothstep(messageBox().x * size.x - 120, messageBox().x * size.x + 60, heart.x) * smoothstep(messageBox().z * size.x + 120, messageBox().z * size.x - 60, heart.x)
  const climb = pow(0.5 + 0.5 * sin(over * 9 - time * 1.5 + seed * 2.2), 4)
  const written = m.y * column * smoothstep(-0.02, 0.05, over) * exp(-max(over, 0) * 2.2) * climb
  lit = clamp(lit + ring * 0.75 + written * 0.8 + swell * 0.45 + 0.12 * v.done + 0.14 * m.z + 0.1 * m.w, 0, 1.15)

  // Violet where it is dim, pink where the light is strongest. Thought is bluer.
  const dim = mix(vec3(0.412, 0.227, 0.804), vec3(0.24, 0.34, 1), m.x * 0.7)
  const strong = mix(vec3(1, 0, 0.447), vec3(0.62, 0.3, 1), m.x * 0.6)
  const color1 = mix(dim, strong, smoothstep(0.35, 0.9, lit))
  const color2 = mix(color1, mix(vec3(0.8, 0.5, 0.12), vec3(1, 0.84, 0.36), lit), v.done * 0.88)
  const color3 = mix(color2, mix(vec3(0.7, 0.3, 0.05), vec3(1, 0.6, 0.15), lit), m.w * 0.92)
  const color = vec3(mix(color3, mix(vec3(0.62, 0.05, 0.09), vec3(1, 0.2, 0.17), lit), red))

  const strength = (0.07 + 0.8 * pow(lit, 1.9)) * breath
  let c = vec3(vec3(0.043, 0.039, 0.059) + color * (line * strength + halo * 0.11 * lit * lit * breath))
  c = vec3(c + color * (ring * 0.035 + written * 0.05) * (0.4 + 0.6 * halo))

  // Each subagent is one lit hex that wanders from cell to cell.
  for (const i of range(4)) {
    const step0 = floor(time * 0.35 + i * 0.25)
    const part = fract(time * 0.35 + i * 0.25)
    const spot = vec2((0.14 + 0.235 * i + 0.09 * sin(step0 * 1.7 + i)) * size.x, (0.2 + 0.12 * sin(step0 * 2.3 + i * 2)) * size.y)
    const near = smoothstep(RADIUS * 1.0, RADIUS * 0.8, length(vec2(heart - spot)))
    c = vec3(c + mix(color, vec3(1, 0.8, 0.95), 0.25) * clamp(v.agents - i, 0, 1) * near * smoothstep(0, 0.25, part) * smoothstep(1, 0.75, part) * (line * 0.75 + halo * 0.3 + 0.035))
  }

  return vec4(vec3(doored(c, p.uv) + (hash(p.pixel) - 0.5) / 255), 1)
})

export default shader({ fps: 30, passes: [mood, flow, marks, dots, view] })
