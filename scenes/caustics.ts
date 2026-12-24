// parts: mood, noise, door, fluid
// passes: webs, high, view
// Eternal Flow's Caustics: down into clear water, where matter bends the sunlight into webs.
/** How many cells the web is before it repeats. */
const CELLS = 8
/** How far each spot is from the border of its cell, on a sheet that repeats: the cells' hearts drift. */
const webs = buffer({ size: [256, 256], wrap: 'repeat' }, p => {
  const at = vec2(p.uv * CELLS)
  const t = time * 0.35 + flow.at(vec2(0)).x * 1.6
  const id = vec2(floor(at))
  const f = vec2(fract(at))
  let near = 8
  let next = 8
  for (const y of range(3)) {
    for (const x of range(3)) {
      const g = vec2(x - 1, y - 1)
      const h = dots.at(vec2(mod(vec2(id + g), CELLS))).xy
      const d = length(vec2(g + 0.5 + 0.4 * sin(t * (0.5 + 0.7 * h) + h * 6.2831) - f))
      next = d < near ? near : min(next, d)
      near = min(near, d)
    }
  }
  // In the 8 bits of a cheap layer, finest where the web is brightest.
  return vec4(sqrt(clamp(next - near, 0, 1)), 0, 0, 1)
})
/** A bright web along those borders. */
const web = (at: vec2) => squared(webs.sample(vec2(at / CELLS)).x)

/** How much matter there is, smoothed once here, as every pixel reads it five times. */
const high = buffer({ scale: 0.3, float: 16 }, p => vec4(smooth(p.uv, 2, 1.2), 0, 0, 1))
const deep = (uv: vec2) => high.sample(uv).x

const view = picture(p => {
  const m = mood.at(vec2(0))
  const swell = swelling(marks.at(vec2(0)).w)
  const breath = breathing(m.w)
  const uv = p.uv
  const e = vec2(0.0075 / aspect(), 0.0075)
  const h = deep(uv)
  const lean = vec2(deep(vec2(uv.x + e.x, uv.y)) - deep(vec2(uv.x - e.x, uv.y)), deep(vec2(uv.x, uv.y + e.y)) - deep(vec2(uv.x, uv.y - e.y)))
  const water = smoothstep(0.03, 0.4, h)
  const at = vec2(uv.x * aspect(), uv.y)
  const c1 = exp(-web(vec2(at * 6 + lean * 5)) * 10)
  const c2 = exp(-web(vec2(at.y * 10.5 + lean.y * 7 + 4.7, 2.3 - at.x * 10.5 - lean.x * 7)) * 12)
  const light = (c1 * 0.8 + c2 * 0.5) * (0.2 + 0.85 * water) * (1 + 2.4 * length(lean))
  const sea = toned(mix(vec3(0.1, 0.6, 0.67), vec3(0.18, 0.3, 0.95), m.x * 0.65), m)
  const sun = toned(mix(vec3(0.72, 1, 0.95), vec3(0.68, 0.76, 1), m.x * 0.6), m)
  const back = toned(ground(uv, vec3(0.003, 0.02, 0.026), vec3(0.012, 0.075, 0.085), vec3(0.03, 0.2, 0.2)), m)
  return shown(vec3(mix(back, back * 0.6 + sea * 0.17, water * 0.8) + sun * light * (0.34 + 0.25 * swell) * breath), p.uv, p.pixel)
})
