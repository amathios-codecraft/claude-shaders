// parts: mood, noise, door, fluid, grains, bloom
// passes: seats, whirl, dust, grains, light, stars, bloom, view
// crowd: 150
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
  return vec4(vec2(vec2(cos(angle), sin(angle)) * wide * 0.45), wide, clamp(how.y / 4.5, 0, 1))
})

/** The fluid's speed, and the turning disks on top. */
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
  return vec4(vec2(u + extra), 0, 1)
})
const carry = (uv: vec2) => whirl.sample(uv).xy

/** The arms, and the old stars at each heart. */
const dust: Buffer = buffer({ scale: 0.36, float: 16, filter: 'mipmap' }, p => {
  const step0 = tick()
  const back = vec2(p.uv - carry(p.uv) * vec2(1 / aspect(), 1) * step0)
  let c = vec2(dust.sample(back, 0).xy / (1 + vec2(0.27, 0.36) * step0))
  for (const i of range(BURST)) {
    const seat = seats.at(vec2(i, 0))
    const wide = seat.z
    const here = seat.w
    const seed = seat.xy
    const d = vec2((p.uv - stirs.at(vec2(i, 0)).xy) * vec2(aspect(), 1))
    const small = squared(0.075 * wide)
    const a = vec2(d - seed)
    const b = vec2(d + seed)
    c = vec2(c + vec2(5 * (exp(-dot(a, a) / small) + exp(-dot(b, b) / small)), 1.5 * exp(-dot(d, d) / squared(0.14 * wide))) * here * step0)
  }
  // A tool call: a star goes off.
  const boom = vec2((p.uv - stirs.at(vec2(BURST, 0)).xy) * vec2(aspect(), 1))
  c = vec2(c + vec2(3, 5) * exp(-dot(boom, boom) / 0.0006) * stirs.at(vec2(BURST, 1)).z * step0)
  c = vec2(c + vec2(0.9, 0.1) * plume(p.uv) * mood.at(vec2(0)).y * step0)
  return vec4(c, 0, 1)
})
const lure = (uv: vec2) => dust.sample(uv, 2).x + 1.5 * dust.sample(uv, 2).y

// here: grains

const light: Buffer = buffer({ scale: 0.7, float: 16, filter: 'mipmap' }, p => {
  const m0 = dust.sample(p.uv, 0)
  const m1 = dust.sample(p.uv, 1.5)
  const m3 = 0.5 * dust.sample(p.uv, 3).x + 0.5 * dust.sample(vec2(p.uv + 0.004), 3).x
  const arms = 1 - exp(-m0.x * 0.62)
  const disk = 1 - exp(-m3 * 0.8)
  const knots = max(m0.x - m1.x, 0)
  const bulge = 1 - exp(-m1.y * 0.5)
  const heart = pow(1 - exp(-m0.y * 0.2), 3)
  // Dark lanes run along the inside of bright arms.
  const lanes = disk * (1 - smoothstep(0, 0.45, arms))
  const think = mood.at(vec2(0)).x
  const young = mix(vec3(0.5, 0.66, 1), vec3(0.72, 0.5, 1), think)
  const gas = blend3(tintAt(p.uv), vec3(1, 0.31, 0.63), vec3(0.42, 0.3, 1), vec3(0.18, 0.78, 1))
  return vec4(vec3(young * (arms * 0.62 + disk * 0.07) * (1 - 0.6 * lanes) + vec3(1, 0.4, 0.62) * min(knots * knots, 1) * 0.4 + vec3(1, 0.8, 0.55) * (bulge * 0.4 + heart * 1.2) + gas * much(p.uv, 2, 0.7) * 0.05), 1)
})
const stars = shapes({ count: 1, instances: 22500, cover: 0.2, draw: 'points', into: light, blend: 'add' }, (_: number, i: number) => {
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
  return { at: vec2(g.xy * 2 - 1), size: 1.9 * (0.7 + 1.1 * size0 * size0 * size0) / px, a: vec4(color * max(strength, far), 0) }
}, s => {
  const d = vec2(s.coord - 0.5)
  return vec4(s.a.xyz * exp(-dot(d, d) * 16), 0)
})

const view = picture(p => {
  const m = mood.at(vec2(0))
  const swell = swelling(marks.at(vec2(0)).w)
  const breath = breathing(m.w)
  const uv = p.uv
  const back = ground(uv, vec3(0.004, 0.004, 0.01), vec3(0.01, 0.008, 0.024), vec3(0.035, 0.025, 0.07))
  const c = vec3(back + (light.sample(uv, 0).xyz + haze.sample(uv).xyz * 0.7) * (0.95 + 0.8 * swell) * breath)
  return shown(vec3(mix(c, toned(c, m), 0.86)), p.uv, p.pixel)
})
