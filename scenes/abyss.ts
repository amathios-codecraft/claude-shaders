// parts: mood, noise, door
// passes: view
// Rays of day falling into deep water, down to where there is none.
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
  const left = messageBox().x * aspect()
  const right = messageBox().z * aspect()
  const above = y - messageBox().w
  const column = smoothstep(left - 0.12, left + 0.12, x) * smoothstep(right + 0.12, right - 0.12, x)

  // The water: teal by nature, indigo in thought.
  const water1 = mix(vec3(0.03, 0.36, 0.44), vec3(0.12, 0.2, 0.72), m.x * 0.75)
  const water2 = mix(water1, vec3(0.42, 0.33, 0.12), v.done * 0.8)
  const water3 = mix(water2, vec3(0.5, 0.25, 0.06), m.w * 0.85)
  const water = vec3(mix(water3, vec3(0.46, 0.025, 0.05), red))

  // All light comes from above, and none is left at the foot.
  const depth = squared(smoothstep(0.02, 1.08, y))
  let c = vec3(water * depth * (0.36 + 0.14 * energy + 0.12 * m.w + 0.14 * swell) * breath)

  // The rays fan out from a point over the surface.
  const sun = vec2(at - vec2(aspect() * 0.56, 1.5))
  const lean = sun.x / min(sun.y, -0.1)
  const wide = noise(vec2(lean * 4.5 + drift * 0.9, drift * 0.7))
  const mid = noise(vec2(lean * 11 - drift * 1.3, 4 + drift))
  const fine = noise(vec2(lean * 29 + drift * 2.1, 9 + drift * 1.4))
  const shafts = pow(0.44 * wide + 0.34 * mid + 0.22 * fine, 2.6)
  // Long rays reach deeper than short ones.
  const sink = smoothstep(0.62 - 0.55 * wide - 0.1 * energy - 0.12 * swell, 1.05, y)
  const rays = shafts * sink * exp(-lean * lean * 0.55)

  // A tool call is a pulse of light running down the rays. Writing sends a slow shimmer up them.
  const pulse = bump(y - 1.05 + k.y * 1.05, 0.13) * smoothstep(1.05, 0.55, k.y)
  const shimmer = m.y * (noise(vec2(lean * 7, y * 5 - time * 0.8)) - 0.35) * 1.1
  const bright = vec3(mix(water * 1.9 + 0.05, vec3(1, 0.74, 0.32), v.done * 0.75 * (1 - red)))
  c = vec3(c + bright * rays * (1.6 + 0.9 * energy + 0.6 * m.w + 1.1 * v.done + 1.4 * swell + 2.6 * pulse + shimmer) * breath)
  c = vec3(c + water * pulse * 0.16 * exp(-lean * lean * 0.8))

  // Each subagent opens one more ray, brighter than the rest.
  for (const i of range(4)) {
    const here = -0.62 + 0.41 * i + 0.06 * sin(time * 0.17 + i * 1.9)
    const ray = bump(lean - here, 0.034) + 0.35 * bump(lean - here, 0.1)
    c = vec3(c + (bright + 0.08) * clamp(v.agents - i, 0, 1) * ray * smoothstep(0.12, 1, y) * 0.34)
  }

  return shown(c, p.uv, p.pixel)
})
