// parts: mood, noise, door
// passes: view
// A grid of thin hexagons lit by slow water light: the background of nikon-amathios.dev,
// from its own shader, answering to what Claude does.
/** Iterated water caustics, 0 to 1. */
const water = (uv: vec2, t: number) => {
  const p = vec2(uv * 6.2831853 - 250)
  let i = vec2(p)
  let c = 1
  for (const n of range(5)) {
    const tt = t * (1 - 3.5 / (n + 1))
    i = vec2(p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x)))
    const s = vec2(sin(i.x + tt), cos(i.y + tt))
    c = c + abs(s.x * s.y) / (0.005 * length(vec2(p.x * s.y, p.y * s.x)) + 0.000001)
  }
  return clamp(abs(1.17 - pow(c / 5, 1.4)), 0, 1)
}

/** Two hexes tile the plane: rows shifted by half a width. */
const RADIUS = 96

const view = picture(p => {
  const m = mood.at(vec2(0))
  const f = flow.at(vec2(0))
  const k = marks.at(vec2(0))
  const energy = f.y
  const red = redness(m.z)
  const swell = swelling(k.w)
  const breath = breathing(m.w)

  // Points from the top left, like the page.
  const at = vec2(p.uv.x * size.x, (1 - p.uv.y) * size.y)
  const s = vec2(vec2(1.7320508, 3) * RADIUS)
  const a = vec2(mod(at, s) - 0.5 * s)
  const b = vec2(mod(vec2(at - 0.5 * s), s) - 0.5 * s)
  const inside = dot(a, a) < dot(b, b) ? a : b
  const q = vec2(abs(inside))
  const edge = RADIUS * 0.8660254 - max(q.x, dot(q, vec2(0.5, 0.8660254)))
  const heart = vec2(at - inside)

  // The line, and a soft light around the brightest of it.
  const blur = 0.75 * p.px
  const line = 1 - smoothstep(0.6 - blur, 0.6 + blur, edge)
  const halo = exp(-edge * 0.085)

  // The site's own light, at its own pace, and quicker while there is work.
  const pace = time * 1.35 + f.x * 26
  const la = pow(water(vec2(at / 3200), pace * 0.03 + 23), 4)
  const lb = pow(water(vec2(at / 2000 + vec2(3.7, 1.9)), pace * 0.045 + 61), 5)
  let lit = clamp(0.7 * la + 0.7 * lb, 0, 1)

  const box = vec2((messageBox().x + messageBox().z) * 0.5 * size.x, (1 - messageBox().w) * size.y)
  const seed = hash(vec2(floor(heart / 7)))
  // A tool call lights a ring of hexes that runs out from the message box.
  const ring = bump(length(vec2(heart - box)) - 60 - k.y * size.y * 1.05, 95) * smoothstep(1.1, 0.55, k.y)
  // Writing: hexes over the box light up, one here, one there, and it climbs.
  const over = (box.y - heart.y) / size.y
  const column = smoothstep(messageBox().x * size.x - 120, messageBox().x * size.x + 60, heart.x) * smoothstep(messageBox().z * size.x + 120, messageBox().z * size.x - 60, heart.x)
  const climb = pow(0.5 + 0.5 * sin(over * 9 - time * 1.5 + seed * 2.2), 4)
  const written = m.y * column * smoothstep(-0.02, 0.05, over) * exp(-max(over, 0) * 2.2) * climb
  lit = clamp(lit + ring * 0.75 + written * 0.8 + swell * 0.45 + 0.12 * v.done + 0.14 * m.z + 0.1 * m.w, 0, 1.15)

  // Violet where it is dim, pink where the light is strongest. Thought is bluer.
  const dim = mix(vec3(0.412, 0.227, 0.804), vec3(0.24, 0.34, 1), m.x * 0.7)
  const strong = mix(vec3(1, 0, 0.447), vec3(0.62, 0.3, 1), m.x * 0.6)
  const color1 = mix(dim, strong, smoothstep(0.35, 0.9, lit))
  const color2 = mix(color1, mix(vec3(0.8, 0.5, 0.12), vec3(1, 0.84, 0.36), lit), v.done * 0.88)
  const color3 = mix(color2, mix(vec3(0.7, 0.3, 0.05), vec3(1, 0.6, 0.15), lit), m.w * 0.92)
  const color = vec3(mix(color3, mix(vec3(0.62, 0.05, 0.09), vec3(1, 0.2, 0.17), lit), red))

  const strength = (0.07 + 0.8 * pow(lit, 1.9)) * breath
  let c = vec3(vec3(0.043, 0.039, 0.059) + color * (line * strength + halo * 0.11 * lit * lit * breath))
  c = vec3(c + color * (ring * 0.035 + written * 0.05) * (0.4 + 0.6 * halo))

  // Each subagent is one lit hex that wanders from cell to cell.
  for (const i of range(4)) {
    const step0 = floor(time * 0.35 + i * 0.25)
    const part = fract(time * 0.35 + i * 0.25)
    const spot = vec2((0.14 + 0.235 * i + 0.09 * sin(step0 * 1.7 + i)) * size.x, (0.2 + 0.12 * sin(step0 * 2.3 + i * 2)) * size.y)
    const near = smoothstep(RADIUS * 1.0, RADIUS * 0.8, length(vec2(heart - spot)))
    c = vec3(c + mix(color, vec3(1, 0.8, 0.95), 0.25) * clamp(v.agents - i, 0, 1) * near * smoothstep(0, 0.25, part) * smoothstep(1, 0.75, part) * (line * 0.75 + halo * 0.3 + 0.035))
  }

  return vec4(vec3(doored(c, p.uv) + (hash(p.pixel) - 0.5) / 255), 1)
})
