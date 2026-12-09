#!/usr/bin/env python3
"""Generates King Grumble (giant crowned rhinoceros beetle) pose grids.
Shape-based pixel art: shaded ellipses/polygons/limb paths with top-left light,
selective outlines between parts, then hand-placed details (eyes, crown gems,
shell ridges and specular). Output: a JS snippet for src/art_bosses.js.
Usage: python3 tools/gen_king.py > /tmp/king.js"""
import math

W, H = 84, 54
GROUND = 53
RAMPS = {
    'shell': ['5', 'A', 'E', 'I'],
    'thorax': ['5', 'A', 'E', 'I'],
    'under': ['e', '5', '5', 'A'],
    'leg': ['e', '5', 'A', 'E'],
    'legB': ['e', 'e', '5', 'A'],
    'head': ['5', 'A', 'E', 'E'],
    'horn': ['K', 'k', 't', 'T'],
    'crown': ['g', 'G', 'y', 'Y'],
    'mand': ['e', 'K', 'k', 't'],
}


def inside(pts, x, y):
    c = False
    j = len(pts) - 1
    for i in range(len(pts)):
        xi, yi = pts[i]; xj, yj = pts[j]
        if ((yi > y) != (yj > y)) and (x < (xj - xi) * (y - yi) / (yj - yi + 1e-9) + xi):
            c = not c
        j = i
    return c


