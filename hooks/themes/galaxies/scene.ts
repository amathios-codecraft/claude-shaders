// Written by scripts/scenes.ts from scenes/galaxies.ts. Change that, then run `bun run scenes`.
import { abs, buffer, clamp, composer, cos, dot, dt, exp, floor, fract, length, log, max, min, mix, mod, picture, pow, px, range, shader, shapes, sin, size, smoothstep, step, time, turn, values, vec2, vec3, vec4 } from 'claude-code/shader'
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

// --- The fluid -------------------------------------------------------------
// A real one, after Eternal Flow's solver: things nobody sees wander through the
// window, pull the fluid along and leave matter in it, and each theme only draws
// what became of it. Speeds are in window heights a second.
//
// What Claude does stirs it: work hurries the wanderers, a tool call is a burst,
// writing rises off the message box, and each subagent circles on its own.

const WANDERERS = 3
const STIRS = 8
/** The last stir is the burst of a tool call. */
const BURST = 7

/**
 * Who stirs. Row 0: where, and how fast it goes. Row 1: the matter's tint, how
 * hard it pulls, how much it leaves, how wide it is.
 */
const stirs: Buffer = buffer({ size: [8, 2], float: 32, filter: 'nearest' }, p => {
  const i = floor(p.cell.x)
  const f = flow.at(vec2(0))
  const k = marks.at(vec2(0))

  // A burst stays where it fell.
  if (i > BURST - 0.5) {
    if (p.cell.y > 0.5) return vec4(hash(vec2(floor(time - k.y + 0.5), 3)), exp(-k.y * 5) * smoothstep(1, 0.6, k.y), exp(-k.y * 4) * smoothstep(1, 0.6, k.y), 1.5)
    const was = stirs.at(p.cell)
    if (k.y > 0.001 && was.w > 0.5) return was
    return vec4(0.18 + 0.64 * hash(vec2(time, 1.7)), 0.34 + 0.5 * hash(vec2(time, 9.1)), 0, 1)
  }

  // A subagent goes round and round, high up.
  if (i > WANDERERS - 0.5) {
    const n = i - WANDERERS
    const here = clamp(v.agents - n, 0, 1)
    if (p.cell.y > 0.5) return vec4(fract(n * 0.37 + 0.1), 5 * here, 1.3 * here, 0.6)
    const turned = time * 1.25 + n * 1.9
    const wide = 0.085
    const middle = vec2(0.17 + 0.22 * n + 0.03 * sin(time * 0.17 + n * 2), 0.7 + 0.06 * sin(time * 0.13 + n * 2.7))
    return vec4(middle.x + cos(turned) * wide / aspect(), middle.y + sin(turned) * wide, -sin(turned) * wide * 1.25, cos(turned) * wide * 1.25)
  }

  // A wanderer crosses from one edge to another along a curve, then sets out anew.
  const rate = 0.052 + 0.062 * f.y
  const ride = time * 0.052 + f.x * 0.28 + i * 0.37 + 0.24
  const trip = floor(ride)
  const u = fract(ride)
  const id = trip * 7.3 + i * 31.7
  const isBack = step(0.5, hash(vec2(id, 1)))
  const isUpright = step(1.5, i)
  const from = vec2(-0.05, 0.16 + 0.7 * hash(vec2(id, 2)))
  const to = vec2(1.05, 0.16 + 0.7 * hash(vec2(id, 3)))
  const bend1 = vec2(0.12 + 0.4 * hash(vec2(id, 4)), 0.1 + 0.8 * hash(vec2(id, 5)))
  const bend2 = vec2(0.48 + 0.4 * hash(vec2(id, 6)), 0.1 + 0.8 * hash(vec2(id, 7)))
  const w = 1 - u
  const at = vec2(from * w * w * w + bend1 * 3 * w * w * u + bend2 * 3 * w * u * u + to * u * u * u)
  const go = vec2((bend1 - from) * 3 * w * w + (bend2 - bend1) * 6 * w * u + (to - bend2) * 3 * u * u)
  if (p.cell.y > 0.5) {
    const isIn = smoothstep(0, 0.07, u) * smoothstep(1, 0.9, u)
    // Matter comes in pulses, which makes blobs of what would be a thread.
    const pulse = 0.25 + 0.75 * smoothstep(-0.3, 0.7, sin(time * 1.7 + id))
    return vec4(hash(vec2(id, 8)), 4.5 * isIn, (1.9 + 0.9 * f.y) * isIn * pulse, 0.8 + 0.5 * hash(vec2(id, 9)))
  }
  const place = isBack > 0.5 ? vec2(1 - at.x, at.y) : at
  const way = isBack > 0.5 ? vec2(-go.x, go.y) : go
  const spot = isUpright > 0.5 ? vec2(place.y, place.x) : place
  const course = isUpright > 0.5 ? vec2(way.y, way.x) : way
  return vec4(spot, vec2(course * rate * vec2(aspect(), 1)))
})

