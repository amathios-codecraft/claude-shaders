// parts: mood, noise, door, fluid
// passes: letters, view
// Eternal Flow's Glyph Rain: a grid of characters, lit by the matter under them and by
// the rain that runs down every column. They change slowly: the app stops a flicker.
/** 48 characters, 12 by 12, mirrored as the rain has them: two rows of dots to a number. */
const FONT = table([
  [4186112, 16918, 262248], [262208, 1573056, 0], [16384, 98316, 4063328], [132640, 131104, 32],
  [393216, 4186208, 6309382], [33292, 458776, 192], [0, 394236, 393312], [393312, 8382462, 0],
  [65536, 8380432, 458800], [1638608, 67344, 112], [262144, 4177984, 278724], [540868, 3195268, 568],
  [786432, 4177992, 395072], [8257662, 131104, 48], [262144, 1032444, 2146564], [65544, 917552, 384],
  [524288, 2089344, 6488880], [132144, 786528, 128], [0, 17404, 16388], [16388, 4178940, 0],
  [1146880, 8380680, 1083390], [98584, 393232, 64], [1048576, 262336, 3171842], [98316, 3932272, 768],
  [2064384, 33784, 196632], [884848, 7365004, 0], [524288, 639360, 7914492], [1638552, 541056, 252],
  [16384, 3195396, 33036], [196632, 786528, 0], [262144, 1032444, 6603012], [229496, 786476, 384],
  [262144, 2516550, 49700], [98312, 786480, 128], [2080768, 0, 395262], [393248, 1572928, 256],
  [131072, 131104, 133118], [393312, 1572928, 256], [0, 1020, 0], [0, 2046, 0],
  [4161536, 33788, 852376], [491632, 3670220, 512], [393216, 4178016, 196632], [4112616, 394850, 96],
  [0, 1671312, 1098120], [3170564, 4203014, 0], [1048576, 1097984, 1835384], [1048832, 2081024, 252],
  [4161536, 17404, 32780], [196632, 1835104, 0], [131072, 8380448, 131168], [2515244, 394786, 224],
  [4177920, 18430, 1671180], [393456, 65584, 0], [1572864, 49400, 2031872], [24, 1016768, 8],
  [262144, 786496, 557184], [1065352, 8348028, 2], [0, 1081356, 459224], [360496, 3145932, 512],
  [2080768, 263164, 8380480], [262208, 516160, 28], [1048576, 2089350, 559044], [262360, 393280, 96],
  [0, 33784, 32776], [98312, 8382462, 0], [2080768, 0, 17404], [32780, 917528, 192],
  [1081344, 1082120, 1081608], [33032, 458776, 64], [1179648, 1245488, 1245488], [1270064, 6521660, 1024],
  [1048576, 1048832, 1057024], [1163526, 1835376, 0], [0, 2114556, 2114052], [2114052, 4178940, 0],
  [4177920, 6309886, 2147844], [98312, 917552, 0], [2097152, 787200, 16386], [229388, 3932384, 0],
  [393216, 1671408, 1606024], [1671560, 983192, 96], [0, 131296, 131104], [131104, 1015840, 208],
  [393216, 66032, 65560], [393264, 2064448, 504], [458752, 524528, 983200], [32792, 2031640, 64],
  [393216, 622832, 983192], [1671344, 1016200, 96], [983040, 66040, 131120], [786496, 2064512, 248],
  [0, 2064384, 0], [504, 0, 0], [0, 393248, 2064480], [393312, 0, 0],
])
const GLYPHS = 48
/** The characters as a picture, side by side, drawn once. */
const letters = buffer({ size: [576, 12], once: true }, p => {
  const row = 11 - floor(p.cell.y)
  const glyph = floor(p.cell.x / 12)
  const three = FONT.at(glyph * 2 + floor(row / 6))
  const pair = floor(mod(row, 6) / 2)
  const word = pair < 0.5 ? three.x : pair < 1.5 ? three.y : three.z
  const bit = mod(row, 2) * 12 + mod(floor(p.cell.x), 12)
  return vec4(step(0.5, mod(floor(word / floor(pow(2, bit) + 0.5)), 2)), 0, 0, 1)
})
const SIDE = 17

const view = picture(p => {
  const m = mood.at(vec2(0))
  const swell = swelling(marks.at(vec2(0)).w)
  const breath = breathing(m.w)
  const uv = p.uv
  const cell = vec2(floor(p.point / SIDE))
  const inside = vec2(fract(p.point / SIDE))
  const middle = vec2((cell + 0.5) * SIDE / size)
  const some = smoothstep(0.03, 0.5, much(middle, 1.5, 1.1))

  // The rain: a bright drop runs down each column and leaves a fading trail.
  const luck = hash(vec2(cell.x, 7))
  const t = time * (0.1 + 0.14 * luck) + flow.at(vec2(0)).x * (0.5 + 0.5 * luck)
  const fall = 1 - fract(cell.y * 0.03 + t + luck * 10)
  const trail = fall * fall * fall
  const drop = smoothstep(0.95, 0.985, fall) * smoothstep(1, 0.985, fall)

  // Each character fades into its next, all at their own times.
  const beat = time * (0.16 + 0.2 * hash(vec2(cell + 5))) + hash(vec2(cell * 1.3)) * 7
  const turn0 = smoothstep(0.86, 1, fract(beat))
  const which = floor(hash(vec2(cell + floor(beat) * 0.37)) * GLYPHS)
  const next = floor(hash(vec2(cell + (floor(beat) + 1) * 0.37)) * GLYPHS)
  const spot = vec2(clamp((inside.x - 0.5) * 1.16 + 0.5, 0.05, 0.95), (inside.y - 0.5) * 1.16 + 0.5)
  const ink = mix(letters.sample(vec2((which + spot.x) / GLYPHS, spot.y)).x, letters.sample(vec2((next + spot.x) / GLYPHS, spot.y)).x, turn0)
  const glyph = smoothstep(0.3, 0.72, ink) * step(abs(spot.y - 0.5), 0.5)

  const green = toned(mix(vec3(0.14, 0.92, 0.4), vec3(0.25, 0.6, 1), m.x * 0.7), m)
  const bright = some * (0.3 + 0.8 * trail) + 0.1 * trail + drop * (0.25 + 0.6 * some)
  const c = vec3(mix(green, vec3(green * 0.5 + 0.5), clamp(drop + 0.3 * some * trail, 0, 1)) * glyph * bright * (0.95 + 0.7 * swell) * breath)
  const back = toned(ground(uv, vec3(0.001, 0.005, 0.003), vec3(0.003, 0.014, 0.008), vec3(0.004, 0.05, 0.022)), m)
  return shown(vec3(back + c + green * some * 0.022), p.uv, p.pixel)
})
