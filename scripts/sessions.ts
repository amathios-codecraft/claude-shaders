/**
 * Draws the README's example sessions to docs/sessions/: `bun run sessions [theme ...]`.
 * With `--move` it records them instead, to preview/sessions/: the scene plays for four seconds
 * behind the still conversation, and the end fades into the start. That takes ffmpeg. The README
 * shows them from the `media` branch, so nobody downloads them with the mod.
 * The scenes, colors and glass are the mod's own, played on the graphics card in a browser
 * nobody sees. The conversations are made up, and the app around them is a likeness.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import type { Page } from 'playwright-core'

import type { Signals } from '../hooks/mood'
import { OFF } from '../hooks/picker'
import { THEMES } from '../hooks/themes'
import { compile } from './glsl'
import { open } from './preview'

const [WIDTH, HEIGHT] = [1600, 860]
/** The message box, in points: left, bottom, width, height. */
const BOX = { left: 416, bottom: 46, width: 768, height: 112 }
const COMPOSER = [BOX.left / WIDTH, BOX.bottom / HEIGHT, (BOX.left + BOX.width) / WIDTH, (BOX.bottom + BOX.height) / HEIGHT]
const REST: Signals = { think: 0, write: 0, tool: 0, wait: 0, error: 0, done: 0, pulse: 0, agents: 0 }

type Session = {
  /** What Claude is doing, and how many seconds into it the picture is taken. */
  signals: Partial<Signals>
  after: number
  /** How long the scene has played before that. */
  before: number
  project: string
  isPicking?: boolean
  /** Seconds into a recording at which a tool call starts. */
  beats?: readonly number[]
  /** Where a recording starts instead, for a moment that is over too soon. */
  from?: number
  /** You ask, Claude answers. `.steps` is a line of finished work, `.now` what goes on. */
  talk: string
}

const SESSIONS: Record<string, Session> = {
  aurora: {
    signals: { write: 1 }, after: 6, before: 16, project: 'trail-map',
    talk: `<p class="you">Why is the trail map so slow to open?</p>
<p class="steps">Read 4 files, ran 2 commands ›</p>
<p>It draws all <b>12,480 markers</b> at once, even the ones off the screen. Drawing them takes 3.1 seconds, and loading the data only 0.2.</p>
<p>I’d fix it in two steps:</p>
<ul><li><b>Group markers</b> that sit close together, and split a group as you zoom in.</li>
<li><b>Skip what’s off the screen</b>, with a small margin so panning stays smooth.</li></ul>
<p>Both belong in <code>src/map/markers.ts</code>. The trails themselves are already quick, so I’d leave those as they are. Once the markers are grouped, the map should</p>`,
  },
  flame: {
    signals: { done: 1 }, after: 2.4, from: 8, before: 16, project: 'recipe-box',
    talk: `<p class="you">Add a button that scales a recipe for more people</p>
<p class="steps">Edited 3 files, ran the tests ›</p>
<p>Each recipe now has a <b>Serves</b> control, and the amounts change as you press + or −.</p>
<ul><li>Amounts round to what you can measure: <b>⅓ cup</b>, not 0.33.</li>
<li>Eggs always stay whole.</li>
<li>Your last choice is remembered for each recipe.</li></ul>
<p>All <b>48 tests</b> pass, and I added 6 for the rounding. Oven time doesn’t scale, so the page says that beside it.</p>`,
  },
  hexes: {
    signals: { tool: 1, pulse: 1 }, after: 0.75, from: 5, beats: [0.4, 2.2], before: 16, project: 'garden-api',
    talk: `<p class="you">The nightly backup failed. Can you find out why?</p>
<p>I’ll start with the log from last night, then check the disk.</p>
<p class="steps">Read the backup log ›</p>
<p>The backup stopped at 02:14 with <code>No space left on device</code>. The backup itself is small, so something else filled the disk.</p>
<p class="steps">Listed the largest folders ›</p>
<p>Old backups take up <b>41 GB</b>. They should be deleted after 14 days, but the oldest is from March. I’m checking the job that removes them.</p>
<p class="now">Running <code>systemctl status cleanup.timer</code></p>`,
  },
  contours: {
    signals: { think: 1 }, after: 6, before: 20, project: 'field-notes',
    talk: `<p class="you">Can the app work offline and sync later?</p>
<p class="steps">Read 9 files ›</p>
<p>Yes. Most of it is ready for that, because every note already has its own id and a time of last change.</p>
<p>What’s missing:</p>
<ul><li>A place on the device to keep changes until there’s a connection.</li>
<li>A rule for when the same note changed in <b>two places</b>.</li></ul>
<p>The second one matters more. I’m weighing keeping both versions against merging them line by line.</p>
<p class="now">Thinking</p>`,
  },
  glass: {
    signals: { tool: 1, agents: 3 }, after: 5, before: 32, project: 'photo-shelf',
    talk: `<p class="you">Check the whole project for photos without a description</p>
<p>There are three places to look, so I’m checking them at the same time.</p>
<p class="agent"><i></i><b>Gallery pages</b> 112 of 140 photos checked</p>
<p class="agent"><i></i><b>Blog posts</b> 38 of 61 posts checked</p>
<p class="agent"><i></i><b>Email templates</b> 9 of 12 templates checked</p>
<p>So far <b>17 photos</b> have no description. Most of them are in the 2019 gallery, which was imported from the old site.</p>
<p class="now">Waiting for 3 subagents</p>`,
  },
  murmuration: {
    signals: {}, after: 6, before: 22, project: 'bird-log', isPicking: true,
    talk: `<p class="you">Which month had the most sightings?</p>
<p class="steps">Ran 1 command ›</p>
<p><b>October</b>, with 1,204 sightings. That’s almost a third of the year.</p>
<ul><li>Starlings make up most of it: <b>890</b>, nearly all at dusk.</li>
<li>May comes second with 512, spread over many more kinds of birds.</li></ul>
<p>Two days in October have no entries at all, so the real number is probably a little higher.</p>`,
  },
}