/** How the fluid turns at each spot. */
const curl: Buffer = buffer({ scale: 0.135, float: 16 }, p => {
  const c = p.cell
  return vec4(0.5 * (speed.at(vec2(c.x + 1, c.y)).y - speed.at(vec2(c.x - 1, c.y)).y - speed.at(vec2(c.x, c.y + 1)).x + speed.at(vec2(c.x, c.y - 1)).x), 0, 0, 1)
})

/** Where writing sets out: just over the message box, in uneven jets. */
const plume = (uv: vec2) => {
  const across = smoothstep(composer.x - 0.02, composer.x + 0.05, uv.x) * smoothstep(composer.z + 0.02, composer.z - 0.05, uv.x)
  const jets = smoothstep(0.42, 0.75, churn(vec2(uv.x * 13, 0.5), time * 0.5))
  return across * jets * bump(uv.y - composer.w - 0.015, 0.035)
}

/** The speed, carried by itself, then pushed by every force. */
const push: Buffer = buffer({ scale: 0.135, float: 16 }, p => {
  const c = p.cell
  const step0 = tick()
  const flat = vec2(1 / aspect(), 1)
  let u = vec2(speed.sample(vec2(p.uv - speed.at(c).xy * flat * step0)).xy / (1 + 0.12 * step0))

  // Small eddies wear out on a coarse grid: this keeps them turning.
  const f = vec2(abs(curl.at(vec2(c.x, c.y + 1)).x) - abs(curl.at(vec2(c.x, c.y - 1)).x), abs(curl.at(vec2(c.x - 1, c.y)).x) - abs(curl.at(vec2(c.x + 1, c.y)).x))
  u = vec2(u + f / (length(f) + 0.0001) * curl.at(c).x * 5 * step0)

  // A slow drift, so nothing ever stands still.
  const at = vec2(p.uv.x * aspect(), p.uv.y)
  const z = time * 0.05
  const drift = vec2(churn(vec2(at.x * 2.1, at.y * 2.1 + 0.1), z) - churn(vec2(at.x * 2.1, at.y * 2.1 - 0.1), z), churn(vec2(at.x * 2.1 - 0.1, at.y * 2.1), z) - churn(vec2(at.x * 2.1 + 0.1, at.y * 2.1), z))
  u = vec2(mix(u, vec2(drift * 0.75), 0.5 * step0))

  for (const i of range(STIRS)) {
    const who = stirs.at(vec2(i, 0))
    const how = stirs.at(vec2(i, 1))
    const d = vec2((p.uv - who.xy) * vec2(aspect(), 1))
    const wide = 0.066 * how.w
    const near = exp(-dot(d, d) / (wide * wide))
    if (i > BURST - 0.5) u = vec2(u + d / wide * near * how.y * 5 * step0)
    else u = vec2(mix(u, vec2(who.zw * 1.5), clamp(near * how.y * step0, 0, 1)))
  }
  u = vec2(u.x, mix(u.y, 0.42, clamp(plume(p.uv) * mood.at(vec2(0)).y * 7 * step0, 0, 1)))
  return vec4(clamp(u, -1.5, 1.5), 0, 1)
})

