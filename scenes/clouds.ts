// parts: mood, noise, door, fluid
// passes: view
// Eternal Flow's Sunset Clouds, later in the evening: matter as clouds, lit by a low sun
// that each patch looks for through the rest.
const thickness = (uv: vec2) => matter.sample(uv, 1.6).x

const view = picture(p => {
  const m = mood.at(vec2(0))
  const swell = swelling(marks.at(vec2(0)).w)
  const breath = breathing(m.w)
  const uv = p.uv
  const sun = vec2(0.3, 0.13)
  const to = vec2((sun - uv) * vec2(aspect(), 1))
  const far = length(to)
  const way = vec2(to / max(far, 0.001) * vec2(1 / aspect(), 1))
  let depth = 0
  for (const i of range(10)) depth = depth + thickness(vec2(uv + way * (i + 1) * 0.014))
  const lit = exp(-depth * 0.3)
  const c = 1 - exp(-(0.6 * thickness(uv) + 0.4 * matter.sample(uv, 2.6).x) * 1.0)

  // Dusk: rose low down, deep blue overhead.
  const dusk = mix(mix(vec3(0.5, 0.2, 0.1), vec3(0.24, 0.075, 0.15), smoothstep(0, 0.4, uv.y)), vec3(0.022, 0.028, 0.085), smoothstep(0.22, 0.95, uv.y))
  const sky = vec3(dusk * 0.62 + vec3(1, 0.62, 0.3) * exp(-far * 5) * 0.4 + vec3(1, 0.8, 0.5) * smoothstep(0.036, 0.03, far) * 0.55)
  const cloud1 = mix(vec3(0.05, 0.04, 0.1), vec3(0.32, 0.13, 0.24), smoothstep(0, 0.5, lit))
  const cloud2 = mix(cloud1, vec3(0.95, 0.52, 0.27), smoothstep(0.35, 1, lit) * exp(-far * 0.9))
  const rim = lit * (1 - smoothstep(0.1, 0.5, c)) * smoothstep(0.02, 0.12, c) * exp(-far * 1.3)
  const cloud = vec3(cloud2 + vec3(1, 0.8, 0.52) * rim * 0.6)
  const own = vec3(mix(sky, cloud, smoothstep(0.02, 0.6, c)))
  const cool = vec3(mix(own, vec3(own.b * 1.1, own.g * 0.9, own.r * 1.15), m.x * 0.55))
  return shown(vec3(toned(cool, m) * (0.92 + 0.35 * swell) * breath), p.uv, p.pixel)
})
