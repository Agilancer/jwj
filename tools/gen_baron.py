#!/usr/bin/env python3
"""Generates Baron Gloomhorn pose grids (shape-based pixel art with
top-left lighting, selective outlines and hand-placed details).
Output: a JS snippet printed to stdout (paste/append into src/art_bosses.js)."""
import math

K = 1.4                 # geometry below is authored on a 48-px grid and rasterised at K x
W, H = 68, 68
RAMPS = {
    'rim': ['6', '6', '6', '6'],
    'scale': ['1', '2', '3', '4'],
    'scaleB': ['0', '1', '2', '3'],  # far-side limbs, darker
    'cape': ['A', 'A', 'E', 'I'],
    'horn': ['K', 'k', 't', 'T'],   # old bone, not gold
    'iron': ['0', 'Z', 's', 'S'],
    'chest': ['1', '1', '2', '2'],
}


class Canvas:
    def __init__(self):
        self.mat = [[None] * W for _ in range(H)]
        self.part = [[-1] * W for _ in range(H)]
        self.shade = [[0.0] * W for _ in range(H)]
        self.n = 0

    def put(self, x, y, mat, s):
        if 0 <= x < W and 0 <= y < H:
            self.mat[y][x] = mat
            self.part[y][x] = self.n
            self.shade[y][x] = s

    def ellipse(self, cx, cy, rx, ry, mat, light=0.0):
        cx, cy, rx, ry = cx * K, cy * K, rx * K, ry * K
        self.n += 1
        for y in range(int(cy - ry) - 1, int(cy + ry) + 2):
            for x in range(int(cx - rx) - 1, int(cx + rx) + 2):
                dx, dy = (x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry
                if dx * dx + dy * dy <= 1.0:
                    s = -(dx * 0.75 + dy * 0.9) + light
                    self.put(x, y, mat, s)

    def poly(self, pts, mat, light=0.0):
        pts = [(x * K, y * K) for x, y in pts]
        self.n += 1
        xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
        cx, cy = sum(xs) / len(xs), sum(ys) / len(ys)
        rx = (max(xs) - min(xs)) / 2 or 1; ry = (max(ys) - min(ys)) / 2 or 1
        for y in range(int(min(ys)), int(max(ys)) + 1):
            for x in range(int(min(xs)), int(max(xs)) + 1):
                if inside(pts, x + 0.5, y + 0.5):
                    s = -((x - cx) / rx * 0.75 + (y - cy) / ry * 0.9) + light
                    self.put(x, y, mat, s)

    def thick_path(self, pts, widths, mat, light=0.0, ridges=0):
        pts = [(x * K, y * K) for x, y in pts]; widths = [w * K for w in widths]
        self.n += 1
        for i, ((x, y), w) in enumerate(zip(pts, widths)):
            r = w / 2
            for yy in range(int(y - r) - 1, int(y + r) + 2):
                for xx in range(int(x - r) - 1, int(x + r) + 2):
                    if (xx + 0.5 - x) ** 2 + (yy + 0.5 - y) ** 2 <= r * r:
                        s = -((xx + 0.5 - x) / r * 0.8 + (yy + 0.5 - y) / r * 0.9) + light
                        if ridges and i % ridges == 0:
                            s -= 0.9
                        self.put(xx, yy, mat, s)


def inside(pts, x, y):
    c = False
    j = len(pts) - 1
    for i in range(len(pts)):
        xi, yi = pts[i]; xj, yj = pts[j]
        if ((yi > y) != (yj > y)) and (x < (xj - xi) * (y - yi) / (yj - yi + 1e-9) + xi):
            c = not c
        j = i
    return c


def ramp_char(mat, s):
    r = RAMPS[mat]
    if s > 0.75: return r[3]
    if s > 0.05: return r[2]
    if s > -0.7: return r[1]
    return r[0]


def build(p):
    c = Canvas()
    by = p.get('by', 0)           # body bob (positive = down)
    hx, hy = p.get('hx', 0), p.get('hy', 0) + by
    cr = p.get('crouch', 0)       # legs compressed
    jump = p.get('jump', False)
    lf = p.get('lf', (0, 0)); lb = p.get('lb', (0, 0))
    flare = p.get('flare', 0)
    # ---- cape (behind everything) ----
    cape = [(13, 16 + by), (25, 15 + by), (24, 30 + by), (21 - flare // 2, 44 + by // 2 - cr // 2)]
    hem = []
    x0, x1 = 21 - flare // 2, 2 - flare
    n = 6
    for i in range(n + 1):
        t = i / n
        xx = x0 + (x1 - x0) * t
        yy = 44 + by // 2 - cr // 2 + (2 if i % 2 else -1) - int(flare * 0.8 * t)
        hem.append((xx, yy))
    cape = cape[:3] + hem + [(4 - flare, 30 + by - flare // 2), (8, 20 + by)]
    c.poly(cape, 'cape', light=0.2)
    # ---- back leg ----
    if jump:
        c.ellipse(20 + lb[0], 36 + by + lb[1], 5, 4.5, 'scaleB')
        c.ellipse(18 + lb[0], 40 + by + lb[1], 5, 2.5, 'iron')
    else:
        c.ellipse(20 + lb[0], 36 + by + cr // 2, 5, 5 - cr / 4, 'scaleB')
        c.poly([(16 + lb[0], 38 + cr), (23 + lb[0], 38 + cr), (23 + lb[0] + lb[1], 45), (16 + lb[0] + lb[1], 45)], 'scaleB')
        c.poly([(13 + lb[0] + lb[1], 44), (23 + lb[0] + lb[1], 44), (24 + lb[0] + lb[1], 47), (12 + lb[0] + lb[1], 47)], 'iron', light=0.3)
    # ---- torso ----
    c.ellipse(26, 27 + by + cr * 0.6, 12, 10.5 - cr * 0.15, 'scale', light=0.15)
    # chest plate
    c.ellipse(31, 29 + by + cr * 0.6, 6.5, 6.5, 'chest', light=-0.2)
    # ---- front leg ----
    if jump:
        c.ellipse(31 + lf[0], 37 + by + lf[1], 5.5, 5, 'scale')
        c.ellipse(34 + lf[0], 41 + by + lf[1], 5, 2.5, 'iron', light=0.3)
    else:
        c.ellipse(31 + lf[0], 37 + by + cr // 2, 6, 5.5 - cr / 4, 'scale', light=0.1)
        c.poly([(27 + lf[0], 39 + cr), (35 + lf[0], 39 + cr), (35 + lf[0] + lf[1], 45), (27 + lf[0] + lf[1], 45)], 'scale', light=0.1)
        c.poly([(26 + lf[0] + lf[1], 44), (38 + lf[0] + lf[1], 44), (39 + lf[0] + lf[1], 47), (25 + lf[0] + lf[1], 47)], 'iron', light=0.4)
    # ---- arm (front) + gauntlet ----
    ax, ay = p.get('arm', (0, 0))
    c.thick_path([(23, 21 + by), (26, 25 + by), (30 + ax, 28 + by + ay), (33 + ax, 30 + by + ay)], [7, 7, 6, 6], 'scale', light=0.25)
    c.ellipse(36 + ax, 31 + by + ay, 4.5, 4.2, 'iron', light=0.3)
    # ---- head ----
    c.ellipse(34 + hx, 14 + hy, 8.5, 7.5, 'scale', light=0.35)
    c.ellipse(40 + hx, 17 + hy, 5.5, 4.2, 'scale', light=0.25)  # snout
    mo = p.get('mouth', 0)
    c.ellipse(38 + hx, 21 + hy + mo, 6.5, 2.6, 'scale', light=-0.1)  # jaw
    # ---- horn (big ram curl, side view) ----
    pts, ws = [], []
    steps = 30
    for i in range(steps):
        t = i / (steps - 1)
        th = -1.15 - t * 4.3
        r = 8.4 - t * 4.6
        pts.append((29.5 + hx + math.cos(th) * r, 13.0 + hy + math.sin(th) * r))
        ws.append(5.8 - t * 3.0)
    c.thick_path(pts, ws, 'horn', light=0.25, ridges=5)
    # far horn: a sharp spike sweeping up and back over the head
    c.thick_path([(35 + hx, 8 + hy), (37 + hx, 4 + hy), (37.5 + hx, 1.5 + hy), (36.5 + hx, -0.5 + hy)], [3.4, 2.8, 2.0, 1.2], 'horn', light=0.5)

    # ---- resolve to chars with outlines ----
    g = [['.'] * W for _ in range(H)]
    for y in range(H):
        for x in range(W):
            m = c.mat[y][x]
            if m is None:
                continue
            ch = ramp_char(m, c.shade[y][x])
            # selective inner outline: edge against a part drawn earlier (behind)
            pid = c.part[y][x]
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < W and 0 <= ny < H and c.part[ny][nx] != -1 and c.part[ny][nx] < pid and c.mat[ny][nx] != m:
                    ch = RAMPS[m][0] if m not in ('scale', 'scaleB', 'chest') else '0'
                    break
            g[y][x] = ch
    # warm rim light: the citadel's lava glows from below-right, so the last lit pixel on
    # the right/bottom silhouette of hide, horn and iron catches a hot orange edge
    rim = [row[:] for row in g]
    for y in range(H):
        for x in range(W):
            m = c.mat[y][x]
            if m not in ('scale', 'horn', 'iron', 'chest') or g[y][x] in '0o':
                continue
            right = x + 1 >= W or c.mat[y][x + 1] is None
            below = y + 1 >= H or c.mat[y + 1][x] is None
            if right or (below and m != 'iron'):
                rim[y][x] = '6' if m != 'horn' else 'O'
            elif (x + 2 < W and c.mat[y][x + 2] is None and m == 'scale'):
                rim[y][x] = '5'
    g = rim
    # outer outline
    out = [row[:] for row in g]
    for y in range(H):
        for x in range(W):
            if g[y][x] != '.':
                continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < W and 0 <= ny < H and g[ny][nx] != '.':
                    out[y][x] = 'o'
                    break
    g = out

    def px(x, y, ch):
        if 0 <= x < W and 0 <= y < H:
            g[y][x] = ch

    def S(v):
        return int(round(v * K))

    def solid(x, y):
        return 0 <= x < W and 0 <= y < H and g[y][x] not in '.o'

    # ---- details (final-pixel coordinates) ----
    # cape lining stripe + clasp
    for yy in range(S(18 + by), S(30 + by)):
        xx = S(9 - flare / 3) - (yy - S(18 + by)) // 3
        if solid(xx, yy):
            px(xx, yy, 'D')
            if solid(xx + 1, yy):
                px(xx + 1, yy, 'D')
    cx0, cy0 = S(23.5), S(16 + by)
    for (dx, dy, ch) in ((0, 0, 'Y'), (1, 0, 'y'), (2, 0, 'y'), (0, 1, 'y'), (1, 1, 'y'), (2, 1, 'G'), (0, 2, 'y'), (1, 2, 'G'), (2, 2, 'G')):
        px(cx0 + dx, cy0 + dy, ch)
    # chest: three armour plates split by clean glowing lava seams
    ccx, ccy, crx, cry = 31 * K, (29 + by + cr * 0.6) * K, 6.5 * K, 6.5 * K
    for k, off in enumerate((-2.6, 1.4)):
        sy = int(round(ccy + off * K))
        for x in range(int(ccx - crx) + 2, int(ccx + crx) - 1):
            dx = (x + 0.5 - ccx) / crx
            if dx * dx >= 0.9:
                continue
            yy = sy + int(round(dx * dx * 2))    # seams curve with the barrel chest
            if solid(x, yy) and c.mat[yy][x] == 'chest':
                edge = dx * dx > 0.6
                px(x, yy, 'O' if edge else 'x')   # white-hot core, orange toward the sides
                if solid(x, yy + 1) and c.mat[yy + 1][x] == 'chest':
                    px(x, yy + 1, '7')
                if not edge and solid(x, yy - 1) and c.mat[yy - 1][x] == 'chest':
                    px(x, yy - 1, '6')           # glow bleeding onto the plate above
    # eye: angry brow over a 2x2 white-hot core with an orange glow ring
    ex, ey = S(37 + hx), S(12 + hy)
    if p.get('shut'):
        for x in range(ex - 2, ex + 4):
            px(x, ey + 1, 'o')
        px(ex - 3, ey, 'o'); px(ex + 4, ey, 'o'); px(ex - 3, ey - 1, 'o')
    else:
        for i, x in enumerate(range(ex - 4, ex + 5)):
            px(x, ey - 3 + i // 4, 'o')
            px(x, ey - 4 + i // 4, 'o' if i < 6 else g[ey - 4 + i // 4][x])
        ring = [(-2, -1, '7'), (-1, -2, 'O'), (0, -2, 'O'), (1, -2, '7'), (2, -1, 'o'),
                (-2, 0, 'O'), (-2, 1, '7'), (-1, 2, '7'), (0, 2, 'O'), (1, 2, '7'), (2, 0, 'O'), (2, 1, 'o'),
                (-1, -1, 'U'), (0, -1, 'U'), (1, -1, 'O'), (-1, 0, 'U'), (0, 0, 'W'), (1, 0, 'U'),
                (-1, 1, 'O'), (0, 1, 'U'), (1, 1, 'O')]
        for (dx, dy, ch) in ring:
            px(ex + dx, ey + dy, ch)
    # nostril
    nx_, ny_ = S(43.5 + hx), S(15 + hy)
    px(nx_, ny_, 'o'); px(nx_ + 1, ny_, 'o'); px(nx_ - 1, ny_, '1')
    # mouth / jaw line + tusk
    mo = p.get('mouth', 0)
    jy = S(19 + hy)
    if mo:
        # open jaw: a wedge that widens toward the snout, fire glowing in the throat, fangs
        mh = S(mo) + 1
        x0, x1 = S(34 + hx), S(45 + hx)
        for x in range(x0, x1):
            hgt = max(1, int(round(mh * min(1.0, (x - x0 + 1) / ((x1 - x0) * 0.55)))))
            for yy in range(jy, jy + hgt + 1):
                if not (solid(x, yy) or g[yy][x] == 'o'):
                    continue
                if yy == jy or yy == jy + hgt:
                    px(x, yy, 'o')
                else:
                    throat = (x - x0) < (x1 - x0) * 0.4
                    px(x, yy, ('x' if yy == jy + hgt // 2 + 1 else 'O') if throat else 'D')
        for x in range(x0 + 5, x1 - 1, 3):
            if g[jy + 1][x] == 'D':
                px(x, jy + 1, 'w')
            if g[jy + mh - 1][x + 1] == 'D':
                px(x + 1, jy + mh - 1, 'w')
    else:
        for x in range(S(34 + hx), S(45 + hx)):
            if solid(x, jy):
                px(x, jy, 'o')
        tx = S(41 + hx)
        for (dx, dy, ch) in ((0, 1, 'w'), (1, 1, 'T'), (0, 2, 'w'), (1, 2, 'T'), (0, 3, 'T'),
                             (-1, 1, 'o'), (-1, 2, 'o'), (-1, 3, 'o'), (2, 1, 'o'), (2, 2, 'o'), (1, 3, 'o'), (0, 4, 'o')):
            px(tx + dx, jy + dy, ch)
    # gauntlet knuckle shine
    ax, ay = p.get('arm', (0, 0))
    gx, gy = S(36 + ax), S(31 + by + ay)
    px(gx - 1, gy - 3, 'S'); px(gx, gy - 3, 'S'); px(gx - 2, gy - 2, 'S')
    # foot claws
    if not jump:
        for (fx, base) in ((38 + lf[0] + lf[1], 47), (24 + lb[0] + lb[1], 47)):
            X, Y = S(fx), S(base) - 1
            for k in range(3):
                if solid(X - 1 - k * 2, Y - 1):
                    px(X - k * 2, Y, 'w'); px(X - k * 2, Y - 1, 'T')
    return [''.join(r) for r in g]


def rot90(rows):  # clockwise: head (right) ends up pointing down
    h, w = len(rows), len(rows[0])
    return [''.join(rows[h - 1 - y][x] for y in range(h)) for x in range(w)]


POSES = {
    'baron_idle1': {},
    'baron_idle2': {'by': 1, 'hy': 0},
    'baron_walk1': {'lf': (2, 1), 'lb': (-2, -1), 'by': 0, 'arm': (1, -1)},
    'baron_walk2': {'lf': (-2, -1), 'lb': (2, 1), 'by': 1, 'arm': (-1, 1)},
    'baron_breath': {'hx': 2, 'hy': 1, 'mouth': 3, 'arm': (-2, 1)},
    'baron_crouch': {'by': 4, 'crouch': 4, 'hy': 1, 'arm': (0, 1)},
    'baron_jump': {'by': -1, 'jump': True, 'lf': (1, -2), 'lb': (-1, -2), 'flare': 6, 'arm': (1, -3)},
    'baron_hurt': {'by': 1, 'shut': True, 'mouth': 1, 'hx': -1},
    'baron_kneel': {'by': 6, 'crouch': 6, 'hy': 4, 'hx': 1, 'shut': True, 'arm': (1, 6), 'lf': (2, 0)},
}

if __name__ == '__main__':
    out = ['  // ---- Baron Gloomhorn (generated by tools/gen_baron.py) ----']
    grids = {k: build(v) for k, v in POSES.items()}
    grids['baron_stuck'] = rot90(build({'mouth': 2, 'shut': False, 'lf': (2, -2), 'lb': (-2, -3)}))
    for name, rows in grids.items():
        # trim fully empty rows at top to keep anchors consistent (keep 48x48)
        out.append(f"  BD('{name}', [")
        for r in rows:
            out.append(f"    '{r}',")
        out.append('  ]);')
    print('\n'.join(out))
