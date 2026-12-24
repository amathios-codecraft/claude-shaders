// parts: mood, noise, door, fluid
// passes: view
// Eternal Flow's Oil Slick: a thin film on wet asphalt, colored by how thick it is.
const view = picture(p => {
  const m = mood.at(vec2(0))
  const swell = swelling(marks.at(vec2(0)).w)
  const breath = breathing(m.w)
  const uv = p.uv
  const at = vec2(uv.x * aspect(), uv.y)
  const d = 0.5 * matter.sample(uv, 1).x + 0.5 * matter.sample(uv, 2).x
  const film = smoothstep(0.03, 0.35, 1 - exp(-d * 1.2))
  const e = vec2(0.006 / aspect(), 0.006)
  const lean = vec2(matter.sample(vec2(uv.x + e.x, uv.y), 1.5).x - matter.sample(vec2(uv.x - e.x, uv.y), 1.5).x, matter.sample(vec2(uv.x, uv.y + e.y), 1.5).x - matter.sample(vec2(uv.x, uv.y - e.y), 1.5).x)
  // Colors run round with the film's thickness, and wash out to bronze where it is thick.
  const phase = 2.1 * (1 - exp(-d * 0.55)) + 0.2 * churn(vec2(at * 9), time * 0.05) + 0.02 * time
  const wheel = 0.5 + 0.5 * cos(6.2831 * (phase + vec3(0, 0.33, 0.67)))
  const own = mix(vec3(0.45, 0.38, 0.28), wheel, 0.25 + 0.75 * (1 - smoothstep(1.2, 3.5, d)))
  const color = mix(own, toned(mix(own, vec3(0.3, 0.36, 1) * (0.4 + 0.6 * wheel), m.x * 0.5), m), 0.82)
  const n = normalize(vec3(-lean * 1.5, 1))
  const shine = pow(max(2 * n.z * (n.x * 0.2 + n.y * 0.6 + n.z * 0.77) - 0.77, 0), 30)
  // Wet stones, and a lamp's long reflection in the water on them.
  const stone = 0.55 * noise(vec2(p.point / 3)) + 0.45 * noise(vec2(p.point / 7 + 9))
  const lamp = bump(uv.x - 0.64, 0.17) * smoothstep(0.1, 1, uv.y) * (0.65 + 0.35 * churn(vec2(at.x * 4, at.y * 24), time * 0.1))
  const road = toned(vec3((mix(vec3(0.03, 0.032, 0.036), vec3(0.055, 0.06, 0.068), noise(vec2(at * 5)))) * (0.45 + 0.9 * stone) + vec3(0.5, 0.62, 0.8) * lamp * 0.1), m)
  return shown(vec3(road * (1 - 0.4 * film) + color * film * (0.28 + 0.2 * uv.y + 0.25 * swell) * (0.8 + 0.4 * stone) * breath + shine * film * 0.22), p.uv, p.pixel)
})