/** Where that would pile the fluid up. */
const gather: Buffer = buffer({ scale: 0.135, float: 16 }, p => {
  const c = p.cell
  return vec4(0.5 * (push.at(vec2(c.x + 1, c.y)).x - push.at(vec2(c.x - 1, c.y)).x + push.at(vec2(c.x, c.y + 1)).y - push.at(vec2(c.x, c.y - 1)).y), 0, 0, 1)
})

/** The pressure that evens it out, found in small steps from the last frame's. */
const press: Buffer = buffer({ scale: 0.135, float: 16, repeat: 20 }, p => {
  const c = p.cell
  const held = turn < 0.5 ? 0.8 : 1
  return vec4(((press.at(vec2(c.x - 1, c.y)).x + press.at(vec2(c.x + 1, c.y)).x + press.at(vec2(c.x, c.y - 1)).x + press.at(vec2(c.x, c.y + 1)).x) * held - gather.at(c).x) * 0.25, 0, 0, 1)
})

/** The fluid's speed, with nothing piling up anywhere. */
const speed: Buffer = buffer({ scale: 0.135, float: 16 }, p => {
  const c = p.cell
  const lean = vec2(press.at(vec2(c.x + 1, c.y)).x - press.at(vec2(c.x - 1, c.y)).x, press.at(vec2(c.x, c.y + 1)).x - press.at(vec2(c.x, c.y - 1)).x)
  return vec4(vec2(push.at(c).xy - 0.5 * lean), 0, 1)
})

/** What the fluid carries: how much, that times its tint, that times its heat, and 1 once it has run. */
const matter: Buffer = buffer({ scale: 0.2, float: 16, filter: 'mipmap' }, p => {
  const step0 = tick()
  if (matter.at(p.cell).w < 0.5) {
    // It never starts empty.
    const at = vec2(p.uv.x * aspect(), p.uv.y)
    const some = smoothstep(0.5, 0.95, 0.65 * noise(vec2(at * 2.6 + 3)) + 0.35 * noise(vec2(at * 6.1 + 11))) * 1.6
    return vec4(some, some * noise(vec2(at * 1.4 + 40)), some * 0.5, 1)
  }
  const back = vec2(p.uv - speed.sample(p.uv).xy * vec2(1 / aspect(), 1) * step0)
  let c = vec3(matter.sample(back, 0).xyz / (1 + 0.095 * step0))
  for (const i of range(STIRS)) {
    const how = stirs.at(vec2(i, 1))
    const d = vec2((p.uv - stirs.at(vec2(i, 0)).xy) * vec2(aspect(), 1))
    const wide = 0.056 * how.w
    c = vec3(c + vec3(1, how.x, how.x) * (exp(-dot(d, d) / (wide * wide)) * how.z * step0 * (i > BURST - 0.5 ? 9 : 1)))
  }
  c = vec3(c + vec3(1, 0.5, 0.9) * (plume(p.uv) * mood.at(vec2(0)).y * 1.5 * step0))
  return vec4(min(c, 12), 1)
})

/** How much matter is at a spot, 0 to 1, a little blurred, and its tint. */
const much = (uv: vec2, blur: number, dense: number) => 1 - exp(-matter.sample(uv, blur).x * dense)
const tintAt = (uv: vec2) => {
  const c = matter.sample(uv, 1.5)
  return clamp(c.y / max(c.x, 0.001), 0, 1)
}
/** Matter thinned out to 0 to 1, as smooth as four taps of a blurred copy make it. */
const smooth = (uv: vec2, blur: number, dense: number) => {
  const e = vec2(vec2(0.0035 / aspect(), 0.0035) * exp(blur * 0.6))
  return 0.25 * (much(vec2(uv + e), blur, dense) + much(vec2(uv - e), blur, dense) + much(vec2(uv.x + e.x, uv.y - e.y), blur, dense) + much(vec2(uv.x - e.x, uv.y + e.y), blur, dense))
}
/** Three colors, one into the next. */
const blend3 = (t: number, a: vec3, b: vec3, c: vec3) => t < 0.5 ? mix(a, b, clamp(t * 2, 0, 1)) : mix(b, c, clamp(t * 2 - 1, 0, 1))
/** Dark ground: two colors up the window, and a slow light in it. */
const ground = (uv: vec2, low: vec3, high: vec3, glow: vec3) => {
  const at = vec2((uv.x - 0.5) * aspect() - 0.12 * sin(time * 0.04), uv.y - 0.82 - 0.05 * sin(time * 0.03))
  return vec3((mix(low, high, uv.y) + glow * exp(-length(at) * 2.4) * 0.4) * (1 - 0.35 * smoothstep(0.35, 0.95, length(vec2(uv - 0.5)) * 1.1)))
}

