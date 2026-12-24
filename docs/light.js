// light.js — sun, moon, sky and how much of it the eye lets in; and the shading everything outdoors shares.
(function (g) {
  'use strict';
  const L = g.Light = {}, { clamp, smooth, mix } = World;

  // ---------- the air: Rayleigh, haze and ozone, in kilometres ----------
  const RAY = [5.802e-3, 13.558e-3, 33.1e-3], MIE = 5.2e-3, OZ = [0.65e-3, 1.881e-3, 0.085e-3], RE = 6360, RT = 6460;
  L.through = function (y, from) {      // how much sunlight survives the trip down, for a sun at height sin(y)
    const r0 = RE + (from || 0.3), b = r0 * y; if (b < 0 && r0 * r0 - b * b < RE * RE) return [0, 0, 0]; const t = -b + Math.sqrt(b * b - r0 * r0 + RT * RT), n = 40, od = [0, 0, 0]; let p = 0;
    for (let i = 0; i < n; i++) { const u = ((i + 1) / n) ** 2 * t, m = (u + p) / 2, h = Math.sqrt(r0 * r0 + m * m + 2 * r0 * m * y) - RE, d = u - p; for (let c = 0; c < 3; c++) od[c] += d * (RAY[c] * Math.exp(-h / 8) + MIE * Math.exp(-h / 1.2) + OZ[c] * Math.max(0, 1 - Math.abs(h - 25) / 15)); p = u; }
    return od.map((v) => Math.exp(-v));
  };
  const TW = [[-18, 0.0008], [-12, 0.009], [-9, 0.13], [-6, 3.6], [-4, 32], [-2, 200], [0, 720], [3, 2600], [6, 5200], [12, 11000], [20, 21000]];   // lux on open ground at each sun height
  // The simulated sky and the light meter don't quite agree, least of all at dusk, so measure the
  // sky once at every sun height and remember how far out it was.
  const fix = new Float64Array(64).fill(1); const lux = L.lux = (el) => { let k = 0; while (k < TW.length - 2 && el > TW[k + 1][0]) k++; return Math.exp(mix(Math.log(TW[k][1]), Math.log(TW[k + 1][1]), clamp((el - TW[k][0]) / (TW[k + 1][0] - TW[k][0]), 0, 1))); };
  L.measure = function (render) { for (let i = 0; i < 48; i++) { const el = i - 19, a = el / 57.2958, want = lux(Math.max(-18, el)), ev = 3 / (want / 128000), px = render([Math.cos(a), Math.sin(a), 0], ev); let E = 0; for (let j = 64; j < 128; j++) { const v = (j + 0.5) / 64 - 1, e0 = ((j) / 64 - 1) ** 2 * Math.PI / 2, e1 = ((j + 1) / 64 - 1) ** 2 * Math.PI / 2, e = v * v * Math.PI / 2, w = Math.sin(e) * Math.cos(e) * (e1 - e0) * 2 * Math.PI / 256; for (let k = 0; k < 256; k++) { const q = (j * 256 + k) * 4; E += w * (0.2126 * px[q] + 0.7152 * px[q + 1] + 0.0722 * px[q + 2]); } } const beam = L.through(Math.max(0, Math.sin(a))), direct = el > 0 ? (0.2126 * beam[0] + 0.7152 * beam[1] + 0.0722 * beam[2]) * Math.sin(a) * clamp(0.07 + 0.095 * el, 0, 1) : 0, got = E / ev; fix[i] = clamp(Math.max(want / 128000 - direct, want / 128000 * 0.25) / Math.max(got, 1e-14), 0.002, 40); } };
  const fixed = (y) => { const x = clamp(Math.asin(clamp(y, -1, 1)) * 57.2958 + 19, 0, 46.99), i = x | 0; return Math.exp(mix(Math.log(fix[i]), Math.log(fix[i + 1]), x - i)); };
  // Everything about the light at one moment.
  L.now = function (ms, wx, high) {
    const s = World.sun(ms), m = World.moon(ms), el = Math.asin(s[1]) * 57.2958, o = { sun: s, moon: m, el };
    const ml = 0.32 * Math.pow(m.lit, 1.6) * Math.max(0, m[1]);
    const dim = 1 - 0.66 * wx.cloud; o.lux = (lux(el) + ml) * dim + 0.0035; o.skyE = [fixed(s[1]) * smooth(-19, -14, el), 2.5e-6 * Math.pow(m.lit, 1.6) * fixed(m[1]) * 1.4];
    const E = o.lux / 128000, goal = 0.5 * Math.pow(o.lux / 9000, 0.15); o.ev = Math.min(goal, 0.62) * Math.PI / (E * 0.88) * (1 - 0.5 * smooth(-3, -8, el) * smooth(-18, -14, el) * (1 - wx.cloud)); o.dark = clamp(1 - goal / 0.45, 0, 1);
    const day = el > -2.2, d = day ? s : m, T = L.through(Math.max(d[1], day ? -0.02 : 0)), veil = 1 - 0.985 * smooth(0.12, 0.85, wx.cloud), pow = (day ? smooth(-1.2, 0.6, el) * clamp(0.07 + 0.095 * Math.max(0, el), 0, 1) : 2.5e-6 * Math.pow(m.lit, 1.6) * smooth(-0.01, 0.06, m[1]) * smooth(-3, -7, el)) * veil;
    o.dir = d.slice(0, 3); o.day = day; o.beam = T.map((t, i) => t * pow * o.ev / Math.PI * (day ? 1 : [0.86, 0.95, 1.12][i])); { const hi = L.through(Math.max(d[1] + 0.012, 0), 2.2); o.over = hi.map((t, i) => t * pow / veil * o.ev / Math.PI * (day ? 1 : [0.86, 0.95, 1.12][i])); }      // over: the same light up where the clouds are, before they get in its way o.moonE = 2.5e-6 * Math.pow(m.lit, 1.6); o.wx = wx;
    // Eyes get used to the colour of the light, but only part of the way.
    { const b = o.beam, h = Math.max(0.12, o.dir[1]), du = smooth(3, -4, el) * (1 - o.dark), sk = [0.66, 0.96, 1.5].map((v, i) => mix(v, [0.36, 0.86, 1.95][i], du * (1 - 0.5 * wx.cloud)) * goal * 0.4).map((v, i) => mix(v, [0.98, 1.05, 1.0][i] * goal * 0.4, 0.85 * smooth(0.3, 0.85, wx.cloud) * (1 - du * 0.6))), c = b.map((v, i) => v * h * 1.4 + sk[i]), m = (c[0] + c[1] + c[2]) / 3; o.wb = c.map((v, i) => Math.pow(m / v, 0.5) * mix(1, [0.8, 0.97, 1.2][i], o.dark * 0.85)); } o.lamp = mix(0.1, 1, smooth(3000, 25, o.lux)); return o;
  };

  // ---------- shared by every outdoor shader ----------
  L.GLSL = `
#define PI 3.14159265
#ifndef PIX
#define PIX gl_FragCoord.xy
#endif
uniform vec3 uL, uLc, uCamW; uniform sampler2D uSky, uEnv, uNoise, uHgt, uMask, uFar; uniform sampler2DShadow uSh0, uSh1; uniform mat4 uShM0, uShM1;
uniform vec4 uMist; uniform float uT, uFrame, uLamp, uHalf; uniform vec3 uTF, uTR; uniform vec4 uTrain; uniform vec4 uLP[14]; uniform vec4 uLC[14]; uniform int uLN;
vec2 skyUV(vec3 d){ float e = asin(clamp(d.y, -1., 1.)); return vec2(atan(d.z, d.x) / (2. * PI) + .5, .5 + .5 * sign(e) * sqrt(abs(e) / (.5 * PI))); }
vec3 sky(vec3 d, float l){ return textureLod(uSky, skyUV(d), l).rgb; }
vec3 ambient(vec3 n){ vec3 c = textureLod(uEnv, skyUV(n), 2.).rgb; return mix(c, vec3(dot(c, vec3(.27, .60, .13))) * vec3(.94, 1., 1.10), .34); }   // snow, trees and hills all pass their own light around, which takes the edge off the blue
uniform vec4 uQ;              // 1 / size of the near and far shadow pictures, looks per shadow, steps for the lake
uniform vec4 uCS;             // cloud cover, how far the clouds have drifted (km, km), and 1 if they throw shadows
// Pictures are read with the blur level given outright wherever that can happen inside a branch. Left to work it out
// for itself, a graphics card has to run every branch for every pixel, wanted or not.
float cover(vec2 km, float l){ return textureLod(uNoise, km / 56., l).b * .5 + textureLod(uNoise, km * 3. / 56. + .37, l * 1.4).b * .5; }
float cloudy(vec2 km, float c, float l){ float th = mix(.84, .08, pow(c, 1.1)); return smoothstep(.10, 1., smoothstep(th, th + .24, cover(km, l))); }
float dither(vec2 p){ return fract(52.9829189 * fract(dot(p + 5.588238 * mod(uFrame, 64.), vec2(.06711056, .00583715)))); }
#ifdef TAPS                   // in a vertex shader: a fixed number of looks, and never textureLod on a shadow picture, which crashes NVIDIA's driver
#define TN TAPS
#define TF float(TAPS)
#define LOOK(m, p) texture(m, p)
#else
#define TN int(uQ.z)
#define TF uQ.z
#define LOOK(m, p) textureLod(m, p, 0.)
#endif
float shadowIn(sampler2DShadow m, vec3 q, float r, float bias){ float a = dither(PIX) * 6.2832, s = 0.; for (int i = 0; i < TN; i++) { float k = (float(i) + .5) / TF, t = a + float(i) * 2.4; s += LOOK(m, vec3(q.xy + vec2(cos(t), sin(t)) * sqrt(k) * r, q.z - bias)); } return s / TF; }
float sunAt(vec3 p){          // 0 in shadow, 1 in sun or moonlight
  vec2 w = (p.xz + uCamW.xz) / (2. * uHalf) + .5; float far = textureLod(uFar, w, 0.).r; float d = length(p); if (uCS.w > .5) far *= 1. - .82 * cloudy((p.xz + uCamW.xz) / 1000. + uCS.yz + uL.xz / max(uL.y, .1) * 1.6, uCS.x, clamp(log2(d / 3000.), 0., 4.));
  if (far < .004) return 0.;
  vec3 q = (uShM0 * vec4(p, 1.)).xyz; vec3 e = abs(q - .5); float m = max(e.x, e.y);
  if (m < .49 && e.z < .5) { float a = shadowIn(uSh0, q, max(2.2 / 2048., 1.3 * uQ.x), .00045 * max(1., uQ.x * 1400.)); return far * a; }
  q = (uShM1 * vec4(p, 1.)).xyz; e = abs(q - .5); m = max(e.x, e.y); if (m < .5 && e.z < .5) { float a = shadowIn(uSh1, q, max(1.5 / 1024., uQ.y), .0012 * max(1., uQ.y * 800.)); return far * mix(a, 1., smoothstep(.42, .5, m)); }
  return far; }
vec3 air(vec3 c, vec3 p){     // distance: blue is scattered out first, and the sky's own colour comes in instead
  float d = length(p); vec3 v = p / max(d, 1e-3); float hz = uMist.y; float k = v.y * hz; float od = uMist.x * exp(-(uCamW.y - uMist.z) * hz) * (abs(k) < 1e-5 ? d : (1. - exp(-clamp(k * d, -30., 30.))) / k);
  vec3 ext = exp(-(vec3(5.8, 13.6, 33.1) * 1.05e-6 + uMist.w) * d - od); vec3 s = sky(normalize(vec3(v.x, max(v.y, 0.) * .6 + .035, v.z)), 2.); return c * ext + s * (1. - ext); }
// Lamplight from our own windows, falling on the snow beside the line.
vec3 train(vec3 p, vec3 n){ vec3 q = vec3(dot(p, uTF) + uTrain.x, p.y + uTrain.y, dot(p, uTR) + uTrain.z); if (q.z < 1.55 || q.z > 46.) return vec3(0.); vec3 s = vec3(q.x, 3.15, -.1); float t = (1.5 - s.z) / (q.z - s.z), yw = mix(s.y, q.y, t), soft = .1 + q.z * .012;
  float a = smoothstep(1.98 - soft, 1.98 + soft, yw) * (1. - smoothstep(3.02 - soft, 3.02 + soft, yw)); float w = abs(fract(q.x / 2.05) - .5) * 2.05, b = 1. - smoothstep(.66 - soft * 1.3, .66 + soft * 1.3, w); b = mix(b, .62, clamp((q.z - 5.) / 22., 0., 1.));
  vec3 l = s - q; float r2 = dot(l, l); vec3 ld = normalize(uTF * 0. + vec3(0., 1., 0.) * l.y + uTR * l.z); return vec3(1., .56, .22) * uTrain.w * a * b * max(dot(n, ld) * .8 + .2, 0.) * 15. / (r2 + 6.); }
vec3 lamps(vec3 p, vec3 n){ vec3 s = train(p, n); for (int i = 0; i < uLN; i++) { vec3 l = uLP[i].xyz - p; float r2 = dot(l, l), r = sqrt(r2); if (r > uLP[i].w) continue; float f = 1. - r / uLP[i].w; s += uLC[i].rgb * f * f / (r2 * .35 + 1.2) * max(dot(n, l / r) * .75 + .25, 0.); } return s * uLamp; }
vec3 litBy(float s, vec3 alb, vec3 p, vec3 n, float ao, float wrap){ return alb * (ambient(n) * ao + uLc * max(dot(n, uL) + wrap, 0.) / (1. + wrap) * s + lamps(p, n)); }      // when the shadow is known already
vec3 lit(vec3 alb, vec3 p, vec3 n, float ao, float wrap){ float nl = (dot(n, uL) + wrap) / (1. + wrap); vec3 c = ambient(n) * ao; if (nl > 0.) c += uLc * nl * sunAt(p + n * .12); return alb * (c + lamps(p, n)); }
`;
  // The sky as seen from the train: scattering worked out along each ray, for the sun and the moon together.
  L.SKY = `in vec2 uv; out vec4 o; uniform vec3 uSun, uMoon; uniform vec2 uE; uniform float uEV, uCloud, uFloor;
#define PI 3.14159265
const vec3 R = vec3(5.802e-3, 13.558e-3, 33.1e-3), Z = vec3(.65e-3, 1.881e-3, .085e-3); const float RE = 6360., RT = 6460.;
vec3 dens(float h){ return vec3(exp(-h / 8.), exp(-h / 1.2), max(0., 1. - abs(h - 25.) / 15.)); }
float edge(vec3 p, vec3 d, float r){ float b = dot(p, d), c = dot(p, p) - r * r, q = b * b - c; return q < 0. ? -1. : -b + sqrt(q); }
vec3 to(vec3 p, vec3 d){ float b = dot(p, d), q = b * b - dot(p, p) + RE * RE; if (q > 0. && b < 0.) return vec3(1e4); float t = edge(p, d, RT); vec3 s = vec3(0.); float a = 0.; for (int i = 0; i < 7; i++) { float u = pow(float(i + 1) / 7., 1.7) * t, m = (u + a) * .5; s += dens(length(p + d * m) - RE) * (u - a); a = u; } return s; }
vec3 ext(vec3 o){ return exp(-(R * o.x + 5.2e-3 * o.y + Z * o.z)); }
void main(){ float v = uv.y * 2. - 1., e = sign(v) * v * v * .5 * PI, a = (uv.x - .5) * 2. * PI; vec3 d = vec3(cos(a) * cos(e), sin(e), sin(a) * cos(e)); d.y = max(d.y, .0015); d = normalize(d);
  vec3 p = vec3(0., RE + .35, 0.); float t = edge(p, d, RT); vec3 od = vec3(0.), c = vec3(0.); float last = 0.; vec3 S[2]; S[0] = uSun; S[1] = uMoon;
  for (int i = 0; i < 26; i++) { float u = pow(float(i + 1) / 26., 2.) * t, m = (u + last) * .5, dt = u - last; vec3 q = p + d * m, k = dens(length(q) - RE); vec3 half_ = od + k * dt * .5; od += k * dt; vec3 T = ext(half_);
    for (int j = 0; j < 2; j++) { float mu = dot(d, S[j]); vec3 sh = to(q, S[j]); float pr = .0596831 * (1. + mu * mu), g = .78, pm = .1193662 * (1. - g * g) * (1. + mu * mu) / ((2. + g * g) * pow(1. + g * g - 2. * g * mu, 1.5)); vec3 dir = sh.x > 9e3 ? vec3(0.) : ext(sh);
      vec3 many = exp(-vec3(.35, .28, .2) * max(0., -S[j].y * 26. + .1)) * .05 * smoothstep(-.32, .06, S[j].y); c += uE[j] * T * dt * (R * k.x * (pr * dir + many * .9) + 4e-3 * k.y * (pm * dir + many)); } last = u; }
  float up = max(d.y, 0.); vec3 grey = vec3(0.); for (int j = 0; j < 2; j++) { float h = S[j].y; vec3 l = ext(to(vec3(0., RE + 3., 0.), normalize(vec3(S[j].x, max(h, .02), S[j].z)))); grey += uE[j] * (mix(l, vec3(dot(l, vec3(.3, .5, .2))) * vec3(.97, .99, 1.06), .85) * max(h, 0.) * .3 + vec3(.0062, .0072, .0085) * exp(min(0., h) * 38.) ); }
  c = mix(c, grey * (.55 + .75 * up) / PI * 1.15, uCloud * .93); c += vec3(.55, .75, 1.) * uFloor * (1. + .6 * (1. - up)); o = vec4(c * uEV, 1.); }`;
  // The light arriving from every side: sky above, snow below.
  L.ENV = `in vec2 uv; out vec4 o; uniform sampler2D uSky; uniform vec3 uL, uLc; void main(){ if (uv.y > .5) { o = vec4(textureLod(uSky, uv, 2.).rgb, 1.); return; } vec3 up = vec3(0.); for (int i = 0; i < 8; i++) { float a = (float(i) + .5) / 8.; up += textureLod(uSky, vec2(a, .84), 4.).rgb * .55 + textureLod(uSky, vec2(a, .7), 4.).rgb * .3 + textureLod(uSky, vec2(a, .57), 4.).rgb * .15; } up /= 8.; o = vec4(vec3(.84, .87, .92) * (up * .9 + uLc * max(uL.y, 0.) * .55), 1.); }`;
})(typeof globalThis !== 'undefined' ? globalThis : window);
