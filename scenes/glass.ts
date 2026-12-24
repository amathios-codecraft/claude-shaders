// parts: mood, noise, door, fluid
// passes: high, wall, view
// Eternal Flow's Liquid Glass: matter as a thick, glossy, colored glass.
/** How thick the glass is, smoothed once here, as every pixel reads it five times. */
const high = buffer({ scale: 0.4, float: 16 }, p => vec4(smooth(p.uv, 2, 1.1), 0, 0, 1))
const body0 = (uv: vec2) => high.sample(uv).x
/** The room it mirrors: dark, with one big lamp and a strip. */
const room = (r: vec3) => {
  const sky = mix(vec3(0.012, 0.016, 0.03), vec3(0.2, 0.25, 0.36), smoothstep(-0.3, 0.9, r.y))
  const lamp = smoothstep(0.93, 0.975, dot(r, vec3(-0.35, 0.55, 0.758)))
  const strip = smoothstep(0.96, 0.99, dot(r, vec3(0.55, -0.2, 0.811)))
  return vec3(sky + lamp * 0.75 + vec3(0.7, 0.8, 1) * strip * 0.35)
}
/** What is behind it, soft enough to draw small: the view reads it four times. */
const wall = buffer({ scale: 0.25, float: 16 }, p => {
  const uv = p.uv
  const band = bump(uv.y - 0.5 - 0.14 * sin(uv.x * 3 + time * 0.05), 0.26)
  return vec4(ground(uv, vec3(0.006, 0.01, 0.022), vec3(0.012, 0.022, 0.05), vec3(0.05, 0.05, 0.16)) + vec3(0.02, 0.09, 0.1) * band * noise(vec2(uv.x * 5 + time * 0.03, uv.y * 1.2)), 1)
})
const behind = (uv: vec2) => wall.sample(uv).xyz

const view = picture(p => {
  const m = mood.at(vec2(0))
  const swell = swelling(marks.at(vec2(0)).w)
  const breath = breathing(m.w)
  const uv = p.uv
  const e = vec2(0.0075 / aspect(), 0.0075)
  const h = body0(uv)
  const hx = body0(vec2(uv.x + e.x, uv.y)) - body0(vec2(uv.x - e.x, uv.y))
  const hy = body0(vec2(uv.x, uv.y + e.y)) - body0(vec2(uv.x, uv.y - e.y))
  const n = normalize(vec3(-hx * 7, -hy * 7, 1))
  const mask = smoothstep(0.16, 0.25, h)
  const thick = smoothstep(0.2, 0.95, h)
  const own = blend3(tintAt(uv), vec3(0.25, 0.82, 1), vec3(0.54, 0.36, 1), vec3(1, 0.37, 0.64))
  const tint = toned(mix(own, vec3(0.4, 0.4, 1), m.x * 0.45), m)

  // Light bends through it, red and blue a little apart.
  const off = vec2(n.xy * (0.05 + 0.05 * thick))
  const bent = vec3(behind(vec2(uv + off * 1.06)).r, behind(vec2(uv + off)).g, behind(vec2(uv + off * 0.94)).b)
  const through = vec3(bent * mix(vec3(1), tint * 1.6, 0.45 + 0.4 * thick) + tint * (0.13 + 0.2 * thick) * (1 + 0.6 * swell) * breath)
  const r = vec3(2 * n.z * n.x, 2 * n.z * n.y, 2 * n.z * n.z - 1)
  const edge = clamp(0.05 + 0.95 * pow(1 - n.z, 2.5), 0, 1)
  const shine = pow(max(dot(r, vec3(-0.454, 0.656, 0.605)), 0), 90) * 0.9
  const rim = smoothstep(0.16, 0.21, h) * (1 - smoothstep(0.21, 0.4, h))
  const glass = vec3(mix(through, room(r), edge) + shine + tint * rim * (0.3 + 0.3 * swell))

  const ground0 = toned(behind(uv), m)
  const halo = smoothstep(0.02, 0.16, h) * (1 - mask)
  return shown(vec3(mix(ground0, glass, mask) + tint * halo * (0.07 + 0.2 * swell)), p.uv, p.pixel)
})
