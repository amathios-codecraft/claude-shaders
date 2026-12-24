// parts: mood, noise, door, fluid
// passes: high, view
// Eternal Flow's Ferrofluid: a black magnetic liquid that stands up in spikes where it is
// thick. In a dark room here, where it catches the light.
const CELL = 34
/** How deep the liquid is, smoothed once here, as every pixel reads it six times. */
const high = buffer({ scale: 0.4, float: 16 }, p => vec4(smooth(p.uv, 1.6, 1.25), 0, 0, 1))
const deep = (uv: vec2) => high.sample(uv).x

/** Spikes on a hex grid, from three waves: how high, and which way they lean. */
const spikes = (at: vec2) => {
  const f = 6.2831853 / CELL
  const a = vec3(at.x * f, (at.x * -0.5 + at.y * 0.8660254) * f, (at.x * -0.5 - at.y * 0.8660254) * f)
  const w = cos(a.x) + cos(a.y) + cos(a.z)
  const s = vec3(sin(a))
  const dw = vec2(-(s.x - 0.5 * s.y - 0.5 * s.z) * f, -(0.8660254 * (s.y - s.z)) * f)
  const root = sqrt(1 - clamp((w + 1.5) / 4.5, 0, 0.985))
  return vec3(1 - root, vec2(dw / 4.5 * 0.5 / root))
}

const view = picture(p => {
  const m = mood.at(vec2(0))
  const swell = swelling(marks.at(vec2(0)).w)
  const breath = breathing(m.w)
  const uv = p.uv
  const h = deep(uv)
  const e = vec2(0.0075 / aspect(), 0.0075)
  const lean = vec2(vec2(deep(vec2(uv.x + e.x, uv.y)) - deep(vec2(uv.x - e.x, uv.y)), deep(vec2(uv.x, uv.y + e.y)) - deep(vec2(uv.x, uv.y - e.y))) / (0.015 * size.y))
  const sp = spikes(vec2(p.point - speed.sample(uv).xy * 60 * h))
  const up = smoothstep(0.38, 0.95, h) * CELL * (0.55 + 0.12 * swell)
  const n = normalize(vec3(-(lean * CELL * 1.5 + sp.yz * up), 1))
  const r = vec3(2 * n.z * n.x, 2 * n.z * n.y, 2 * n.z * n.z - 1)

  // The lamps are the mood's: cold white, bluer in thought.
  const lamp = toned(mix(vec3(0.75, 0.86, 1), vec3(0.45, 0.42, 1), m.x * 0.75), m)
  const key = smoothstep(0.7, 0.95, dot(r, vec3(-0.451, 0.621, 0.641)))
  const side = smoothstep(0.86, 0.97, dot(r, vec3(0.7, 0.2, 0.686)))
  const room = vec3(lamp * (0.09 + 0.6 * smoothstep(-0.3, 0.9, r.y)) + lamp * key * 1.5 + mix(lamp, vec3(1, 0.45, 0.5), 0.5) * side * 0.9)
  const edge = 0.1 + 0.9 * pow(1 - n.z, 2.4)
  const rake = pow(max(dot(n, vec3(-0.535, 0.735, 0.415)), 0), 3) * (1 - n.z)
  const shine = pow(max(dot(r, vec3(-0.451, 0.621, 0.641)), 0), 60) * 0.5
  const liquid = vec3(vec3(0.004) + room * edge * 1.15 + lamp * (rake * 0.6 + shine * 1.6))

  const floor0 = toned(ground(uv, vec3(0.022, 0.024, 0.028), vec3(0.05, 0.054, 0.062), vec3(0.09, 0.1, 0.12)), m)
  const shade = smoothstep(0.05, 0.5, deep(vec2(uv.x + 0.004, uv.y + 0.014)))
  return shown(vec3(mix(floor0 * (1 - 0.55 * shade), liquid * breath, smoothstep(0.1, 0.18, h))), p.uv, p.pixel)
})
