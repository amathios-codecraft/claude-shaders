import {
  abs, buffer, clamp, composer, cos, dot, dt, exp, first, floor, fract, length, max, min, mix, picture, pow,
  range, shader, sin, size, smoothstep, step, time, values, vec2, vec3, vec4,
} from 'claude-code/shader'
import type { Buffer } from 'claude-code/shader'

// Pale ink on black water, after suminagashi. What each number means: ../../mood.ts.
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

  // Silver ink with a little blue in it, deep blue in thought.
  const ink1 = mix(vec3(0.58, 0.67, 0.8), vec3(0.3, 0.38, 1), think * 0.9)
  const ink2 = mix(ink1, vec3(0.36, 0.6, 0.52), v.done * 0.8)
  const ink3 = mix(ink2, vec3(1, 0.62, 0.16), wait * 0.92)
  const ink = vec3(mix(ink3, vec3(1, 0.2, 0.13), red))

  // Black paper under the water, with a few long fibres.
  const fibre = noise(vec2(x * 160 + 9 * noise(vec2(x * 3, y * 5)), y * 22)) - 0.5
  let c = vec3(vec3(0.03, 0.033, 0.045) + fibre * 0.012 + 0.012 * (noise(vec2(at * 3)) - 0.5))

  // The bath: noise pulled through noise, and rings of ink along its levels.
  // Moods change its depth and color, never its shape: a bath that lurched would flash.
  const slow = drift * 0.4
  const bend = vec2(noise(vec2(x * 1.4 + slow, y * 1.4 + 2)), noise(vec2(x * 1.4 + 5.2, y * 1.4 - slow + 8)))
  const bend2 = vec2(noise(vec2(x * 2.6 + bend.x * 2 - slow, y * 2.6 + bend.y * 2)), noise(vec2(x * 2.6 + bend.y * 2 + 4, y * 2.6 - bend.x * 2 + slow)))
  const level = noise(vec2(x * 1.25 + bend.x * 1.7 + bend2.x * 0.7, y * 1.25 + bend.y * 1.7 + bend2.y * 0.7 + slow * 0.6))
  const swirl = 0.5 + 0.5 * sin(level * 42)
  const rings = pow(swirl, 4)
  // The wet edge of each ring catches the light.
  const glint = pow(swirl, 26)
  // Finer rings between them, as from a thinner brush.
  const fine = pow(0.5 + 0.5 * sin(level * 168 + 1.5), 7)
  // It keeps to the sides and corners, and leaves the middle to the words.
  const off = vec2((p.uv.x - 0.5) * 1.75, (p.uv.y - 0.46) * 1.35)
  const margin = smoothstep(0.22, 1, length(off))
  const wash = smoothstep(0.35, 0.8, level)
  const depth = (0.44 + 0.2 * energy + 0.2 * think + 0.2 * wait + 0.3 * red + 0.05 * v.done) * breath
  const lit = (0.16 + 0.84 * margin) * depth
  c = vec3(c + ink * lit * (rings * 0.55 + fine * 0.24 + wash * 0.26) + mix(ink, vec3(1), 0.35) * lit * glint * 0.4)

  // Trouble bleeds in from the edges.
  const bleed = smoothstep(0.5, 1.15, length(off) + 0.5 * (bend2.x - 0.5)) * red
  c = vec3(mix(c, vec3(0.42, 0.03, 0.03), bleed * 0.5))

  // Done: gold leaf runs along the cracks, and catches the light once.
  const seam = 0.55 * noise(vec2(x * 2.1 + bend.y + 11, y * 2.1 + bend.x)) + 0.33 * noise(vec2(x * 4.9 + 3, y * 4.9 + 17)) + 0.12 * noise(vec2(x * 13 + 5, y * 13 + 2))
  const vein = smoothstep(0.014, 0.004, abs(seam - 0.5))
  const shine = 0.8 + 0.2 * noise(vec2(at * 42)) + 0.5 * swell
  c = vec3(mix(c, vec3(0.95, 0.72, 0.26) * shine, vein * v.done * smoothstep(0, 1.2, k.w) * (0.25 + 0.75 * margin) * 0.92))

  // Writing pulls fine brush hairs up from the message box.
  const hairs = 0.5 * noise(vec2(x * 27, y * 1.8 - time * 0.35)) + 0.5 * noise(vec2(x * 71 + 9, y * 2.6 - time * 0.55))
  c = vec3(c + ink * write * column * smoothstep(-0.02, 0.03, above) * exp(-max(above, 0) * 3.4) * pow(hairs, 2.6) * 0.8)

  // A tool call is a drop landing: one ring runs out through the wet.
  const away = length(vec2(at - from))
  const ring = exp(-pow((away - 0.04 - k.y * 0.85) * 21, 2)) * exp(-k.y * 2.4) * smoothstep(1, 0.7, k.y)
  const blot = exp(-dot(vec2(at - from), vec2(at - from)) * 130) * exp(-k.y * 3) * smoothstep(1, 0.7, k.y)
  c = vec3(c + ink * (ring * 0.32 + blot * 0.35))

  // Each subagent is a small koi, white with a red back.
  for (const i of range(4)) {
    const phase = time * (0.17 + 0.02 * i) + i * 1.9
    const here = vec2(aspect * (0.14 + 0.24 * i) + 0.06 * sin(phase), 0.82 + 0.035 * sin(phase * 1.6 + i))
    const facing = mix(-1, 1, smoothstep(-0.12, 0.12, cos(phase)))
    const d = vec2(at - here)
    const along = d.x * facing
    const wave = 0.0035 * sin(along * 95 + time * 3) * smoothstep(0.015, -0.035, along)
    const across = d.y + wave
    const trunk = smoothstep(1.12, 0.82, length(vec2(along / 0.032, across / 0.0098)))
    const tail = smoothstep(0.0016, 0, abs(across) - 0.42 * max(-0.026 - along, 0)) * smoothstep(-0.058, -0.053, along) * step(along, -0.024)
    const patch = smoothstep(0.35, 0.6, noise(vec2(along * 70 + i * 7, across * 60 + 3)))
    const here1 = clamp(v.agents - i, 0, 1)
    c = vec3(c + ink * here1 * exp(-dot(d, d) * 420) * 0.16)
    c = vec3(mix(c, mix(vec3(0.93, 0.9, 0.84), vec3(0.95, 0.36, 0.16), patch), here1 * max(trunk, tail) * 0.92))
  }

  return vec4(vec3(c + (hash(p.pixel) - 0.5) / 255), 1)
})

export default shader({ fps: 30, passes: [dots, mood, flow, marks, view] })
