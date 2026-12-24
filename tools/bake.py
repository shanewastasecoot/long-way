"""Works out the light in the carriage once, on the graphics card, and saves it as pictures.
   python tools/bake.py [size 0..1] [passes] [folder]      full size: python tools/bake.py 1 220 docs/carriage"""
import ctypes as C, sys, os, re, time
from ctypes import wintypes as W
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); SIZE = float(sys.argv[1]) if len(sys.argv) > 1 else 0.25; PASSES = int(sys.argv[2]) if len(sys.argv) > 2 else 12; OUT = sys.argv[3] if len(sys.argv) > 3 else os.path.join(HERE, 'carriage'); ONLY = sys.argv[4] if len(sys.argv) > 4 else ''
os.makedirs(OUT, exist_ok=True)
R_ = 3.14159265 / 180; FULL = dict(w=4240, h=2784, box=(-118 * R_, 45 * R_, -62 * R_, 45 * R_)); EYE = tuple(map(float, os.environ.get('EYE', '0.66,1.2,0.56').split(',')))      # a wrap-around picture: angles left, right, down, up from the window seat

# ---------- a hidden window with OpenGL in it ----------
u, g32, gl32, k32 = C.WinDLL('user32'), C.WinDLL('gdi32'), C.WinDLL('opengl32'), C.WinDLL('kernel32')
class PFD(C.Structure): _fields_ = [('nSize', W.WORD), ('nVersion', W.WORD), ('dwFlags', W.DWORD), ('t', C.c_ubyte * 28)]
u.CreateWindowExW.restype = W.HWND; u.CreateWindowExW.argtypes = [W.DWORD, W.LPCWSTR, W.LPCWSTR, W.DWORD, C.c_int, C.c_int, C.c_int, C.c_int, W.HWND, W.HMENU, W.HINSTANCE, W.LPVOID]; u.GetDC.restype = W.HDC; u.GetDC.argtypes = [W.HWND]
g32.ChoosePixelFormat.argtypes = [W.HDC, C.POINTER(PFD)]; g32.SetPixelFormat.argtypes = [W.HDC, C.c_int, C.POINTER(PFD)]; gl32.wglCreateContext.restype = C.c_void_p; gl32.wglCreateContext.argtypes = [W.HDC]; gl32.wglMakeCurrent.argtypes = [W.HDC, C.c_void_p]; gl32.wglGetProcAddress.restype = C.c_void_p; gl32.wglGetProcAddress.argtypes = [C.c_char_p]
win = u.CreateWindowExW(0, 'STATIC', 'bake', 0, 0, 0, 64, 64, None, None, None, None); dc = u.GetDC(win); pf = PFD(); pf.nSize = 40; pf.nVersion = 1; pf.dwFlags = 0x25; pf.t[1] = 32
g32.SetPixelFormat(dc, g32.ChoosePixelFormat(dc, C.byref(pf)), C.byref(pf)); rc = gl32.wglCreateContext(dc); assert gl32.wglMakeCurrent(dc, rc), 'no OpenGL'
i_, u_, f_, p_, s_ = C.c_int, C.c_uint, C.c_float, C.c_void_p, C.c_char_p
def fn(name, res, *args):
    a = gl32.wglGetProcAddress(name.encode())
    if a and a not in (1, 2, 3): return C.WINFUNCTYPE(res, *args)(a)
    f = getattr(gl32, name); f.restype = res; f.argtypes = args; return f