class Canvas:
    def __init__(self, flip=False, shift=0):
        self.mat = [[None] * W for _ in range(H)]
        self.part = [[-1] * W for _ in range(H)]
        self.shade = [[0.0] * W for _ in range(H)]
        self.n = 0
        self.flip = flip      # upside-down (beetle on its back)
        self.shift = shift

    def T(self, x, y):
        return (x, (H - 1 - y) + self.shift) if self.flip else (x, y)

    def put(self, x, y, mat, s):
        if 0 <= x < W and 0 <= y < H:
            self.mat[y][x] = mat
            self.part[y][x] = self.n
            self.shade[y][x] = s

    def ellipse(self, cx, cy, rx, ry, mat, light=0.0, ymax=None):
        self.n += 1
        for y in range(int(cy - ry) - 1, int(cy + ry) + 2):
            for x in range(int(cx - rx) - 1, int(cx + rx) + 2):
                dx, dy = (x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry
                if dx * dx + dy * dy <= 1.0 and (ymax is None or y <= ymax):
                    nz = math.sqrt(max(0.0, 1.0 - dx * dx - dy * dy))
                    s = (-0.5 * dx - 0.7 * dy + 0.5 * nz) * 1.6 - 0.25 + light
                    X, Y = self.T(x, y)
                    self.put(X, Y, mat, s)

    def poly(self, pts, mat, light=0.0):
        self.n += 1
        xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
        cx, cy = sum(xs) / len(xs), sum(ys) / len(ys)
        rx = (max(xs) - min(xs)) / 2 or 1; ry = (max(ys) - min(ys)) / 2 or 1
        for y in range(int(min(ys)) - 1, int(max(ys)) + 2):
            for x in range(int(min(xs)) - 1, int(max(xs)) + 2):
                if inside(pts, x + 0.5, y + 0.5):
                    s = -((x - cx) / rx * 0.7 + (y - cy) / ry * 0.95) + light
                    X, Y = self.T(x, y)
                    self.put(X, Y, mat, s)

    def path(self, pts, widths, mat, light=0.0):
        """thick limb along a polyline; samples every half pixel"""
        self.n += 1
        dense = []
        for i in range(len(pts) - 1):
            (x0, y0), (x1, y1) = pts[i], pts[i + 1]
            w0, w1 = widths[i], widths[i + 1]
            n = max(1, int(math.hypot(x1 - x0, y1 - y0) * 2))
            for k in range(n + 1):
                t = k / n
                dense.append((x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, w0 + (w1 - w0) * t))
        for (x, y, w) in dense:
            r = w / 2
            for yy in range(int(y - r) - 1, int(y + r) + 2):
                for xx in range(int(x - r) - 1, int(x + r) + 2):
                    if (xx + 0.5 - x) ** 2 + (yy + 0.5 - y) ** 2 <= r * r:
                        s = -((xx + 0.5 - x) / r * 0.7 + (yy + 0.5 - y) / r * 0.95) + light
                        X, Y = self.T(xx, yy)
                        self.put(X, Y, mat, s)


def ramp_char(mat, s):
    r = RAMPS[mat]
    if s > 0.8: return r[3]
    if s > 0.0: return r[2]
    if s > -0.75: return r[1]
    return r[0]


def leg(c, hip, knee, foot, mat, claw=1):
    hx, hy = hip; kx, ky = knee; fx, fy = foot
    c.path([(hx, hy), (kx, ky)], [4.6, 3.6], mat, light=0.2)
    c.path([(kx, ky), (fx, fy)], [3.4, 2.2], mat, light=0.2)
    # hooked claw
    c.path([(fx, fy), (fx + 2 * claw, fy + 0.5)], [2.0, 1.2], mat, light=0.3)


def build(p):
    flip = p.get('flip', False)
    c = Canvas(flip=flip, shift=p.get('shift', 0))
    bx, by = p.get('bx', 0), p.get('by', 0)       # body offset
    hx, hy = p.get('hx', 0), p.get('hy', 0)       # head offset (relative to body)
    walk = p.get('walk')                           # phase 0..1 or None
    crouch = p.get('crouch', 0)

    # ---- legs: hips along the underside; far legs first (darker) ----
    hips = [(62, 39), (46, 41), (28, 40)]          # front, middle, back
    spread = [7, 1, -7]
    def leg_pose(i, phase, far):
        hxp, hyp = hips[i]
        hxp += bx + (-3 if far else 0); hyp += by - (1 if far else 0)
        if flip:
            # flailing in the air (drawn in un-flipped space, legs point down -> after flip they point up)
            wig = math.sin((p.get('flail', 0) + i * 0.33 + (0.5 if far else 0)) * math.tau)
            knee = (hxp + spread[i] + wig * 3, hyp + 7)
            foot = (hxp + spread[i] * 1.4 + wig * 5, hyp + 13 + (1 if far else 0))
            return (hxp, hyp), knee, foot
        lift, dx = 0.0, 0.0
        if walk is not None:
            ph = (walk + phase) % 1.0
            dx = math.cos(ph * math.tau) * 4
            lift = max(0.0, math.sin(ph * math.tau)) * 3
        if p.get('charge'):
            dx = [-6, -8, -9][i] if not far else [-3, -5, -7][i]
        knee = (hxp + spread[i] + dx * 0.5, hyp + 5 - lift * 0.6 - crouch * 0.3)
        foot = (hxp + spread[i] * 1.3 + dx, GROUND - lift)
        return (hxp, hyp), knee, foot
    # tripod gait: near front/back + far middle together
    phases_near = [0.0, 0.5, 0.0]
    phases_far = [0.5, 0.0, 0.5]
    for i in range(3):
        leg(c, *leg_pose(i, phases_far[i], True), 'legB')

    # ---- abdomen (underside, behind the shell) ----
    c.ellipse(34 + bx, 38 + by, 25, 6.5, 'under', light=-0.1)
    # ---- shell (elytra), clipped at its rim ----
    c.ellipse(35 + bx, 25 + by, 29, 19, 'shell', light=0.25, ymax=37 + by)
    # ---- thorax shield ----
    c.ellipse(61 + bx, 26 + by, 10.5, 12.5, 'thorax', light=0.3)
    # ---- head (lowered for charge/windup) ----
    hxx, hyy = 72 + bx + hx, 32 + by + hy
    c.ellipse(hxx, hyy, 9.5, 9, 'head', light=0.15)
    # ---- mandibles ----
    c.path([(hxx + 4, hyy + 5), (hxx + 9, hyy + 7), (hxx + 10, hyy + 10)], [4.0, 3.0, 1.6], 'mand', light=0.2)
    # ---- horn: curves forward and up from the snout ----
    pts, ws = [], []
    steps = 16
    lean = p.get('hornLean', 0.0)
    for i in range(steps):
        t = i / (steps - 1)
        x = hxx + 4 + t * 7 + lean * t * 5
        y = hyy - 4 - t * 24 + (t ** 2) * 7 + lean * t * 9
        pts.append((x, y)); ws.append(9.0 - t * 7.0)
    c.path(pts, ws, 'horn', light=0.35)
    # small thorax horn (second point) behind the crown
    c.path([(66 + bx, 17 + by), (70 + bx, 14 + by), (72 + bx, 13 + by)], [3.6, 2.6, 1.4], 'horn', light=0.35)
    # ---- near legs (in front of the body) ----
    for i in range(3):
        leg(c, *leg_pose(i, phases_near[i], False), 'leg')
    # ---- crown on the thorax ----
    tilt = p.get('crownTilt', 0)
    cx0, cy0 = 51 + bx + (-3 if tilt else 0), 16 + by + (-2 if tilt else 0)
    crown = [(cx0, cy0 + 1), (cx0 - 1, cy0 - 8), (cx0 + 4, cy0 - 4), (cx0 + 9, cy0 - 12 - tilt), (cx0 + 14, cy0 - 4), (cx0 + 19, cy0 - 9), (cx0 + 18, cy0 + 1 - tilt)]
    c.poly(crown, 'crown', light=0.35)

    # ---- resolve to chars with selective outlines ----
    g = [['.'] * W for _ in range(H)]
    for y in range(H):
        for x in range(W):
            m = c.mat[y][x]
            if m is None:
                continue
            s = c.shade[y][x]
            if flip:
                s = s  # lighting handled in un-flipped space is fine for a belly-up read
            ch = ramp_char(m, s)
            pid = c.part[y][x]
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < W and 0 <= ny < H and c.part[ny][nx] != -1 and c.part[ny][nx] < pid and c.mat[ny][nx] != m:
                    ch = 'o'
                    break
            g[y][x] = ch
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

    def px(x, y, ch, only_on=None):
        X, Y = c.T(x, y)
        if 0 <= X < W and 0 <= Y < H and (only_on is None or g[Y][X] in only_on):
            g[Y][X] = ch

    body = '5AEIJW'
    # shell ridges: two dark grooves following the dome, plus the rim groove
    for k, (rr, ch) in enumerate(((0.62, 'A'), (0.8, 'A'))):
        for a in range(200, 345, 2):
            t = math.radians(a)
            x = 35 + bx + math.cos(t) * 29 * rr
            y = 25 + by + math.sin(t) * 19 * rr + 3
            px(int(x), int(y), '5' if ch == 'A' else ch, only_on='AEI')
    for x in range(8 + bx, 62 + bx):
        px(x, 37 + by, 'o', only_on=body + 'e')
    # abdomen segments
    for x in range(14 + bx, 58 + bx, 6):
        for y in range(39 + by, 44 + by):
            px(x, y, 'e', only_on='5A')
    # specular streak on the dome (top-left), and a soft second highlight
    for a in range(212, 262, 2):
        t = math.radians(a)
        x = 35 + bx + math.cos(t) * 22
        y = 25 + by + math.sin(t) * 13
        px(int(x), int(y), 'J', only_on='EI')
        px(int(x), int(y) + 1, 'I', only_on='E')
    px(21 + bx, 12 + by, 'W', only_on='JI'); px(22 + bx, 12 + by, 'W', only_on='JI')
    # thorax glint
    px(56 + bx, 18 + by, 'J', only_on='EI'); px(57 + bx, 18 + by, 'J', only_on='EI'); px(56 + bx, 19 + by, 'I', only_on='E')
    # crown gems + glint
    gx, gy = cx0, cy0
    for (dx, dy, ch) in ((9, -4, '2'), (10, -4, '2'), (9, -3, 'r'), (10, -3, 'r'), (9, -5, '1')):
        px(gx + dx, gy + dy - tilt, ch, only_on='gGyY')
    for (dx, dy) in ((3, -2), (15, -2)):
        px(gx + dx, gy + dy, 'B', only_on='gGyY'); px(gx + dx, gy + dy + 1, 'b', only_on='gGyY')
    px(gx + 9, gy - 11 - tilt, '1', only_on='gGyY'); px(gx - 1, gy - 7, '1', only_on='gGyY'); px(gx + 18, gy - 8, '1', only_on='gGyY')
    for x in range(gx, gx + 19):
        px(x, gy - 1, 'g', only_on='Gy'); px(x, gy, 'G', only_on='gy')
    # glowing eye with heavy brow
    ex, ey = hxx + 1, hyy - 2
    if p.get('shut'):
        for (dx, dy) in ((-3, -2), (-2, -1), (-1, 0), (0, 0), (1, 0), (2, -1), (3, -2), (-3, 1), (3, 1)):
            px(ex + dx, ey + dy, 'o')
    else:
        glow = '2' if p.get('angry') else 'y'
        rim = 'r' if p.get('angry') else 'G'
        # heavy brow ridge slanting down toward the snout
        for dx in range(-4, 5):
            px(ex + dx, ey - 3 + (1 if dx > 1 else 0), 'o')
        px(ex - 4, ey - 4, 'o'); px(ex - 3, ey - 4, 'o')
        for (dx, dy, ch) in ((-3, -2, 'o'), (-2, -2, rim), (-1, -2, glow), (0, -2, glow), (1, -2, rim), (2, -2, 'o'),
                             (-3, -1, rim), (-2, -1, glow), (-1, -1, 'Y'), (0, -1, 'W'), (1, -1, glow), (2, -1, rim), (3, -1, 'o'),
                             (-3, 0, rim), (-2, 0, glow), (-1, 0, 'Y'), (0, 0, 'Y'), (1, 0, glow), (2, 0, rim), (3, 0, 'o'),
                             (-2, 1, 'o'), (-1, 1, rim), (0, 1, rim), (1, 1, 'o')):
            px(ex + dx, ey + dy, ch)
    # horn ridge highlight
    for i, (x, y) in enumerate(pts[2:12]):
        if i % 3 == 0:
            px(int(x) - 1, int(y), 'K', only_on='kt')
    # claws get a tip highlight
    return [''.join(r) for r in g]


POSES = {
    'king1': {'walk': 0.0},
    'king2': {'walk': 0.25, 'by': 1},
    'king3': {'walk': 0.5},
    'king4': {'walk': 0.75, 'by': 1},
    'king_windup': {'by': 3, 'crouch': 4, 'hy': 3, 'hornLean': 0.6, 'angry': True},
    'king_charge': {'bx': 1, 'by': 2, 'hy': 4, 'hornLean': 1.0, 'charge': True, 'angry': True},
    'king_hurt': {'by': 1, 'shut': True, 'crownTilt': 2, 'hy': -1},
    'king_flip': {'flip': True, 'shift': 6, 'flail': 0.0, 'shut': True, 'crownTilt': 2},
    'king_flip2': {'flip': True, 'shift': 6, 'flail': 0.5, 'shut': True, 'crownTilt': 2},
}

if __name__ == '__main__':
    out = ['  // ---- King Grumble (generated by tools/gen_king.py) ----']
    for name, pose in POSES.items():
        rows = build(pose)
        out.append(f"  KD('{name}', [")
        for r in rows:
            out.append(f"    '{r}',")
        out.append('  ]);')
    print('\n'.join(out))
