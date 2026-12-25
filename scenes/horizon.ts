// parts: mood, noise, door
// passes: air, view
// A black hole, its disk of light, and the stars it bends.
/** The middle of the hole: up and to the right, clear of the words. */
const middle = () => vec2(aspect() * 0.7, 0.64)
const HOLE = 0.105
/** What is soft: dust seen through bent space, the threads that writing draws up, and a tool call's falling star. Coarse, so the view need not work them out. */
const air = buffer({ scale: 0.4, float: 16 }, p => {
  const at = vec2(p.uv.x * aspect(), p.uv.y)
  const drift = time * 0.035 + flow.at(vec2(0)).x
  const core = middle()
  const d = vec2(at - core)
  const r = max(length(d), 0.0001)
  const seen = vec2(core + d * (1 - HOLE * HOLE * (1.9 + 1.3 * mood.at(vec2(0)).x) / (r * r + 0.002)))
  const dust = 0.6 * noise(vec2(seen * 2.1 + vec2(drift * 0.3, 3))) + 0.4 * noise(vec2(seen * 5.3 + 9))
  const climb = clamp((at.y - messageBox().w) / max(core.y - messageBox().w, 0.05), 0, 1)
  const stem = at.x - (core.x - (messageBox().x + messageBox().z) * 0.5 * aspect()) * climb * climb
  const threads = 0.5 * noise(vec2(stem * 23, at.y * 2.2 - time * 0.45)) + 0.5 * noise(vec2(stem * 57 + 9, at.y * 3.4 - time * 0.7))
  // A tool call: a star falls in from the left, its tail behind it.
  const age = marks.at(vec2(0)).y
  let star = 0
  for (const i of range(8)) {
    const past = clamp(age - i * 0.013, 0, 1)
    const angle = 2.75 + 2.3 * past * past
    const reach = mix(0.62, HOLE * 0.9, past * past * (1.6 - 0.6 * past))
    const spot = vec2(d - vec2(cos(angle), sin(angle)) * reach)
    const dd = dot(spot, spot)
    star = star + (exp(-dd * (7000 + i * 2500)) * 0.75 + 0.1 * exp(-dd * 900)) * (1 - i * 0.12)
  }
  return vec4(pow(dust, 3), pow(threads, 2.5), star * smoothstep(1, 0.8, age), 1)
})

