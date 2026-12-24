/**
 * Stills drawn from scratch, for the scenes made of things too small to trace.
 * Each fills w by h and draws about `many` of them.
 */
type Drawing = (w: number, h: number, many: number) => string

/** The same luck every time. */
const luck = (i: number, which: number) => {
  const x = Math.sin(i * 127.1 + which * 311.7) * 43758.5453
  return x - Math.floor(x)
}
const n = (x: number) => `${Math.round(x * 10) / 10}`
const page = (w: number, h: number, inside: string, defs = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice"><defs>${defs}</defs>${inside}</svg>`
const glow = (id: string, color: string, x: number, y: number, r: number, strength: number) =>
  `<radialGradient id="${id}" cx="${x}" cy="${y}" r="${r}"><stop offset="0" stop-color="${color}" stop-opacity="${strength}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`

/** Spots strewn along two bent streams, as the fluid carries things; `off` is 0 in the middle of one. */
const strewn = (w: number, h: number, many: number) =>
  Array.from({ length: many }, (_, i) => {
    const t = luck(i, 1)
    const off = (luck(i, 2) + luck(i, 3) + luck(i, 4)) / 1.5 - 1
    const isLow = i % 3 === 0
    const x = isLow ? 0.02 + 0.55 * t : 0.28 + 0.7 * t
    const y = isLow ? 0.85 - 0.5 * t * t : 0.42 + 0.3 * Math.sin(t * 4.4 + 0.4)
    return { x: x * w, y: (y + off * (0.13 + 0.12 * Math.sin(t * 3.1))) * h, off: Math.abs(off), i }
  })

const hexes: Drawing = (w, h, many) => {
  const side = Math.sqrt((w * h) / many / 2.6)
  const [wide, tall] = [side * Math.sqrt(3), side * 1.5]
  const groups = ['', '', ''] as [string, string, string]
  for (let row = -1; row * tall < h + side; row++) {
    for (let column = -1; column * wide < w + wide; column++) {
      const [x, y] = [(column + (row & 1) / 2) * wide, row * tall]
      const near = Math.hypot((x - w * 0.66) / w, ((y - h * 0.45) / h) * 0.7)
      const bright = near < 0.13 ? 2 : near < 0.27 ? 1 : 0
      const [a, b] = [n(wide * 0.46), n(side * 0.46)]
      groups[bright] += `M${n(x)} ${n(y - side * 0.92)}l${a} ${b}v${n(side * 0.92)}l-${a} ${b}l-${a}-${b}v-${n(side * 0.92)}z`
    }
  }
  const lines = (d: string, color: string, fill: string) => (d === '' ? '' : `<path d="${d}" fill="${fill}" stroke="${color}" stroke-width="${n(side * 0.07)}"/>`)
  return page(w, h, `<rect width="${w}" height="${h}" fill="#0b0a0f"/>${lines(groups[0], '#2b2838', 'none')}${lines(groups[1], '#7a1f4c', '#170c15')}${lines(groups[2], '#ff3d86', '#350f22')}<rect width="${w}" height="${h}" fill="url(#hexglow)"/>`,
    glow('hexglow', '#e0246e', 0.66, 0.45, 0.4, 0.3))
}

/** Six of the rain's characters, as strokes on a square of 10. */
const LETTERS = ['M1 2h8l-3 4M5 4v2l-3 3', 'M1 3h8M5 1v3l-3 5', 'M2 2v5M8 1v4l-4 4', 'M1 2h8M1 8h8M5 2v6', 'M2 1h6v3l-5 5M2 1v3', 'M1 4h8M4 1v5l4 3']
const glyphs: Drawing = (w, h, many) => {
  const side = Math.sqrt((w * h) / many)
  const groups = ['', '', '']
  for (let i = 0; i < Math.ceil(w / side); i++) {
    const head = Math.floor(luck(i, 5) * (h / side + 2))
    for (let j = 0; j < Math.ceil(h / side); j++) {
      const behind = head - j
      if (behind < 0 && luck(i * 40 + j, 7) < 0.7) continue
      const [x, y, k] = [i * side + side * 0.12, j * side + side * 0.1, (side * 0.76) / 10]
      const letter = LETTERS[Math.floor(luck(i * 40 + j, 6) * LETTERS.length)]!
      // Grown to size, and only the first corner of each stroke is a place.
      const drawn = letter.replace(/([Mlhv])(-?\d+)(?: ?(-?\d+))?/g, (_, word: string, a: string, b?: string) =>
        word === 'M' ? `M${n(x + +a * k)} ${n(y + +b! * k)}` : b === undefined ? `${word}${n(+a * k)}` : `${word}${n(+a * k)} ${n(+b * k)}`)
      groups[behind === 0 ? 2 : behind > 0 && behind < 4 ? 1 : 0] += drawn
    }
  }
  const [far, near, first] = groups.map((d, i) => `<path d="${d}" stroke="${['#0f4a27', '#25b45a', '#d6ffe2'][i]}"/>`)
  return page(w, h, `<rect width="${w}" height="${h}" fill="#010604"/><rect width="${w}" height="${h}" fill="url(#rainglow)"/><g fill="none" stroke-width="${n(side * 0.085)}">${far}${near}${first}</g>`,
    glow('rainglow', '#0a5a2c', 0.5, 0.5, 0.6, 0.5))
}

const bubbles: Drawing = (w, h, many) => {
  const colors = ['#7fd8ff', '#c79bff', '#8dffd2', '#ff9fd0', '#ffe08a']
  const all = strewn(w, h, many).map(({ x, y, i }) => {
    const r = w * (0.008 + 0.034 * luck(i, 5) ** 2) * Math.sqrt(80 / many)
    return `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="#6fa8ff" fill-opacity=".08" stroke="${colors[i % 5]}" stroke-width="${n(r * 0.16)}"/><circle cx="${n(x - r * 0.36)}" cy="${n(y - r * 0.38)}" r="${n(r * 0.17)}"/>`
  })
  return page(w, h, `<rect width="${w}" height="${h}" fill="#050a18"/><rect width="${w}" height="${h}" fill="url(#seaglow)"/><g fill="#fff" opacity=".85">${all.join('')}</g>`, glow('seaglow', '#1d3f8c', 0.55, 0.4, 0.7, 0.6))
}

const murmuration: Drawing = (w, h, many) => {
  const birds = strewn(w, h, many).map(({ x, y, i }) => {
    const [a, turn] = [w * (0.005 + 0.007 * luck(i, 5)) * Math.sqrt(420 / many), luck(i, 6) * 0.9 - 0.45]
    return `M${n(x - a)} ${n(y - a * (0.5 + turn))}l${n(a)} ${n(a * (0.6 + turn))}l${n(a)}-${n(a * (0.6 + turn * 0.4))}`
  })
  return page(w, h, `<rect width="${w}" height="${h}" fill="url(#dusk)"/><rect width="${w}" height="${h}" fill="url(#duskglow)"/><path d="${birds.join('')}" fill="none" stroke="#070409" stroke-width="${n(w * 0.0035 * Math.sqrt(420 / many))}"/>`,
    `<linearGradient id="dusk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#12132b"/><stop offset=".5" stop-color="#3d1a33"/><stop offset="1" stop-color="#6e3315"/></linearGradient>${glow('duskglow', '#c86a28', 0.62, 1, 0.55, 0.6)}`)
}

const galaxies: Drawing = (w, h, many) => {
  /** One disk: threads wound around a heart, each a run of points on a spiral. */
  const disk = (x: number, y: number, r: number, turn: number) => {
    let threads = ''
    for (const arm of [0, 1]) {
      for (let k = 0; k < 4; k++) {
        let d = ''
        for (let j = 0; j <= 7; j++) {
          const angle = turn + arm * Math.PI + k * 0.5 + j * 0.36
          const far = r * (0.3 + 0.03 * k + j * 0.1)
          d += `${j === 0 ? 'M' : j === 1 ? 'L' : ' '}${n(x + Math.cos(angle) * far)} ${n(y + Math.sin(angle) * far * 0.8)}`
        }
        threads += `<path d="${d}" stroke-width="${n(r * (0.045 - 0.007 * k))}" opacity="${n(0.95 - 0.2 * k)}"/>`
      }
    }
    return `${threads}<circle cx="${n(x)}" cy="${n(y)}" r="${n(r * 0.5)}" fill="url(#heart)" stroke="none"/>`
  }
  const stars = Array.from({ length: many }, (_, i) => `M${n(luck(i, 1) * w)} ${n(luck(i, 2) * h)}h0`).join('')
  return page(w, h, `<rect width="${w}" height="${h}" fill="#030309"/><rect width="${w}" height="${h}" fill="url(#gas)"/><path d="${stars}" stroke="#cfd8ff" stroke-width="${n(w * 0.004)}" stroke-linecap="round" opacity=".7"/><g fill="none" stroke="#7f9cf0" stroke-linecap="round" stroke-linejoin="round">${disk(w * 0.62, h * 0.55, h * 0.42, 0.4)}${disk(w * 0.2, h * 0.3, h * 0.22, 2)}</g>`,
    glow('gas', '#4a1f66', 0.6, 0.5, 0.6, 0.45) + glow('heart', '#ffd9a0', 0.5, 0.5, 0.5, 1))
}

/** How many each one's still and tile have. */
export const DRAWINGS: Record<string, { draw: Drawing; still: number; face: number }> = {
  hexes: { draw: hexes, still: 150, face: 46 },
  glyphs: { draw: glyphs, still: 300, face: 54 },
  bubbles: { draw: bubbles, still: 80, face: 19 },
  murmuration: { draw: murmuration, still: 420, face: 90 },
  galaxies: { draw: galaxies, still: 220, face: 24 },
}
