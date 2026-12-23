import {
  abs, buffer, clamp, composer, cos, dot, dt, exp, first, floor, fract, length, max, min, mix, picture, pow,
  range, shader, sin, size, smoothstep, step, time, values, vec2, vec3, vec4,
} from 'claude-code/shader'
import type { Buffer } from 'claude-code/shader'

// Embers and fire along the foot of a dark room. What each number means: ../../mood.ts.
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

  // The fire: orange by nature, with a violet edge in thought.
  const body1 = mix(vec3(1, 0.36, 0.07), vec3(1, 0.62, 0.14), v.done * 0.9)
  const edge1 = mix(vec3(0.62, 0.09, 0.02), vec3(0.4, 0.13, 0.78), think * 0.85)
  const edge2 = mix(edge1, vec3(0.85, 0.36, 0.04), v.done * 0.85)
  const body2 = mix(body1, vec3(1, 0.47, 0.07), wait * 0.9)
  const edge3 = mix(edge2, vec3(0.85, 0.33, 0.03), wait * 0.9)
  const body = vec3(mix(body2, vec3(0.86, 0.07, 0.05), red))
  const edge = vec3(mix(edge3, vec3(0.38, 0.02, 0.04), red))

  // Its light on the room.
  const warmth = (0.3 + 0.35 * energy + 1.35 * wait + 0.45 * v.done + 0.6 * swell - 0.1 * red) * breath
  const wall = 0.75 + 0.25 * noise(vec2(x * 2.2, y * 3 + 7))
  let c = vec3(vec3(0.014, 0.009, 0.01) + mix(edge, body, 0.35) * exp(-y * (3.4 - 1.5 * wait - 0.9 * v.done)) * 0.34 * warmth * wall)

  // Flames: noise climbing, cut off sooner the higher it gets. Slow, as the app stops a flicker.
  const tongues = 0.55 + 0.9 * noise(vec2(x * 1.7 + 3, drift * 2.2))
  const tall = (0.2 + 0.05 * think + 0.17 * write + 0.12 * v.tool * (1 - wait) - 0.05 * wait + 0.2 * v.done + 0.14 * swell) * (1 - 0.5 * red) * tongues
  const lick = x + 0.03 * sin(y * 9 - time * 0.9 + x * 3)
  const climbing =
    0.56 * noise(vec2(lick * 3.4, y * 2.3 - time * 0.25)) +
    0.3 * noise(vec2(lick * 8.3 + 3, y * 4.6 - time * 0.42)) +
    0.14 * noise(vec2(lick * 19 + 7, y * 9 - time * 0.58))
  const flame = smoothstep(0.12, 0.85, climbing * 1.55 + 0.1 - y / max(tall * 2.1, 0.02))
  const fire = vec3(mix(edge, body, smoothstep(0.05, 0.55, flame)) + vec3(1, 0.72, 0.3) * pow(flame, 3) * (0.55 - 0.45 * red))
  c = vec3(c + fire * flame * (0.62 + 0.4 * energy + 0.2 * wait + 0.35 * v.done - 0.15 * red) * breath)

  // Trouble: smoke rolls up over it.
  const smoke = smoothstep(0.34, 0.8, 0.6 * noise(vec2(x * 1.9 + drift, y * 2.2 - time * 0.1)) + 0.4 * noise(vec2(x * 4.7, y * 4.4 - time * 0.17)))
  c = vec3(mix(c, vec3(0.13, 0.06, 0.065) * exp(-y * 0.9), smoke * red * 0.62))

  // Sparks always drift up, more of them while it writes.
  for (const i of range(2)) {
    const scale = 9 + i * 6
    const rise = vec2(x * scale + 0.4 * sin(y * 7 + drift * 5 + i), y * scale - time * (0.42 + 0.2 * i) - f.x * 3)
    const cell = vec2(floor(rise))
    const seed = hash(vec2(cell + i * 31))
    const spark = vec2(fract(rise) - vec2(0.25 + 0.5 * hash(vec2(cell + 7.3)), 0.25 + 0.5 * hash(vec2(cell + 3.1))))
    const dd = dot(spark, spark)
    const lit = step(0.62 - 0.2 * write * column, seed) * exp(-y * (2.2 - 0.8 * write)) * (0.35 + 0.8 * energy + 0.4 * v.done) * (1 - 0.6 * red)
    c = vec3(c + mix(body, vec3(1, 0.75, 0.4), 0.4) * (exp(-dd * 1100) + 0.12 * exp(-dd * 60)) * lit * 1.5)
  }

  // A tool call throws a fan of sparks off the message box.
  for (const i of range(9)) {
    const angle = 0.35 + 2.45 * ((i + 0.5) / 9) + 0.12 * sin(i * 5.1)
    const speed = 0.42 + 0.24 * fract(i * 0.618)
    const gone = 1 - exp(-k.y * 2.6)
    const spot = vec2(at - from - vec2(cos(angle), sin(angle)) * (0.03 + speed * gone) + vec2(0, 0.16 * k.y * k.y))
    const dd = dot(spot, spot)
    c = vec3(c + mix(body, vec3(1, 0.85, 0.55), 0.6) * (exp(-dd * 12000) + 0.2 * exp(-dd * 1000)) * smoothstep(1, 0.35, k.y))
  }

  // Each subagent is a lantern, hung high.
  for (const i of range(4)) {
    const here = vec2(aspect * (0.13 + 0.245 * i) + 0.012 * sin(time * 0.5 + i * 1.9), 0.82 + 0.03 * sin(i * 2.7) + 0.006 * sin(time * 0.7 + i))
    const d = vec2(at - here)
    const paper = smoothstep(0.03, 0.024, length(vec2(d.x * 1.25, d.y)))
    const ribs = 0.8 + 0.2 * sin(d.y * 620)
    const cord = smoothstep(0.0016, 0.0006, abs(d.x)) * step(0.024, d.y) * 0.12
    const halo = exp(-dot(d, d) * 150) * 0.22
    c = vec3(c + mix(body, vec3(1, 0.74, 0.42), 0.6) * clamp(v.agents - i, 0, 1) * (paper * ribs * (0.55 + 6 * max(0.03 - abs(d.y), 0)) + halo + cord))
  }

  // Coals along the foot: dark lumps, and heat in the cracks between them.
  const pile = 0.055 + 0.05 * noise(vec2(x * 3.1, 6.3)) + 0.018 * noise(vec2(x * 13, 2.2))
  const lump = 0.6 * noise(vec2(x * 15, y * 21)) + 0.4 * noise(vec2(x * 33 + 5, y * 45))
  const crack = pow(1 - abs(lump * 2 - 1), 5)
  const breathing = 0.55 + 0.25 * sin(time * 0.8 + x * 2.6) + 0.35 * think * sin(time * 1.1 + x * 1.2)
  const coal = vec3(vec3(0.012, 0.007, 0.007) + mix(edge, body, 0.6) * crack * (0.45 + 0.5 * energy + 0.3 * v.done + 0.3 * wait) * max(breathing, 0.15))
  c = vec3(mix(c, coal, smoothstep(pile + 0.01, pile - 0.01, y)))

  // Soft shoulder, and a grain of noise so the dark gradients don't band.
  const shown = vec3(1 - exp(-c * 1.35))
  return vec4(vec3(shown + (hash(p.pixel) - 0.5) / 255), 1)
})

export default shader({ fps: 30, passes: [dots, mood, flow, marks, view] })