/** How a recording runs: frames a second, how many, and how many of them the end fades over. */
const [FPS, FRAMES, FADE] = [15, 60, 15]

/** Runs in the page: plays the scene up to its moment, and puts it behind everything. */
async function paint({ program, rest, signals, before, after, width, height, composer }: any): Promise<string> {
  const { player } = await import('/player.js' as string)
  const toy = player(program, { window: [width, height], composer, width, height })
  const canvas = document.querySelector('canvas')!.getContext('2d')!
  const picture = new ImageData(width, height)
  const first: ImageBitmap[] = []
  const page = window as any
  page.run = (seconds: number, values: object) => {
    const steps = Math.max(1, Math.round(seconds * 30))
    for (let i = 0; i < steps; i++) toy.step(1 / 30, values, i === steps - 1)
  }
  page.show = () => {
    const rgb: Uint8Array = toy.read()
    const to = picture.data
    for (let i = 0, j = 0; i < to.length; i += 4, j += 3) {
      to[i] = rgb[j]!
      to[i + 1] = rgb[j + 1]!
      to[i + 2] = rgb[j + 2]!
      to[i + 3] = 255
    }
    canvas.putImageData(picture, 0, 0)
  }
  page.keep = async () => void first.push(await createImageBitmap(picture))
  /** Lays a frame kept from the start over the one that shows. */
  page.fade = (at: number, share: number) => {
    canvas.globalAlpha = share
    canvas.drawImage(first[at]!, 0, 0)
    canvas.globalAlpha = 1
  }
  page.run(before, rest)
  page.run(after, { ...rest, ...signals })
  page.show()
  return toy.card
}