D = dict(glGetString=(s_, u_), glGetError=(u_,), glCreateShader=(u_, u_), glShaderSource=(None, u_, i_, C.POINTER(s_), p_), glCompileShader=(None, u_), glGetShaderiv=(None, u_, u_, C.POINTER(i_)), glGetShaderInfoLog=(None, u_, i_, p_, s_), glCreateProgram=(u_,), glAttachShader=(None, u_, u_), glLinkProgram=(None, u_), glGetProgramiv=(None, u_, u_, C.POINTER(i_)), glGetProgramInfoLog=(None, u_, i_, p_, s_), glUseProgram=(None, u_), glGetUniformLocation=(i_, u_, s_), glUniform1i=(None, i_, i_), glUniform1f=(None, i_, f_), glUniform2f=(None, i_, f_, f_), glUniform3f=(None, i_, f_, f_, f_), glUniform4f=(None, i_, f_, f_, f_, f_), glGenTextures=(None, i_, C.POINTER(u_)), glDeleteTextures=(None, i_, C.POINTER(u_)), glBindTexture=(None, u_, u_), glTexParameteri=(None, u_, u_, i_), glTexStorage2D=(None, u_, i_, u_, i_, i_), glActiveTexture=(None, u_), glGenFramebuffers=(None, i_, C.POINTER(u_)), glDeleteFramebuffers=(None, i_, C.POINTER(u_)), glBindFramebuffer=(None, u_, u_), glFramebufferTexture2D=(None, u_, u_, u_, u_, i_), glDrawBuffers=(None, i_, C.POINTER(u_)), glGenVertexArrays=(None, i_, C.POINTER(u_)), glBindVertexArray=(None, u_), glViewport=(None, i_, i_, i_, i_), glScissor=(None, i_, i_, i_, i_), glEnable=(None, u_), glDisable=(None, u_), glBlendFunc=(None, u_, u_), glClearColor=(None, f_, f_, f_, f_), glClear=(None, u_), glDrawArrays=(None, u_, i_, i_), glReadPixels=(None, i_, i_, i_, i_, u_, u_, p_), glFinish=(None,), glPixelStorei=(None, u_, i_), glTexSubImage2D=(None, u_, i_, i_, i_, i_, i_, u_, u_, s_))
for k, v in D.items(): globals()[k] = fn(k, *v)
print(glGetString(0x1F01).decode(), '|', glGetString(0x1F02).decode(), flush=True)
va = u_(); glGenVertexArrays(1, C.byref(va)); glBindVertexArray(va); glDisable(0x0B71)

# ---------- programs, pictures ----------
src = {}; text = open(os.path.join(HERE, 'carriage.glsl'), encoding='utf-8').read()
for part in text.split('//== ')[1:]: head, body = part.split('\n', 1); n = head.split()[0]; src[n] = (src['SCENE'] if '+SCENE' in head else '') + body
src['DIV'] = 'in vec2 uv; out vec4 o; uniform sampler2D uA, uB; void main(){ ivec2 p = ivec2(gl_FragCoord.xy); float c = texelFetch(uA, p, 0).a; o = c > 0. ? texelFetch(uB, p, 0) / c : vec4(0.); }'
src['AVG'] = 'in vec2 uv; out vec4 o; uniform sampler2D uA; uniform float uK; void main(){ o = texelFetch(uA, ivec2(gl_FragCoord.xy), 0) * uK; }'
HEAD = '#version 430 core\n'; VS = HEAD + 'out vec2 uv; void main(){ uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(uv * 2. - 1., 0., 1.); }'
def shader(kind, s):
    h = glCreateShader(kind); a = (s_ * 1)(s.encode()); glShaderSource(h, 1, a, None); glCompileShader(h); ok = i_(); glGetShaderiv(h, 0x8B81, C.byref(ok))
    if not ok.value: b = C.create_string_buffer(6000); glGetShaderInfoLog(h, 6000, None, b); sys.exit(b.value.decode()[:3000])
    return h
progs = {}
def program(n):
    if n in progs: return progs[n]
    t = time.time(); p = glCreateProgram(); glAttachShader(p, shader(0x8B31, VS)); glAttachShader(p, shader(0x8B30, HEAD + src[n])); glLinkProgram(p); ok = i_(); glGetProgramiv(p, 0x8B82, C.byref(ok))
    if not ok.value: b = C.create_string_buffer(6000); glGetProgramInfoLog(p, 6000, None, b); sys.exit(b.value.decode()[:3000])
    progs[n] = (p, {}); print(f'{n} ready in {time.time() - t:.1f} s', flush=True); return progs[n]
