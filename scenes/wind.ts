// parts: mood, noise, door, fluid, grains
// passes: trail, strokes, view
// crowd: 160
// fine: 0.25
// Eternal Flow's Wind: every grain draws its last step into a picture that slowly fades,
// so moving air leaves silky strokes.
const carry = (uv: vec2) => speed.sample(uv).xy
const lure = (uv: vec2) => matter.sample(uv, 1.3).x

// here: grains

const trail: Buffer = buffer({ scale: 1, float: 16 }, p => vec4(trail.sample(p.uv).xyz * exp(-tick() * 1.25), 1))
const strokes = shapes({ count: 2, instances: 25600, cover: 0.5, draw: 'lines', into: trail, blend: 'add' }, (end: number, i: number) => {
  const g = grain(i)
  const fast = length(carry(g.xy))
  const strength = smoothstep(0.01, 0.16, fast) * alive(g, 1, 2) * (0.4 + 0.6 * smoothstep(0, 0.5, matter.sample(g.xy, 1.3).x)) * 0.2
  return { hide: strength < 0.0005, at: vec2((end > 0.5 ? g.xy : wake(g)) * 2 - 1), a: vec4(mix(vec3(0.31, 0.44, 0.82), vec3(0.89, 0.93, 1), smoothstep(0.08, 0.42, fast)) * strength, 0) }
}, s => vec4(s.a.xyz, 0))

const view = picture(p => {
  const m = mood.at(vec2(0))
  const swell = swelling(marks.at(vec2(0)).w)
  const breath = breathing(m.w)
  const uv = p.uv
  const back = ground(uv, vec3(0.006, 0.009, 0.022), vec3(0.018, 0.026, 0.062), vec3(0.05, 0.07, 0.16))
  const air = trail.sample(uv).xyz
  const own = vec3(mix(air, vec3(air.b * 0.85, air.r * 0.75, air.b), m.x * 0.7))
  return shown(toned(vec3(back + own * (1.15 + 0.9 * swell) * breath), m), p.uv, p.pixel)
})
