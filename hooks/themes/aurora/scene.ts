import {
  abs, buffer, clamp, composer, dot, dt, exp, first, floor, fract, length, max, min, mix, picture, pow, range, shader,
  sin, size, smoothstep, step, time, values, vec2, vec3, vec4,
} from 'claude-code/shader'
import type { Buffer } from 'claude-code/shader'

// Northern lights over a dark ridge. What each number means: ../../mood.ts.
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

const sky = picture(p => {
  const m = mood.at(vec2(0))
  const f = flow.at(vec2(0))
  const k = marks.at(vec2(0))
  const think = m.x
  const write = m.y
  const error = m.z
  const wait = m.w
  const energy = f.y

  const aspect = size.x / max(size.y, 1)
  const at = vec2(p.uv.x * aspect, p.uv.y)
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

  // Night, a little lighter toward the horizon.
  let c = vec3(mix(vec3(0.022, 0.042, 0.085), vec3(0.008, 0.012, 0.032), smoothstep(0.05, 0.85, y)))

  // Stars, one at most to a cell.
  const grid = vec2(at * 34)
  const cell = vec2(floor(grid))
  const seed = hash(cell)
  const star = vec2(fract(grid) - vec2(0.2 + 0.6 * hash(vec2(cell + 7.3)), 0.2 + 0.6 * hash(vec2(cell + 3.1))))
  const twinkle = 0.75 + 0.25 * sin(time * (0.5 + seed) + seed * 40)
  c = vec3(c + vec3(0.7, 0.8, 1) * step(0.8, seed) * exp(-dot(star, star) * 900) * twinkle * (seed - 0.7) * 2.6)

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

  // The horizon takes the mood's color.
  c = vec3(c + low * exp(-abs(y - 0.16) * 9) * (0.05 + 0.09 * strength + 0.16 * swell))

  // Where words come from: the top edge of the message box.
  const left = composer.x * aspect
  const right = composer.z * aspect
  const from = vec2((left + right) * 0.5, composer.w)
  const above = y - from.y

  // Writing lifts slow streaks of light off the box.
  const column = smoothstep(left - 0.12, left + 0.12, x) * smoothstep(right + 0.12, right - 0.12, x)
  const streaks = 0.5 * noise(vec2(x * 23, y * 2.2 - time * 0.45)) + 0.5 * noise(vec2(x * 57 + 9, y * 3.4 - time * 0.7))
  c = vec3(c + low * write * column * smoothstep(-0.02, 0.03, above) * exp(-max(above, 0) * 3.4) * pow(streaks, 2.5) * 0.8)

  // A tool call sends out one ring, gone within a second.
  const away = length(vec2(at - from))
  const ring = exp(-pow((away - 0.04 - k.y * 0.85) * 17, 2)) * exp(-k.y * 2.4) * smoothstep(1, 0.7, k.y)
  c = vec3(c + mix(low, vec3(0.8, 0.95, 1), 0.35) * ring * 0.34)

  // Each subagent is a small light, wandering high up.
  for (const i of range(4)) {
    const here = vec2(
      aspect * (0.16 + 0.225 * i) + 0.05 * sin(time * 0.23 + i * 1.9),
      0.83 + 0.05 * sin(time * 0.31 + i * 2.7),
    )
    const d = vec2(at - here)
    const dd = dot(d, d)
    c = vec3(c + mix(vec3(1, 0.93, 0.75), low, 0.3) * clamp(v.agents - i, 0, 1) * (exp(-dd * 14000) + 0.2 * exp(-dd * 700)))
  }

  // Two ridges along the foot, the near one darker.
  const farRidge = 0.15 + 0.09 * noise(vec2(x * 1.9, 4.2)) + 0.018 * noise(vec2(x * 9, 8.4))
  const nearRidge = 0.06 + 0.1 * noise(vec2(x * 1.3 + 5, 1.7)) + 0.012 * noise(vec2(x * 16, 2.9))
  c = vec3(mix(c, vec3(0.012, 0.022, 0.045) + low * 0.02 * strength, smoothstep(farRidge + 0.003, farRidge - 0.003, y)))
  c = vec3(mix(c, vec3(0.005, 0.009, 0.02), smoothstep(nearRidge + 0.003, nearRidge - 0.003, y)))

  // Soft shoulder, and a grain of noise so the dark gradients don't band.
  const shown = vec3(1 - exp(-c * 1.35))
  return vec4(vec3(shown + (hash(p.pixel) - 0.5) / 255), 1)
})

export default shader({ fps: 30, passes: [dots, mood, flow, marks, sky] })
