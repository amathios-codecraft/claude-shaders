// parts: mood, noise, door, fluid, grains, bloom
// passes: seats, whirl, dust, springs, grains, light, bloom, view, stars
// crowd: 160
// fine: 0.2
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

// here: grains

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
