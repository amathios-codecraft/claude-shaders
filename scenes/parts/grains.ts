// passes: grains
// --- Grains ----------------------------------------------------------------
// Small things the fluid carries. Each scene says how fast, in `carry`, and
// where new ones like to begin, in `lure`.

/** Where each is, how old, and how old it will get. */
const grains: Buffer = buffer({ size: [CROWD, CROWD], float: 32, filter: 'nearest' }, p => {
  const was = grains.at(p.cell)
  const step0 = tick()
  const flat = vec2(1 / aspect(), 1)
  const seed = vec2(p.cell * 0.731 + vec2(fract(time * 0.1373) * 113, fract(time * 0.0917) * 71))
  const life = 6 + 10 * hash(vec2(seed + 3.1))
  if (was.w < 0.5) return vec4(hash(seed), hash(vec2(seed + 5.7)), hash(vec2(seed + 1.9)) * life, life)
  const half = vec2(was.xy + carry(was.xy) * flat * step0 * 0.5)
  const at = vec2(was.xy + carry(half) * flat * step0)
  const isOut = at.x < 0 || at.x > 1 || at.y < 0 || at.y > 1
  if (was.z + step0 > was.w || isOut) {
    // The best of a few places, so most begin where there is something to see.
    let best = vec2(0.5)
    let most = -1
    for (const i of range(4)) {
      const spot = vec2(hash(vec2(seed + i * 17.3)), hash(vec2(seed + i * 11.9 + 5.7)))
      const here = lure(spot) + hash(vec2(seed + i * 7.7)) * 0.05
      if (here > most) best = spot
      most = max(most, here)
    }
    return vec4(best, 0, life)
  }
  return vec4(at, was.z + step0, was.w)
})

const grain = (i: number) => grains.at(vec2(mod(i, CROWD), floor(i / CROWD)))
/** Luck of its own, that stays: `which` picks one of several. */
const luck = (i: number, which: number) => hash(vec2(mod(i, CROWD) * 0.37 + which, floor(i / CROWD) * 0.71 + which * 3.3))
/** 0 as it is born and as it goes, 1 between. */
const alive = (g: vec4, rise: number, fall: number) => smoothstep(0, rise, g.z) * smoothstep(g.w, g.w - fall, g.z)
/** Where it was a frame ago. */
const wake = (g: vec4) => vec2(g.xy - carry(g.xy) * vec2(1 / aspect(), 1) * tick())
