// Written by scripts/scenes.ts from scenes/glyphs.ts. Change that, then run `bun run scenes`.
import { abs, buffer, clamp, composer, cos, dot, dt, exp, floor, fract, length, log, max, min, mix, mod, picture, pow, range, shader, sin, size, smoothstep, step, table, time, turn, values, vec2, vec3, vec4 } from 'claude-code/shader'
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
  const across = smoothstep(messageBox().x - 0.02, messageBox().x + 0.05, uv.x) * smoothstep(messageBox().z + 0.02, messageBox().z - 0.05, uv.x)
  const jets = smoothstep(0.42, 0.75, churn(vec2(uv.x * 13, 0.5), time * 0.5))
  return across * jets * bump(uv.y - messageBox().w - 0.015, 0.035)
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
const matter: Buffer = buffer({ scale: 0.4, float: 16, filter: 'mipmap' }, p => {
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

// Eternal Flow's Glyph Rain: a grid of characters, lit by the matter under them and by
// the rain that runs down every column. They change slowly: the app stops a flicker.
/** 48 characters, 12 by 12, mirrored as the rain has them: two rows of dots to a number. */
const FONT = table([
  [4186112, 16918, 262248], [262208, 1573056, 0], [16384, 98316, 4063328], [132640, 131104, 32],
  [393216, 4186208, 6309382], [33292, 458776, 192], [0, 394236, 393312], [393312, 8382462, 0],
  [65536, 8380432, 458800], [1638608, 67344, 112], [262144, 4177984, 278724], [540868, 3195268, 568],
  [786432, 4177992, 395072], [8257662, 131104, 48], [262144, 1032444, 2146564], [65544, 917552, 384],
  [524288, 2089344, 6488880], [132144, 786528, 128], [0, 17404, 16388], [16388, 4178940, 0],
  [1146880, 8380680, 1083390], [98584, 393232, 64], [1048576, 262336, 3171842], [98316, 3932272, 768],
  [2064384, 33784, 196632], [884848, 7365004, 0], [524288, 639360, 7914492], [1638552, 541056, 252],
  [16384, 3195396, 33036], [196632, 786528, 0], [262144, 1032444, 6603012], [229496, 786476, 384],
  [262144, 2516550, 49700], [98312, 786480, 128], [2080768, 0, 395262], [393248, 1572928, 256],
  [131072, 131104, 133118], [393312, 1572928, 256], [0, 1020, 0], [0, 2046, 0],
  [4161536, 33788, 852376], [491632, 3670220, 512], [393216, 4178016, 196632], [4112616, 394850, 96],
  [0, 1671312, 1098120], [3170564, 4203014, 0], [1048576, 1097984, 1835384], [1048832, 2081024, 252],
  [4161536, 17404, 32780], [196632, 1835104, 0], [131072, 8380448, 131168], [2515244, 394786, 224],
  [4177920, 18430, 1671180], [393456, 65584, 0], [1572864, 49400, 2031872], [24, 1016768, 8],
  [262144, 786496, 557184], [1065352, 8348028, 2], [0, 1081356, 459224], [360496, 3145932, 512],
  [2080768, 263164, 8380480], [262208, 516160, 28], [1048576, 2089350, 559044], [262360, 393280, 96],
  [0, 33784, 32776], [98312, 8382462, 0], [2080768, 0, 17404], [32780, 917528, 192],
  [1081344, 1082120, 1081608], [33032, 458776, 64], [1179648, 1245488, 1245488], [1270064, 6521660, 1024],
  [1048576, 1048832, 1057024], [1163526, 1835376, 0], [0, 2114556, 2114052], [2114052, 4178940, 0],
  [4177920, 6309886, 2147844], [98312, 917552, 0], [2097152, 787200, 16386], [229388, 3932384, 0],
  [393216, 1671408, 1606024], [1671560, 983192, 96], [0, 131296, 131104], [131104, 1015840, 208],
  [393216, 66032, 65560], [393264, 2064448, 504], [458752, 524528, 983200], [32792, 2031640, 64],
  [393216, 622832, 983192], [1671344, 1016200, 96], [983040, 66040, 131120], [786496, 2064512, 248],
  [0, 2064384, 0], [504, 0, 0], [0, 393248, 2064480], [393312, 0, 0],
])
const GLYPHS = 48
/** The characters as a picture, side by side, drawn once. */
const letters = buffer({ size: [576, 12], once: true }, p => {
  const row = 11 - floor(p.cell.y)
  const glyph = floor(p.cell.x / 12)
  const three = FONT.at(glyph * 2 + floor(row / 6))
  const pair = floor(mod(row, 6) / 2)
  const word = pair < 0.5 ? three.x : pair < 1.5 ? three.y : three.z
  const bit = mod(row, 2) * 12 + mod(floor(p.cell.x), 12)
  return vec4(step(0.5, mod(floor(word / floor(pow(2, bit) + 0.5)), 2)), 0, 0, 1)
})
const SIDE = 17

const view = picture(p => {
  const m = mood.at(vec2(0))
  const swell = swelling(marks.at(vec2(0)).w)
  const breath = breathing(m.w)
  const uv = p.uv
  const cell = vec2(floor(p.point / SIDE))
  const inside = vec2(fract(p.point / SIDE))
  const middle = vec2((cell + 0.5) * SIDE / size)
  const some = smoothstep(0.03, 0.5, much(middle, 1.5, 1.1))

  // The rain: a bright drop runs down each column and leaves a fading trail.
  const luck = hash(vec2(cell.x, 7))
  const t = time * (0.1 + 0.14 * luck) + flow.at(vec2(0)).x * (0.5 + 0.5 * luck)
  const fall = 1 - fract(cell.y * 0.03 + t + luck * 10)
  const trail = fall * fall * fall
  const drop = smoothstep(0.95, 0.985, fall) * smoothstep(1, 0.985, fall)

  // Each character fades into its next, all at their own times.
  const beat = time * (0.16 + 0.2 * hash(vec2(cell + 5))) + hash(vec2(cell * 1.3)) * 7
  const turn0 = smoothstep(0.86, 1, fract(beat))
  const which = floor(hash(vec2(cell + floor(beat) * 0.37)) * GLYPHS)
  const next = floor(hash(vec2(cell + (floor(beat) + 1) * 0.37)) * GLYPHS)
  const spot = vec2(clamp((inside.x - 0.5) * 1.16 + 0.5, 0.05, 0.95), (inside.y - 0.5) * 1.16 + 0.5)
  const ink = mix(letters.sample(vec2((which + spot.x) / GLYPHS, spot.y)).x, letters.sample(vec2((next + spot.x) / GLYPHS, spot.y)).x, turn0)
  const glyph = smoothstep(0.3, 0.72, ink) * step(abs(spot.y - 0.5), 0.5)

  const green = toned(mix(vec3(0.14, 0.92, 0.4), vec3(0.25, 0.6, 1), m.x * 0.7), m)
  const bright = some * (0.3 + 0.8 * trail) + 0.1 * trail + drop * (0.25 + 0.6 * some)
  const c = vec3(mix(green, vec3(green * 0.5 + 0.5), clamp(drop + 0.3 * some * trail, 0, 1)) * glyph * bright * (0.95 + 0.7 * swell) * breath)
  const back = toned(ground(uv, vec3(0.001, 0.005, 0.003), vec3(0.003, 0.014, 0.008), vec3(0.004, 0.05, 0.022)), m)
  return shown(vec3(back + c + green * some * 0.022), p.uv, p.pixel)
})

export default shader({ fps: 30, passes: [mood, flow, marks, dots, stirs, curl, push, gather, press, speed, matter, letters, view] })
