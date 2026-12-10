#!/usr/bin/env python3
"""King Grumble (giant crowned rhinoceros beetle): pose generator, plus the small
vector pixel-art engine that tools/gen_baron.py shares.

Every pose is built from shaded primitives (rotatable ellipsoids, tapered limbs,
bevelled polygons) lit from the top-left, resolved to 5-tone hue-shifted ramps with
specular, bounce light, cast shadows, selective outlines, and then finished with
hand-placed pixel stamps (faces, gems, fur flecks).

  python3 tools/gen_king.py            rewrite the <gen:king> block of src/art_bosses.js
  python3 tools/gen_king.py out.png    also save an enlarged contact sheet to look at
"""
import math
import os
import re
import struct
import sys
import zlib

# ============================== engine ==============================
_l = (-0.50, -0.68, 0.54)
_n = math.sqrt(sum(v * v for v in _l))
LX, LY, LZ = (v / _n for v in _l)
THR = (-0.30, 0.08, 0.46, 0.80)
OUTLINE = '#1d1030'


class Mat:
    """ramp: 5 colours dark->light. spec: glint colour. sel: outline colour on lit edges."""
    def __init__(self, ramp, spec=None, sel=None, gloss=False, thr=THR, rim=None):
        self.ramp, self.spec, self.sel, self.gloss, self.thr, self.rim = ramp, spec, sel, gloss, thr, rim


class Xf:
    def __init__(self, a=1.0, b=0.0, c=0.0, d=1.0, e=0.0, f=0.0, ang=0.0):
        self.a, self.b, self.c, self.d, self.e, self.f, self.ang = a, b, c, d, e, f, ang

    def apply(self, x, y):
        return self.a * x + self.c * y + self.e, self.b * x + self.d * y + self.f

    def inv(self, x, y):
        x -= self.e; y -= self.f
        return self.a * x + self.b * y, self.c * x + self.d * y   # rotation: inverse = transpose

    def then(self, rot, px, py, dx, dy):
        """self o (rotate rot degrees about (px,py), then move by (dx,dy))"""
        r = math.radians(rot); co, si = math.cos(r), math.sin(r)
        e = px + dx - (co * px - si * py); f = py + dy - (si * px + co * py)
        a, b, c, d = co, si, -si, co
        return Xf(self.a * a + self.c * b, self.b * a + self.d * b, self.a * c + self.c * d, self.b * c + self.d * d,
                  self.a * e + self.c * f + self.e, self.b * e + self.d * f + self.f, self.ang + r)


class _Ctx:
    def __init__(self, cv, m): self.cv, self.m = cv, m
    def __enter__(self): self.cv.stack.append(self.cv.M); self.cv.M = self.m
    def __exit__(self, *a): self.cv.M = self.cv.stack.pop()