def use(n, **v):
    p, loc = program(n); glUseProgram(p); unit = 0
    for k, x in v.items():
        if k not in loc: loc[k] = glGetUniformLocation(p, k.encode())
        l = loc[k]
        if isinstance(x, tuple): [glUniform2f, glUniform3f, glUniform4f][len(x) - 2](l, *x)
        elif isinstance(x, Tex): glActiveTexture(0x84C0 + unit); glBindTexture(0x0DE1, x.t); glUniform1i(l, unit); unit += 1
        elif isinstance(x, int): glUniform1i(l, x)
        else: glUniform1f(l, x)
class Tex:
    def __init__(s, w, h, fmt=0x8814, smooth=False):
        t = u_(); glGenTextures(1, C.byref(t)); s.t = t.value; s.w, s.h = w, h; glBindTexture(0x0DE1, s.t); glTexStorage2D(0x0DE1, 1, fmt, w, h); f = 0x2601 if smooth else 0x2600
        for a, b in ((0x2801, f), (0x2800, f), (0x2802, 0x812F), (0x2803, 0x812F)): glTexParameteri(0x0DE1, a, b)
class To:
    def __init__(s, w, h, n=1, fmt=0x8814):
        s.w, s.h = w, h; s.c = [Tex(w, h, fmt) for _ in range(n)]; f = u_(); glGenFramebuffers(1, C.byref(f)); s.f = f.value; glBindFramebuffer(0x8D40, s.f)
        for i, t in enumerate(s.c): glFramebufferTexture2D(0x8D40, 0x8CE0 + i, 0x0DE1, t.t, 0)
        glDrawBuffers(n, (u_ * n)(*[0x8CE0 + i for i in range(n)]))
    def on(s): glBindFramebuffer(0x8D40, s.f); glViewport(0, 0, s.w, s.h); return s
    def free(s): glDeleteFramebuffers(1, C.byref(u_(s.f))); [glDeleteTextures(1, C.byref(u_(t.t))) for t in s.c]
def draw(): glDrawArrays(4, 0, 3)
def add(name, prog, T, passes, tile, **v):       # many passes, a tile at a time so the screen never freezes
    t0 = time.time(); T.on(); glClearColor(0, 0, 0, 0); glClear(0x4000); glEnable(0x0BE2); glBlendFunc(1, 1); glEnable(0x0C11); told = 0
    for n in range(passes):
        for y in range(0, T.h, tile):
            for x in range(0, T.w, tile): glScissor(x, y, tile, tile); use(prog, uPass=n, uSize=(float(T.w), float(T.h)), **v); draw(); glFinish()
        if time.time() - told > 15 or n == passes - 1: told = time.time(); print(f'{name}: {n + 1} of {passes}, {told - t0:.0f} s', flush=True)
    glDisable(0x0C11); glDisable(0x0BE2); return T
def clean(T, N, rounds, tol, norm=24.):
    a = T
    for i in range(rounds):
        b = To(T.w, T.h, 3).on(); use('CLEAN', uA=a.c[0], uB=a.c[1], uC=a.c[2], uN=N, uStep=float(1 << i), uTol=tol / (1 + i * .5), uNorm=norm); draw(); glFinish(); a = b
    return a
def one(w, h, prog, **v): t = To(w, h).on(); use(prog, **v); draw(); return t
def save(name, w, h, prog, **v):
    t = To(w, h, 1, 0x8058).on(); use(prog, **v); draw(); glFinish(); b = C.create_string_buffer(w * h * 4); glPixelStorei(0x0D05, 1); glReadPixels(0, 0, w, h, 0x1908, 0x1401, b); im = Image.frombytes('RGBA', (w, h), b.raw).convert('RGB').transpose(Image.FLIP_TOP_BOTTOM); im.save(os.path.join(OUT, name + '.png')); t.free(); return im

