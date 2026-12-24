// parts: mood, noise, fluid, grains
// passes: view, sand
// crowd: 224
// Eternal Flow's Sand: fifty thousand fine grains, blown along with the matter.
const carry = (uv: vec2) => speed.sample(uv).xy
const lure = (uv: vec2) => matter.sample(uv, 2).x

// here: grains

const view = picture(p => {
  const m = mood.at(vec2(0))
  const swell = swelling(marks.at(vec2(0)).w)
  const breath = breathing(m.w)
  const uv = p.uv
  const back = ground(uv, vec3(0.012, 0.012, 0.022), vec3(0.03, 0.03, 0.052), vec3(0.09, 0.075, 0.08))
  return shown(toned(vec3(back + vec3(0.64, 0.44, 0.29) * much(uv, 2.5, 0.9) * (0.13 + 0.1 * swell) * breath), m), p.pixel)
})

const sand = shapes({ count: 1, instances: 50176, cover: 0.2, draw: 'points' }, (_: number, i: number) => {
  const g = grain(i)
  const lit = smoothstep(4, 0, 9 * length(carry(g.xy)))
  const own = mix(vec3(0.9, 0.77, 0.57), vec3(0.64, 0.44, 0.29), luck(i, 1))
  const m = mood.at(vec2(0))
  const glint = step(0.965, luck(i, 2)) * max(0, sin(time * 1.6 + luck(i, 3) * 50))
  const cool = mix(own, vec3(0.62, 0.68, 0.95), m.x * 0.6)
  const color = toned(vec3(mix(cool * (1.05 - 0.4 * lit), vec3(1, 0.96, 0.88), glint)), m)
  const strength = smoothstep(0.03, 0.45, matter.sample(g.xy, 1).x) * alive(g, 0.8, 1.5) * 0.9 * breathing(m.w)
  return { at: vec2(g.xy * 2 - 1), size: (1.5 + 0.9 * luck(i, 2)) / px, a: vec4(color * (0.75 + 0.5 * swelling(marks.at(vec2(0)).w)), strength) }
}, s => vec4(s.a.xyz * s.a.w, s.a.w))
