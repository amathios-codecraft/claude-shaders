// parts: mood, noise, door, fluid, grains
// passes: view, soap
// crowd: 30
// fine: 0.25
// Eternal Flow's Bubbles: soap bubbles that swell when they are born and pop at the end.
const carry = (uv: vec2) => speed.sample(uv).xy
const lure = (uv: vec2) => matter.sample(uv, 1.3).x

// here: grains

const view = picture(p => {
  const m = mood.at(vec2(0))
  const swell = swelling(marks.at(vec2(0)).w)
  const breath = breathing(m.w)
  const uv = p.uv
  const back = ground(uv, vec3(0.008, 0.012, 0.028), vec3(0.02, 0.034, 0.078), vec3(0.06, 0.1, 0.24))
  return shown(toned(vec3(back + vec3(0.29, 0.48, 0.84) * much(uv, 1.8, 0.9) * (0.1 + 0.12 * swell) * breath), m), p.uv, p.pixel)
})

const soap = shapes({ count: 1, instances: 900, cover: 0.6, draw: 'points' }, (_: number, i: number) => {
  const g = grain(i)
  const seed = luck(i, 1)
  const pop = 1 - smoothstep(g.w - 0.7, g.w, g.z)
  const wide = (10 + 34 * seed * seed) * smoothstep(0, 1.2, g.z) * (1.25 - 0.25 * pop) / px
  const strength = smoothstep(0.02, 0.35, matter.sample(g.xy, 1.3).x) * pop * breathing(mood.at(vec2(0)).w) * shows(g.xy)
  return { hide: strength < 0.01, at: vec2(g.xy * 2 - 1), size: wide, a: vec4(strength, luck(i, 2), clamp(wide, 1, 64), 0) }
}, s => {
  const q = vec2((s.coord - 0.5) * 2)
  const r = length(q)
  const m = mood.at(vec2(0))
  // A film's color goes round with its thickness, toward the rim.
  const film = r * r * 1.3 + s.a.y * 3 + q.y * 0.3 + time * 0.04
  const wheel = vec3(0.5 + 0.5 * cos(6.2831 * (film + vec3(0, 0.33, 0.67))))
  const soap0 = toned(vec3(mix(wheel, wheel * vec3(0.5, 0.55, 1.2), m.x * 0.7)), m)
  const soft = 2 / s.a.z
  const rim = smoothstep(0.55, 0.97, r) * (1 - smoothstep(1 - soft, 1, r))
  const inside = step(r, 1) * 0.06
  const h1 = vec2(q - vec2(-0.38, 0.4))
  const h2 = vec2(q - vec2(0.42, -0.45))
  const shine = (exp(-dot(h1, h1) * 30) + exp(-dot(h2, h2) * 60) * 0.4) * step(r, 1) * 0.55
  return vec4(vec3((soap0 * (rim * 0.75 + inside) + shine * toned(vec3(1), m)) * s.a.x), clamp(rim * 0.6 + inside + shine, 0, 1) * s.a.x)
})
