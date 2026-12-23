import {
  abs, buffer, clamp, composer, dot, dt, exp, first, floor, fract, length, max, min, mix, picture, pow, range,
  shader, sin, size, smoothstep, step, time, values, vec2, vec3, vec4,
} from 'claude-code/shader'
import type { Buffer } from 'claude-code/shader'

// The deep sea, lit from far above and by what lives in it. What each number means: ../../mood.ts.
// A shader file can't import another, so every theme carries its own copy of what
// lasts between frames and the noise.
const v = values({
  think: [0, 1],
  write: [0, 1],
  tool: [0, 1],
  wait: [0, 1],
  error: [0, 1],
  done: [0, 1],
  pulse: [0, 1],
  agents: [0, 4],
})

const LONG_AGO = 9

// --- What lasts between frames ---------------------------------------------
// Each is one texel. The app may clear them now and then, so all of them start
// from what the values say, and never with a ring or a bloom under way.

/** think, write, error, wait: eased slowly, so a mood drifts in. */
const mood: Buffer = buffer({ size: [1, 1], float: 32, filter: 'nearest' }, () => {
  const now = vec4(v.think, v.write, v.error, v.wait)
  if (first) return now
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

// --- Noise -----------------------------------------------------------------

const hash = (p: vec2) => fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453)

/** Random dots, drawn once: reading between them is far cheaper than hashing each time. */
const DOTS = 256
const dots = buffer({ size: [DOTS, DOTS], float: 16, wrap: 'repeat', once: true }, p => vec4(hash(p.cell), 0, 0, 1))

const noise = (p: vec2) => {
  const f = vec2(fract(p))
  const eased = vec2(floor(p) + f * f * (3 - 2 * f))
  return dots.sample(vec2((eased + 0.5) / DOTS)).x
}

// --- The picture -----------------------------------------------------------

const view = picture(p => {
  const m = mood.at(vec2(0))
  const f = flow.at(vec2(0))
  const k = marks.at(vec2(0))
  const think = m.x
  const write = m.y
  const error = m.z
  const wait = m.w
  const energy = f.y
  // Half an error is already plainly red.
  const red = 1 - (1 - error) * (1 - error) * (1 - error)
  // A finished answer swells once, then rests.
  const swell = v.done * smoothstep(0, 0.7, k.w) * exp(-k.w * 0.9)
  // Waiting breathes, about once in five seconds.
  const breath = 1 - 0.3 * wait * (0.5 + 0.5 * sin(time * 1.25))

  const aspect = size.x / max(size.y, 1)
  const at = vec2(p.uv.x * aspect, p.uv.y)
  const x = at.x
  const y = at.y
  const drift = time * 0.035 + f.x

  // The top edge of the message box, where words and tools set out from.
  const left = composer.x * aspect
  const right = composer.z * aspect
  const from = vec2((left + right) * 0.5, composer.w)
  const above = y - from.y
  const column = smoothstep(left - 0.12, left + 0.12, x) * smoothstep(right + 0.12, right - 0.12, x)

  // The water, and the light living things make in it.
  const water1 = mix(vec3(0.015, 0.26, 0.38), vec3(0.09, 0.17, 0.58), think * 0.7)
  const life1 = mix(vec3(0.16, 0.86, 0.84), vec3(0.58, 0.46, 1), think * 0.75)
  const water2 = mix(water1, vec3(0.11, 0.3, 0.27), v.done * 0.75)
  const life2 = mix(life1, vec3(1, 0.8, 0.34), v.done * 0.85)
  const water3 = mix(water2, vec3(0.42, 0.23, 0.06), wait * 0.8)
  const life3 = mix(life2, vec3(1, 0.66, 0.24), wait * 0.9)
  const water = vec3(mix(water3, vec3(0.36, 0.02, 0.05), red))
  const life = vec3(mix(life3, vec3(1, 0.24, 0.2), red))

  // Dark below, a little day left above.
  let c = vec3(vec3(0.003, 0.01, 0.022) + water * (0.05 + pow(y, 1.8) * (0.3 + 0.2 * energy + 0.15 * wait)) * breath)

  // Sunbeams fan out from a point over the surface: faint, until an answer opens them.
  const sun = vec2(at - vec2(aspect * 0.64, 1.42))
  const lean = sun.x / min(sun.y, -0.1)
  const shafts = 0.6 * noise(vec2(lean * 7 + drift * 1.2, drift * 0.8)) + 0.4 * noise(vec2(lean * 17 - drift * 1.6, 4 + drift))
  const beams = pow(shafts, 3) * smoothstep(-0.05, 1.05, y) * exp(-lean * lean * 0.7)
  c = vec3(c + mix(water * 1.5, vec3(1, 0.7, 0.26), v.done * 0.92) * beams * (0.5 + 0.35 * energy + 1.15 * v.done + 1.1 * swell) * breath)

  // Two swarms wander at the sides. Thought draws the plankton's light to them.
  const swarmA = vec2(aspect * 0.2 + 0.08 * sin(drift * 2.1), 0.6 + 0.09 * sin(drift * 1.7 + 1))
  const swarmB = vec2(aspect * 0.82 + 0.08 * sin(drift * 1.9 + 2), 0.66 + 0.09 * sin(drift * 2.3))
  const toA = vec2(at - swarmA)
  const toB = vec2(at - swarmB)
  const gather = exp(-dot(toA, toA) * 9) + exp(-dot(toB, toB) * 9)
  c = vec3(c + life * gather * (0.02 + 0.16 * think + 0.05 * wait) * breath)
  for (const i of range(3)) {
    const scale = 9 + i * 7
    const sway = vec2(0.5 * sin(drift * 3 + y * 5 + i * 2), -drift * (0.9 + i * 0.4) + 0.3 * sin(x * 4 + drift * 2))
    const grid = vec2(at * scale + sway + i * 13.7)
    const cell = vec2(floor(grid))
    const seed = hash(cell)
    const speck = vec2(fract(grid) - vec2(0.25 + 0.5 * hash(vec2(cell + 7.3)), 0.25 + 0.5 * hash(vec2(cell + 3.1))))
    const dd = dot(speck, speck)
    const big = 0.5 + hash(vec2(cell + 41.7))
    const glow = exp(-dd * (1500 - i * 380) / big) + 0.16 * exp(-dd * 60)
    const lit = step(0.42, seed) * big * (0.05 + 0.1 * energy + gather * (0.25 + 1.25 * think + 0.5 * wait))
    c = vec3(c + life * glow * lit * (0.75 + 0.25 * sin(time * (0.3 + 0.6 * seed) + seed * 40)))
  }

  // Writing sends bubbles up from the message box.
  const rise = vec2(x * 19 + 0.5 * sin(y * 9 + time * 0.5) + 0.6 * noise(vec2(x * 7, y * 5)), y * 13 - time * 0.62)
  const pocket = vec2(floor(rise))
  const luck = hash(vec2(pocket + 19.1))
  const spot = vec2(fract(rise) - vec2(0.3 + 0.4 * hash(vec2(pocket + 5.7)), 0.3 + 0.4 * hash(vec2(pocket + 2.9))))
  // The cells are taller than wide, so y is stretched back to keep the bubbles round.
  const inside = length(vec2(spot.x, spot.y * 1.46))
  const bubble = smoothstep(0.075, 0.02, abs(inside - 0.02 - 0.2 * fract(luck * 7))) * step(0.66, luck)
  c = vec3(c + life * write * column * smoothstep(-0.02, 0.05, above) * exp(-max(above, 0) * 3.2) * (bubble * 0.3 + 0.09))

  // A tool call is a sonar ping.
  const away = length(vec2(at - from))
  const ring = exp(-pow((away - 0.04 - k.y * 0.85) * 17, 2)) * exp(-k.y * 2.4) * smoothstep(1, 0.7, k.y)
  c = vec3(c + mix(life, vec3(0.8, 0.95, 1), 0.3) * ring * 0.34)

  // Each subagent is a small jellyfish.
  for (const i of range(4)) {
    const here = vec2(aspect * (0.13 + 0.245 * i) + 0.04 * sin(time * 0.2 + i * 1.9), 0.8 + 0.05 * sin(time * 0.27 + i * 2.7))
    const d = vec2(at - here)
    const squeeze = 1 + 0.1 * sin(time * 1.6 + i * 2)
    const bellAt = length(vec2(d.x * squeeze, d.y * 1.15))
    const bell = smoothstep(0.036, 0.03, bellAt) * smoothstep(-0.006, 0.002, d.y) * (0.35 + 0.65 * smoothstep(0.014, 0.034, bellAt))
    const strands =
      pow(0.5 + 0.5 * sin(d.x * 430 + 1.6 * sin(d.y * 55 + time * 1.4)), 3) *
      smoothstep(0.028, 0.02, abs(d.x)) * smoothstep(0.002, -0.004, d.y) * exp(min(d.y, 0) * 26)
    const halo = exp(-dot(d, d) * 260) * 0.2
    c = vec3(c + mix(life, vec3(1, 0.85, 0.95), 0.4) * clamp(v.agents - i, 0, 1) * (bell + strands * 0.6 + halo))
  }

  // Trouble: ink spreads through the water, and what light is left is red.
  const ink = smoothstep(0.32, 0.72, 0.62 * noise(vec2(x * 2.3 - drift * 1.3, y * 2.6 + drift)) + 0.38 * noise(vec2(x * 6.1 + drift, y * 6.4 - drift * 2)))
  c = vec3(c * (1 - 0.82 * ink * red) + vec3(0.5, 0.03, 0.05) * red * (1 - ink) * 0.34)

  // The sea floor.
  const bed = 0.09 + 0.08 * noise(vec2(x * 1.5 + 2, 5.1)) + 0.016 * noise(vec2(x * 11, 1.4))
  c = vec3(mix(c, vec3(0.003, 0.008, 0.015) + water * 0.025, smoothstep(bed + 0.012, bed - 0.004, y)))

  // Soft shoulder, and a grain of noise so the dark gradients don't band.
  const shown = vec3(1 - exp(-c * 1.35))
  return vec4(vec3(shown + (hash(p.pixel) - 0.5) / 255), 1)
})

export default shader({ fps: 30, passes: [dots, mood, flow, marks, view] })