# ---------- the job ----------
WW, HH = round(FULL['w'] * SIZE / 8) * 8, round(FULL['h'] * SIZE / 8) * 8; w, h = WW // 2, HH // 2; see = 32 if SIZE > .5 else 16; V = dict(uBox=tuple(map(float, FULL['box'])), uEye=tuple(map(float, EYE)))
def film(ims, k, path):       # a quick look at the result
    T = []
    for im in ims: t = Tex(im.width, im.height, 0x8058, True); glPixelStorei(0x0CF5, 1); glTexSubImage2D(0x0DE1, 0, 0, 0, im.width, im.height, 0x1907, 0x1401, im.transpose(Image.FLIP_TOP_BOTTOM).tobytes()); T.append(t)
    while len(T) < 3: T.append(T[0])
    k = tuple(map(float, k)) + (0.,) * (3 - len(k)); im = save('look', ims[0].width, ims[0].height, 'SHOWN', uA=T[0], uB=T[1], uC=T[2], uK=k); os.remove(os.path.join(OUT, 'look.png')); im.save(path, quality=93)
if ONLY != 'mirror':
    g = add('edges', 'PLAIN', To(WW, HH, 3), see, 512, **V); lg = add('small edges', 'PLAIN', To(w, h, 3), 4, 512, **V); nn = one(w, h, 'DIV', uA=lg.c[0], uB=lg.c[1]).c[0]; col, nor, own = [one(WW, HH, 'AVG', uA=t, uK=1. / see).c[0] for t in g.c]; g.free()
    soft = add('soft light', 'TRACE', To(w, h, 3), PASSES, 256, uKind=0, uFlip=1., **V); shine = add('shine', 'TRACE', To(w, h, 3), max(4, int(PASSES * .7)), 256, uKind=1, uFlip=1., **V); tol = 1.3 if PASSES < 60 else .8
    sc, hc = clean(soft, nn, 5, tol), clean(shine, nn, 3, tol * .8, 64.); J = dict(uCol=col, uNor=nor, uOwn=own, uLowN=nn, uLow=(float(w), float(h))); ims = []
    for i, n in enumerate(('lamp', 'fairy', 'day')): ims.append(save(n, WW, HH, 'JOIN', uD=sc.c[i], uS=hc.c[i], uWhich=i, **J))
    for i, n in ((3, 'colour'), (4, 'facing'), (5, 'depth'), (6, 'hole')): save(n, WW, HH, 'JOIN', uD=sc.c[0], uS=hc.c[0], uWhich=i, **J)
    film(ims, (1, 1, 0), os.path.join(OUT, 'look-night.jpg')); film(ims, (.15, .2, 1.6), os.path.join(OUT, 'look-day.jpg'))
rw, rh = round(1408 * max(SIZE, .4) / 8) * 8, round(984 * max(SIZE, .4) / 8) * 8; ex, ey, ez = EYE; R = add('reflection', 'TRACE', To(rw, rh, 3), int(PASSES * .9), 256, uKind=2, uFlip=-1., uBox=((-.66 - ex) / ez, (.66 - ex) / ez, (.76 - ey) / ez, (1.68 - ey) / ez), uEye=(ex, ey, -ez))
flat = To(rw, rh).on(); glClearColor(.5, .5, 1, 1); glClear(0x4000); rcn = clean(R, flat.c[0], 2, .4); ims = [save('mirror-' + n, rw, rh, 'JOINR', uA=rcn.c[i]) for i, n in enumerate(('lamp', 'fairy'))]; film(ims, (1, 1), os.path.join(OUT, 'look-mirror.jpg'))
print('done, errors:', glGetError(), flush=True)
