// parts: mood, noise, door, fluid, bloom
// fine: 0.25
// passes: veins, strikes, light, bloom, view
// Eternal Flow's Lightning, in slow motion: a web of filaments lives in the matter, and
// strikes creep out along it. Slow, as the app stops a flash.
/** Two noises at once, each from -1 to 1, that change with z. */
const pair = (p: vec2, z: number) => {
  const f = vec2(fract(p))
  const at = vec2(floor(p) + f * f * (3 - 2 * f) + 0.5)
  const layer = floor(z)
  const a = dots.sample(vec2((at + layer * 17.3) / DOTS)).xy
  const b = dots.sample(vec2((at + (layer + 1) * 17.3) / DOTS)).xy
  return vec2(mix(a, b, smoothstep(0, 1, z - layer)) * 2 - 1)
}
/** Smooth hills whose shore, where they cross 0, is as jagged as a bolt. */
const hills = (at: vec2, scale: number, t: number) =>
  pair(vec2(at * scale + pair(vec2(at * scale * 3), t * 1.7) * 0.3 + pair(vec2(at * scale * 7), t * 2.3) * 0.13), t).x
/** Coarse, as they are smooth: the light below draws their shores sharp. And how cloudy it is there. */
const veins = buffer({ scale: 0.24, float: 16 }, p => {
  const at = vec2(p.uv.x * aspect(), p.uv.y)
  const t = time * 0.08
  return vec4(hills(at, 5, t), hills(vec2(at + 3.7), 10, t * 1.3), smooth(p.uv, 2, 0.8), 1)
})

/** Where strikes are: how charged the matter is, how lit, and the front that creeps out. */
const strikes = buffer({ scale: 0.14, float: 16 }, p => {
  const k = marks.at(vec2(0))
  let lit = 0
  let front = 0
  for (const i of range(STIRS)) {
    const how = stirs.at(vec2(i, 1))
    // Each stir strikes in turn; a tool call's burst strikes once.
    const phase = i > BURST - 0.5 ? clamp(k.y / 2.6, 0, 1) : fract(time * 0.15 + flow.at(vec2(0)).x * 0.25 + i * 0.618)
    const strong = i > BURST - 0.5 ? 1 - smoothstep(0.55, 1, phase) : clamp(how.y * 0.25, 0, 1)
    const d = length(vec2((p.uv - stirs.at(vec2(i, 0)).xy) * vec2(aspect(), 1)))
    const spread = pow(clamp(phase / 0.6, 0, 1), 0.8)
    const reach = spread * 0.42
    const fade = smoothstep(0, 0.08, phase) * (1 - smoothstep(0.55, 1, phase)) * strong
    lit = max(lit, smoothstep(reach, reach - 0.07, d) * fade * (1 - 1.1 * d))
    front = max(front, bump(d - reach, 0.035) * fade * (1 - spread * 0.6))
  }
  return vec4(smoothstep(0.03, 0.5, much(p.uv, 1.2, 1.2)), lit, front, 1)
})

/** The bolts, and the matter they light. */
const bolts = (uv: vec2) => {
  const m = mood.at(vec2(0))
  const s = strikes.sample(uv)
  const glow = toned(mix(vec3(0.48, 0.42, 1), vec3(0.3, 0.5, 1), m.x * 0.6), m)
  const power = s.x * (s.y + s.z * 1.1 + 0.06)
  const v0 = veins.sample(uv)
  const trunk = bump(v0.x * size.y / 10.5, 1.35)
  const twig = bump(v0.y * size.y / 21, 0.95) * 0.7
  const bolt = max(trunk, twig) * power
  const white = mix(toned(vec3(0.95, 0.94, 1), m), glow, 0.25)
  return vec3(glow * s.x * (s.y * 0.07 + s.z * 0.05) + white * bolt * 1.5 + glow * bolt)
}
/** A smaller copy, only for the haze: the view draws them itself, as sharp as the screen. */
const light = buffer({ scale: 0.5, float: 16, filter: 'mipmap' }, p => vec4(bolts(p.uv), 1))

const view = picture(p => {
  const m = mood.at(vec2(0))
  const swell = swelling(marks.at(vec2(0)).w)
  const breath = breathing(m.w)
  const uv = p.uv
  const back = toned(ground(uv, vec3(0.008, 0.008, 0.026), vec3(0.028, 0.03, 0.085), vec3(0.1, 0.1, 0.27)), m)
  const cloud = mix(back, toned(vec3(0.07, 0.062, 0.16), m), veins.sample(uv).z * 0.4)
  return shown(vec3(cloud + (bolts(uv) + haze.sample(uv).xyz * 1.6) * (0.75 + 0.5 * swell) * breath), p.uv, p.pixel)
})
