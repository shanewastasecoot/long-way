// gl.js — small helpers over WebGL2.
(function (g) {
  'use strict';
  const G = g.G = {}; let gl;
  G.start = function (canvas) {
    gl = G.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!g.SHOTS });
    if (!gl) return null; if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return null; gl.getExtension('OES_texture_float_linear'); G.aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    G.quad = gl.createVertexArray(); return gl;
  };
  const shader = (type, src, name) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  // Programs are compiled together and checked together, so the driver can work on them side by side.
  G.program = function (name, vs, fs) {
    const p = gl.createProgram(), head = '#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow; precision highp sampler3D;\n';
    const a = shader(gl.VERTEX_SHADER, head + vs), b = shader(gl.FRAGMENT_SHADER, head + fs); gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p); return { p, a, b, name, u: null, src: [vs, fs] };
  };
  G.ready = function (P) {
    if (P.u) return P; if (!gl.getProgramParameter(P.p, gl.LINK_STATUS)) { const e = (gl.getShaderInfoLog(P.a) || '') + (gl.getShaderInfoLog(P.b) || '') + (gl.getProgramInfoLog(P.p) || ''), line = +(/0:(\d+)/.exec(e) || [])[1]; throw new Error(P.name + ': ' + e + '\n' + (line ? (('\n\n' + P.src[gl.getShaderInfoLog(P.a) ? 0 : 1]).split('\n').slice(line - 2, line + 1).join('\n')) : '')); }
    P.u = {}; const n = gl.getProgramParameter(P.p, gl.ACTIVE_UNIFORMS); let unit = 0; gl.useProgram(P.p);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(P.p, i), k = a.name.replace('[0]', ''), o = { loc: gl.getUniformLocation(P.p, a.name), type: a.type, size: a.size }; if (a.type === gl.SAMPLER_2D || a.type === gl.SAMPLER_2D_SHADOW || a.type === gl.SAMPLER_3D) { o.unit = unit++; gl.uniform1i(o.loc, o.unit); } P.u[k] = o; } return P;
  };
  G.use = function (P, ...vals) { G.ready(P); gl.useProgram(P.p); G.now = P; for (const v of vals) if (v) G.set(v); };
  G.set = function (vals) {
    const U = G.now.u; for (const k in vals) { const o = U[k], v = vals[k]; if (!o || v === undefined || v === null) continue;
      switch (o.type) { case gl.FLOAT: v.length ? gl.uniform1fv(o.loc, v) : gl.uniform1f(o.loc, v); break; case gl.FLOAT_VEC2: gl.uniform2fv(o.loc, v); break; case gl.FLOAT_VEC3: gl.uniform3fv(o.loc, v); break; case gl.FLOAT_VEC4: gl.uniform4fv(o.loc, v); break; case gl.INT: case gl.BOOL: gl.uniform1i(o.loc, v); break; case gl.FLOAT_MAT4: gl.uniformMatrix4fv(o.loc, false, v); break; case gl.FLOAT_MAT3: gl.uniformMatrix3fv(o.loc, false, v); break; case gl.SAMPLER_2D: case gl.SAMPLER_2D_SHADOW: gl.activeTexture(gl.TEXTURE0 + o.unit); gl.bindTexture(gl.TEXTURE_2D, v.t || v); break; case gl.SAMPLER_3D: gl.activeTexture(gl.TEXTURE0 + o.unit); gl.bindTexture(gl.TEXTURE_3D, v.t || v); break; } } };
  // tex(w, h, 'rgba16f', { data, filter: 'near'|'line'|'mip', wrap: true })
  G.tex = function (w, h, fmt, o) {
    o = o || {}; const F = { rgba8: [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], srgb8: [gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE], rgba16f: [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT], rgba32f: [gl.RGBA32F, gl.RGBA, gl.FLOAT], r32f: [gl.R32F, gl.RED, gl.FLOAT], r16f: [gl.R16F, gl.RED, gl.HALF_FLOAT], r8: [gl.R8, gl.RED, gl.UNSIGNED_BYTE], r11: [gl.R11F_G11F_B10F, gl.RGB, gl.HALF_FLOAT], depth: [gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT], shadow: [gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT] }[fmt];
    const t = gl.createTexture(), f = o.filter || (fmt === 'depth' ? 'near' : 'line'), W = o.wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    if (o.image) { gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, !!o.flip); gl.texImage2D(gl.TEXTURE_2D, 0, F[0], F[1], F[2], o.image); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); } else { const L = f === 'mip' ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1; if (o.data) gl.texImage2D(gl.TEXTURE_2D, 0, F[0], w, h, 0, F[1], F[2], o.data); else gl.texStorage2D(gl.TEXTURE_2D, L, F[0], w, h); }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, W); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, W); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f === 'near' ? gl.NEAREST : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f === 'near' ? gl.NEAREST : f === 'mip' ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    if (fmt === 'shadow') { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); }
    if (o.aniso && G.aniso) gl.texParameterf(gl.TEXTURE_2D, G.aniso.TEXTURE_MAX_ANISOTROPY_EXT, o.aniso); if (f === 'mip' && (o.data || o.image)) gl.generateMipmap(gl.TEXTURE_2D);
    return { t, w: w || o.image.width, h: h || o.image.height };
  };
  G.target = function (colors, depth) {
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); colors.forEach((c, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, c.t, 0)); if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth.t, 0);
    gl.drawBuffers(colors.length ? colors.map((_, i) => gl.COLOR_ATTACHMENT0 + i) : [gl.NONE]); const st = gl.checkFramebufferStatus(gl.FRAMEBUFFER); if (st !== gl.FRAMEBUFFER_COMPLETE) throw new Error('framebuffer ' + st); const a = colors[0] || depth; return { f, w: a.w, h: a.h, c: colors, d: depth };
  };
  G.free = (T) => { if (!T) return; gl.deleteFramebuffer(T.f); (T.c || []).forEach((c) => gl.deleteTexture(c.t)); if (T.d) gl.deleteTexture(T.d.t); };
  G.to = function (T) { if (T) { gl.bindFramebuffer(gl.FRAMEBUFFER, T.f); gl.viewport(0, 0, T.w, T.h); } else { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, gl.canvas.width, gl.canvas.height); } };
  G.full = function () { gl.bindVertexArray(G.quad); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  G.FULL = 'out vec2 uv; void main(){ uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(uv * 2. - 1., 0., 1.); }';
  G.buf = (data, kind, use) => { const b = gl.createBuffer(); gl.bindBuffer(kind || gl.ARRAY_BUFFER, b); gl.bufferData(kind || gl.ARRAY_BUFFER, data, use || gl.STATIC_DRAW); return b; };
  // mesh([[buffer, stride in floats, [[slot, size, offset], ...], per instance?], ...], index array)
  G.mesh = function (parts, index) {
    const v = gl.createVertexArray(); gl.bindVertexArray(v); const own = [];
    for (const [data, stride, at, inst] of parts) { const b = data instanceof WebGLBuffer ? data : G.buf(data); if (!(data instanceof WebGLBuffer)) own.push(b); gl.bindBuffer(gl.ARRAY_BUFFER, b); for (const [slot, size, off] of at) { gl.enableVertexAttribArray(slot); gl.vertexAttribPointer(slot, size, gl.FLOAT, false, stride * 4, off * 4); if (inst) gl.vertexAttribDivisor(slot, 1); } }
    let n = 0, type = 0; if (index) { const b = index instanceof WebGLBuffer ? index : G.buf(index, gl.ELEMENT_ARRAY_BUFFER); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); if (!(index instanceof WebGLBuffer)) own.push(b); n = index.length; type = index instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT; } gl.bindVertexArray(null); return { v, n, type, own };
  };
  G.drop = (m) => { gl.deleteVertexArray(m.v); m.own.forEach((b) => gl.deleteBuffer(b)); };
  G.draw = function (m, count, first) { gl.bindVertexArray(m.v); if (count === undefined) gl.drawElements(gl.TRIANGLES, m.n, m.type, 0); else gl.drawElementsInstanced(gl.TRIANGLES, m.n, m.type, 0, count); };
  // ---------- matrices (column major) ----------
  G.mul = (a, b, o) => { o = o || new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
  G.basis = (r, u, l) => new Float32Array([r[0], u[0], -l[0], 0, r[1], u[1], -l[1], 0, r[2], u[2], -l[2], 0, 0, 0, 0, 1]);     // camera at the origin
  G.lens = (tx, ty, n, f, jx, jy) => new Float32Array([1 / tx, 0, 0, 0, 0, 1 / ty, 0, 0, jx || 0, jy || 0, -(f + n) / (f - n), -1, 0, 0, -2 * f * n / (f - n), 0]);
  G.cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; G.norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); }; G.dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
})(typeof globalThis !== 'undefined' ? globalThis : window);
