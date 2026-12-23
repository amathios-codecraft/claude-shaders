/**
 * The theme shader language on the CPU: enough of 'claude-code/shader' to run a
 * theme's own file and look at it without the app. Slow, and only for looking.
 */
import ts from 'typescript'

export class Vec {
  constructor(readonly v: number[]) {}
}
type Num = number | Vec
type Fn = (...lanes: number[]) => number

for (const [letters, width] of [['xyzw', 4], ['rgba', 4]] as const) {
  const all = [...letters].slice(0, width)
  const names = (n: number): string[] => (n === 0 ? [''] : names(n - 1).flatMap(s => all.map(l => s + l)))
  for (const n of [1, 2, 3, 4]) {
    for (const name of names(n)) {
      const at = [...name].map(l => letters.indexOf(l))
      Object.defineProperty(Vec.prototype, name, {
        get(this: Vec) {
          return n === 1 ? this.v[at[0]!] : new Vec(at.map(i => this.v[i]!))
        },
      })
    }
  }
}

const lane = (x: Num, i: number) => (x instanceof Vec ? x.v[i]! : x)
const finite = (x: number) => (Number.isFinite(x) ? x : 0)
/** A function of numbers, over lanes. The plain-number cases come first: they are most of the work. */
function lift(fn: Fn) {
  return (a: Num, b?: Num, c?: Num): Num => {
    if (typeof a === 'number' && !(b instanceof Vec) && !(c instanceof Vec)) return finite(fn(a, b!, c!))
    const n = [a, b, c].find((x): x is Vec => x instanceof Vec)!.v.length
    const out = new Array<number>(n)
    for (let i = 0; i < n; i++) out[i] = finite(fn(lane(a, i), b === undefined ? 0 : lane(b, i), c === undefined ? 0 : lane(c, i)))
    return new Vec(out)
  }
}
const flat = (xs: Num[]) => xs.flatMap(x => (x instanceof Vec ? x.v : [Number(x)]))
const wide = (n: number) => (...xs: Num[]) => {
  if (xs.length === n && xs.every(x => typeof x === 'number')) return new Vec(xs as number[])
  const all = flat(xs)
  if (all.length !== 1 && all.length !== n) throw new Error(`vec${n} was given ${all.length} lanes`)
  return new Vec(all.length === 1 ? Array(n).fill(all[0]) : all)
}

const OPS: Record<string, Fn> = {
  '+': (a, b) => a + b,
  '-': (a, b) => a - b,
  '*': (a, b) => a * b,
  '/': (a, b) => a / b,
  '%': (a, b) => a % b,
}
/** An operator over lanes. Written out by width, as it is most of the work. */
function operator(fn: (a: number, b: number) => number) {
  return (a: Num, b: Num): Num => {
    if (typeof a === 'number') {
      if (typeof b === 'number') return finite(fn(a, b))
      const q = b.v
      const out = new Array<number>(q.length)
      for (let i = 0; i < q.length; i++) out[i] = finite(fn(a, q[i]!))
      return new Vec(out)
    }
    const p = a.v
    const out = new Array<number>(p.length)
    if (typeof b === 'number') for (let i = 0; i < p.length; i++) out[i] = finite(fn(p[i]!, b))
    else for (let i = 0; i < p.length; i++) out[i] = finite(fn(p[i]!, b.v[i]!))
    return new Vec(out)
  }
}
const LIFTED = Object.fromEntries(Object.entries(OPS).map(([k, fn]) => [k, operator(fn as (a: number, b: number) => number)]))
const clamp = (x: number, a: number, b: number) => Math.min(Math.max(x, a), b)
const dot = (a: Num, b: Num) => {
  if (!(a instanceof Vec) || !(b instanceof Vec)) return (a as number) * (b as number)
  let sum = 0
  for (let i = 0; i < a.v.length; i++) sum += a.v[i]! * b.v[i]!
  return sum
}

const NAMES: Record<string, string> = { '+': '__add', '-': '__sub', '*': '__mul', '/': '__div', '%': '__rem' }

/** The operators of a shader file, spelled as calls, since JS has none for vectors. */
function compile(source: string): string {
  const { factory: f } = ts
  const call = (k: string, a: ts.Expression, b: ts.Expression) =>
    f.createCallExpression(f.createIdentifier(NAMES[k]!), undefined, [a, b])
  const rewrite: ts.TransformerFactory<ts.SourceFile> = context => root => {
    const visit = (node: ts.Node): ts.Node => {
      const n = ts.visitEachChild(node, visit, context)
      if (ts.isBinaryExpression(n)) {
        const k = ts.tokenToString(n.operatorToken.kind)!
        if (k in OPS) return call(k, n.left, n.right)
        if (k.length === 2 && k.endsWith('=') && k[0]! in OPS) return f.createAssignment(n.left, call(k[0]!, n.left, n.right))
      }
      if (ts.isPrefixUnaryExpression(n) && n.operator === ts.SyntaxKind.MinusToken) {
        return call('-', f.createNumericLiteral(0), n.operand)
      }
      return n
    }
    return ts.visitNode(root, visit) as ts.SourceFile
  }
  return ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
    transformers: { before: [rewrite] },
  }).outputText
}

type Pixel = { uv: Vec; point: Vec; cell: Vec; pixel: Vec; px: number }
type Options = { size?: number[]; once?: boolean; wrap?: string; filter?: string }

