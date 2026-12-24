/**
 * Draws a theme's still pictures from its shader at rest: `bun run stills <theme ...>`.
 * The app takes only vector pictures, so the frame is brought down to a few
 * colors and each is traced as a shape, the darkest at the bottom. Scenes of tiny
 * things are drawn from scratch instead, in drawings.ts.
 *
 * It writes hooks/themes/<theme>/still.ts: STILL shows where the shader can't
 * play, and FACE, a much lighter one, is the theme's tile in the picker.
 */
import { writeFileSync } from 'node:fs'

import { DRAWINGS } from './drawings'
import { bytes, FULL_H, FULL_W, open, play } from './preview'

type Color = [number, number, number]
type Spot = readonly [number, number]

/** The part of the window each one shows, where the whole is too fine to read: middle x and y, and width. */
const CLOSE: Record<string, readonly [number, number, number]> = {
  sand: [0.4, 0.55, 0.62],
  ferrofluid: [0.42, 0.55, 0.6],
}

/** The frame, or a part of it, brought down to w by h. */
function shrink(rgb: Uint8Array, w: number, h: number, [midX, midY, part]: readonly [number, number, number]): Color[] {
  const [wide, high] = [FULL_W * part, FULL_W * part * (h / w)]
  const left = Math.min(Math.max(midX * FULL_W - wide / 2, 0), FULL_W - wide)
  const top = Math.min(Math.max(midY * FULL_H - high / 2, 0), Math.max(FULL_H - high, 0))
  return Array.from({ length: w * h }, (_, i) => {
    const [x0, y0] = [Math.floor(left + ((i % w) * wide) / w), Math.floor(top + (Math.floor(i / w) * high) / h)]
    const [x1, y1] = [Math.max(x0 + 1, Math.floor(x0 + wide / w)), Math.max(y0 + 1, Math.floor(y0 + high / h))]
    const sum: Color = [0, 0, 0]
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) for (let k = 0; k < 3; k++) sum[k]! += rgb[(Math.min(y, FULL_H - 1) * FULL_W + Math.min(x, FULL_W - 1)) * 3 + k]!
    }
    return sum.map(c => c / ((y1 - y0) * (x1 - x0))) as Color
  })
}

const light = (c: Color) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
// Dark colors sit close together: spread them, as an eye does.
const seen = (c: Color) => c.map(x => Math.sqrt(x)) as Color
const apart = (a: Color, b: Color) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2

/** The colors that say most of the picture, darkest first, and which one each spot is. */
function reduce(spots: Color[], count: number): { colors: Color[]; which: number[] } {
  const eyes = spots.map(seen)
  const order = eyes.map((_, i) => i).sort((a, b) => light(spots[a]!) - light(spots[b]!))
  // Half start evenly over the spots, half evenly over the light, for small bright things.
  const [low, high] = [Math.sqrt(light(spots[order[0]!]!)), Math.sqrt(light(spots[order.at(-1)!]!))]
  let middles = Array.from({ length: count }, (_, i) => {
    if (i % 2 === 0) return eyes[order[Math.floor(((i + 0.5) / count) * order.length)]!]!
    const want = low + ((high - low) * (i + 0.5)) / count
    return eyes[order.find(at => Math.sqrt(light(spots[at]!)) >= want) ?? order.at(-1)!]!
  })
  let which: number[] = []
  for (let round = 0; round < 14; round++) {
    which = eyes.map(eye => middles.reduce((best, middle, i) => (apart(eye, middle) < apart(eye, middles[best]!) ? i : best), 0))
    middles = middles.map((middle, i) => {
      const mine = eyes.filter((_, at) => which[at] === i)
      return mine.length === 0 ? middle : (mine.reduce((a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]).map(c => c / mine.length) as Color)
    })
  }
  const colors = middles.map(middle => middle.map(c => c * c) as Color)
  const rank = colors.map((_, i) => i).filter(i => which.includes(i)).sort((a, b) => light(colors[a]!) - light(colors[b]!))
  return { colors: rank.map(i => colors[i]!), which: which.map(i => rank.indexOf(i)) }
}

/** The outlines of every patch where `is` holds, along the edges between spots. */
function outlines(is: (x: number, y: number) => boolean, w: number, h: number): Spot[][] {
  const next = new Map<string, Spot[]>()
  const edge = (a: Spot, b: Spot) => next.set(a.join(), [...(next.get(a.join()) ?? []), b])
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!is(x, y)) continue
      if (!is(x, y - 1)) edge([x, y], [x + 1, y])
      if (!is(x + 1, y)) edge([x + 1, y], [x + 1, y + 1])
      if (!is(x, y + 1)) edge([x + 1, y + 1], [x, y + 1])
      if (!is(x - 1, y)) edge([x, y + 1], [x, y])
    }
  }
  const loops: Spot[][] = []
  for (const from of [...next.keys()]) {
    while ((next.get(from) ?? []).length > 0) {
      const loop: Spot[] = []
      let at = from
      do {
        const to: Spot = next.get(at)!.pop()!
        loop.push(to)
        at = to.join()
      } while (at !== from)
      loops.push(loop)
    }
  }
  return loops
}

