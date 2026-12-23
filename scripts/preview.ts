/**
 * Draws a theme in every mood to preview/<theme>/, and looks for flashes, all on
 * the CPU and without the app: `bun run preview [theme ...] [width]`, every theme if
 * none is named. It also says how
 * readable text stays on the app's glass over each theme's worst moment.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'

import type { Signals } from '../hooks/mood'
import { THEMES } from '../hooks/themes'
import { play } from './language'

const given = process.argv.slice(2)
const width = Number(given.find(word => /^\d+$/.test(word)) ?? 480)
const named = given.filter(word => !/^\d+$/.test(word))
const themes = named.length > 0 ? named : Object.keys(THEMES)
const unknown = themes.find(name => !(name in THEMES))
if (unknown !== undefined) throw new Error(`No theme called "${unknown}". There are ${Object.keys(THEMES).join(', ')}.`)
const WINDOW = [1512, 945] as const
/** Where the message box sits: left, bottom, right, top. */
const COMPOSER = [0.3, 0.04, 0.78, 0.15]
const height = Math.round((width * WINDOW[1]) / WINDOW[0])
const root = new URL('..', import.meta.url).pathname
const load = (theme: string) => play(readFileSync(`${root}hooks/themes/${theme}/scene.ts`, 'utf8'), WINDOW, COMPOSER)

const REST: Signals = { think: 0, write: 0, tool: 0, wait: 0, error: 0, done: 0, pulse: 0, agents: 0 }
/** Each mood, and how long into it the picture is taken. */
const MOODS: Record<string, { signals: Partial<Signals>; after: number }> = {
  idle: { signals: {}, after: 6 },
  thinking: { signals: { think: 1 }, after: 6 },
  writing: { signals: { write: 1 }, after: 6 },
  tool: { signals: { tool: 1, pulse: 1 }, after: 0.4 },
  agents: { signals: { tool: 1, agents: 3 }, after: 5 },
  waiting: { signals: { tool: 1, wait: 1 }, after: 5 },
  stumble: { signals: { think: 1, error: 0.45 }, after: 3 },
  failed: { signals: { error: 1 }, after: 5 },
  bloom: { signals: { done: 1 }, after: 0.9 },
  done: { signals: { done: 1 }, after: 8 },
}

function png(rgb: Uint8Array, w: number, h: number): Buffer {
  const rows = Buffer.alloc((w * 3 + 1) * h)
  for (let y = 0; y < h; y++) rows.set(rgb.subarray(y * w * 3, (y + 1) * w * 3), y * (w * 3 + 1) + 1)
  const chunk = (name: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(name, 'latin1'), data])
    const all = Buffer.alloc(body.length + 8)
    all.writeUInt32BE(data.length, 0)
    body.copy(all, 4)
    all.writeUInt32BE(Bun.hash.crc32(body), body.length + 4)
    return all
  }
  const head = Buffer.alloc(13)
  head.writeUInt32BE(w, 0)
  head.writeUInt32BE(h, 4)
  head.set([8, 2, 0, 0, 0], 8)
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', head),
    chunk('IDAT', deflateSync(rows)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

const STEP = 1 / 30
type Job = { theme: string } & ({ mood: string } | { from: number; to: number })
type Done = { rgb: Uint8Array } | { worst: number; over: number }

function drawMood(theme: string, name: string): Done {
  const { signals, after } = MOODS[name]!
  const player = load(theme)
  for (let t = 0; t < 20; t += STEP) player.step(STEP, REST)
  for (let t = 0; t < after; t += STEP) player.step(STEP, { ...REST, ...signals })
  return { rgb: player.paint(width, height) }
}

const [W, H] = [84, 53]
/**
 * Some rows of the busiest it gets: a beat every second while moods change.
 * Counts, for each spot, how often it swings lighter and darker by a tenth
 * within one second. A light scene flashes on less, so it is held to less.
 */
function watchFlashes(theme: string, from: number, to: number): Done {
  const player = load(theme)
  for (let t = 0; t < 5; t += STEP) player.step(STEP, REST)
  const spots = Array.from({ length: W * (to - from) }, () => ({ low: 1, high: 0, isUp: false, swings: [] as number[] }))
  const swing = THEMES[theme]?.look.overrideColorScheme === 'light' ? 0.06 : 0.1
  let worst = 0
  let over = 0
  for (let i = 0; i < 12 * 30; i++) {
    const t = i * STEP
    const turn = Math.floor(t / 2) % 4
    player.step(STEP, {
      ...REST,
      pulse: Math.floor(t) % 2,
      think: turn === 0 ? 1 : 0,
      tool: turn === 1 ? 1 : 0,
      write: turn === 2 ? 1 : 0,
      error: turn === 3 ? 0.45 : 0,
      agents: 4,
    })
    const rgb = player.paint(W, H, from, to)
    let flashing = 0
    spots.forEach((s, at) => {
      const light = (0.2126 * rgb[at * 3]! + 0.7152 * rgb[at * 3 + 1]! + 0.0722 * rgb[at * 3 + 2]!) / 255
      s.low = Math.min(s.low, light)
      s.high = Math.max(s.high, light)
      if (s.isUp ? light < s.high - swing : light > s.low + swing) {
        s.isUp = !s.isUp
        s.low = s.high = light
        s.swings.push(t)
      }
      s.swings = s.swings.filter(then => t - then < 1)
      worst = Math.max(worst, s.swings.length / 2)
      if (s.swings.length / 2 > 3) flashing += 1
    })
    over = Math.max(over, flashing)
  }
  return { worst, over }
}

type Rgb = readonly [number, number, number]
const hex = (h: string): Rgb => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) as unknown as Rgb
const luminance = (c: Rgb) => {
  const [r, g, b] = c.map(x => (x / 255 <= 0.04045 ? x / 255 / 12.92 : ((x / 255 + 0.055) / 1.055) ** 2.4)) as unknown as Rgb
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: Rgb, b: Rgb) => {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y) as [number, number]
  return (high + 0.05) / (low + 0.05)
}