/** Records the scene that shows, as a loop: the frames that run past its end fade into its first ones. */
async function record(page: Page, { signals, beats = [] }: Session, path: string): Promise<void> {
  // Not libwebp_anim: it leaves out small changes between frames, and dark gradients break into blocks.
  const to = Bun.spawn(['ffmpeg', '-v', 'error', '-y', '-f', 'image2pipe', '-framerate', `${FPS}`, '-c:v', 'png', '-i', '-',
    '-vf', 'scale=1000:-2:flags=lanczos', '-c:v', 'libwebp', '-quality', '80', '-compression_level', '4', '-loop', '0', path], { stdin: 'pipe', stderr: 'inherit' })
  // A tool call is told by the pulse turning over, whichever way.
  const pulse = (time: number) => ((signals.pulse ?? 0) + beats.filter(beat => time >= beat).length) % 2
  for (let i = 0; i < FRAMES + FADE; i++) {
    const values = { ...REST, ...signals, pulse: pulse(i / FPS) }
    const past = i - FRAMES
    await page.evaluate(async ({ values, seconds, isFirst, past, share }) => {
      const page = window as any
      page.run(seconds, values)
      page.show()
      if (isFirst) await page.keep()
      if (past >= 0) page.fade(past, share)
    }, { values, seconds: 1 / FPS, isFirst: i < FADE, past, share: (past + 1) / (FADE + 1) })
    // The loop starts where the fade ends.
    if (i >= FADE) to.stdin.write(await page.screenshot({ type: 'png' }))
  }
  await to.stdin.end()
  if (await to.exited !== 0) throw new Error('ffmpeg could not write the recording')
}

function html(name: string, { project, talk, isPicking = false }: Session, colors: Record<string, string>): string {
  const { label, look } = THEMES[name]!
  const { blur, tint, opacity } = (look.backdrop as { glass: { blur: number; tint: string; opacity: number } }).glass
  const image = (svg: string) => `<img src="data:image/svg+xml,${encodeURIComponent(svg.replace('<svg ', '<svg width="320" height="180" '))}">`
  const tiles = Object.entries(THEMES).map(([key, theme]) => `<div class="tile${key === name ? ' on' : ''}">${image(theme.face)}<span>${theme.label}</span></div>`)
  const glass = Math.round(opacity * 100)
  const first = Math.max(0, Object.keys(THEMES).indexOf(name) - 2)
  return `<!doctype html><meta charset="utf-8"><style>
* { box-sizing: border-box; margin: 0 }
body { width: ${WIDTH}px; height: ${HEIGHT}px; overflow: hidden; position: relative; color: ${colors['text-primary']}; font: 16px/1.5 "Noto Sans", sans-serif }
canvas, .glass { position: absolute; inset: 0 }
.glass { left: 300px; right: 300px; backdrop-filter: blur(${blur}px); background: color-mix(in srgb, ${tint} ${glass}%, transparent); mask: linear-gradient(90deg, transparent, #000 120px calc(100% - 120px), transparent) }
.talk { position: absolute; left: ${BOX.left + 20}px; width: 690px; bottom: ${BOX.bottom + BOX.height + (isPicking ? 176 : 86)}px }
.talk > * { margin-top: 14px } ul { padding-left: 24px } li { margin-top: 6px; padding-left: 8px }
code { font: 14px "Noto Sans Mono", "DejaVu Sans Mono", monospace; padding: 1px 5px; border-radius: 5px; background: #ffffff14 }
.you { width: fit-content; margin: 0 -28px 12px auto; padding: 10px 16px; border-radius: 14px; background: #ffffff17 }
.steps, .now, .foot, .hint { color: ${colors['text-muted']} }
.now::before, .agent i { content: ""; display: inline-block; width: 9px; height: 9px; margin-right: 10px; border-radius: 50%; background: ${colors.accent}; box-shadow: 0 0 10px ${colors.accent} }
.agent { padding: 9px 14px; border: 1px solid #ffffff1c; border-radius: 10px; color: ${colors['text-secondary']} } .agent + .agent { margin-top: 8px } .agent b { margin-right: 10px; color: ${colors['text-primary']} }
.above { position: absolute; left: ${BOX.left}px; width: ${BOX.width}px; bottom: ${BOX.bottom + BOX.height + 10}px }
.button { display: inline-flex; align-items: center; gap: 9px; padding: 4px 11px 4px 6px; border-radius: 8px; background: #ffffff1f; font-size: 14px }
.button img { width: 32px; height: 18px; border-radius: 4px }
.picker { display: flex; gap: 12px; height: 124px; padding: 14px 12px; border-radius: 12px; background: #ffffff12; font-size: 14px }
.row { display: flex; gap: 12px; overflow: hidden; flex: 1 }
.tile { flex: none; width: 118px; text-align: center; color: ${colors['text-muted']} } .tile img { display: block; width: 118px; height: 66px; margin-bottom: 4px; border-radius: 12px; object-fit: cover }
.on { color: ${colors['text-primary']} } .on img { outline: 2px solid #fff; outline-offset: -2px }
.box { position: absolute; left: ${BOX.left}px; bottom: ${BOX.bottom}px; width: ${BOX.width}px; height: ${BOX.height}px; padding: 16px; border: 1px solid #ffffff3a; border-radius: 14px; background: color-mix(in srgb, ${tint} 90%, #000) }
.plus { position: absolute; left: 16px; bottom: 10px; font-size: 24px; line-height: 1 } .send { position: absolute; right: 8px; bottom: 8px; width: 30px; height: 30px; border-radius: 8px; background: #c6613f; color: #fff; font-weight: 700; text-align: center; line-height: 29px }
.foot { position: absolute; left: ${BOX.left + 16}px; width: ${BOX.width - 32}px; bottom: 13px; display: flex; justify-content: space-between; font-size: 13px }
</style><canvas width="${WIDTH}" height="${HEIGHT}"></canvas><div class="glass"></div>
<div class="talk">${talk}</div>
<div class="above">${isPicking
    ? `<div class="picker"><div class="tile">${image(OFF)}<span>Off</span></div><div class="row">${tiles.slice(first).join('')}</div><span>✕</span></div>`
    : `<div class="button">${image(THEMES[name]!.face)}Background: ${label}</div>`}</div>
<div class="box"><span class="hint">Type / for commands</span><span class="plus">+</span><span class="send">↑</span></div>
<div class="foot"><span>${project} · Local</span><span>Claude</span></div>`
}

