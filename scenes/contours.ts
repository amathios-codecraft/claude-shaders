// parts: mood, noise, door, fluid
// passes: view
// Eternal Flow's Contours: matter as a living map, in glowing lines of equal height.
const view = picture(p => {
  const m = mood.at(vec2(0))
  const swell = swelling(marks.at(vec2(0)).w)
  const breath = breathing(m.w)
  const uv = p.uv
  const v0 = smooth(uv, 1.6, 0.42) * 17
  const slope = max(fwidth(v0), 0.0001)
  const level = floor(v0 + 0.5)
  // How far the nearest line is, in points.
  const away = abs(fract(v0 + 0.5) - 0.5) / slope * p.px
  const isMajor = step(mod(level, 4), 0.5)
  const width = 0.65 + 0.45 * isMajor
  const line = 1 - smoothstep(width - 0.55, width + 0.55, away)
  const glow = exp(-away / 5) * 0.3
  // None around nothing, and none where they crowd.
  const isSeen = smoothstep(0.55, 0.95, v0) * (1 - smoothstep(0.35, 0.8, slope))
  const pulse = 0.82 + 0.18 * sin(level * 0.9 - time * 0.7 - flow.at(vec2(0)).x * 3)
  const own = blend3(fract(level * 0.083 + time * 0.01), vec3(0.13, 0.9, 1), vec3(1, 0.25, 0.82), vec3(1, 0.88, 0.29))
  const neon = toned(mix(own, vec3(0.45, 0.5, 1), m.x * 0.55), m)
  const back = ground(uv, vec3(0.013, 0.013, 0.016), vec3(0.026, 0.026, 0.034), vec3(0.05, 0.05, 0.07))
  const light = vec3(neon * ((line * (0.6 + 0.45 * isMajor) + glow) * pulse * isSeen + 0.035 * smoothstep(0.5, 1, v0)) * (1.1 + 0.7 * swell) * breath)
  return shown(vec3(toned(back, m) + light), p.uv, p.pixel)
})
