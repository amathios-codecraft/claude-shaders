// parts: mood, noise, door, fluid
// passes: view
// Eternal Flow's Smoke: soft colored plumes that shade themselves.
const view = picture(p => {
  const m = mood.at(vec2(0))
  const swell = swelling(marks.at(vec2(0)).w)
  const breath = breathing(m.w)
  const uv = p.uv
  const e = vec2(0.005 / aspect(), 0.005)
  const a = much(uv, 0, 1.3)
  const dx = much(vec2(uv.x + e.x, uv.y), 1, 1.5) - much(vec2(uv.x - e.x, uv.y), 1, 1.5)
  const dy = much(vec2(uv.x, uv.y + e.y), 1, 1.5) - much(vec2(uv.x, uv.y - e.y), 1, 1.5)
  const lit = clamp(dot(normalize(vec3(-dx, -dy, 0.3)), vec3(-0.398, 0.597, 0.697)), 0, 1)
  const detail = clamp(a - smooth(uv, 2.5, 1.5), 0, 1)
  const own = blend3(tintAt(uv), vec3(1, 0.31, 0.55), vec3(0.48, 0.36, 1), vec3(0.16, 0.83, 0.77))
  const tint = toned(mix(own, vec3(0.36, 0.42, 1), m.x * 0.5), m)
  const body = vec3(tint * (0.26 + 0.52 * lit + 0.4 * detail) * (1 + 0.5 * swell) * breath)
  const back = toned(ground(uv, vec3(0.02, 0.01, 0.03), vec3(0.05, 0.022, 0.07), vec3(0.16, 0.06, 0.18)), m)
  return shown(vec3(mix(back, body, a * 0.88) + body * a * a * 0.1), p.uv, p.pixel)
})
