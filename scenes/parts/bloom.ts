// passes: haze
/** The light, blurred wide. */
const haze: Buffer = buffer({ scale: 0.14, float: 16 }, p => {
  let c = vec3(0)
  for (const i of range(8)) {
    const a = i * 0.7853982
    const way = vec2(cos(a) / aspect(), sin(a))
    c = vec3(c + light.sample(vec2(p.uv + way * 0.012), 3).xyz * 0.09 + light.sample(vec2(p.uv + way * 0.035), 4.5).xyz * 0.045)
  }
  return vec4(c, 1)
})