/** The light, blurred wide. */
const haze: Buffer = buffer({ scale: 0.14, float: 16 }, p => {
  let c = vec3(0)
  for (const i of range(8)) {
    const a = i * 0.7853982
    const way = vec2(cos(a) / aspect(), sin(a))
    c = vec3(c + light.sample(vec2(p.uv + way * 0.012), 3).xyz * 0.09 + light.sample(vec2(p.uv + way * 0.035), 4.5).xyz * 0.045)
  }
  return vec4(c, 1)
})

// Eternal Flow's Galaxies, grown from the flow: every stir carries a disk that turns, faster
// inside than out, and winds the matter let out at two points into arms. What is torn off
// drifts away with the fluid.
const WIDE = 0.16
const SPIN = 0.36
const wayOf = (i: number) => step(0.5, hash(vec2(i, 77))) * 2 - 1

/** For each stir: where the arms' first point sits off its middle, how wide its disk is, and how much of it there is. */
const seats = buffer({ size: [8, 1], float: 32, filter: 'nearest' }, p => {
  const i = floor(p.cell.x)
  const how = stirs.at(vec2(i, 1))
  const wide = WIDE * how.w
  // The two points turn a little slower than the disk, which draws the arms out.
  const angle = wayOf(i) * SPIN / wide * 0.61 * time + i * 2.1
  // They swing in and out meanwhile, so an arm is wound of many threads.
  const reach = 0.45 + 0.15 * sin(time * 5.3 + i * 1.7) + 0.04 * sin(time * 8.7 + i)
  return vec4(vec2(vec2(cos(angle), sin(angle)) * wide * reach), wide, clamp(how.y / 4.5, 0, 1))
})

/** The fluid's speed with the turning disks on top, and what writing lifts off the box. */
const whirl: Buffer = buffer({ scale: 0.135, float: 16 }, p => {
  let u = vec2(speed.at(p.cell).xy)
  let extra = vec2(0)
  for (const i of range(BURST)) {
    const who = stirs.at(vec2(i, 0))
    const how = stirs.at(vec2(i, 1))
    const here = clamp(how.y / 4.5, 0, 1)
    const wide = WIDE * how.w
    const d = vec2((p.uv - who.xy) * vec2(aspect(), 1))
    const q = dot(d, d) / (wide * wide)
    u = vec2(mix(u, who.zw, 0.9 * here * exp(-q * 0.35)))
    extra = vec2(extra + (vec2(-d.y, d.x) * SPIN * wayOf(i) + d * 0.045) / wide * exp(-q) * here)
  }
  return vec4(vec2(u + extra), plume(p.uv) * mood.at(vec2(0)).y, 1)
})
const carry = (uv: vec2) => whirl.sample(uv).xy

