/**
 * Turns a theme's shader file into WebGL2 shaders, so the preview can play it on
 * the graphics card. It knows the part of 'claude-code/shader' that the scenes
 * here use, and says which line it can't read. The app has a compiler of its own:
 * `claude plugin validate` says whether that one takes the file.
 */
import ts from 'typescript'

export type Pass =
  | { kind: 'buffer'; name: string; options: BufferOptions; fragment: string }
  | { kind: 'picture'; name: string; fragment: string }
  | { kind: 'shapes'; name: string; options: ShapeOptions; vertex: string; fragment: string }
export type BufferOptions = {
  scale?: number; size?: [number, number]; float?: number; filter?: string; wrap?: string; repeat?: number; once?: boolean
}
export type ShapeOptions = { count: number; instances?: number; into?: string; blend?: string; clear?: boolean; draw?: string }
export type Program = { passes: Pass[]; buffers: string[]; values: Record<string, [number, number]> }

type Type = 'bool' | 'float' | 'vec2' | 'vec3' | 'vec4' | 'pixel'
type Out = { code: string; type: Type }
type Env = Map<string, { code: string; type: Type }>
type Made = { name: string; type: Type; captured: string[]; params: Type[] }

const WIDTH: Record<Type, number> = { bool: 1, float: 1, vec2: 2, vec3: 3, vec4: 4, pixel: 0 }
const BY_WIDTH: Type[] = ['float', 'float', 'vec2', 'vec3', 'vec4']
const SAME = ['abs', 'sign', 'floor', 'trunc', 'fract', 'sqrt', 'sin', 'cos', 'exp', 'log', 'tanh', 'normalize', 'min', 'max', 'mod', 'pow', 'step', 'atan', 'mix', 'clamp', 'smoothstep', 'fwidth']
const GIVEN: Record<string, Out> = {
  time: { code: 'u_time', type: 'float' }, dt: { code: 'u_dt', type: 'float' }, frame: { code: 'u_frame', type: 'float' },
  first: { code: '(u_frame < 0.5)', type: 'bool' }, fresh: { code: '(u_frame < 0.5)', type: 'bool' }, turn: { code: 'u_turn', type: 'float' },
  still: { code: '0.0', type: 'float' }, size: { code: 'u_size', type: 'vec2' }, res: { code: 'u_res', type: 'vec2' },
  px: { code: 'u_px', type: 'float' }, composer: { code: 'u_composer', type: 'vec4' }, PI: { code: '3.14159265', type: 'float' },
}
const PIXEL: Record<string, Out> = {
  uv: { code: 'p_uv', type: 'vec2' }, point: { code: '(p_uv * u_size)', type: 'vec2' }, cell: { code: 'floor(gl_FragCoord.xy)', type: 'vec2' },
  pixel: { code: 'gl_FragCoord.xy', type: 'vec2' }, px: { code: 'u_px', type: 'float' },
  coord: { code: 'vec2(gl_PointCoord.x, 1.0 - gl_PointCoord.y)', type: 'vec2' }, a: { code: 'v_a', type: 'vec4' }, b: { code: 'v_b', type: 'vec4' },
}