const view = picture(p => {
  const m = mood.at(vec2(0))
  const f = flow.at(vec2(0))
  const k = marks.at(vec2(0))
  const think = m.x
  const write = m.y
  const error = m.z
  const wait = m.w
  const energy = f.y
  // Half an error is already plainly red.
  const red = 1 - (1 - error) * (1 - error) * (1 - error)
  // A finished answer swells once, then rests.
  const swell = v.done * smoothstep(0, 0.7, k.w) * exp(-k.w * 0.9)
  // Waiting breathes, about once in five seconds.
  const breath = 1 - 0.3 * wait * (0.5 + 0.5 * sin(time * 1.25))

  const at = vec2(p.uv.x * aspect(), p.uv.y)
  const soft = air.sample(p.uv)
  const x = at.x
  const y = at.y
  const drift = time * 0.035 + f.x

  // The top edge of the message box, where words and tools set out from.
  const left = messageBox().x * aspect()
  const right = messageBox().z * aspect()
  const from = vec2((left + right) * 0.5, messageBox().w)
  const above = y - from.y
  const column = smoothstep(left - 0.12, left + 0.12, x) * smoothstep(right + 0.12, right - 0.12, x)

  // The disk: ice blue by nature, violet in thought.
  const hot1 = mix(vec3(0.72, 0.88, 1), vec3(0.86, 0.74, 1), think)
  const rim1 = mix(vec3(0.12, 0.34, 0.8), vec3(0.46, 0.16, 0.95), think * 0.85)
  const hot2 = mix(hot1, vec3(1, 0.9, 0.62), v.done * 0.9)
  const rim2 = mix(rim1, vec3(0.95, 0.6, 0.14), v.done * 0.8)
  const hot3 = mix(hot2, vec3(1, 0.76, 0.4), wait * 0.9)
  const rim3 = mix(rim2, vec3(0.8, 0.36, 0.05), wait * 0.9)
  const hot = vec3(mix(hot3, vec3(1, 0.42, 0.32), red))
  const rim = vec3(mix(rim3, vec3(0.75, 0.03, 0.07), red))

  const core = middle()
  const hole = HOLE
  const d = vec2(at - core)
  const r = max(length(d), 0.0001)

  // Stars and dust, seen through bent space: pushed out from the hole, more in thought.
  const pull = hole * hole * (1.9 + 1.3 * think)
  const seen = vec2(core + d * (1 - pull / (r * r + 0.002)))
  let c = vec3(vec3(0.004, 0.005, 0.014) + rim * soft.x * 0.16 * breath)
  for (const i of range(2)) {
    const grid = vec2(seen * (26 + i * 22) + i * 5.5)
    const cell = vec2(floor(grid))
    const seed = hash(cell)
    const star = vec2(fract(grid) - vec2(0.2 + 0.6 * hash(vec2(cell + 7.3)), 0.2 + 0.6 * hash(vec2(cell + 3.1))))
    c = vec3(c + vec3(0.8, 0.86, 1) * step(0.72, seed) * exp(-dot(star, star) * (620 - i * 200)) * (0.75 + 0.25 * sin(time * (0.5 + seed) + seed * 40)) * (seed - 0.6) * 2)
  }

  // The disk lies nearly edge on, tipped a little.
  const tipped = vec2(d.x * 0.985 + d.y * 0.174, d.y * 0.985 - d.x * 0.174)
  const flat = vec2(tipped.x, tipped.y * 8)
  const rho = max(length(flat), 0.0001)
  const spin = drift * 3.2
  const wind = spin + 0.55 / (rho + 0.12)
  const turned = vec2(flat.x * cos(wind) + flat.y * sin(wind), flat.y * cos(wind) - flat.x * sin(wind))
  const grain = 0.6 * noise(vec2(turned * 13 + 40)) + 0.4 * noise(vec2(turned * 31 + 80))
  // Trouble tears it: the gaps in the grain open right up.
  const torn = mix(0.45 + 0.75 * grain, smoothstep(0.42, 0.66, grain) * 1.5, red)
  const disk = smoothstep(hole * 1.35, hole * 1.75, rho) * pow(smoothstep(hole * (6.4 + 1.2 * energy + swell), hole * 1.2, rho), 2) * torn
  // The side that comes toward us is brighter.
  const beamed = 1 - 0.42 * clamp(tipped.x / (hole * 3), -1, 1)
  const power = (0.5 + 0.45 * energy + 0.22 * wait + 0.2 * red + 0.28 * v.done + 0.6 * swell) * breath
  const heat = vec3(mix(rim, hot, smoothstep(hole * 3.4, hole * 1.4, rho)))

  // Behind the hole, the far half; its light also bends up over the top and under.
  const outside = smoothstep(hole * 0.97, hole * 1.03, r)
  const isNear = smoothstep(0.004, -0.004, tipped.y)
  c = vec3(c * outside + heat * disk * beamed * power * (1 - isNear) * outside)
  const arch = bump(r - hole * 1.32, hole * 0.2) * (0.45 + 0.55 * smoothstep(-hole, hole, tipped.y))
  const arcGrain = 0.65 + 0.5 * noise(vec2(d * (3.4 / (r + 0.05)) + vec2(spin, 20)))
  const photon = exp(-abs(r - hole * 1.05) * 230)
  c = vec3(c + (heat * arch * arcGrain * 0.75 + hot * photon * 0.7) * beamed * power * outside)
  // The near half crosses in front.
  c = vec3(c + heat * disk * beamed * power * isNear)
  c = vec3(c + rim * exp(-r * 4.6) * 0.16 * power * outside)

  // An answer lets out one soft jet, which stays as a thread of light.
  const jet = bump(tipped.x, 0.006 + 0.05 * abs(tipped.y)) * exp(-abs(tipped.y) * 2.3) * outside
  c = vec3(c + hot * jet * v.done * (0.2 + 1.1 * swell))

  // Writing: light drawn off the message box, bending toward the hole.
  const climb = clamp(above / max(core.y - from.y, 0.05), 0, 1)
  const stem = x - (core.x - from.x) * climb * climb
  const lane = smoothstep(left - 0.1, left + 0.12, stem) * smoothstep(right + 0.1, right - 0.12, stem)
  c = vec3(c + mix(rim, hot, 0.4) * write * lane * smoothstep(-0.02, 0.03, above) * exp(-max(above, 0) * 3.2) * soft.y * 0.9 * smoothstep(1, 0.75, climb) * outside)

  c = vec3(c + hot * soft.z * outside)

  // Each subagent is a small moon on its own orbit.
  for (const i of range(4)) {
    const angle = time * (0.32 - i * 0.045) + i * 1.7
    const wide = hole * (3.1 + i * 0.85)
    const moon = vec2(tipped - vec2(cos(angle) * wide, sin(angle) * wide * 0.36))
    const dd = dot(moon, moon)
    const isHidden = step(0, sin(angle)) * (1 - outside)
    c = vec3(c + mix(vec3(1, 0.95, 0.85), hot, 0.4) * clamp(v.agents - i, 0, 1) * (1 - isHidden) * (exp(-dd * 16000) * 1.3 + 0.22 * exp(-dd * 900)))
  }

  return shown(c, p.uv, p.pixel)
})
