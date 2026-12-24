/**
 * Writes every theme's shader file, `hooks/themes/<name>/scene.ts`, from
 * `scenes/<name>.ts` and the parts it names. The app reads one file a shader and
 * allows no imports in it, so what the scenes share is written into each.
 *
 * `bun run scenes` writes them, `bun run scenes --check` says which are out of date.
 *
 * A scene starts with two lines, and the rest is the shader language as it is:
 *   // parts: mood, noise, fluid
 *   // passes: light, view
 * A pass named after a part stands for that part's passes, where they have to come
 * later than its place in the first line. `// crowd: 96` is how many grains there are, by as many;
 * `// fine: 0.25` is how fine the matter is, in texels a point, instead of 0.4.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'

const root = new URL('..', import.meta.url).pathname
const LIBRARY = [
  'PI', 'abs', 'atan', 'buffer', 'clamp', 'composer', 'cos', 'dot', 'dt', 'exp', 'floor', 'fract', 'fwidth', 'length', 'log', 'max', 'min', 'mix',
  'mod', 'normalize', 'picture', 'pow', 'px', 'range', 'shader', 'shapes', 'sign', 'sin', 'size', 'smoothstep', 'sqrt', 'step', 'table', 'time',
  'turn', 'values', 'vec2', 'vec3', 'vec4',
]

type Piece = { passes: string[]; code: string; parts: string[]; crowd: string; fine: string }

function read(path: string): Piece {
  const text = readFileSync(`${root}scenes/${path}.ts`, 'utf8')
  const list = (name: string) => new RegExp(`^// ${name}: (.*)$`, 'm').exec(text)?.[1]?.split(', ') ?? []
  return { parts: list('parts'), passes: list('passes'), crowd: list('crowd')[0] ?? '1', fine: list('fine')[0] ?? '0.4', code: text.replace(/^\/\/ (parts|passes|crowd|fine): .*\n/gm, '').trim() }
}

export function build(name: string): string {
  const scene = read(name)
  const parts = scene.parts.map(part => read(`parts/${part}`))
  const own = (part: string) => parts[scene.parts.indexOf(part)]?.passes
  const passes = [
    ...scene.parts.filter(part => !scene.passes.includes(part)).flatMap(part => own(part) ?? []),
    ...scene.passes.flatMap(pass => own(pass) ?? [pass]),
  ]
  // `// here: grains` puts a part's code there, after what it needs from the scene.
  const isLater = (part: string) => scene.code.includes(`// here: ${part}\n`)
  const code = scene.code.replace(/^\/\/ here: (\w+)$/gm, (_, part) => parts[scene.parts.indexOf(part)]!.code)
  const body = [...parts.filter((_, i) => !isLater(scene.parts[i]!)).map(piece => piece.code), code].join('\n\n').replaceAll('CROWD', scene.crowd).replaceAll('FINE', scene.fine)
  // Words in comments don't count as uses.
  const bare = body.replaceAll(/\/\*[\s\S]*?\*\/|\/\/.*/g, '')
  const used = [...LIBRARY, 'shader'].filter((word, i, all) => all.indexOf(word) === i && (word === 'shader' || new RegExp(`(?<![.\\w])${word}\\b(?!:)`).test(bare)))
  return `// Written by scripts/scenes.ts from scenes/${name}.ts. Change that, then run \`bun run scenes\`.
import { ${used.join(', ')} } from 'claude-code/shader'
import type { ${['Buffer', 'Pixel'].filter(word => new RegExp(`: ${word}\\b`).test(bare)).join(', ')} } from 'claude-code/shader'

${body}

export default shader({ fps: 30, passes: [${passes.join(', ')}] })
`
}

export const NAMES = readdirSync(`${root}scenes`).filter(file => file.endsWith('.ts')).map(file => file.slice(0, -3)).sort()

if (import.meta.main) {
  const isCheck = process.argv.includes('--check')
  const stale: string[] = []
  for (const name of NAMES) {
    const [folder, now] = [`${root}hooks/themes/${name}`, build(name)]
    const path = `${folder}/scene.ts`
    if (existsSync(path) && readFileSync(path, 'utf8') === now) continue
    stale.push(name)
    if (isCheck) continue
    mkdirSync(folder, { recursive: true })
    writeFileSync(path, now)
  }
  console.log(stale.length === 0 ? `${NAMES.length} scenes, all up to date` : `${isCheck ? 'Out of date' : 'Wrote'}: ${stale.join(', ')}`)
  if (isCheck && stale.length > 0) process.exit(1)
}
