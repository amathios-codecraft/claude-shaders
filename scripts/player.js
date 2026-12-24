/** Plays what glsl.ts made, in a page the preview opens out of sight. */
export function player(program, { window: win, composer, width, height }) {
  const canvas = new OffscreenCanvas(width, height)
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' })
  gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear'); gl.getExtension('EXT_float_blend')
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  const FULL = '#version 300 es\nout vec2 p_uv;\nvoid main() { vec2 p = vec2(gl_VertexID == 1 ? 3 : -1, gl_VertexID == 2 ? 3 : -1); p_uv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }'
  const shader = (type, source, name) => {
    const s = gl.createShader(type); gl.shaderSource(s, source); gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      const said = gl.getShaderInfoLog(s); const line = Number(/0:(\d+)/.exec(said)?.[1] ?? 1)
      throw new Error(`${name}: ${said}\n${source.split('\n').slice(Math.max(0, line - 2), line + 1).join('\n')}`)
    }
    return s
  }
  const link = (vertex, fragment, name, isKept = false) => {
    const p = gl.createProgram(); gl.attachShader(p, shader(gl.VERTEX_SHADER, vertex, name)); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fragment, name)); if (isKept) gl.transformFeedbackVaryings(p, ['gl_Position', 'gl_PointSize'], gl.INTERLEAVED_ATTRIBS); gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`${name}: ${gl.getProgramInfoLog(p)}`)
    const uniforms = {}
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const u = gl.getActiveUniform(p, i); uniforms[u.name] = gl.getUniformLocation(p, u.name) }
    return { p, uniforms }
  }
  const target = (w, h, o) => {
    const texture = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, texture)
    const levels = o.filter === 'mipmap' ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1
    gl.texStorage2D(gl.TEXTURE_2D, levels, o.float === 32 ? gl.RGBA32F : o.float === 16 ? gl.RGBA16F : gl.RGBA8, w, h)
    const [near, wrap] = [o.filter === 'nearest', o.wrap === 'repeat' ? gl.REPEAT : gl.CLAMP_TO_EDGE]
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, near ? gl.NEAREST : levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, near ? gl.NEAREST : gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap)
    const frame = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, frame)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT)
    return { texture, frame, w, h, levels }
  }
  const buffers = {}
  for (const p of program.passes) if (p.kind === 'buffer') {
    const o = p.options
    const [w, h] = o.size ?? (o.scale ? win.map(n => Math.max(1, Math.round(n * o.scale))) : [width, height])
    buffers[p.name] = { front: target(w, h, o), back: target(w, h, o), drawn: false, o }
  }
  const picture = target(width, height, {})
  const passes = program.passes.map(p => ({ ...p, made: link(p.vertex ?? FULL, p.fragment, p.name), ...(p.vertex && { places: link(p.vertex, p.fragment, p.name, true) }) }))
  /** How much of its budget each draw took at most: over 1 the app draws nothing of it. */
  const budget = {}
  const spots = gl.createBuffer()
  // The app adds up the box of every point and line, seen or not, with a pixel or more around it.
  const spend = (p, to, dt, values) => {
    const o = p.options
    const count = o.count * (o.instances ?? 1)
    use(p.places, to, dt, values, 0)
    gl.enable(gl.RASTERIZER_DISCARD)
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, spots); gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER, count * 20, gl.STREAM_READ)
    gl.beginTransformFeedback(gl.POINTS); gl.drawArraysInstanced(gl.POINTS, 0, o.count, o.instances ?? 1); gl.endTransformFeedback()
    gl.disable(gl.RASTERIZER_DISCARD)
    const at = new Float32Array(count * 5); gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER, 0, at); gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null)
    const corners = o.draw === 'points' ? 1 : o.draw === 'lines' ? 2 : 0
    if (corners === 0) throw new Error(`${p.name}: the preview can't count triangles`)
    let sum = 0
    for (let i = 0; i < count; i += corners) {
      const [a, b] = [i * 5, (i + corners - 1) * 5]
      if (at[a + 2] > at[a + 3] || at[b + 2] > at[b + 3]) continue
      const pad = corners === 1 ? at[a + 4] / 2 + 1 : 1.5
      const box = [to.w, to.h].map((size, k) => {
        const [x, y] = [at[a + k] / at[a + 3] / 2, at[b + k] / at[b + 3] / 2]
        return Math.max(Math.min(Math.max(x, y) + pad / size, 0.5) - Math.max(Math.min(x, y) - pad / size, -0.5), 0)
      })
      sum += corners === 1 ? box[0] * box[1] : Math.min(box[0] * box[1], 4 * (box[0] / to.h + box[1] / to.w))
    }
    const most = Math.min(8, (o.cover * 1.0625 * 1512 * 945) / (win[0] * win[1]))
    budget[p.name] = Math.max(budget[p.name] ?? 0, sum / most)
    return sum <= most
  }
  const names = Object.keys(buffers)
  let [time, frame] = [0, 0]

  const use = ({ p, uniforms }, to, dt, values, turn) => {
    gl.useProgram(p)
    const one = (name, x) => uniforms[name] !== undefined && gl.uniform1f(uniforms[name], x)
    one('u_time', time); one('u_dt', dt); one('u_frame', frame); one('u_turn', turn); one('u_px', win[0] / to.w)
    if (uniforms.u_size) gl.uniform2f(uniforms.u_size, ...win)
    if (uniforms.u_res) gl.uniform2f(uniforms.u_res, to.w, to.h)
    if (uniforms.u_composer) gl.uniform4f(uniforms.u_composer, ...composer)
    for (const k in values) one(`v_${k}`, values[k])
    names.forEach((n, i) => { if (uniforms[`b_${n}`] === undefined) return; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, buffers[n].front.texture); gl.uniform1i(uniforms[`b_${n}`], i) })
    gl.bindFramebuffer(gl.FRAMEBUFFER, to.frame); gl.viewport(0, 0, to.w, to.h)
  }
  const settle = t => { if (t.levels > 1) { gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, t.texture); gl.generateMipmap(gl.TEXTURE_2D) } }

  // The app lets every value slide to where it is sent.
  let values
  const step = (dt, sent, wantPicture) => {
    values ??= { ...sent }
    for (const k in sent) values[k] += (sent[k] - values[k]) * (1 - Math.exp(-dt / 0.3))
    for (const p of passes) {
      if (p.kind === 'buffer') {
        const b = buffers[p.name]
        if (b.o.once && b.drawn) continue
        for (let turn = 0; turn < (b.o.repeat ?? 1); turn++) {
          use(p.made, b.back, dt, values, turn); gl.disable(gl.BLEND); gl.drawArrays(gl.TRIANGLES, 0, 3)
          ;[b.front, b.back] = [b.back, b.front]
        }
        settle(b.front); b.drawn = true
      } else if (p.kind === 'picture') {
        if (!wantPicture) continue
        use(p.made, picture, dt, values, 0); gl.disable(gl.BLEND); gl.drawArrays(gl.TRIANGLES, 0, 3)
      } else {
        const o = p.options; const into = o.into ? buffers[o.into].front : picture
        if (into === picture && !wantPicture) continue
        // Counted a few times a second: reading the places back is slow.
        if (frame % 10 === 0) p.isOver = !spend(p, into, dt, values)
        use(p.made, into, dt, values, 0)
        if (o.clear) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT) }
        if (p.isOver) continue
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, o.blend === 'add' ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA)
        gl.drawArraysInstanced({ points: gl.POINTS, lines: gl.LINES, strip: gl.TRIANGLE_STRIP }[o.draw] ?? gl.TRIANGLES, 0, o.count, o.instances ?? 1)
        settle(into)
      }
    }
    time += dt; frame += 1
  }
  const small = {}
  return {
    card: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '?',
    step,
    budget,
    /** The picture now, top row first, red green blue, at `w` by `h`. */
    read(w = width, h = height) {
      let from = picture
      if (w !== width) {
        // By halves, so every pixel counts.
        for (let [a, b] = [width, height]; a > w; ) {
          ;[a, b] = a / 2 > w ? [a >> 1, b >> 1] : [w, h]
          const to = (small[`${a}x${b}`] ??= target(a, b, {}))
          gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from.frame); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to.frame)
          gl.blitFramebuffer(0, 0, from.w, from.h, 0, 0, a, b, gl.COLOR_BUFFER_BIT, gl.LINEAR)
          from = to
        }
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, from.frame)
      const raw = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, raw)
      const out = new Uint8Array(w * h * 3)
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let k = 0; k < 3; k++) out[(y * w + x) * 3 + k] = raw[((h - 1 - y) * w + x) * 4 + k]
      const wrong = gl.getError(); if (wrong) throw new Error(`WebGL error ${wrong}`)
      return out
    },
  }
}
