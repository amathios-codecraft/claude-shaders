/** Dots for a still picture, from a small fixed sequence, so they are the same each time. */
export function dots(count: number, width: number, height: number, top = 0): string {
  let n = 7
  const roll = () => (n = (n * 16807) % 2147483647) / 2147483647
  let out = ''
  for (let i = 0; i < count; i++) {
    const [x, y, r, o] = [roll() * width, top + roll() * height, 0.5 + roll() * 0.9, 0.25 + roll() * 0.6]
    out += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${r.toFixed(1)}" opacity="${o.toFixed(2)}"/>`
  }
  return out
}