class Target {
  data: number[][]
  isDrawn = false
  constructor(readonly w: number, readonly hgt: number, readonly options: Options, readonly color: (p: Pixel) => Vec) {
    this.data = Array.from({ length: w * hgt }, () => [0, 0, 0, 0])
  }
  private texel(x: number, y: number) {
    const fit = (i: number, n: number) => (this.options.wrap === 'repeat' ? ((i % n) + n) % n : clamp(i, 0, n - 1))
    return this.data[fit(y, this.hgt) * this.w + fit(x, this.w)]!
  }
  at(c: Vec) {
    return new Vec([...this.texel(Math.floor(c.v[0]!), Math.floor(c.v[1]!))])
  }
  sample(uv: Vec) {
    const [x, y] = [uv.v[0]! * this.w - 0.5, uv.v[1]! * this.hgt - 0.5]
    const [i, j] = [Math.floor(x), Math.floor(y)]
    const [a, b, c, d] = [this.texel(i, j), this.texel(i + 1, j), this.texel(i, j + 1), this.texel(i + 1, j + 1)]
    const [s, t] = [x - i, y - j]
    return new Vec(a.map((_, k) => (a[k]! * (1 - s) + b[k]! * s) * (1 - t) + (c[k]! * (1 - s) + d[k]! * s) * t))
  }
}

export type Player = {
  /** Steps the buffers on by `dt` with these values. */
  step: (dt: number, values: Record<string, number>) => void
  /** Rows `from` up to `to` of the picture now, `w` by `h` pixels of red, green and blue, top row first. */
  paint: (w: number, h: number, from?: number, to?: number) => Uint8Array
}

/** Loads a theme's shader file, for a window of these points. */
export function play(source: string, window: readonly [number, number], composer: readonly number[]): Player {
  const current: Record<string, number> = {}
  const spec: { passes?: unknown[] } = {}
  let picture: ((p: Pixel) => Vec) | undefined
  const buffers: Target[] = []

  const one = Object.fromEntries(
    (['abs', 'sign', 'floor', 'trunc', 'sqrt', 'sin', 'cos', 'exp', 'log', 'tanh'] as const).map(k => [k, lift(Math[k])]),
  )
  /** What a shader file imports. The numbers that change are set on it before each frame. */
  const library: Record<string, unknown> = {
    ...one,
    time: 0,
    dt: 0,
    first: true,
    frame: 0,
    still: 0,
    PI: Math.PI,
    fract: lift(x => x - Math.floor(x)),
    min: lift((a, b) => Math.min(a, b)),
    max: lift((a, b) => Math.max(a, b)),
    pow: lift(Math.pow),
    mod: lift((a, b) => a - b * Math.floor(a / b)),
    step: lift((edge, x) => (x < edge ? 0 : 1)),
    atan: lift(Math.atan2),
    clamp: lift(clamp),
    smoothstep: lift((a, b, x) => {
      const t = clamp((x - a) / (b - a), 0, 1)
      return t * t * (3 - 2 * t)
    }),
    mix: lift((a, b, t) => a + (b - a) * t),
    dot,
    length: (a: Num) => Math.sqrt(dot(a, a)),
    vec2: wide(2),
    vec3: wide(3),
    vec4: wide(4),
    range: (a: number, b?: number) => Array.from({ length: b === undefined ? a : b - a }, (_, i) => i + (b === undefined ? 0 : a)),
    size: new Vec([...window]),
    res: new Vec([...window]),
    px: 1,
    composer: new Vec([...composer]),
    values: (ranges: Record<string, readonly [number, number]>) => {
      for (const [k, [low]] of Object.entries(ranges)) current[k] = low
      return current
    },
    buffer: (options: Options, color: (p: Pixel) => Vec) => {
      const [w, h] = options.size ?? [1, 1]
      const made = new Target(w!, h!, options, color)
      buffers.push(made)
      return made
    },
    picture: (color: (p: Pixel) => Vec) => (picture = color),
    shader: (given: object) => Object.assign(spec, given),
  }
  new Function('require', 'exports', ...Object.values(NAMES), compile(source))(
    () => library,
    {},
    ...Object.keys(NAMES).map(k => LIFTED[k]),
  )
  if (picture === undefined) throw new Error('The file draws no picture.')

  const pixel = (x: number, y: number, w: number, h: number): Pixel => ({
    uv: new Vec([(x + 0.5) / w, (y + 0.5) / h]),
    point: new Vec([((x + 0.5) / w) * window[0], ((y + 0.5) / h) * window[1]]),
    cell: new Vec([x, y]),
    pixel: new Vec([x + 0.5, y + 0.5]),
    px: window[0] / w,
  })

  return {
    step(dt, values) {
      Object.assign(current, values)
      library.dt = dt
      for (const b of buffers) {
        if (b.options.once && b.isDrawn) continue
        const next: number[][] = []
        for (let y = 0; y < b.hgt; y++) for (let x = 0; x < b.w; x++) next.push(b.color(pixel(x, y, b.w, b.hgt)).v)
        b.data = next
        b.isDrawn = true
      }
      library.first = false
      library.time = (library.time as number) + dt
      library.frame = (library.frame as number) + 1
    },
    paint(w, h, from = 0, to = h) {
      const out = new Uint8Array(w * (to - from) * 3)
      for (let row = from; row < to; row++) {
        for (let x = 0; x < w; x++) {
          const c = picture!(pixel(x, h - 1 - row, w, h)).v
          for (let k = 0; k < 3; k++) out[((row - from) * w + x) * 3 + k] = Math.round(clamp(c[k]!, 0, 1) * 255)
        }
      }
      return out
    },
  }
}
