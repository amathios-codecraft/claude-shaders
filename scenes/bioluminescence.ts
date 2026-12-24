// parts: mood, noise, door, fluid, grains
// passes: trail, wakes, soft, view
// crowd: 144
// fine: 0.25
// Eternal Flow's Bioluminescence: plankton in a night sea, dark until the water around it
// is stirred, so whatever passes leaves a glowing wake.
const carry = (uv: vec2) => speed.sample(uv).xy
const lure = (uv: vec2) => matter.sample(uv, 1.3).x

// here: grains

const trail: Buffer = buffer({ scale: 0.75, float: 16, filter: 'mipmap' }, p => vec4(trail.sample(p.uv, 0).xyz * exp(-tick() * 1.05), 1))
const wakes = shapes({ count: 2, instances: 20736, cover: 0.6, draw: 'lines', into: trail, blend: 'add' }, (end: number, i: number) => {
  const g = grain(i)
  const stirred = smoothstep(0.05, 0.36, length(carry(g.xy))) + 0.6 * smoothstep(0.008, 0.045, abs(curl.sample(g.xy).x))
  const strength = (0.07 + stirred) * alive(g, 1, 2) * 0.27
  return { hide: strength < 0.0005, at: vec2((end > 0.5 ? g.xy : wake(g)) * 2 - 1), a: vec4(mix(vec3(0.09, 0.78, 1), vec3(0.78, 0.98, 1), smoothstep(0.8, 1.6, stirred)) * strength, 0) }
}, s => vec4(s.a.xyz, 0))
/** The glow in the water around them. */
const soft: Buffer = buffer({ scale: 0.14, float: 16 }, p => {
  let c = vec3(0)
  for (const i of range(8)) {
    const a = i * 0.7853982
    const way = vec2(cos(a) / aspect(), sin(a))
    c = vec3(c + trail.sample(vec2(p.uv + way * 0.012), 3).xyz * 0.09 + trail.sample(vec2(p.uv + way * 0.04), 4.5).xyz * 0.045)
  }
  return vec4(c, 1)
})

const view = picture(p => {
  const m = mood.at(vec2(0))
  const swell = swelling(marks.at(vec2(0)).w)
  const breath = breathing(m.w)
  const uv = p.uv
  const back = ground(uv, vec3(0.001, 0.007, 0.016), vec3(0.003, 0.03, 0.05), vec3(0.008, 0.07, 0.1))
  const glow = vec3(trail.sample(uv, 0).xyz + soft.sample(uv).xyz * 1.1)
  const own = vec3(mix(glow, vec3(glow.g * 0.62, glow.g * 0.5, glow.b * 1.1), m.x * 0.7))
  return shown(toned(vec3(back + own * (1.2 + 0.8 * swell) * breath), m), p.uv, p.pixel)
})
