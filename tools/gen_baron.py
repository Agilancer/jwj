#!/usr/bin/env python3
"""Generates Baron Gloomhorn pose grids (shape-based pixel art with
top-left lighting, selective outlines and hand-placed details).
Output: a JS snippet printed to stdout (paste/append into src/art_bosses.js)."""
import math

W, H = 48, 48
RAMPS = {
    'scale': ['1', '2', '3', '4'],
    'scaleB': ['0', '1', '2', '3'],  # far-side limbs, darker
    'cape': ['A', 'A', 'E', 'I'],
    'horn': ['g', 'G', 'y', 'Y'],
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
        self.n += 1
        for y in range(int(cy - ry) - 1, int(cy + ry) + 2):
            for x in range(int(cx - rx) - 1, int(cx + rx) + 2):
                dx, dy = (x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry
                if dx * dx + dy * dy <= 1.0:
                    s = -(dx * 0.75 + dy * 0.9) + light
                    self.put(x, y, mat, s)

    def poly(self, pts, mat, light=0.0):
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
        c.ellipse(21 + lb[0], 36 + by + cr // 2, 5, 5 - cr / 4, 'scaleB')
        c.poly([(17 + lb[0], 38 + cr), (25 + lb[0], 38 + cr), (25 + lb[0] + lb[1], 45), (17 + lb[0] + lb[1], 45)], 'scaleB')
        c.poly([(15 + lb[0] + lb[1], 44), (26 + lb[0] + lb[1], 44), (27 + lb[0] + lb[1], 47), (14 + lb[0] + lb[1], 47)], 'iron', light=0.3)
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
    # ---- horn (ram curl, side view) ----
    pts, ws = [], []
    steps = 22
    for i in range(steps):
        t = i / (steps - 1)
        th = -1.05 - t * 3.6
        r = 7.2 - t * 4.0
        pts.append((29.5 + hx + math.cos(th) * r, 11.5 + hy + math.sin(th) * r))
        ws.append(4.4 - t * 2.0)
    c.thick_path(pts, ws, 'horn', light=0.25, ridges=4)
    # far horn tip peeking above the head
    c.thick_path([(36 + hx, 7 + hy), (37 + hx, 4 + hy), (36 + hx, 2 + hy)], [3, 2.4, 1.6], 'horn', light=0.5)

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

    # ---- details ----
    # cape lining stripe + clasp
    for yy in range(18 + by, 30 + by):
        xx = 9 - (yy - 18 - by) // 3 - flare // 3
        if g[yy][xx] not in '.o':
            px(xx, yy, 'D')
    for (x, y) in ((23, 16), (24, 16), (23, 17), (24, 17)):
        px(x, y + by, 'y')
    px(23, 16 + by, 'Y')
    # magma cracks on chest
    cracks = [(29, 24), (30, 25), (30, 26), (29, 27), (30, 28), (31, 29), (31, 30), (30, 31), (31, 32), (33, 26), (34, 27), (33, 28), (34, 29), (27, 29), (28, 30)]
    for (x, y) in cracks:
        yy = y + by + int(cr * 0.6)
        if g[yy][x] not in '.o':
            px(x, yy, 'x' if (x + y) % 3 else '7')
    # eye (angry brow) or shut
    ex, ey = 37 + hx, 12 + hy
    if p.get('shut'):
        for x in range(ex - 1, ex + 3):
            px(x, ey + 1, 'o')
        px(ex - 2, ey, 'o'); px(ex + 3, ey, 'o')
    else:
        for x in range(ex - 2, ex + 4):
            px(x, ey - 2, 'o')
        px(ex - 3, ey - 3, 'o'); px(ex + 4, ey - 1, 'o')
        for (x, y, ch) in ((ex - 1, ey - 1, 'x'), (ex, ey - 1, 'U'), (ex + 1, ey - 1, 'U'), (ex + 2, ey - 1, 'O'), (ex + 3, ey - 1, 'o'),
                           (ex - 1, ey, 'U'), (ex, ey, 'U'), (ex + 1, ey, 'e'), (ex + 2, ey, 'e'), (ex + 3, ey, 'o'),
                           (ex - 1, ey + 1, 'O'), (ex, ey + 1, 'O'), (ex + 1, ey + 1, 'O'), (ex + 2, ey + 1, 'o')):
            px(x, y, ch)
        px(ex - 1, ey - 1, 'W')
    # nostril
    px(44 + hx, 15 + hy, 'o'); px(43 + hx, 15 + hy, '1')
    # mouth / jaw line + tusk
    if mo:
        for x in range(34 + hx, 45 + hx):
            for yy in range(19 + hy, 20 + hy + mo):
                if g[yy][x] not in '.':
                    px(x, yy, 'D' if yy > 19 + hy else 'o')
        for x in range(35 + hx, 44 + hx):
            if g[20 + hy + mo // 2][x] == 'D':
                px(x, 20 + hy + mo // 2, 'x' if x % 2 else 'O')
        px(41 + hx, 20 + hy + mo - 1, 'T'); px(41 + hx, 19 + hy + mo - 2, 'T'); px(42 + hx, 20 + hy + mo - 1, 'w')
    else:
        for x in range(34 + hx, 45 + hx):
            if g[19 + hy][x] not in '.':
                px(x, 19 + hy, 'o')
        for (x, y, ch) in ((41, 18, 'T'), (41, 17, 'T'), (42, 18, 'w'), (41, 16, 'o'), (42, 17, 'o'), (40, 17, 'o'), (40, 18, 'o')):
            px(x + hx, y + hy, ch)
    # scale texture on torso
    for y in range(20, 36):
        for x in range(16, 34):
            yy = y + by
            if 0 <= yy < H and g[yy][x] == '2' and (x * 3 + y * 5) % 11 == 0:
                px(x, yy, '3')
    # gauntlet knuckle shine + claws on feet
    px(36 + ax, 29 + by + ay, 'S')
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
