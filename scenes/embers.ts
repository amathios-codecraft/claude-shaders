// parts: mood, noise, fluid, grains, bloom
// passes: light, sparks, bloom, view
// crowd: 104
// Eternal Flow's Embers: thousands of glowing motes, and the glow around them.
const carry = (uv: vec2) => speed.sample(uv).xy
const lure = (uv: vec2) => matter.sample(uv, 2).x

// here: grains

const light = buffer({ scale: 1, float: 16, filter: 'mipmap' })
const sparks = shapes({ count: 1, instances: 10816, cover: 0.3, draw: 'points', into: light, blend: 'add', clear: true }, (_: number, i: number) => {
  const g = grain(i)
  const m = mood.at(vec2(0))
  const own = blend3(fract(tintAt(g.xy) + luck(i, 1) * 0.25), vec3(1, 0.81, 0.42), vec3(1, 0.49, 0.2), vec3(0.83, 1, 0.54))
  const flicker = 0.62 + 0.38 * sin(time * (0.9 + 1.4 * luck(i, 1)) + luck(i, 2) * 31)
  const strength = smoothstep(0.02, 0.35, matter.sample(g.xy, 1.5).x) * alive(g, 1, 2) * flicker * 0.5
  const wide = luck(i, 2)
  return { at: vec2(g.xy * 2 - 1), size: 5.5 * (0.5 + 1.1 * wide * wide) / px, a: vec4(toned(mix(own, vec3(0.62, 0.5, 1), m.x * 0.6), m) * strength, 0) }
}, s => {
  const r = length(vec2(s.coord - 0.5)) * 2
  return vec4(s.a.xyz * exp(-r * r * 3.5) * smoothstep(1, 0.75, r), 0)
})

const view = picture(p => {
  const m = mood.at(vec2(0))
  const swell = swelling(marks.at(vec2(0)).w)
  const breath = breathing(m.w)
  const uv = p.uv
  const back = toned(ground(uv, vec3(0.012, 0.007, 0.006), vec3(0.03, 0.017, 0.014), vec3(0.1, 0.045, 0.025)), m)
  const near = toned(vec3(1, 0.49, 0.2), m)
  return shown(vec3(back + near * much(uv, 3, 0.8) * 0.045 + (light.sample(uv).xyz * 1.2 + haze.sample(uv).xyz * 1.3) * (0.9 + 0.7 * swell) * breath), p.pixel)
})