class Canvas:
    def __init__(self, w, h, ox=0, oy=0, outline=OUTLINE):
        self.w, self.h = w, h
        self.pid = [[-1] * w for _ in range(h)]
        self.sh = [[0.0] * w for _ in range(h)]
        self.bn = [[0.0] * w for _ in range(h)]
        self.ov = [[None] * w for _ in range(h)]
        self.parts = []            # (mat, edge, cast)
        self.M = Xf(e=ox, f=oy); self.stack = []
        self.stamps = []; self.marks = {}
        self.outline = outline

    def xform(self, rot=0, px=0, py=0, dx=0, dy=0):
        return _Ctx(self, self.M.then(rot, px, py, dx, dy))

    def mark(self, name, x, y, ang=0):
        X, Y = self.M.apply(x, y)
        self.marks[name] = (X, Y, math.degrees(self.M.ang) + ang)

    def _part(self, mat, edge, cast):
        self.parts.append((mat, edge, cast)); return len(self.parts) - 1

    def _put(self, x, y, pid, s, bn=0.0, ov=None):
        if 0 <= x < self.w and 0 <= y < self.h:
            self.pid[y][x] = pid; self.sh[y][x] = s; self.bn[y][x] = bn; self.ov[y][x] = ov

    def _texput(self, x, y, pid, s, bn, tex, u, v):
        ov = None
        if tex:
            qx, qy = self.M.inv(x + 0.5, y + 0.5)
            r = tex(u, v, s, qx, qy)
            if r is None: return
            if isinstance(r, tuple): s, ov = r
            else: s = r
        self._put(x, y, pid, s, bn, ov)

    def ellipse(self, cx, cy, rx, ry, mat, rot=0, light=0.0, clip=None, tex=None, edge='line', cast=1):
        pid = self._part(mat, edge, cast)
        X, Y = self.M.apply(cx, cy); ang = math.radians(rot) + self.M.ang
        ca, sa = math.cos(ang), math.sin(ang); R = max(rx, ry) + 1
        for y in range(int(Y - R) - 1, int(Y + R) + 2):
            for x in range(int(X - R) - 1, int(X + R) + 2):
                px, py = x + 0.5 - X, y + 0.5 - Y
                u, v = (px * ca + py * sa) / rx, (-px * sa + py * ca) / ry
                d2 = u * u + v * v
                if d2 > 1.0: continue
                if clip:
                    qx, qy = self.M.inv(x + 0.5, y + 0.5)
                    if not clip(qx, qy): continue
                nz = math.sqrt(1.0 - d2); nx, ny = u * ca - v * sa, u * sa + v * ca
                self._texput(x, y, pid, nx * LX + ny * LY + nz * LZ + light, nx * 0.62 + ny * 0.72, tex, u, v)
        return pid

    def path(self, pts, widths, mat, light=0.0, tex=None, edge='line', cast=1, clip=None):
        """tapered limb along a polyline, shaded as a tube. tex gets (t along 0..1, side -1..1)."""
        pid = self._part(mat, edge, cast)
        P = [self.M.apply(x, y) for x, y in pts]
        lens = [math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]) for i in range(len(P) - 1)]
        tot = sum(lens) or 1.0; best = {}; acc = 0.0
        for i in range(len(P) - 1):
            (x0, y0), (x1, y1) = P[i], P[i + 1]; w0, w1 = widths[i], widths[i + 1]
            R = max(w0, w1) / 2 + 1; l2 = (x1 - x0) ** 2 + (y1 - y0) ** 2 or 1e-9
            for y in range(int(min(y0, y1) - R) - 1, int(max(y0, y1) + R) + 2):
                for x in range(int(min(x0, x1) - R) - 1, int(max(x0, x1) + R) + 2):
                    px, py = x + 0.5, y + 0.5
                    t = max(0.0, min(1.0, ((px - x0) * (x1 - x0) + (py - y0) * (y1 - y0)) / l2))
                    qx, qy = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
                    r = (w0 + (w1 - w0) * t) / 2
                    if r <= 0: continue
                    d = math.hypot(px - qx, py - qy) / r
                    if d <= 1.0 and (x, y) not in best or d <= 1.0 and d < best[(x, y)][0]:
                        side = ((px - qx) * -(y1 - y0) + (py - qy) * (x1 - x0)) / (math.sqrt(l2) * r)
                        best[(x, y)] = (d, (px - qx) / r, (py - qy) / r, (acc + lens[i] * t) / tot, side)
            acc += lens[i]
        for (x, y), (d, nx, ny, tt, side) in best.items():
            if clip:
                qx, qy = self.M.inv(x + 0.5, y + 0.5)
                if not clip(qx, qy): continue
            nz = math.sqrt(max(0.0, 1.0 - d * d))
            self._texput(x, y, pid, nx * LX + ny * LY + nz * LZ + light, nx * 0.62 + ny * 0.72, tex, tt, side)
        return pid

    def poly(self, pts, mat, bevel=2.0, light=0.0, tex=None, edge='line', cast=1, clip=None):
        """filled polygon with a bevelled edge so plates catch the light"""
        pid = self._part(mat, edge, cast)
        P = [self.M.apply(x, y) for x, y in pts]
        xs = [p[0] for p in P]; ys = [p[1] for p in P]
        x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
        n = len(P)
        for y in range(int(y0) - 1, int(y1) + 2):
            for x in range(int(x0) - 1, int(x1) + 2):
                px, py = x + 0.5, y + 0.5
                ins = False; j = n - 1; bd = 1e9; bx = by = 0.0
                for i in range(n):
                    xi, yi = P[i]; xj, yj = P[j]
                    if ((yi > py) != (yj > py)) and (px < (xj - xi) * (py - yi) / (yj - yi + 1e-12) + xi): ins = not ins
                    l2 = (xj - xi) ** 2 + (yj - yi) ** 2 or 1e-9
                    t = max(0.0, min(1.0, ((px - xi) * (xj - xi) + (py - yi) * (yj - yi)) / l2))
                    qx, qy = xi + (xj - xi) * t, yi + (yj - yi) * t
                    d = math.hypot(px - qx, py - qy)
                    if d < bd: bd, bx, by = d, qx - px, qy - py
                    j = i
                if not ins: continue
                if clip:
                    qx, qy = self.M.inv(px, py)
                    if not clip(qx, qy): continue
                k = max(0.0, 1.0 - bd / bevel) if bevel > 0 else 0.0
                if k > 0 and bd > 1e-6:
                    nx, ny = bx / bd * k, by / bd * k
                else:
                    nx = ny = 0.0
                nz = math.sqrt(max(0.0, 1.0 - nx * nx - ny * ny))
                u = (px - x0) / ((x1 - x0) or 1) * 2 - 1; v = (py - y0) / ((y1 - y0) or 1) * 2 - 1
                self._texput(x, y, pid, nx * LX + ny * LY + nz * LZ + light, nx * 0.62 + ny * 0.72, tex, u, v)
        return pid

    def stamp(self, x, y, rows, legend, anchor=(0, 0), outside=False, over=None):
        """hand-placed pixels (pose coordinates, rotated with the current transform).
        A stamp is hidden by parts drawn after it unless over=True."""
        top = len(self.parts) - 1
        q = int(round(self.M.ang / (math.pi / 2))) % 4          # stamps stay crisp: they only turn in quarter steps
        co, si = (1, 0, -1, 0)[q], (0, 1, 0, -1)[q]
        X0, Y0 = self.M.apply(x + 0.5, y + 0.5)
        for j, row in enumerate(rows):
            for i, ch in enumerate(row):
                if ch in '. ' or ch not in legend: continue
                dx, dy = i - anchor[0], j - anchor[1]
                X, Y = X0 + dx * co - dy * si, Y0 + dx * si + dy * co
                self.stamps.append((int(math.floor(X)), int(math.floor(Y)), legend[ch], top if not over else 10 ** 6, outside))

    def dot(self, x, y, col, outside=False, over=None):
        self.stamp(x, y, ['#'], {'#': col}, outside=outside, over=over)

    # ---- resolve to a grid of hex colours (None = transparent) ----
    def resolve(self):
        w, h, parts = self.w, self.h, self.parts
        tone = [[0] * w for _ in range(h)]
        for y in range(h):
            for x in range(w):
                p = self.pid[y][x]
                if p < 0: continue
                m = parts[p][0]; s = self.sh[y][x]; t = 0
                for k, th in enumerate(m.thr):
                    if s > th: t = k + 1
                if t == 0 and m.gloss and self.bn[y][x] > 0.86: t = 1      # bounce light in the core shadow
                if m.spec and s > 0.955: t = 5
                tone[y][x] = t
        # cast shadows: a part in front darkens what lies down-right of its edge
        for y in range(h):
            for x in range(w):
                p = self.pid[y][x]
                if p < 0: continue
                for k in (1, 2):
                    xx, yy = x - k, y - k
                    if xx < 0 or yy < 0: break
                    q = self.pid[yy][xx]
                    if q > p and parts[q][2] >= k:
                        tone[y][x] = max(0, min(tone[y][x], 4) - 1); break
        g = [[None] * w for _ in range(h)]
        for y in range(h):
            for x in range(w):
                p = self.pid[y][x]
                if p < 0: continue
                m = parts[p][0]
                col = self.ov[y][x] or (m.spec if tone[y][x] == 5 else m.ramp[tone[y][x]])
                if m.rim and not self.ov[y][x] and ((x + 1 < w and self.pid[y][x + 1] < 0) or (y + 1 < h and self.pid[y + 1][x] < 0 and tone[y][x] < 3)):
                    col = m.rim            # warm light from below-right (lava)
                # inner edges: where a nearer part overlaps this one
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < w and 0 <= ny < h:
                        q = self.pid[ny][nx]
                        if q > p:
                            e = parts[q][1]
                            if e == 'line': col = self.outline
                            elif e == 'soft': col = m.ramp[0]
                            if e in ('line', 'soft'): break
                g[y][x] = col
        out = [r[:] for r in g]
        for y in range(h):
            for x in range(w):
                if g[y][x] is not None: continue
                near = None; lit = True
                for dx, dy in ((1, 0), (0, 1), (-1, 0), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < w and 0 <= ny < h and self.pid[ny][nx] >= 0:
                        if near is None: near = self.pid[ny][nx]
                        if dx < 0 or dy < 0: lit = False
                if near is not None:
                    m = parts[near][0]
                    out[y][x] = m.sel if (lit and m.sel) else self.outline
        for (x, y, col, top, outside) in self.stamps:
            if 0 <= x < w and 0 <= y < h:
                p = self.pid[y][x]
                if (p >= 0 and p <= top) or (p < 0 and outside) or (outside and top >= 10 ** 6):
                    out[y][x] = col
        return out


def crop(grid, ax, ay, marks=None, pad=0):
    """trim to the bounding box; returns (rows, ax, ay, marks relative to the anchor)"""
    h, w = len(grid), len(grid[0])
    xs = [x for y in range(h) for x in range(w) if grid[y][x]]
    ys = [y for y in range(h) for x in range(w) if grid[y][x]]
    x0, x1, y0, y1 = min(xs) - pad, max(xs) + pad, min(ys) - pad, max(ys) + pad
    rows = [grid[y][x0:x1 + 1] for y in range(y0, y1 + 1)]
    mk = {k: (round(v[0] - ax, 1), round(v[1] - ay, 1), round(v[2])) for k, v in (marks or {}).items()}
    return rows, ax - x0, ay - y0, mk


def write_png(path, pix):
    h, w = len(pix), len(pix[0])
    raw = b''.join(b'\x00' + bytes(v for px in row for v in px) for row in pix)
    def chunk(t, d): return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    with open(path, 'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw, 6)) + chunk(b'IEND', b''))


def sheet(path, frames, scale=5, cols=6, bg=(125, 140, 163), cell=None):
    """frames: list of (name, rows, ax, ay, marks)"""
    cw = cell[0] if cell else max(len(f[1][0]) for f in frames) + 4
    ch = cell[1] if cell else max(len(f[1]) for f in frames) + 4
    n = len(frames); rws = (n + cols - 1) // cols
    W, H = cols * cw * scale, rws * ch * scale
    pix = [[bg] * W for _ in range(H)]
    for i, (name, rows, ax, ay, mk) in enumerate(frames):
        gx, gy = (i % cols) * cw, (i // cols) * ch
        bx, by = gx + cw // 2 - ax, gy + ch - 2 - ay
        for x in range(cw * scale):                      # ground line
            pix[(gy + ch - 2) * scale][gx * scale + x] = (100, 112, 135)
        for y, row in enumerate(rows):
            for x, c in enumerate(row):
                if not c: continue
                rgb = (int(c[1:3], 16), int(c[3:5], 16), int(c[5:7], 16))
                for sy in range(scale):
                    yy = (by + y) * scale + sy
                    if 0 <= yy < H:
                        r = pix[yy]
                        for sx in range(scale):
                            xx = (bx + x) * scale + sx
                            if 0 <= xx < W: r[xx] = rgb
    write_png(path, pix)


CHARS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ#$%&*+-<=>?@^_~!:;,'


def emit(tag, call, frames, variants=None, target=None):
    """write frames as run-length rows into the <gen:tag> block of src/art_bosses.js"""
    cols = {}
    for f in frames:
        for row in f[1]:
            for c in row:
                if c and c not in cols:
                    if len(cols) >= len(CHARS): raise SystemExit('too many colours for ' + tag)
                    cols[c] = CHARS[len(cols)]
    out = ['  // <gen:%s> generated by tools/gen_%s.py: do not edit by hand' % (tag, tag)]
    out.append('  %s({ %s }, {' % (call, ', '.join("'%s': '%s'" % (ch, c) for c, ch in cols.items())))
    for (name, rows, ax, ay, mk) in frames:
        enc = []
        for row in rows:
            s = ''.join(cols[c] if c else '.' for c in row).rstrip('.')
            r = re.sub(r'(.)\1+', lambda m: str(len(m.group(0))) + m.group(1), s)
            enc.append(r)
        meta = ', '.join('%s: [%g, %g, %g]' % (k, v[0], v[1], v[2]) for k, v in mk.items())
        out.append("    %s: [%d, %d, %d, '%s'%s]," % (name, len(rows[0]), ax, ay, '/'.join(enc), (', { ' + meta + ' }') if meta else ''))
    out.append('  }, {')
    for vn, mp in (variants or {}).items():
        out.append("    %s: { %s }," % (vn, ', '.join("'%s': '%s'" % (cols[a], b) for a, b in mp.items() if a in cols)))
    out.append('  });')
    out.append('  // </gen:%s>' % tag)
    target = target or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'art_bosses.js')
    src = open(target).read()
    a, b = src.index('  // <gen:%s>' % tag), src.index('  // </gen:%s>' % tag) + len('  // </gen:%s>' % tag)
    open(target, 'w').write(src[:a] + '\n'.join(out) + src[b:])
    return len('\n'.join(out))


def hsh(x, y, s=0):
    v = math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453
    return v - math.floor(v)


# ============================== King Grumble ==============================
GROUND = 67                # pose space: the ground is row 67, the hitbox is centred on x = AX
AX = 52
OX, OY = 44, 60            # pose space -> working canvas
CW, CH = 190, 160

SHELL = Mat(['#27174f', '#43278a', '#6a3cba', '#9763e0', '#c597f8'], spec='#f2e2ff', sel='#43278a', gloss=True)
THORAX = Mat(['#2a1446', '#4c2180', '#7437ad', '#a05cd6', '#cd92f2'], spec='#f6e0ff', sel='#4c2180', gloss=True)
HEAD = Mat(['#2b1550', '#4a2585', '#6f3db0', '#9a62d6', '#c79af2'], sel='#4a2585', gloss=True)
LEG = Mat(['#1a0f30', '#30205a', '#4a3384', '#6c50ae', '#9a80d6'])
LEGF = Mat(['#130b24', '#1c1136', '#2a1a4c', '#3a2863', '#4c3a7c'])
BELLY = Mat(['#5a3560', '#8c5a84', '#c08aa6', '#e8b8c0', '#ffe0d8'], sel='#8c5a84')
HORN = Mat(['#5a3222', '#8f5a2e', '#c58a44', '#ecc070', '#fff0b8'], spec='#fffbe6', sel='#8f5a2e', gloss=True)
GOLD = Mat(['#7a4310', '#b9741a', '#eaa828', '#ffd750', '#fff6b0'], spec='#ffffff', sel='#b9741a', gloss=True)
FUR = Mat(['#7f7aa8', '#b9b6d8', '#e4e2f4', '#ffffff', '#ffffff'], sel='#b9b6d8')
MOUTH = Mat(['#4a0f24', '#7a1730', '#a8243a', '#a8243a', '#a8243a'])
O = OUTLINE
WHT, CRM = '#fff6d8', '#d8c4d0'

EYES = {
    # W white, C cream shade, P pupil, o outline, b brow shine, r red glow, R hot core
    'grumpy': (['bbbb.....', 'oooobbb..', 'ooooooobb', '.oWWWoooo', 'oWWWWPPo.', 'oWWWWPPo.', 'oCWWWWWo.', '.oCCCWo..', '..oooo...'], (4, 4)),
    'look': (['bbbb.....', 'oooobbb..', 'ooooooobb', '.oWWWWooo', 'oWWWPPWo.', 'oWWWPPWo.', 'oCWWWWWo.', '.oCCCWo..', '..oooo...'], (4, 4)),
    'blink': (['.........', 'bbbb.....', 'oooobbbb.', 'ooooooooo', '.ooooooo.', 'oCCCCCCo.', '.oooooo..'], (4, 3)),
    'angry': (['bbb......', 'ooobbb...', 'ooooooobb', '.oroooooo', 'orRRWroo.', 'orRRRro..', '.orrro...', '..ooo....'], (4, 4)),
    'wide': (['..oooo...', '.oWWWWo..', 'oWWWWWWo.', 'oWWWPWWo.', 'oWWWWWWo.', 'oCWWWWWo.', '.oCCWWo..', '..oooo...'], (4, 4)),
    'shut': (['oo.....', '..oo...', '....ooo', '..oo...', 'oo.....'], (3, 2)),
    'dizzy1': (['..oooo..', '.oWWWWo.', 'oWWoooWo', 'oWoWWoWo', 'oWoWoWWo', 'oWWoooWo', '.oWWWWo.', '..oooo..'], (4, 4)),
    'dizzy2': (['..oooo..', '.oWWWWo.', 'oWoooWWo', 'oWWoWoWo', 'oWoWWoWo', 'oWooooWo', '.oWWWWo.', '..oooo..'], (4, 4)),
    'ko': (['oo...oo', '.oo.oo.', '..ooo..', '.oo.oo.', 'oo...oo'], (3, 2)),
}
EYE_LEG = {'W': WHT, 'C': CRM, 'P': O, 'o': O, 'b': '#c79af2', 'r': '#ff4a3a', 'R': '#ffd860'}


def leg(c, hip, knee, foot, mat, d=1):
    hx, hy = hip; kx, ky = knee; fx, fy = foot
    c.path([(hx, hy), (kx, ky)], [6.4, 5.2], mat, edge='line', cast=1)
    c.path([(kx, ky), ((kx + fx) / 2 + 0.4 * d, (ky + fy) / 2), (fx, fy - 1.4)], [5.0, 4.0, 2.8], mat, edge='line', cast=1)
    c.path([(fx - 0.5 * d, fy - 1.2), (fx + 3.4 * d, fy - 0.7)], [3.0, 1.8], mat, edge='none', cast=0)   # hooked foot
    if mat is LEG: c.ellipse(kx, ky, 2.3, 2.3, mat, light=0.35, edge='none', cast=0)                                  # knee joint


def build(p):
    c = Canvas(CW, CH, OX, OY)
    rot = p.get('rot', 0); bx, by = p.get('bx', 0), p.get('by', 0)
    hr, hx, hy = p.get('hr', 0), p.get('hx', 0), p.get('hy', 0)
    pitch = p.get('pitch', 0)
    gait = p.get('gait'); flail = p.get('flail')
    air = p.get('air')                       # None | 'up' | 'down' | 'tuck' | 'stiff' | 'limp'
    body = c.M.then(rot, 50, 45, bx, by).then(pitch, 40, 54, 0, 0)

    # ---------- legs ----------
    hips = [(67, 55.5), (50, 56.5), (31, 55.5)]
    rest = [11, 2, -12]
    kout = [5, 1, -5]
    def leg_pose(i, far):
        hxp, hyp = hips[i]
        if far: hxp -= 7; hyp -= 1
        H = body.apply(hxp, hyp)
        H = (H[0] - OX, H[1] - OY)
        if flail is not None or air:
            if flail is not None:                 # on his back: kicking at the sky
                wig = math.sin((flail + i * 0.31 + (0.5 if far else 0)) * math.tau)
                amp = p.get('kick', 1.0)
                kn = (hxp + kout[i] * 0.8 + wig * 2.5 * amp, hyp + 6)
                ft = (hxp + rest[i] * 1.2 + wig * 6 * amp, hyp + 13 + abs(wig) * 1.5 * amp)
            elif air == 'stiff':                  # stomped: every leg shoots straight out
                kn = (hxp + kout[i] * 1.2, hyp + 6); ft = (hxp + kout[i] * 2.4, hyp + 13)
            elif air == 'limp':
                kn = (hxp + kout[i] * 1.3, hyp + 3.5); ft = (hxp + kout[i] * 1.3 + (4 if i < 2 else -4), hyp + 7)
            elif air == 'up':                     # rising: legs trail below
                kn = (hxp + kout[i] * 0.6, hyp + 5); ft = (hxp + rest[i] * 0.4 - 3, hyp + 13)
            elif air == 'tuck':
                kn = (hxp + kout[i] * 0.9, hyp + 4); ft = (hxp + rest[i] * 0.4, hyp + 8.5)
            else:                                  # falling: reaching for the floor
                kn = (hxp + kout[i] * 1.3, hyp + 3); ft = (hxp + rest[i] * 1.9, hyp + 11)
            K = body.apply(*kn); F = body.apply(*ft)
            return H, (K[0] - OX, K[1] - OY), (F[0] - OX, F[1] - OY + 1.4)
        ph = None if gait is None else (gait + (0.0 if (i % 2 == 0) != far else 0.5)) % 1.0
        fx, lift = rest[i] * (1.0 + p.get('splay', 0) * 0.7), 0.0
        if ph is not None:
            s = p.get('stride', 5.0)
            if ph < 0.5: fx += s * (1 - 4 * ph)
            else:
                u = (ph - 0.5) * 2; fx += -s + 2 * s * u; lift = math.sin(math.pi * u) * p.get('lift', 4.5)
        if p.get('gallop') is not None:
            g = (p['gallop'] + i * 0.2 + (0.5 if far else 0)) % 1.0
            fx = rest[i] - 3 + math.cos(g * math.tau) * 8; lift = max(0.0, math.sin(g * math.tau)) * 5.5
        if p.get('scrape') is not None and i == 0 and not far:
            fx += 5 - p['scrape'] * 11; lift = 3.0 * math.sin(p['scrape'] * math.pi) if p.get('scrapeup') else 0
        ft = (hips[i][0] + (-7 if far else 0) + fx, GROUND - lift)
        kn = (H[0] + kout[i] + (ft[0] - H[0] - rest[i]) * 0.4 + p.get('splay', 0) * kout[i] * 0.4, min(H[1] - 1.5, ft[1] - 7.5) - lift * 0.35)
        return H, kn, ft
    for i in range(3): leg(c, *leg_pose(i, True), LEGF, d=1)

    with _Ctx(c, body):
        c.mark('ctr', AX, 45)
        # ---------- abdomen / belly plates ----------
        def belly_tex(u, v, s, qx, qy):
            seg = (qx - 14) % 7.0
            if seg < 1.0: return s - 0.55
            if seg < 2.0: return s + 0.22
            return s
        c.ellipse(38.5, 54.5, 25.5, 7.0 + p.get('puff', 0), BELLY, light=-0.05, tex=belly_tex, edge='line')
        # ---------- shell ----------
        rim = 52.0
        def shell_tex(u, v, s, qx, qy):
            if qy > rim - 2.2:                       # gilded rim
                k = (qx - 10) / 56.0
                if qy < rim - 1.1: return (0, GOLD.ramp[3] if k < 0.7 else GOLD.ramp[2])
                return (0, GOLD.ramp[1] if k < 0.75 else GOLD.ramp[0])
            w = math.sqrt(max(1e-6, 1 - u * u))
            vv = v / w
            for g0 in (-0.50, 0.12):                  # embossed grooves that follow the dome
                d = (vv - g0) * w * 19
                if -0.7 <= d < 0.5: return s - 0.42
                if 0.5 <= d < 1.5 and u < 0.55: return s + 0.20
            return s
        c.ellipse(38, 40.5, 28.5, 19.5, SHELL, rot=-3, light=0.04, clip=lambda x, y: y <= rim, tex=shell_tex, edge='line', cast=2)
        for a in range(214, 262, 2):                  # broad specular streak on the dome
            t = math.radians(a)
            x, y = 38 + math.cos(t) * 21.5, 40.5 + math.sin(t) * 14.2
            c.dot(x, y, SHELL.spec); c.dot(x, y + 1, SHELL.ramp[4])
        c.stamp(17, 33, ['##', '#.'], {'#': SHELL.spec})
        # ---------- thorax shield ----------
        c.ellipse(63.5, 40.5, 11.0, 14.0, THORAX, light=0.06, edge='line', cast=2)
        c.stamp(60, 30, ['.##', '##.', '#..'], {'#': THORAX.spec})
        # ---------- ermine collar: scalloped fur between shell and shield ----------
        furpts = [(56.5, 25.5), (54.0, 30.0), (52.6, 35.0), (52.2, 40.5), (52.8, 46.0), (54.6, 51.0)]
        for k, (fx_, fy_) in enumerate(furpts):
            c.ellipse(fx_, fy_, 3.5, 3.6, FUR, light=0.12, edge='line' if k == 0 else 'none', cast=1)
        for k, (fx_, fy_) in enumerate(furpts[1:]):
            c.stamp(fx_ - 0.5 + (k % 2), fy_ - 0.5, ['#', '#'], {'#': '#2a1648'})
        # ---------- head ----------
        with c.xform(hr, 66, 47, hx, hy):
            jaw = p.get('jaw', 0)
            if jaw:      # the roar: lower jaw drops open
                c.ellipse(79.5, 53.0 + jaw * 0.5, 8.0, 4.4 + jaw * 0.6, MOUTH, light=-0.4, edge='line')
                c.path([(73, 56.0 + jaw), (80, 58.0 + jaw * 1.5), (87, 56.0 + jaw * 1.3)], [4.6, 5.0, 3.2], HEAD, light=-0.15, edge='line')
            c.ellipse(77.0, 47.0, 12.2, 10.6, HEAD, light=0.08, edge='line', cast=2)
            # lower tusk
            c.path([(83, 55.5 + jaw * 1.3), (87.5, 57.0 + jaw * 1.5), (91, 55 + jaw * 1.5), (92, 50.5 + jaw * 1.3)], [4.6, 4.2, 3.0, 1.4], HORN, light=0.1, edge='line')
            # the horn: sweeps forward and up from the nose, with a fork near the tip
            lean = p.get('lean', 0.0)
            pts, ws = [], []
            for i in range(13):
                t = i / 12
                pts.append((83.0 + t * 9.0 + lean * t * 6, 40.5 - t * 27 + t * t * 8.5 + lean * t * 9)); ws.append(9.0 - t * 6.6)
            fork = pts[8]
            c.path([fork, (fork[0] - 3.6, fork[1] - 4.6), (fork[0] - 4.2, fork[1] - 8.4)], [3.6, 2.8, 1.4], HORN, light=0.05, edge='line')
            c.path(pts, ws, HORN, light=0.1, edge='line', cast=2,
                   tex=lambda t, side, s, qx, qy: s - 0.5 if (0.12 < t < 0.8 and int(t * 26) % 4 == 0 and side > -0.3) else s)
            c.mark('horn', pts[-1][0], pts[-1][1])
            # face
            rows, anc = EYES[p.get('eye', 'grumpy')]
            c.stamp(78, 47, rows, EYE_LEG, anchor=anc)
            if not jaw:   # the royal scowl
                c.stamp(75, 54, ['oo.......', '..ooo....', '.....oooo'], {'o': O})
                c.stamp(75, 55, ['ll.......', '..lll....', '.....llll'], {'l': HEAD.ramp[3]})
            else:
                c.stamp(73, 52, ['ooooooooooo'], {'o': O})
                c.stamp(76, 53, ['W.W.W.W'], {'W': WHT})
            c.mark('snout', 89, 47)
        c.mark('crown', 63.0, 27.4)
        c.mark('belly', 38, 60)
    for i in range(3): leg(c, *leg_pose(i, False), LEG)
    return c


def crown(ang=0):
    """the crown is its own sprite so it can wobble, fly off and clatter back"""
    c = Canvas(48, 48, 24, 34)
    with c.xform(ang, 0, 0, 0, 0):
        c.poly([(-9.5, 0), (-11, -10.5), (-6, -5.5), (-3.5, -7), (0, -14.5), (3.5, -7), (6, -5.5), (11, -10.5), (9.5, 0)], GOLD, bevel=2.2, light=0.12)
        for (x, y) in ((-11, -11.5), (0, -15.5), (11, -11.5)):
            c.ellipse(x, y, 1.9, 1.9, GOLD, light=0.25, edge='none')
        c.poly([(-9.8, 0.5), (-9.9, -3.6), (9.9, -3.6), (9.8, 0.5)], GOLD, bevel=1.6, light=0.0, edge='soft')
        c.stamp(0, -9, ['.r.', 'rRr', 'rrd', '.d.'], {'r': '#ff5a4a', 'R': '#ffd0c0', 'd': '#a8243a'}, anchor=(1, 0))
        c.stamp(-6, -2, ['bB', 'nb'], {'b': '#3a8ee8', 'B': '#c8f0ff', 'n': '#24479c'}, anchor=(1, 1))
        c.stamp(6, -2, ['bB', 'nb'], {'b': '#3a8ee8', 'B': '#c8f0ff', 'n': '#24479c'}, anchor=(0, 1))
        c.stamp(0, -2, ['gG', 'Gg'], {'g': '#3ab86a', 'G': '#c8ffd8'}, anchor=(1, 1))
    return c


def P(**k): return k


def poses():
    ps = {}
    for i in range(4):   # idle: breathing, a slow blink
        ps['king_idle%d' % (i + 1)] = P(by=[0, 0, 1, 1][i], hy=[0, 1, 1, 0][i], mst=[0, .2, .5, .2][i], puff=[0, .3, .6, .3][i], eye='blink' if i == 3 else 'grumpy')
    for i in range(6):   # walk: six-frame tripod gait, the body rocking over each step
        ps['king_walk%d' % (i + 1)] = P(gait=i / 6, by=[0, 1, 0, 0, 1, 0][i], hy=[0, 0, 1, 0, 0, 1][i], mst=[0, .5, .2, 0, .5, .2][i], pitch=[0, .8, 0, 0, -.8, 0][i])
    # roar: breath in, then bellow
    ps['king_roar1'] = P(pitch=2, by=2, hr=6, hy=1, eye='angry', mst=-.3)
    ps['king_roar2'] = P(pitch=-7, by=-1, hr=-12, jaw=3, eye='angry', mst=.6, splay=.3)
    ps['king_roar3'] = P(pitch=-8, by=-2, hr=-15, jaw=4, eye='angry', mst=-.2, splay=.3)
    # wind-up: head down, horn levelled, one foreleg raking the floor
    for i in range(3):
        ps['king_windup%d' % (i + 1)] = P(pitch=4, by=2, hr=4, hy=0, lean=.5, eye='angry', scrape=[0, .5, 1][i], scrapeup=(i == 0), mst=[.2, .6, .3][i], bx=-2 - i)
    for i in range(4):   # charge
        ps['king_charge%d' % (i + 1)] = P(gallop=i / 4, pitch=4, bx=2, by=[1, 0, 1, 2][i], hr=4, hy=0, lean=1.0, eye='angry', mst=[.8, 1, .8, .6][i])
    ps['king_crash'] = P(pitch=-6, bx=3, hr=-22, hx=-4, hy=-2, eye='wide', splay=1, mst=-.8, lean=-.4)
    for i, a in enumerate((-40, -90, -140)):   # knocked over backwards
        ps['king_tumble%d' % (i + 1)] = P(rot=a, air='tuck' if i != 1 else 'up', eye='wide' if i == 0 else 'shut', free=True, hr=-8)
    for i in range(4):   # on his back, kicking, seeing stars
        ps['king_flip%d' % (i + 1)] = P(rot=180 + [3, 0, -3, 0][i], flail=i / 4, eye='dizzy1' if i % 2 == 0 else 'dizzy2', back=True, hr=[4, 0, -4, 0][i], mst=[.4, 0, -.4, 0][i], jaw=1)
    ps['king_hurt1'] = P(rot=180, air='stiff', eye='wide', back=True, jaw=4, hr=-8, puff=-2.5)
    ps['king_hurt2'] = P(rot=180, air='stiff', eye='shut', back=True, jaw=3, hr=-4, puff=1.5)
    ps['king_ko1'] = P(rot=180, air='limp', eye='ko', back=True, jaw=2, hr=6)
    ps['king_ko2'] = P(rot=180, flail=.1, kick=.35, eye='ko', back=True, jaw=3, hr=8)
    # royal belly-hop
    ps['king_squat1'] = P(by=3, splay=.5, eye='angry', hr=4, mst=.3)
    ps['king_squat2'] = P(by=6, splay=1, eye='angry', hr=2, mst=.6)
    ps['king_jump'] = P(pitch=-10, air='up', eye='angry', hr=-6, mst=1, free=True)
    ps['king_fall'] = P(pitch=4, air='down', eye='angry', hr=6, jaw=2, mst=-1, free=True)
    ps['king_land'] = P(by=7, splay=1.3, eye='shut', hr=1, mst=1)
    return ps


def recolour(mats, f):
    return {c: f(c) for m in mats for c in m.ramp + ([m.spec] if m.spec else [])}


def mixhex(a, b, t):
    A = [int(a[i:i + 2], 16) for i in (1, 3, 5)]; B = [int(b[i:i + 2], 16) for i in (1, 3, 5)]
    return '#%02x%02x%02x' % tuple(int(round(x + (y - x) * t)) for x, y in zip(A, B))


def render_all():
    frames = []
    for name, pose in poses().items():
        c = build(pose)
        g = c.resolve()
        ctr = c.marks['ctr']
        if pose.get('back'):     # resting on the dome of his shell
            low = max(y for y in range(c.h) for x in range(c.w) if g[y][x])
            ax, ay = ctr[0] + 2, low + 1
        elif pose.get('free'):   # airborne: pivot about the middle of the hitbox
            ax, ay = ctr[0], ctr[1] + 22
        else:
            ax, ay = OX + AX, OY + GROUND + 1
        if not pose.get('back') and not pose.get('free'):
            for y in range(OY + GROUND + 1, c.h): g[y] = [None] * c.w
        rows, ax, ay, mk = crop(g, int(round(ax)), int(round(ay)), c.marks)
        frames.append((name, rows, ax, ay, {k: v for k, v in mk.items() if k in ('crown', 'snout', 'horn', 'belly')}))
    for i, a in enumerate((-24, -12, 0, 12, 24)):
        c = crown(a)
        rows, ax, ay, mk = crop(c.resolve(), 24, 35)
        frames.append(('king_crown%d' % i, rows, ax, ay, {}))
    return frames


def variants():
    hot = lambda t: (lambda col: mixhex(col, '#e0305a', t))
    return {
        'king_r1': recolour([SHELL, THORAX], hot(0.22)),
        'king_r2': recolour([SHELL, THORAX, HEAD], hot(0.42)),
    }


if __name__ == '__main__':
    fr = render_all()
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    if args:
        sel = [f for f in fr if len(args) < 2 or any(k in f[0] for k in args[1].split(','))]
        sheet(args[0], sel, scale=int(args[2]) if len(args) > 2 else 5, cols=int(args[3]) if len(args) > 3 else 4)
    if '--nowrite' not in sys.argv:
        n = emit('king', 'KG', fr, variants())
        print('king: %d frames, %d bytes' % (len(fr), n))