const HEAD = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform float u_time, u_dt, u_frame, u_turn, u_px;
uniform vec2 u_size, u_res;
uniform vec4 u_composer;
vec4 read_at(sampler2D s, vec2 c) { return texelFetch(s, clamp(ivec2(floor(c)), ivec2(0), textureSize(s, 0) - 1), 0); }
`

export function compile(source: string): Program {
  const file = ts.createSourceFile('scene.ts', source, ts.ScriptTarget.ES2022, true)
  const fail = (node: ts.Node, why: string): never => {
    const { line } = file.getLineAndCharacterOfPosition(node.getStart())
    throw new Error(`line ${line + 1}: ${why}: ${node.getText().slice(0, 90)}`)
  }

  const buffers = new Map<string, { options: BufferOptions; color: ts.ArrowFunction | undefined }>()
  const drawn = new Map<string, { kind: 'picture' | 'shapes'; call: ts.CallExpression }>()
  const values: Program['values'] = {}
  let valuesName = ''
  let globals = ''
  const functions = new Map<string, Made>()
  const known: Env = new Map()
  const tables = new Map<string, { type: Type; length: number }>()
  let order: string[] = []
  let made = 0

  const number = (n: ts.Expression): number => {
    if (ts.isPrefixUnaryExpression(n)) return -number(n.operand as ts.Expression)
    if (ts.isNumericLiteral(n)) return Number(n.text)
    if (ts.isAsExpression(n) || ts.isParenthesizedExpression(n)) return number(n.expression)
    if (ts.isBinaryExpression(n)) {
      const [a, b] = [number(n.left), number(n.right)]
      const k = n.operatorToken.getText()
      return k === '+' ? a + b : k === '-' ? a - b : k === '*' ? a * b : a / b
    }
    if (ts.isIdentifier(n) && plain.has(n.text)) return plain.get(n.text)!
    return fail(n, 'not a plain number')
  }
  const plain = new Map<string, number>()
  const plainOptions = (node: ts.Expression | undefined): Record<string, unknown> => {
    const out: Record<string, unknown> = {}
    if (node === undefined || !ts.isObjectLiteralExpression(node)) return out
    for (const one of node.properties) {
      if (!ts.isPropertyAssignment(one)) return fail(one, 'an option')
      const [name, value] = [one.name.getText(), one.initializer]
      out[name] = ts.isStringLiteral(value) ? value.text
        : value.kind === ts.SyntaxKind.TrueKeyword ? true
        : value.kind === ts.SyntaxKind.FalseKeyword ? false
        : ts.isArrayLiteralExpression(value) ? value.elements.map(number)
        : ts.isIdentifier(value) && !plain.has(value.text) ? value.text
        : number(value)
    }
    return out
  }

  const widen = (x: Out, width: number): string => (WIDTH[x.type] === 1 && width > 1 ? `vec${width}(${x.code})` : x.code)

  function expression(n: ts.Expression, env: Env): Out {
    if (ts.isParenthesizedExpression(n)) {
      const x = expression(n.expression, env)
      return { code: `(${x.code})`, type: x.type }
    }
    if (ts.isAsExpression(n)) return expression(n.expression, env)
    if (ts.isNumericLiteral(n)) return { code: /[.e]/.test(n.text) ? n.text : `${n.text}.0`, type: 'float' }
    if (n.kind === ts.SyntaxKind.TrueKeyword || n.kind === ts.SyntaxKind.FalseKeyword) return { code: n.getText(), type: 'bool' }
    if (ts.isIdentifier(n)) return env.get(n.text) ?? known.get(n.text) ?? GIVEN[n.text] ?? fail(n, 'an unknown name')
    if (ts.isPrefixUnaryExpression(n)) {
      const x = expression(n.operand as ts.Expression, env)
      return n.operator === ts.SyntaxKind.ExclamationToken ? { code: `!${x.code}`, type: 'bool' } : { code: `(-${x.code})`, type: x.type }
    }
    if (ts.isConditionalExpression(n)) {
      const [when, a, b] = [expression(n.condition, env), expression(n.whenTrue, env), expression(n.whenFalse, env)]
      const width = Math.max(WIDTH[a.type], WIDTH[b.type])
      return { code: `(${when.code} ? ${widen(a, width)} : ${widen(b, width)})`, type: a.type === 'bool' ? 'bool' : BY_WIDTH[width]! }
    }
    if (ts.isBinaryExpression(n)) {
      const k = n.operatorToken.getText()
      const [a, b] = [expression(n.left, env), expression(n.right, env)]
      if (['+', '-', '*', '/'].includes(k)) return { code: `(${a.code} ${k} ${b.code})`, type: BY_WIDTH[Math.max(WIDTH[a.type], WIDTH[b.type])]! }
      if (['<', '>', '<=', '>=', '&&', '||'].includes(k)) return { code: `(${a.code} ${k} ${b.code})`, type: 'bool' }
      if (k === '===' || k === '!==') return { code: `(${a.code} ${k.slice(0, 2)} ${b.code})`, type: 'bool' }
      return fail(n, `the operator ${k}`)
    }
    if (ts.isPropertyAccessExpression(n)) {
      const [on, name] = [n.expression, n.name.text]
      if (ts.isIdentifier(on)) {
        if (on.text === valuesName) return { code: `v_${name}`, type: 'float' }
        if (buffers.has(on.text) && name === 'size') return { code: `vec2(textureSize(b_${on.text}, 0))`, type: 'vec2' }
        if (tables.has(on.text) && name === 'length') return { code: `${tables.get(on.text)!.length}.0`, type: 'float' }
        if (env.get(on.text)?.type === 'pixel') return PIXEL[name] ?? fail(n, 'not in a pixel')
      }
      const x = expression(on, env)
      if (!/^([xyzw]{1,4}|[rgba]{1,4})$/.test(name)) return fail(n, 'not a lane')
      return { code: `${x.code}.${name}`, type: BY_WIDTH[name.length]! }
    }
    if (ts.isCallExpression(n)) return call(n, env)
    return fail(n, 'not read yet')
  }

  function call(n: ts.CallExpression, env: Env): Out {
    const on = n.expression
    if (ts.isPropertyAccessExpression(on) && ts.isIdentifier(on.expression)) {
      const args = n.arguments.map(a => expression(a, env))
      if (buffers.has(on.expression.text)) {
        const name = `b_${on.expression.text}`
        if (on.name.text === 'at') return { code: `read_at(${name}, ${args[0]!.code})`, type: 'vec4' }
        if (args[0]!.type !== 'vec2') return fail(n, `sample takes a vec2, not a ${args[0]!.type}`)
        return { code: `textureLod(${name}, ${args[0]!.code}, ${args[1]?.code ?? '0.0'})`, type: 'vec4' }
      }
      const table = tables.get(on.expression.text)
      if (table !== undefined) return { code: `t_${on.expression.text}[int(clamp(${args[0]!.code}, 0.0, ${table.length - 1}.0))]`, type: table.type }
    }
    if (!ts.isIdentifier(on)) return fail(n, 'a call')
    const name = on.text
    const args = n.arguments.map(a => expression(a, env))
    const local = functions.get(env.get(`fn ${name}`)?.code ?? name)
    if (local !== undefined) {
      args.forEach((a, i) => {
        if (a.type !== local.params[i]) fail(n, `argument ${i + 1} is a ${a.type}, not a ${local.params[i]}`)
      })
      const held = local.captured.map(c => env.get(c)!.code)
      return { code: `${local.name}(${[...args.map(a => a.code), ...held].join(', ')})`, type: local.type }
    }
    const vec = /^vec([234])$/.exec(name)
    if (vec) {
      const lanes = args.reduce((sum, a) => sum + WIDTH[a.type], 0)
      if (lanes !== 1 && lanes !== Number(vec[1])) return fail(n, `${lanes} lanes`)
      return { code: `${name}(${args.map(a => a.code).join(', ')})`, type: name as Type }
    }
    if (name === 'length') return { code: `length(${args[0]!.code})`, type: 'float' }
    if (name === 'dot') return { code: `dot(${args.map(a => a.code).join(', ')})`, type: 'float' }
    if (SAME.includes(name)) {
      const width = Math.max(...args.map(a => WIDTH[a.type]))
      const all = args.map(a => widen(a, width))
      if (name === 'pow') all[0] = `max(${all[0]}, ${widen({ code: '0.0', type: 'float' }, width)})`
      return { code: `${name}(${all.join(', ')})`, type: BY_WIDTH[width]! }
    }
    return fail(n, 'an unknown function')
  }

  type Body = { code: string; type: Type | undefined }
  type Returns = (n: ts.Expression, env: Env) => Out

  function block(statements: readonly ts.Statement[], outer: Env, back: Returns): Body {
    const env: Env = new Map(outer)
    let code = ''
    let type: Type | undefined
    const take = (b: Body) => {
      code += b.code
      type ??= b.type
    }
    for (const s of statements) {
      if (ts.isVariableStatement(s)) {
        for (const d of s.declarationList.declarations) {
          const name = d.name.getText()
          if (d.initializer !== undefined && ts.isArrowFunction(d.initializer)) {
            const as = `${name}_${made++}`
            define(as, d.initializer, env)
            env.set(`fn ${name}`, { code: as, type: 'float' })
            continue
          }
          if (d.initializer === undefined) return fail(d, 'no first value')
          const x = expression(d.initializer, env)
          code += `${x.type} l_${name} = ${x.code};\n`
          env.set(name, { code: `l_${name}`, type: x.type })
        }
      } else if (ts.isReturnStatement(s)) {
        const x = back(s.expression!, env)
        code += x.code
        type ??= x.type
      } else if (ts.isIfStatement(s)) {
        const inner = (t: ts.Statement) => block(ts.isBlock(t) ? t.statements : [t], env, back)
        code += `if (${expression(s.expression, env).code}) {\n`
        take(inner(s.thenStatement))
        code += '}\n'
        if (s.elseStatement) {
          code += 'else {\n'
          take(inner(s.elseStatement))
          code += '}\n'
        }
      } else if (ts.isForOfStatement(s) && ts.isCallExpression(s.expression) && ts.isVariableDeclarationList(s.initializer)) {
        const name = s.initializer.declarations[0]!.name.getText()
        const [from, to] = s.expression.arguments.length === 2 ? s.expression.arguments.map(number) : [0, number(s.expression.arguments[0]!)]
        const inner: Env = new Map(env).set(name, { code: `l_${name}`, type: 'float' })
        code += `for (float l_${name} = ${from}.0; l_${name} < ${to! - 0.5}; l_${name}++) {\n`
        take(block(ts.isBlock(s.statement) ? s.statement.statements : [s.statement], inner, back))
        code += '}\n'
      } else if (ts.isExpressionStatement(s) && ts.isBinaryExpression(s.expression)) {
        const { left, operatorToken, right } = s.expression
        const [to, x] = [expression(left, env), expression(right, env)]
        code += `${to.code} ${operatorToken.getText()} ${widen(x, WIDTH[to.type])};\n`
      } else if (ts.isContinueStatement(s)) code += 'continue;\n'
      else if (ts.isBreakStatement(s)) code += 'break;\n'
      else return fail(s, 'a statement not read yet')
    }
    return { code, type }
  }

  const plainReturn: Returns = (n, env) => {
    const x = expression(n, env)
    return { code: `return ${x.code};\n`, type: x.type }
  }
  const body = (fn: ts.ArrowFunction, env: Env, back: Returns): Body => {
    if (ts.isBlock(fn.body)) return block(fn.body.statements, env, back)
    let given: ts.Expression = fn.body
    while (ts.isParenthesizedExpression(given)) given = given.expression
    return back(given, env)
  }

  function define(name: string, fn: ts.ArrowFunction, outer: Env) {
    const env: Env = new Map(outer)
    const params = fn.parameters.map(p => {
      const said = p.type?.getText() ?? fail(p, 'a parameter with no type')
      const type = (said === 'number' ? 'float' : said) as Type
      env.set(p.name.getText(), { code: `a_${p.name.getText()}`, type })
      return { name: p.name.getText(), type }
    })
    // What it reads of the function around it comes along as more parameters.
    const captured = new Set<string>()
    const look = (n: ts.Node): void => {
      if (ts.isPropertyAccessExpression(n)) return look(n.expression)
      if (ts.isIdentifier(n) && outer.has(n.text) && !params.some(p => p.name === n.text)) captured.add(n.text)
      ts.forEachChild(n, look)
    }
    look(fn.body)
    for (const c of captured) env.set(c, { code: `c_${c}`, type: outer.get(c)!.type })
    const b = body(fn, env, plainReturn)
    const type = b.type ?? 'float'
    const all = [...params.map(p => `${p.type} a_${p.name}`), ...[...captured].map(c => `${outer.get(c)!.type} c_${c}`)]
    globals += `${type} f_${name}(${all.join(', ')}) {\n${b.code}}\n`
    functions.set(name, { name: `f_${name}`, type, captured: [...captured], params: params.map(p => p.type) })
  }

  // Buffers first: they may read one another whatever their order.
  const declared: [string, ts.Expression][] = []
  for (const s of file.statements) {
    if (ts.isExportAssignment(s)) {
      const given = (s.expression as ts.CallExpression).arguments[0] as ts.ObjectLiteralExpression
      const passes = given.properties.find(p => p.name?.getText() === 'passes') as ts.PropertyAssignment
      order = (passes.initializer as ts.ArrayLiteralExpression).elements.map(e => e.getText())
    }
    if (!ts.isVariableStatement(s)) continue
    for (const d of s.declarationList.declarations) declared.push([d.name.getText(), d.initializer!])
  }
  const pending: [string, ts.Expression][] = []
  for (const [name, value] of declared) {
    if (ts.isNumericLiteral(value)) plain.set(name, Number(value.text))
    const fn = ts.isCallExpression(value) ? value.expression.getText() : ''
    const call = value as ts.CallExpression
    if (fn === 'values') {
      valuesName = name
      for (const p of (call.arguments[0] as ts.ObjectLiteralExpression).properties as unknown as ts.PropertyAssignment[]) {
        values[p.name.getText()] = (p.initializer as ts.ArrayLiteralExpression).elements.map(number) as [number, number]
      }
    } else if (fn === 'buffer') {
      buffers.set(name, { options: plainOptions(call.arguments[0]) as BufferOptions, color: call.arguments[1] as ts.ArrowFunction | undefined })
    } else if (fn === 'picture' || fn === 'shapes') drawn.set(name, { kind: fn, call })
    else pending.push([name, value])
  }
  for (const [name, value] of pending) {
    if (ts.isArrowFunction(value)) define(name, value, new Map())
    else if (ts.isCallExpression(value) && value.expression.getText() === 'table') {
      const rows = (value.arguments[0] as ts.ArrayLiteralExpression).elements.map(r => (ts.isArrayLiteralExpression(r) ? r.elements.map(number) : [number(r)]))
      const type = BY_WIDTH[rows[0]!.length]!
      const float = (x: number) => (Number.isInteger(x) ? `${x}.0` : String(x))
      globals += `const ${type} t_${name}[${rows.length}] = ${type}[${rows.length}](${rows.map(r => `${type}(${r.map(float).join(', ')})`).join(', ')});\n`
      tables.set(name, { type, length: rows.length })
    } else {
      const x = expression(value, new Map())
      globals += `const ${x.type} g_${name} = ${x.code};\n`
      known.set(name, { code: `g_${name}`, type: x.type })
    }
  }

  const pixelEnv = (fn: ts.ArrowFunction): Env => new Map(fn.parameters.map(p => [p.name.getText(), { code: '', type: 'pixel' as const }]))
  const uniforms = Object.keys(values).map(k => `uniform float v_${k};\n`).join('') + [...buffers.keys()].map(k => `uniform sampler2D b_${k};\n`).join('')
  const fragment = (fn: ts.ArrowFunction, extra = '') => {
    const inside = body(fn, pixelEnv(fn), plainReturn)
    return `${HEAD}${uniforms}in vec2 p_uv;\n${extra}out vec4 o_color;\n${globals}vec4 paint() {\n${inside.code}}\nvoid main() { o_color = paint(); }`
  }

  const passes = order.map((name): Pass => {
    const buffer = buffers.get(name)
    if (buffer !== undefined) {
      const empty = `${HEAD}out vec4 o_color;\nvoid main() { o_color = vec4(0.0); }`
      return { kind: 'buffer', name, options: buffer.options, fragment: buffer.color ? fragment(buffer.color) : empty }
    }
    const { kind, call } = drawn.get(name) ?? fail(file, `the pass ${name}`)
    if (kind === 'picture') return { kind, name, fragment: fragment(call.arguments[0] as ts.ArrowFunction) }
    const [place, paint] = [call.arguments[1] as ts.ArrowFunction, call.arguments[2] as ts.ArrowFunction]
    const env: Env = new Map(place.parameters.map((p, i) => [p.name.getText(), { code: i === 0 ? 'float(gl_VertexID)' : 'float(gl_InstanceID)', type: 'float' as const }]))
    const put: Returns = (n, inner) => {
      if (!ts.isObjectLiteralExpression(n)) return fail(n, 'a place is a written record')
      let code = ''
      for (const p of n.properties) {
        const key = p.name!.getText()
        const x = expression(ts.isShorthandPropertyAssignment(p) ? p.name : (p as ts.PropertyAssignment).initializer, inner)
        if (key === 'at') code += `gl_Position = ${x.type === 'vec4' ? x.code : `vec4(${x.code}, 0.0, 1.0)`};\n`
        else if (key === 'size') code += `gl_PointSize = clamp(${x.code}, 1.0, 64.0);\n`
        else if (key === 'hide') code += `if (${x.code}) gl_Position = vec4(9.0, 9.0, 9.0, 1.0);\n`
        else code += `v_${key} = ${WIDTH[x.type] === 4 ? x.code : `vec4(${x.code}${', 0.0'.repeat(4 - WIDTH[x.type])})`};\n`
      }
      return { code: `${code}return;\n`, type: 'float' }
    }
    const inside = body(place, env, put)
    const vertex = `${HEAD}${uniforms}out vec4 v_a;\nout vec4 v_b;\nout vec2 p_uv;\n${globals.replaceAll('gl_FragCoord', 'vec4(0)')}void main() {\nv_a = v_b = vec4(0.0); gl_PointSize = 1.0; p_uv = vec2(0.0);\n${inside.code}}`
    const spot = fragment(paint, 'in vec4 v_a;\nin vec4 v_b;\n').replaceAll(/\bp_uv\b(?!;)/g, '(gl_FragCoord.xy / u_res)')
    return { kind, name, options: plainOptions(call.arguments[0]) as ShapeOptions, vertex, fragment: spot }
  })
  return { passes, buffers: [...buffers.keys()], values }
}