/** The arms, and the old stars at each heart: both only drift and fade here. */
const dust: Buffer = buffer({ scale: 0.55, float: 16, filter: 'mipmap' }, p => {
  const step0 = tick()
  const go = whirl.sample(p.uv)
  const back = vec2(p.uv - go.xy * vec2(1 / aspect(), 1) * step0)
  const c = vec2(dust.sample(back, 0).xy / (1 + vec2(0.27, 0.36) * step0))
  return vec4(vec2(c + vec2(0.9, 0.1) * go.z * step0), 0, 1)
})
/** What is let out into it: for each stir a heart and two arms, and one star that goes off at a tool call. */
const springs = shapes({ count: 1, instances: BURST * 3 + 1, cover: 0.06, draw: 'points', into: dust, blend: 'add' }, (_: number, n: number) => {
  const kind = floor(n / BURST)
  const i = n - kind * BURST
  const boom = step(2.5, kind)
  const middle = stirs.at(vec2(i + boom * BURST, 0)).xy
  const seat = seats.at(vec2(i, 0))
  const heart = step(kind, 0.5)
  const off = vec2(seat.xy * (kind - 1.5) * 2 * (1 - heart) * (1 - boom))
  const much0 = mix(mix(16 * seat.w, 1.5 * seat.w, heart), 5 * stirs.at(vec2(BURST, 1)).z, boom)
  const wide = mix(mix(0.03 * seat.z, 0.075 * seat.z, heart), 0.022, boom)
  return { hide: much0 < 0.001, at: vec2((middle + off * vec2(1 / aspect(), 1)) * 2 - 1), size: wide * 6 * size.y / px, a: vec4(heart, boom, much0 * tick(), 0) }
}, s => {
  const d = length(vec2(s.coord - 0.5)) * 6
  const near = mix(exp(-d * d), max(exp(-d) - 0.05, 0), s.a.x) * s.a.z
  return vec4(near * mix(1 - s.a.x, 0.6, s.a.y), near * max(s.a.x, s.a.y), 0, 0)
})
const lure = (uv: vec2) => dust.sample(uv, 2).x + 1.5 * dust.sample(uv, 2).y

// --- Grains ----------------------------------------------------------------
// Small things the fluid carries. Each scene says how fast, in `carry`, and
// where new ones like to begin, in `lure`.

/** Where each is, how old, and how old it will get. */
const grains: Buffer = buffer({ size: [160, 160], float: 32, filter: 'nearest' }, p => {
  const was = grains.at(p.cell)
  const step0 = tick()
  const flat = vec2(1 / aspect(), 1)
  const seed = vec2(p.cell * 0.731 + vec2(fract(time * 0.1373) * 113, fract(time * 0.0917) * 71))
  const life = 6 + 10 * hash(vec2(seed + 3.1))
  if (was.w < 0.5) return vec4(hash(seed), hash(vec2(seed + 5.7)), hash(vec2(seed + 1.9)) * life, life)
  const half = vec2(was.xy + carry(was.xy) * flat * step0 * 0.5)
  const at = vec2(was.xy + carry(half) * flat * step0)
  const isOut = at.x < 0 || at.x > 1 || at.y < 0 || at.y > 1
  if (was.z + step0 > was.w || isOut) {
    // The best of a few places, so most begin where there is something to see.
    let best = vec2(0.5)
    let most = -1
    for (const i of range(4)) {
      const spot = vec2(hash(vec2(seed + i * 17.3)), hash(vec2(seed + i * 11.9 + 5.7)))
      const here = lure(spot) + hash(vec2(seed + i * 7.7)) * 0.05
      if (here > most) best = spot
      most = max(most, here)
    }
    return vec4(best, 0, life)
  }
  return vec4(at, was.z + step0, was.w)
})

const grain = (i: number) => grains.at(vec2(mod(i, 160), floor(i / 160)))
/** Luck of its own, that stays: `which` picks one of several. */
const luck = (i: number, which: number) => hash(vec2(mod(i, 160) * 0.37 + which, floor(i / 160) * 0.71 + which * 3.3))
/** 0 as it is born and as it goes, 1 between. */
const alive = (g: vec4, rise: number, fall: number) => smoothstep(0, rise, g.z) * smoothstep(g.w, g.w - fall, g.z)
/** Where it was a frame ago. */
const wake = (g: vec4) => vec2(g.xy - carry(g.xy) * vec2(1 / aspect(), 1) * tick())

