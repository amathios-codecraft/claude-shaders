// parts: mood, noise, door
// passes: view
// Northern lights and nothing else: curtains of light on an empty night.
const view = picture(p => {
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
  const left = composer.x * aspect()
  const right = composer.z * aspect()
  const above = y - composer.w
  const column = smoothstep(left - 0.12, left + 0.12, x) * smoothstep(right + 0.12, right - 0.12, x)

  // The curtains' colors, low and high: green by nature, violet in thought.
  const nature = mix(vec3(0.12, 0.86, 0.56), vec3(0.3, 0.52, 1), m.x * 0.7)
  const crown = mix(vec3(0.12, 0.34, 0.72), vec3(0.62, 0.26, 0.95), 0.3 + 0.7 * m.x)
  // Done: a gold hem under emerald, so it can't be taken for waiting's amber.
  const goldLow = mix(nature, vec3(1, 0.76, 0.22), v.done * 0.92)
  const goldHigh = mix(crown, vec3(0.08, 0.74, 0.42), v.done * 0.85)
  const amberLow = mix(goldLow, vec3(1, 0.62, 0.2), m.w * 0.85)
  const amberHigh = mix(goldHigh, vec3(0.75, 0.3, 0.12), m.w * 0.8)
  const low = vec3(mix(amberLow, vec3(0.98, 0.16, 0.18), red))
  const high = vec3(mix(amberHigh, vec3(0.5, 0.05, 0.24), red))

  // An empty sky, faintly lit by the curtains.
  let c = vec3(vec3(0.007, 0.012, 0.028) + high * 0.018 + low * 0.035 * exp(-squared((y - 0.36) * 3.2)))

  // A tool call runs along the curtains as one wave of light, out from the middle.
  const away = abs(x - aspect() * 0.5)
  const wave = bump(away - k.y * 1.1, 0.16) * smoothstep(1.1, 0.5, k.y)

  // Four curtains, near to far. Each has a hem that folds, rays above it, and gaps along it.
  const fold = 0.07 + 0.1 * energy + 0.05 * m.x
  const reach = 3.7 - 1.1 * energy - 1.1 * swell
  let light = vec3(0)
  for (const i of range(4)) {
    const along = x * (1.15 + i * 0.12) + i * 7.7
    const hem =
      0.3 + i * 0.13 + fold * 2 * (noise(vec2(along + drift * 1.4, drift + i * 3.1)) - 0.5) +
      0.04 * sin(x * 3.1 - drift * 3 + i * 2.1) + 0.02 * sin(x * 8.7 + drift * 5 + i * 4) + 0.12 * (x / aspect() - 0.5) * (i - 1.5)
    const h = y - hem
    // Rays lean a little, and their feet are finer than their tops.
    const lean = x + h * (0.12 + 0.05 * i)
    const rays = 0.3 + 0.45 * noise(vec2(lean * (13 + i * 5) + i * 31, drift * 4 + i)) + 0.4 * noise(vec2(lean * (41 + i * 9) + i * 17, drift * 6 + i)) * exp(-max(h, 0) * 7)
    const gaps = smoothstep(0.2, 0.78, noise(vec2(x * 1.05 - drift * 1.1 + i * 11.3, drift * 0.8 + i * 5)))
    // Under its hem a curtain dies away softly: any clean edge there would read as a hill.
    const down = 0.09 + 0.13 * noise(vec2(x * 1.7 + i * 23 - drift, 2 + drift)) + 0.05 * noise(vec2(lean * 19 + i * 5, drift * 3))
    const body = h > 0 ? exp(-h * reach) * (0.82 + 0.18 * exp(-h * 14)) : bump(h, down)
    const tint = vec3(mix(low, high, smoothstep(-0.05, 0.36, h)))
    light = vec3(light + tint * body * rays * (0.06 + gaps) * (1 - i * 0.17) * (1 + wave * 0.9))
  }

  // Each subagent is one more bright ray, walking along the lights.
  for (const i of range(4)) {
    const here = aspect() * (0.16 + 0.225 * i) + 0.09 * sin(time * 0.23 + i * 1.9)
    const ray = bump(x - here - (y - 0.5) * 0.06, 0.012 + 0.05 * y) * smoothstep(0.16, 0.4, y) * exp(-max(y - 0.4, 0) * 2.6)
    light = vec3(light + mix(low, vec3(1, 0.95, 0.85), 0.35) * clamp(v.agents - i, 0, 1) * ray * 0.55)
  }

  const strength = (0.6 + 0.24 * energy + 0.06 * m.w + 0.35 * m.z + 0.24 * v.done + 0.5 * swell) * breath
  c = vec3(c + light * strength)

  // Writing lifts slow streaks of light off the message box.
  const streaks = 0.5 * noise(vec2(x * 23, y * 2.2 - time * 0.45)) + 0.5 * noise(vec2(x * 57 + 9, y * 3.4 - time * 0.7))
  c = vec3(c + low * m.y * column * smoothstep(-0.02, 0.03, above) * exp(-max(above, 0) * 3.4) * pow(streaks, 2.5) * 0.8)

  return shown(c, p.uv, p.pixel)
})
