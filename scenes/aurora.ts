// parts: mood, noise, door
// passes: view
// Northern lights and nothing else: curtains of light on an empty night.
const view = picture(p => {
  const m = mood.at(vec2(0))
  const f = flow.at(vec2(0))
  const k = marks.at(vec2(0))
  const think = m.x
  const write = m.y
  const error = m.z
  const wait = m.w
  const energy = f.y

  const at = vec2(p.uv.x * aspect(), p.uv.y)
  const x = at.x
  const y = at.y
  const drift = time * 0.035 + f.x

  // A finished answer swells once, then rests as a warm glow.
  const swell = v.done * smoothstep(0, 0.7, k.w) * exp(-k.w * 0.9)

  // The curtains' colors, low and high: green by nature, violet in thought.
  const nature = mix(vec3(0.12, 0.86, 0.56), vec3(0.3, 0.52, 1), think * 0.7)
  const crown = mix(vec3(0.12, 0.34, 0.72), vec3(0.62, 0.26, 0.95), 0.3 + 0.7 * think)
  // Done: a gold hem under emerald, so it can't be taken for waiting's amber.
  const goldLow = mix(nature, vec3(1, 0.76, 0.22), v.done * 0.92)
  const goldHigh = mix(crown, vec3(0.08, 0.74, 0.42), v.done * 0.85)
  const amberLow = mix(goldLow, vec3(1, 0.62, 0.2), wait * 0.85)
  const amberHigh = mix(goldHigh, vec3(0.75, 0.3, 0.12), wait * 0.8)
  // Half an error is already plainly red: halfway to it from violet is pink.
  const red = 1 - (1 - error) * (1 - error) * (1 - error)
  const low = vec3(mix(amberLow, vec3(0.98, 0.16, 0.18), red))
  const high = vec3(mix(amberHigh, vec3(0.5, 0.05, 0.24), red))

  // An empty night, darkest at the top and at the very bottom, so no ground seems to begin.
  let c = vec3(mix(vec3(0.022, 0.042, 0.085), vec3(0.008, 0.012, 0.032), smoothstep(0.05, 0.85, y)) * (0.35 + 0.65 * smoothstep(0, 0.3, y)))

  // Three curtains, near to far. Each has a hem that folds, rays above it, and gaps along it.
  const fold = 0.06 + 0.1 * energy + 0.05 * think
  const reach = 5.2 - 1.6 * energy - 1.4 * swell
  let light = vec3(0)
  for (const i of range(3)) {
    const far = i * 0.12
    const hem =
      0.42 + far + fold * 2 * (noise(vec2(x * 1.3 + drift * 1.4 + i * 7.7, drift + i * 3.1)) - 0.5) +
      0.03 * sin(x * 3.1 - drift * 3 + i * 2.1)
    const h = y - hem
    const rays = 0.4 + 0.6 * noise(vec2(x * (15 + i * 6) + i * 31 + h * 1.5, drift * 4 + i))
    const gaps = smoothstep(0.22, 0.78, noise(vec2(x * 1.05 - drift * 1.1 + i * 11.3, drift * 0.8 + i * 5)))
    const body = smoothstep(-0.03, 0.025, h) * exp(-max(h, 0) * reach)
    const tint = vec3(mix(low, high, smoothstep(0.02, 0.34, h)))
    light = vec3(light + tint * body * rays * (0.18 + gaps) * (1 - i * 0.24))
  }

  // Waiting breathes, about once in five seconds.
  const breath = 1 - 0.3 * wait * (0.5 + 0.5 * sin(time * 1.25))
  const strength = (0.42 + 0.42 * energy + 0.3 * wait + 0.35 * error + 0.24 * v.done + 0.55 * swell) * breath
  c = vec3(c + light * strength)

  // The air below takes the mood's color.
  c = vec3(c + low * 0.7 * exp(-squared((y - 0.24) * 5)) * (0.05 + 0.09 * strength + 0.16 * swell))

  // Where words come from: the top edge of the message box.
  const left = messageBox().x * aspect()
  const right = messageBox().z * aspect()
  const from = vec2((left + right) * 0.5, messageBox().w)
  const above = y - from.y

  // Writing lifts slow streaks of light off the box.
  const column = smoothstep(left - 0.12, left + 0.12, x) * smoothstep(right + 0.12, right - 0.12, x)
  const streaks = 0.5 * noise(vec2(x * 23, y * 2.2 - time * 0.45)) + 0.5 * noise(vec2(x * 57 + 9, y * 3.4 - time * 0.7))
  c = vec3(c + low * write * column * smoothstep(-0.02, 0.03, above) * exp(-max(above, 0) * 3.4) * pow(streaks, 2.5) * 0.8)

  // A tool call sends out one ring, gone within a second.
  const away = length(vec2(at - from))
  const ring = exp(-squared((away - 0.04 - k.y * 0.85) * 17)) * exp(-k.y * 2.4) * smoothstep(1, 0.7, k.y)
  c = vec3(c + mix(low, vec3(0.8, 0.95, 1), 0.35) * ring * 0.34)

  // Each subagent is a small light, wandering high up.
  for (const i of range(4)) {
    const here = vec2(
      aspect() * (0.16 + 0.225 * i) + 0.05 * sin(time * 0.23 + i * 1.9),
      0.83 + 0.05 * sin(time * 0.31 + i * 2.7),
    )
    const d = vec2(at - here)
    const dd = dot(d, d)
    c = vec3(c + mix(vec3(1, 0.93, 0.75), low, 0.3) * clamp(v.agents - i, 0, 1) * (exp(-dd * 14000) + 0.2 * exp(-dd * 700)))
  }

  return shown(c, p.uv, p.pixel)
})
