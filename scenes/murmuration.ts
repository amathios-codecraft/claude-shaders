// parts: mood, noise, door, fluid, grains
// passes: view, birds
// crowd: 104
// Eternal Flow's Murmuration: thousands of small birds against the last light, tracing
// the folds of the air like starlings.
const carry = (uv: vec2) => speed.sample(uv).xy
const lure = (uv: vec2) => matter.sample(uv, 2).x

// here: grains

const view = picture(p => {
  const m = mood.at(vec2(0))
  const swell = swelling(marks.at(vec2(0)).w)
  const breath = breathing(m.w)
  const uv = p.uv
  const at = vec2(uv.x * aspect(), uv.y)
  const far = length(vec2(at - vec2(0.62 * aspect(), 0.02)))
  const dusk = mix(mix(vec3(0.62, 0.27, 0.12), vec3(0.36, 0.13, 0.2), smoothstep(0, 0.42, uv.y)), vec3(0.07, 0.075, 0.18), smoothstep(0.25, 0.95, uv.y))
  const haze0 = 0.88 + 0.24 * churn(vec2(at.x * 1.4, at.y * 6), time * 0.03)
  const own = vec3(dusk * 0.52 * haze0 + vec3(1, 0.56, 0.24) * exp(-far * 3) * 0.26)
  const cool = vec3(mix(own, vec3(own.b * 1.2, own.g, own.r * 1.05), m.x * 0.55))
  return shown(vec3(toned(cool, m) * (0.95 + 0.3 * swell) * breath), p.uv, p.pixel)
})

/** How far a spot is from a line between two others. */
const from = (q: vec2, a: vec2, b: vec2) => {
  const along = vec2(b - a)
  const to = vec2(q - a)
  return length(vec2(to - along * clamp(dot(to, along) / dot(along, along), 0, 1)))
}
const birds = shapes({ count: 1, instances: 10816, cover: 0.9, draw: 'points' }, (_: number, i: number) => {
  const g = grain(i)
  const go = carry(g.xy)
  const wide = 10.5 * (0.75 + 0.5 * luck(i, 2)) / px
  const strength = smoothstep(0.04, 0.4, matter.sample(g.xy, 1.2).x) * alive(g, 1, 1.5)
  return { at: vec2(g.xy * 2 - 1), size: wide, a: vec4(strength, atan(go.y, go.x + 0.00001), sin(time * (6 + 5 * luck(i, 1)) + luck(i, 3) * 40), min(wide, 64)) }
}, s => {
  const turned = vec2(cos(s.a.y), sin(s.a.y))
  const c = vec2(s.coord - 0.5)
  // It faces along x now.
  const q = vec2(turned.x * c.x + turned.y * c.y, turned.x * c.y - turned.y * c.x)
  const span = 0.27 + 0.11 * s.a.z
  const body = from(q, vec2(-0.17, 0), vec2(0.17, 0)) - 0.04
  const wings = from(vec2(q.x, abs(q.y)), vec2(0.03, 0), vec2(-0.12, span)) - 0.028
  const ink = (1 - smoothstep(-1 / s.a.w, 1 / s.a.w, min(body, wings))) * s.a.x * 0.92
  return vec4(vec3(vec3(0.018, 0.012, 0.024) * ink), ink)
})