const light: Buffer = buffer({ scale: 0.7, float: 16, filter: 'mipmap' }, p => {
  const m0 = dust.sample(p.uv, 0)
  const m1 = dust.sample(p.uv, 1.5)
  const m3 = dust.sample(p.uv, 3).x
  // What stands out from around it is drawn harder, or arms turn to milk.
  const arms = 1 - exp(-max(m0.x * 0.3 + (m0.x - m1.x) * 3, 0))
  const disk = 1 - exp(-m3 * 0.8)
  const knots = max(m0.x - m1.x, 0)
  const bulge = 1 - exp(-m0.y * 0.4)
  const heart = pow(1 - exp(-m0.y * 0.2), 3)
  // Dark lanes run along the inside of bright arms.
  const lanes = disk * (1 - smoothstep(0, 0.45, arms))
  const think = mood.at(vec2(0)).x
  const young = mix(vec3(0.5, 0.66, 1), vec3(0.72, 0.5, 1), think)
  const gas = blend3(tintAt(p.uv), vec3(1, 0.31, 0.63), vec3(0.42, 0.3, 1), vec3(0.18, 0.78, 1))
  return vec4(vec3(young * (arms * 0.74 + disk * 0.2) * (1 - 0.6 * lanes) + vec3(1, 0.4, 0.62) * min(knots * knots, 1) * 0.12 + vec3(1, 0.8, 0.55) * (bulge * 0.5 + heart * 1.2) + gas * much(p.uv, 2, 0.7) * 0.05), 1)
})
const view = picture(p => {
  const m = mood.at(vec2(0))
  const swell = swelling(marks.at(vec2(0)).w)
  const breath = breathing(m.w)
  const uv = p.uv
  const back = ground(uv, vec3(0.004, 0.004, 0.01), vec3(0.01, 0.008, 0.024), vec3(0.035, 0.025, 0.07))
  const c = vec3(back + (light.sample(uv, 0).xyz + haze.sample(uv).xyz * 0.4) * (1 + 0.1 * swell) * breath)
  return shown(vec3(mix(c, toned(c, m), 0.86)), p.uv, p.pixel)
})

/** Drawn last and straight onto the picture, so each star is as sharp as the screen. */
const stars = shapes({ count: 1, instances: 25600, cover: 1, draw: 'points', blend: 'add' }, (_: number, i: number) => {
  const g = grain(i)
  const near = dust.sample(g.xy, 1)
  const seed = luck(i, 1)
  const size0 = luck(i, 2)
  const blue = mix(vec3(0.62, 0.74, 1), vec3(0.92, 0.95, 1), seed)
  const yellow = mix(vec3(1, 0.88, 0.68), vec3(1, 0.66, 0.42), seed)
  const color = mix(blue, yellow, smoothstep(0.3, 0.8, near.y / max(near.x + near.y, 0.001)))
  const strength = smoothstep(0.02, 0.5, near.x + near.y) * alive(g, 1, 1.5) * (0.8 + 0.2 * sin(time * (1 + 2 * size0) + seed * 40)) * (0.3 + 0.85 * size0 * size0)
  // Some never gather: they are the sky behind.
  const far = step(0.93, luck(i, 3)) * alive(g, 1.5, 1.5) * (0.12 + 0.4 * size0 * size0)
  return { hide: max(strength, far) < 0.01, at: vec2(g.xy * 2 - 1), size: 2 * (0.7 + 1.1 * size0 * size0 * size0) / px, a: vec4(toned(vec3(color * max(strength, far) * 1.3 * shows(g.xy) * breathing(mood.at(vec2(0)).w)), mood.at(vec2(0))), 0) }
}, s => {
  const d = vec2(s.coord - 0.5)
  return vec4(s.a.xyz * exp(-dot(d, d) * 16), 0)
})

export default shader({ fps: 30, passes: [mood, flow, marks, dots, stirs, curl, push, gather, press, speed, matter, seats, whirl, dust, springs, grains, light, haze, view, stars] })
