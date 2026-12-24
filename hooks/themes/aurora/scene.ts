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
const dots = buffer({ size: [DOTS, DOTS], float: 16, wrap: 'repeat', once: true }, p => vec4(hash(p.cell), hash(vec2(p.cell + 31)), 0, 1))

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
const fromBox = (uv: vec2) => length(vec2((uv - vec2((composer.x + composer.z) * 0.5, composer.w)) * vec2(aspect(), 1)))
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
  const energy = f.y
  const red = redness(m.z)
  const swell = swelling(k.w)
  const breath = breathing(m.w)

  const at = vec2(p.uv.x * aspect(), p.uv.y)
  const x = at.x
  const y = at.y
  const drift = time * 0.035 + f.x

  // The top edge of the message box, where words set out from.
  const left = composer.x * aspect()
  const right = composer.z * aspect()
  const above = y - composer.w
  const column = smoothstep(left - 0.12, left + 0.12, x) * smoothstep(right + 0.12, right - 0.12, x)

  // The curtains' colors, low and high: green by nature, violet in thought.
  const nature = mix(vec3(0.12, 0.86, 0.56), vec3(0.3, 0.52, 1), m.x * 0.7)
  const crown = mix(vec3(0.12, 0.34, 0.72), vec3(0.62, 0.26, 0.95), 0.3 + 0.7 * m.x)
  // Done: a gold hem under emerald, so it can't be taken for waiting's amber.
  const goldLow = mix(nature, vec3(1, 0.76, 0.22), v.done * 0.92)
  const goldHigh = mix(crown, vec3(0.08, 0.74, 0.42), v.done * 0.85)
  const amberLow = mix(goldLow, vec3(1, 0.62, 0.2), m.w * 0.85)
  const amberHigh = mix(goldHigh, vec3(0.75, 0.3, 0.12), m.w * 0.8)
  const low = vec3(mix(amberLow, vec3(0.98, 0.16, 0.18), red))
  const high = vec3(mix(amberHigh, vec3(0.5, 0.05, 0.24), red))

  // An empty sky, faintly lit by the curtains.
  let c = vec3(vec3(0.007, 0.012, 0.028) + high * 0.018 + low * 0.035 * exp(-squared((y - 0.36) * 3.2)))

  // A tool call runs along the curtains as one wave of light, out from the middle.
  const away = abs(x - aspect() * 0.5)
  const wave = bump(away - k.y * 1.1, 0.16) * smoothstep(1.1, 0.5, k.y)

  // Four curtains, near to far. Each has a hem that folds, rays above it, and gaps along it.
  const fold = 0.07 + 0.1 * energy + 0.05 * m.x
  const reach = 3.7 - 1.1 * energy - 1.1 * swell
  let light = vec3(0)
  for (const i of range(4)) {
    const along = x * (1.15 + i * 0.12) + i * 7.7
    const hem =
      0.3 + i * 0.13 + fold * 2 * (noise(vec2(along + drift * 1.4, drift + i * 3.1)) - 0.5) +
      0.04 * sin(x * 3.1 - drift * 3 + i * 2.1) + 0.02 * sin(x * 8.7 + drift * 5 + i * 4) + 0.12 * (x / aspect() - 0.5) * (i - 1.5)
    const h = y - hem
    // Rays lean a little, and their feet are finer than their tops.
    const lean = x + h * (0.12 + 0.05 * i)
    const rays = 0.3 + 0.45 * noise(vec2(lean * (13 + i * 5) + i * 31, drift * 4 + i)) + 0.4 * noise(vec2(lean * (41 + i * 9) + i * 17, drift * 6 + i)) * exp(-max(h, 0) * 7)
    const gaps = smoothstep(0.2, 0.78, noise(vec2(x * 1.05 - drift * 1.1 + i * 11.3, drift * 0.8 + i * 5)))
    // Under its hem a curtain dies away softly: any clean edge there would read as a hill.
    const down = 0.09 + 0.13 * noise(vec2(x * 1.7 + i * 23 - drift, 2 + drift)) + 0.05 * noise(vec2(lean * 19 + i * 5, drift * 3))
    const body = h > 0 ? exp(-h * reach) * (0.82 + 0.18 * exp(-h * 14)) : bump(h, down)
    const tint = vec3(mix(low, high, smoothstep(-0.05, 0.36, h)))
    light = vec3(light + tint * body * rays * (0.06 + gaps) * (1 - i * 0.17) * (1 + wave * 0.9))
  }

  // Each subagent is one more bright ray, walking along the lights.
  for (const i of range(4)) {
    const here = aspect() * (0.16 + 0.225 * i) + 0.09 * sin(time * 0.23 + i * 1.9)
    const ray = bump(x - here - (y - 0.5) * 0.06, 0.012 + 0.05 * y) * smoothstep(0.16, 0.4, y) * exp(-max(y - 0.4, 0) * 2.6)
    light = vec3(light + mix(low, vec3(1, 0.95, 0.85), 0.35) * clamp(v.agents - i, 0, 1) * ray * 0.55)
  }

  const strength = (0.6 + 0.24 * energy + 0.06 * m.w + 0.35 * m.z + 0.24 * v.done + 0.5 * swell) * breath
  c = vec3(c + light * strength)

  // Writing lifts slow streaks of light off the message box.
  const streaks = 0.5 * noise(vec2(x * 23, y * 2.2 - time * 0.45)) + 0.5 * noise(vec2(x * 57 + 9, y * 3.4 - time * 0.7))
  c = vec3(c + low * m.y * column * smoothstep(-0.02, 0.03, above) * exp(-max(above, 0) * 3.4) * pow(streaks, 2.5) * 0.8)

  return shown(c, p.uv, p.pixel)
})

export default shader({ fps: 30, passes: [mood, flow, marks, dots, view] })