const area = (loop: Spot[]) => Math.abs(loop.reduce((sum, [x, y], i) => { const [u, v] = loop[(i + 1) % loop.length]!; return sum + x * v - u * y }, 0)) / 2

/** The same line with fewer corners, never further off than `slack`. */
function simplify(line: Spot[], slack: number): Spot[] {
  if (line.length < 3) return line
  const [a, b] = [line[0]!, line.at(-1)!]
  const long = Math.hypot(b[0] - a[0], b[1] - a[1])
  let [far, at] = [0, 0]
  line.forEach(([x, y], i) => {
    const off = long < 1e-6 ? Math.hypot(x - a[0], y - a[1]) : Math.abs((b[0] - a[0]) * (a[1] - y) - (a[0] - x) * (b[1] - a[1])) / long
    if (off > far) [far, at] = [off, i]
  })
  return far <= slack ? [a, b] : [...simplify(line.slice(0, at + 1), slack).slice(0, -1), ...simplify(line.slice(at), slack)]
}

const code = (c: Color) => `#${c.map(x => Math.round(Math.min(x, 255)).toString(16).padStart(2, '0')).join('')}`

/** A closed line in the shortest words: half steps doubled away, moves from the last corner. */
function path(loop: Spot[]): string {
  const signed = (n: number) => (n < 0 ? `${n}` : ` ${n}`)
  const [first, ...rest] = loop
  let [x, y] = first!
  const moves = rest.map(([u, v]) => {
    const move = `${signed(u - x)}${signed(v - y)}`
    ;[x, y] = [u, v]
    return move
  })
  return `M${first![0]} ${first![1]}l${moves.join('').trim()}z`
}

/** The frame as shapes, as fine as fits in `room` characters. */
function trace(rgb: Uint8Array, w: number, h: number, count: number, room: number, soft: number, close: readonly [number, number, number], bright = 0): string {
  const { colors: own, which } = reduce(shrink(rgb, w, h, close), count)
  // A tile is small: its brightest color is brought up to `bright`.
  const gain = Math.min(Math.max(bright / light(own.at(-1)!), 1), 1.8)
  const colors = own.map(c => c.map(x => x * gain) as Color)
  const layers = colors.slice(1).map((_, k) =>
    outlines((x, y) => x >= 0 && y >= 0 && x < w && y < h && which[y * w + x]! > k, w, h).map(loop => ({ loop, size: area(loop) })))
  for (let slack = 0.5, least = 1.5; ; slack *= 1.12, least *= 1.3) {
    const shapes = layers.map((loops, k) => {
      const lines = loops.filter(({ size }) => size >= least).map(({ loop }) => {
        // Cut at two far corners, or a closed line has no ends to hold on to.
        const half = Math.floor(loop.length / 2)
        const line = [...simplify(loop.slice(0, half + 1), slack).slice(0, -1), ...simplify([...loop.slice(half), loop[0]!], slack).slice(0, -1)]
        return line.length < 3 ? '' : path(line)
      })
      return lines.some(Boolean) ? `<path fill="${code(colors[k + 1]!)}" d="${lines.join('')}"/>` : ''
    })
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice"><filter id="blur" x="0" y="0" width="1" height="1"><feGaussianBlur stdDeviation="${soft}"/></filter><rect width="${w}" height="${h}" fill="${code(colors[0]!)}"/><g filter="url(#blur)">${shapes.join('')}</g></svg>`
    if (svg.length <= room) return svg
  }
}

if (import.meta.main) {
  const themes = process.argv.slice(2)
  const { page, close } = await open()
  try {
    for (const theme of themes) {
      const drawn = DRAWINGS[theme]
      const idle = drawn ? new Uint8Array() : bytes((await play(page, theme)).idle)
      const part = CLOSE[theme] ?? [0.5, 0.5, 1]
      const still = drawn ? drawn.draw(320, 200, drawn.still) : trace(idle, 192, 120, 14, 14_000, 0.9, part)
      const face = drawn ? drawn.draw(160, 90, drawn.face) : trace(idle, 96, 54, 9, 3_000, 0.45, part, 170)
      writeFileSync(new URL(`../hooks/themes/${theme}/still.ts`, import.meta.url), `// Written by \`bun run stills\`: change scripts/stills.ts or the scene, not this.

/** The scene at rest. Pure vector, as a backdrop must be. */
export const STILL = \`${still}\`

/** The same, far lighter, for its tile in the picker. */
export const FACE = \`${face}\`
`)
      console.log(`${theme}: still ${still.length} characters, face ${face.length}`)
    }
  } finally {
    await close()
  }
}