/** The least contrast of a text color on the glass, over any patch of a picture as wide as the glass blurs. */
function leastContrast(rgb: Uint8Array, text: Rgb, tint: Rgb, opacity: number): number {
  const patch = Math.max(2, Math.round((20 * 2 * width) / WINDOW[0]))
  let least = 21
  for (let y = 0; y + patch <= height; y += patch) {
    for (let x = 0; x + patch <= width; x += patch) {
      const mean = [0, 0, 0]
      for (let j = 0; j < patch; j++) {
        for (let i = 0; i < patch; i++) for (let k = 0; k < 3; k++) mean[k]! += rgb[((y + j) * width + x + i) * 3 + k]! / patch ** 2
      }
      least = Math.min(least, contrast(text, mean.map((c, k) => tint[k]! * opacity + c * (1 - opacity)) as unknown as Rgb))
    }
  }
  return least
}

declare const self: Worker
if (!Bun.isMainThread) {
  self.onmessage = ({ data }: MessageEvent<Job>) =>
    self.postMessage('mood' in data ? drawMood(data.theme, data.mood) : watchFlashes(data.theme, data.from, data.to))
} else {
  const names = Object.keys(MOODS)
  const strips = Array.from({ length: 10 }, (_, i) => ({ from: Math.round((i * H) / 10), to: Math.round(((i + 1) * H) / 10) }))
  const jobs: Job[] = themes.flatMap(theme => [...names.map(mood => ({ theme, mood })), ...strips.map(strip => ({ theme, ...strip }))])
  const done: Done[] = []
  let next = 0
  // On half the cores at most, so the machine stays usable.
  await Promise.all(
    Array.from({ length: Math.min(jobs.length, Math.max(1, navigator.hardwareConcurrency >> 1)) }, async () => {
      const worker = new Worker(import.meta.url, { argv: process.argv.slice(2) })
      while (next < jobs.length) {
        const at = next++
        done[at] = await new Promise<Done>((resolve, reject) => {
          worker.onmessage = ({ data }) => resolve(data)
          worker.onerror = reject
          worker.postMessage(jobs[at])
        })
      }
      worker.terminate()
    }),
  )

  const each = names.length + strips.length
  for (const [nth, theme] of themes.entries()) await report(theme, done.slice(nth * each, (nth + 1) * each))
}

async function report(theme: string, mine: Done[]) {
  const names = Object.keys(MOODS)
  const out = `${root}preview/${theme}`
  mkdirSync(out, { recursive: true })

  // Each mood on its own, and all of them on one sheet, in the order of MOODS.
  const [columns, gap] = [3, 6]
  const [sheetW, sheetH] = [columns * (width + gap) + gap, Math.ceil(names.length / columns) * (height + gap) + gap]
  const sheet = new Uint8Array(sheetW * sheetH * 3).fill(40)
  names.forEach((name, i) => {
    const { rgb } = mine[i] as { rgb: Uint8Array }
    writeFileSync(`${out}/${name}.png`, png(rgb, width, height))
    const [left, top] = [gap + (i % columns) * (width + gap), gap + Math.floor(i / columns) * (height + gap)]
    for (let y = 0; y < height; y++) {
      sheet.set(rgb.subarray(y * width * 3, (y + 1) * width * 3), ((top + y) * sheetW + left) * 3)
    }
  })
  writeFileSync(`${out}/sheet.png`, png(sheet, sheetW, sheetH))

  const flashes = mine.slice(names.length) as { worst: number; over: number }[]
  const worst = Math.max(...flashes.map(f => f.worst))
  const over = flashes.reduce((sum, f) => sum + f.over, 0) / (W * H)
  console.log(`${theme}, in ${out}`)
  console.log(`  flashes: ${worst} a second at the worst spot (3 is the limit), at most ${(over * 100).toFixed(1)}% of the window over it`)

  const { anchors } = (await import(`../hooks/themes/${theme}/index.tsx`)) as { anchors: Record<string, string> }
  const glass = (THEMES[theme]!.look.backdrop as { glass: { tint: string; opacity: number } }).glass
  for (const text of ['text-muted', 'text-primary']) {
    const all = names.map((name, i) => ({
      name,
      least: leastContrast((mine[i] as { rgb: Uint8Array }).rgb, hex(anchors[text]!), hex(glass.tint), glass.opacity),
    }))
    const { name, least } = all.reduce((a, b) => (b.least < a.least ? b : a))
    console.log(`  ${text} on the glass: ${least.toFixed(1)}:1 at worst, over ${name} (${text === 'text-muted' ? 4.5 : 7} is the aim)`)
  }
}
