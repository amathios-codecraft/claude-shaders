/**
 * Plays themes on the graphics card, in a browser nobody sees, and draws every
 * mood to preview/<theme>/: `bun run preview [theme ...]`, every theme if none is
 * named. It also looks for flashes, and says how readable text stays on the app's
 * glass over each theme's worst moment.
 *
 * It needs Chromium: `bunx playwright-core install chromium-headless-shell`, or
 * CHROMIUM=/path/to/one. No request leaves the computer.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'
import { chromium, type Page } from 'playwright-core'

import type { Signals } from '../hooks/mood'
import { compile } from './glsl'

const WINDOW = [1512, 945] as const
/** Where the message box sits: left, bottom, right, top. */
const COMPOSER = [0.3, 0.04, 0.78, 0.15]
/** What it draws at, and the size of a picture it writes. */
export const [FULL_W, FULL_H] = [1512, 945]
const [width, height] = [504, 315]
const root = new URL('..', import.meta.url).pathname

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

const STEP = 1 / 30
const [W, H] = [84, 53]
type Drawn = { pictures: Record<string, number[]>; worst: number; over: number; card: string; idle: string }

/** Runs in the page: every mood in turn with a rest between, then the busiest it gets. */
async function playAll({ program, moods, rest, sizes }: any): Promise<Drawn> {
  const { player } = await import('/player.js' as string)
  const { FULL_W, FULL_H, width, height, W, H, STEP, WINDOW, COMPOSER } = sizes
  const toy = player(program, { window: WINDOW, composer: COMPOSER, width: FULL_W, height: FULL_H })
  const run = (seconds: number, values: object) => {
    const steps = Math.max(1, Math.round(seconds / STEP))
    for (let i = 0; i < steps; i++) toy.step(STEP, values, i === steps - 1)
  }
  const text = (bytes: Uint8Array) => {
    let out = ''
    for (let i = 0; i < bytes.length; i += 8192) out += String.fromCharCode(...bytes.subarray(i, i + 8192))
    return btoa(out)
  }
  run(16, rest)
  const pictures: Record<string, any> = {}
  let idle = ''
  for (const [name, { signals, after }] of Object.entries<any>(moods)) {
    run(5, rest)
    run(after, { ...rest, ...signals })
    pictures[name] = text(toy.read(width, height))
    if (name === 'idle') idle = text(toy.read())
  }

  // A beat every second while moods change. For each spot, how often it swings
  // lighter and darker by a tenth within one second.
  run(4, rest)
  const spots = Array.from({ length: W * H }, () => ({ low: 1, high: 0, isUp: false, swings: [] as number[] }))
  let [worst, over] = [0, 0]
  for (let i = 0; i < 16 * 30; i++) {
    const t = i * STEP
    const turn = Math.floor(t / 2) % 4
    toy.step(STEP, { ...rest, pulse: Math.floor(t) % 2, think: +(turn === 0), tool: +(turn === 1), write: +(turn === 2), error: turn === 3 ? 0.45 : 0, agents: 4 }, true)
    const rgb = toy.read(W, H)
    let flashing = 0
    spots.forEach((s, at) => {
      const light = (0.2126 * rgb[at * 3] + 0.7152 * rgb[at * 3 + 1] + 0.0722 * rgb[at * 3 + 2]) / 255
      s.low = Math.min(s.low, light)
      s.high = Math.max(s.high, light)
      if (s.isUp ? light < s.high - 0.1 : light > s.low + 0.1) {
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
  return { pictures, worst, over, card: toy.card, idle }
}

const cache = `${process.env.HOME}/.cache/ms-playwright`
const found = existsSync(cache)
  ? readdirSync(cache).filter(name => name.startsWith('chromium_headless_shell')).sort().reverse()
    .flatMap(name => ['chrome-headless-shell-linux64/chrome-headless-shell', 'chrome-linux/headless_shell'].map(end => `${cache}/${name}/${end}`)).find(existsSync)
  : undefined
/** On a computer with two graphics cards, the NVIDIA one. */
const nvidia = '/usr/share/glvnd/egl_vendor.d/10_nvidia.json'

export async function open(): Promise<{ page: Page; close: () => Promise<void> }> {
  const server = Bun.serve({
    port: 0,
    hostname: '127.0.0.1',
    fetch: ask => (new URL(ask.url).pathname === '/player.js'
      ? new Response(readFileSync(`${root}scripts/player.js`), { headers: { 'content-type': 'text/javascript' } })
      : new Response('<!doctype html>', { headers: { 'content-type': 'text/html' } })),
  })
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM ?? found,
    args: ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu'],
    env: { ...process.env, ...(existsSync(nvidia) && { __EGL_VENDOR_LIBRARY_FILENAMES: nvidia, __NV_PRIME_RENDER_OFFLOAD: '1' }) } as Record<string, string>,
  })
  const page = await browser.newPage()
  await page.route('**', ask => (new URL(ask.request().url()).hostname === '127.0.0.1' ? ask.continue() : ask.abort()))
  await page.goto(`http://127.0.0.1:${server.port}/`)
  return { page, close: async () => { await browser.close(); void server.stop(true) } }
}

export const bytes = (text: string) => new Uint8Array(Buffer.from(text, 'base64'))

/** Plays one theme in the page. */
export const play = (page: Page, theme: string): Promise<Drawn> =>
  page.evaluate(playAll, {
    program: compile(readFileSync(`${root}hooks/themes/${theme}/scene.ts`, 'utf8')),
    moods: MOODS,
    rest: REST,
    sizes: { FULL_W, FULL_H, width, height, W, H, STEP, WINDOW, COMPOSER },
  })

async function report(theme: string, drawn: Drawn) {
  const names = Object.keys(MOODS)
  const mine = names.map(name => bytes(drawn.pictures[name] as unknown as string))
  const out = `${root}preview/${theme}`
  mkdirSync(out, { recursive: true })
  writeFileSync(`${out}/full.png`, png(bytes(drawn.idle), FULL_W, FULL_H))

  // All moods on one sheet, in the order of MOODS.
  const [columns, gap] = [4, 6]
  const [sheetW, sheetH] = [columns * (width + gap) + gap, Math.ceil(names.length / columns) * (height + gap) + gap]
  const sheet = new Uint8Array(sheetW * sheetH * 3).fill(40)
  mine.forEach((rgb, i) => {
    const [left, top] = [gap + (i % columns) * (width + gap), gap + Math.floor(i / columns) * (height + gap)]
    for (let y = 0; y < height; y++) sheet.set(rgb.subarray(y * width * 3, (y + 1) * width * 3), ((top + y) * sheetW + left) * 3)
  })
  writeFileSync(`${out}/sheet.png`, png(sheet, sheetW, sheetH))

  const flash = `flashes ${drawn.worst} a second at the worst spot (3 is the limit), ${((drawn.over / (W * H)) * 100).toFixed(1)}% of the window over it`
  const { THEMES } = await import('../hooks/themes')
  const look = THEMES[theme]?.look
  if (look === undefined) return console.log(`${theme}: ${flash}`)
  const { anchors } = (await import(`../hooks/themes/${theme}/index.tsx`)) as { anchors: Record<string, string> }
  const glass = (look.backdrop as { glass: { tint: string; opacity: number } }).glass
  const text = [['text-muted', 4.5], ['text-primary', 7]] as const
  const said = text.map(([role, aim]) => {
    const all = names.map((name, i) => ({ name, least: leastContrast(mine[i]!, hex(anchors[role]!), hex(glass.tint), glass.opacity) }))
    const { name, least } = all.reduce((a, b) => (b.least < a.least ? b : a))
    return `${role} ${least.toFixed(1)}:1 at worst, over ${name} (aim ${aim})${least < aim ? ' TOO LOW' : ''}`
  })
  console.log(`${theme}: ${flash}; ${said.join('; ')}`)
}

if (import.meta.main) {
  const named = process.argv.slice(2)
  const themes = named.length > 0 ? named : Object.keys((await import('../hooks/themes')).THEMES)
  const { page, close } = await open()
  let card = ''
  try {
    for (const theme of themes) {
      try {
        const drawn = await play(page, theme)
        card = drawn.card
        await report(theme, drawn)
      } catch (error) {
        console.log(`${theme}: FAILED ${(error as Error).message.slice(0, 900)}`)
        process.exitCode = 1
      }
    }
  } finally {
    await close()
  }
  console.log(`Drawn on ${card}`)
}
