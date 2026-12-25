// parts: mood, noise, door
// passes: wide, view
// Fire standing on the bottom edge of the window, with nothing under it.
/** What is soft: how tall each sheet of flame stands along the edge, and the smoke. Coarse, so the view need not work them out. */
const wide = buffer({ scale: 0.2, float: 16 }, p => {
  const x = p.uv.x * aspect()
  const y = p.uv.y
  const drift = time * 0.035 + flow.at(vec2(0)).x
  const sheet = (i: number) => 0.42 + 1.05 * noise(vec2(x * (2.1 + (2 - i) * 0.7) + i * 9.3, drift * 2.2 + i * 4))
  return vec4(sheet(0), sheet(1), sheet(2), 0.6 * noise(vec2(x * 1.9 + drift, y * 2.2 - time * 0.1)) + 0.4 * noise(vec2(x * 4.7, y * 4.4 - time * 0.17)))
})

const view = picture(p => {
  const soft = wide.sample(p.uv)
  const m = mood.at(vec2(0))
  const f = flow.at(vec2(0))
  const k = marks.at(vec2(0))
  const energy = f.y
  const red = redness(m.z)
  const swell = swelling(k.w)
  const breath = breathing(m.w)

  const at = vec2(p.uv.x * aspect(), p.uv.y)
  const x = at.x
  const y = at.y
  const drift = time * 0.035 + f.x

  // The top edge of the message box, where words set out from.
  const left = messageBox().x * aspect()
  const right = messageBox().z * aspect()
  const above = y - messageBox().w
  const column = smoothstep(left - 0.12, left + 0.12, x) * smoothstep(right + 0.12, right - 0.12, x)

  // Orange by nature, with a violet edge in thought. Gold once done, dull red in trouble.
  const body1 = mix(vec3(1, 0.36, 0.07), vec3(1, 0.62, 0.14), v.done * 0.9)
  const edge1 = mix(vec3(0.62, 0.09, 0.02), vec3(0.4, 0.13, 0.78), m.x * 0.85)
  const edge2 = mix(edge1, vec3(0.85, 0.36, 0.04), v.done * 0.85)
  const body2 = mix(body1, vec3(1, 0.47, 0.07), m.w * 0.9)
  const edge3 = mix(edge2, vec3(0.85, 0.33, 0.03), m.w * 0.9)
  const body = vec3(mix(body2, vec3(0.86, 0.07, 0.05), red))
  const edge = vec3(mix(edge3, vec3(0.38, 0.02, 0.04), red))

  // Its light on the air.
  const warmth = (0.3 + 0.35 * energy + 0.9 * m.w + 0.4 * v.done + 0.6 * swell - 0.1 * red) * breath
  let c = vec3(vec3(0.011, 0.006, 0.007) + mix(edge, body, 0.35) * exp(-y * (3.6 - 1.1 * m.w - 0.8 * v.done)) * 0.3 * warmth)

  // A tool call: one tongue leaps where it lands. Each subagent keeps one of its own going.
  let leap = 0
  const struck = aspect() * (0.2 + 0.6 * fract(floor(time - k.y + 0.5) * 0.618))
  leap = leap + bump(x - struck, 0.14) * smoothstep(0, 0.16, k.y) * smoothstep(1.1, 0.3, k.y) * 0.2
  for (const i of range(4)) {
    leap = leap + clamp(v.agents - i, 0, 1) * bump(x - aspect() * (0.13 + 0.245 * i) - 0.05 * sin(time * 0.3 + i * 1.9), 0.07) * 0.26
  }

  // Three sheets of flame, the far ones taller and dimmer. All climb slowly: the app stops a flicker.
  const tall = 0.2 + 0.05 * m.x + 0.12 * m.y * (0.4 + 0.6 * column) + 0.09 * v.tool * (1 - m.w) + 0.16 * v.done + 0.14 * swell
  let glow = vec3(0)
  for (const i of range(3)) {
    const far = 2 - i
    const crowd = i < 0.5 ? soft.x : i < 1.5 ? soft.y : soft.z
    const height = (tall * crowd * (1 + far * 0.34) + leap) * (1 - 0.45 * red)
    // The higher it gets, the more it sways and the narrower it is.
    const up = y / max(height, 0.02)
    const sway = x + 0.035 * up * sin(y * 11 - time * (0.8 + 0.1 * i) + x * 4 + i * 2) + 0.03 * up * (noise(vec2(x * 5 + i * 3, y * 5 - time * 0.5)) - 0.5)
    const climbing =
      0.5 * noise(vec2(sway * (5.5 + far) + i * 13, y * 2 - time * 0.3)) +
      0.32 * noise(vec2(sway * 13 + 3 + i * 7, y * 4.4 - time * 0.5)) +
      0.18 * noise(vec2(sway * 29 + 7, y * 9 - time * 0.72))
    const heat = climbing * 1.35 + 0.34 - up * 0.92
    const flame = smoothstep(0.02, 0.62, heat)
    const core = smoothstep(0.38, 1.02, heat)
    const fire = vec3(mix(edge, body, smoothstep(0.15, 0.7, flame)) + vec3(1, 0.7, 0.26) * core * core * (0.75 - 0.6 * red))
    // Near sheets cover the ones behind.
    glow = vec3(mix(glow, fire * (1 - far * 0.26), flame * 0.86))
  }
  c = vec3(c + glow * (0.72 + 0.3 * energy + 0.15 * m.w + 0.25 * v.done - 0.15 * red) * breath)

  // Trouble: smoke rolls up over it.
  const smoke = smoothstep(0.34, 0.8, soft.w)
  c = vec3(mix(c, vec3(0.13, 0.06, 0.065) * exp(-y * 0.9), smoke * red * 0.6))

  // Sparks drift up, more of them while it writes.
  for (const i of range(2)) {
    const scale = 9 + i * 6
    const rise = vec2(x * scale + 0.4 * sin(y * 7 + drift * 5 + i), y * scale - time * (0.42 + 0.2 * i) - f.x * 3)
    const cell = vec2(floor(rise))
    const seed = hash(vec2(cell + i * 31))
    const spark = vec2(fract(rise) - vec2(0.25 + 0.5 * hash(vec2(cell + 7.3)), 0.25 + 0.5 * hash(vec2(cell + 3.1))))
    const dd = dot(spark, spark)
    const lit = step(0.74 - 0.26 * m.y * column, seed) * smoothstep(0.1, 0.34, y) * exp(-y * (2.4 - 0.8 * m.y)) * (0.35 + 0.8 * energy + 0.4 * v.done) * (1 - 0.6 * red)
    c = vec3(c + mix(body, vec3(1, 0.75, 0.4), 0.4) * (exp(-dd * 1100) + 0.12 * exp(-dd * 60)) * lit * 1.4)
  }

  return shown(c, p.uv, p.pixel)
})