const root = new URL('..', import.meta.url).pathname
const isMoving = process.argv.includes('--move')
const named = process.argv.slice(2).filter(word => word !== '--move')
const out = `${root}${isMoving ? 'preview' : 'docs'}/sessions`
const { page, close } = await open()
try {
  mkdirSync(out, { recursive: true })
  await page.setViewportSize({ width: WIDTH, height: HEIGHT })
  for (const name of named.length > 0 ? named : Object.keys(SESSIONS)) {
    const session = SESSIONS[name]
    if (session === undefined) throw new Error(`No example session for ${name}. There are: ${Object.keys(SESSIONS).join(', ')}`)
    const theme = (await import(`../hooks/themes/${name}/index.tsx`)) as { anchors: Record<string, string> }
    const source = readFileSync(`${root}hooks/themes/${name}/index.tsx`, 'utf8')
    const accent = /accent: '(#\w+)'/.exec(source)?.[1] ?? '#ffffff'
    await page.setContent(html(name, session, { ...theme.anchors, accent }))
    const card = await page.evaluate(paint, {
      program: compile(readFileSync(`${root}hooks/themes/${name}/scene.ts`, 'utf8')),
      rest: REST, signals: session.signals, before: session.before, after: isMoving ? session.from ?? session.after : session.after, width: WIDTH, height: HEIGHT, composer: COMPOSER,
    })
    if (isMoving) await record(page, session, `${out}/${name}.webp`)
    else writeFileSync(`${out}/${name}.jpg`, await page.screenshot({ type: 'jpeg', quality: 88 }))
    console.log(`${name}: drawn on ${card}`)
  }
} finally {
  await close()
}
