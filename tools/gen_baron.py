#!/usr/bin/env python3
"""Baron Gloomhorn (horned, fire-breathing brute): pose generator.
Uses the vector pixel-art engine in tools/gen_king.py (same lighting, ramps and outlines),
with a small skeleton: hips, a leaning torso, two-bone legs and arms, a head on a neck
pivot, forward-sweeping horns and a cape whose hem is posed per frame.

  python3 tools/gen_baron.py            rewrite the <gen:baron> block of src/art_bosses.js
  python3 tools/gen_baron.py out.png [filter] [scale] [cols] [--nowrite]
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gen_king import Canvas, Mat, _Ctx, crop, sheet, emit, recolour, mixhex   # noqa: E402

GROUND = 75
AX = 40
OX, OY = 50, 50
CW, CH = 190, 160
O = '#14101f'

RIM = '#e0663a'
HIDE = Mat(['#191428', '#2a2444', '#403a66', '#5c568c', '#8580b4'], sel='#2a2444', rim=RIM)
HIDEF = Mat(['#120e1e', '#1c1830', '#2a2444', '#3a3458', '#4c4670'])
PLATE = Mat(['#2a1420', '#45202c', '#63303a', '#84454a', '#a86458'], rim=RIM)
IRON = Mat(['#1a1c2a', '#363c54', '#5e6684', '#949cba', '#ccd2ea'], spec='#ffffff', sel='#363c54', gloss=True, rim=RIM)
IRONF = Mat(['#14141f', '#26263a', '#40405a', '#5c5c7c', '#7c7ca0'])
BONE = Mat(['#4a3028', '#7a5438', '#b08a54', '#dcc084', '#fff0c0'], spec='#fffbe8', sel='#7a5438', gloss=True, rim='#ff9a3c')
BONEF = Mat(['#33221e', '#553a2a', '#7a5a3c', '#9c7c54', '#b89a6c'])
CAPE = Mat(['#241040', '#3c1a66', '#5a2a94', '#7c42bc', '#a468dc'], sel='#3c1a66')
CAPEIN = Mat(['#4a0a20', '#780f2c', '#a01a3a', '#c8304a', '#e85a60'])
MOUTH = Mat(['#3a0a14', '#6a1420', '#a02a20', '#e0662a', '#ffb040'])
L0, L1, L2, L3 = '#ff5a1e', '#ff9a3c', '#ffd860', '#fff6c0'

EYES = {
    # o outline, r ember rim, O orange, Y yellow, W white-hot
    'glare': (['ooo.....', '.ooooo..', '.rOOoooo', 'rOYWYOo.', '.rOYYOo.', '..rrro..'], (3, 3)),
    'wide': (['.ooooo..', 'orOOOOo.', 'rOYWWYOo', 'rOYWWYOo', 'orOYYOo.', '.ooooo..'], (3, 3)),
    'slit': (['oooo....', '.ooooooo', '.rOYWYOo', '..rrrro.'], (3, 2)),
    'shut': (['oo.....', '..ooo..', '.....oo', '..ooo..', 'oo.....'], (3, 2)),
    'ko': (['o...o', '.o.o.', '..o..', '.o.o.', 'o...o'], (2, 2)),
    'sad': (['....ooo', '.oooo..', 'oo.....', '.rOOo..', '..rr...'], (3, 2)),
}
EYE_LEG = {'o': O, 'r': L0, 'O': L1, 'Y': L2, 'W': L3}


def ik(a, b, l1, l2, bend=1):
    dx, dy = b[0] - a[0], b[1] - a[1]
    d = max(0.01, min(math.hypot(dx, dy), l1 + l2 - 0.01))
    base = math.atan2(dy, dx)
    al = math.acos(max(-1, min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))))
    k = (a[0] + math.cos(base - bend * al) * l1, a[1] + math.sin(base - bend * al) * l1)
    e = (a[0] + math.cos(base) * d, a[1] + math.sin(base) * d)
    return k, e


def pol(o, ang, r):
    """ang in degrees from straight down, positive = forward (right)"""
    a = math.radians(ang)
    return (o[0] + math.sin(a) * r, o[1] + math.cos(a) * r)


def build(p):
    c = Canvas(CW, CH, OX, OY, outline=O)
    lean = p.get('lean', 0); bx, by = p.get('bx', 0), p.get('by', 0)
    hr, hx, hy = p.get('hr', 0), p.get('hx', 0), p.get('hy', 0)
    jaw = p.get('jaw', 0); heat = p.get('heat', 0)
    rot = p.get('rot', 0)
    root = c.M.then(rot, 40, 50, 0, 0)
    hipc = (36 + bx, 57 + by)
    torso = root.then(lean, hipc[0], hipc[1], bx, by)
    R = lambda pt: (lambda q: (q[0] - OX, q[1] - OY))(root.apply(*pt))   # root space -> canvas pose space
    T = lambda pt: (lambda q: (q[0] - OX, q[1] - OY))(torso.apply(*pt))

    # ---------- cape (behind everything): shoulders to a posed, scalloped hem ----------
    fl = p.get('flare', 0.0); wv = p.get('wave', 0.0); cl = p.get('capelift', 0.0)
    sh0, sh1 = T((24, 27)), T((40, 24))
    hemy = 66 + by * 0.5 - fl * 9 - cl
    hx0, hx1 = 30 - fl * 6, 6 - fl * 16
    hem = []
    n = 6
    for i in range(n + 1):
        t = i / n
        xx = hx0 + (hx1 - hx0) * t
        yy = hemy + (2.2 if i % 2 else -1.2) + math.sin((t * 1.5 + wv) * math.tau) * 1.8 - fl * 7 * t + (t * 3 if fl < 0.3 else 0)
        hem.append(R((xx, yy)))
    mid = R((12 - fl * 13, 44 + by - fl * 5 + math.sin(wv * math.tau) * 1.2))
    capepts = [sh0, sh1, R((36, 50 + by))] + hem + [mid]
    def cape_tex(u, v, s, qx, qy):
        f = math.sin((u * 2.6 + v * 0.8 + wv * 2) * math.pi)
        return s + f * 0.34 - 0.05
    c.poly(capepts, CAPE, bevel=3.0, light=0.0, tex=cape_tex, edge='line')
    # crimson lining peeks out along the hem
    for i in range(len(hem) - 1):
        (x0, y0), (x1, y1) = hem[i], hem[i + 1]
        c.path([(x0, y0 - 1.6), (x1, y1 - 1.6)], [2.2, 2.2], CAPEIN, light=0.1, edge='none', cast=0,
               clip=None)

    # ---------- legs ----------
    feet = p.get('feet', ((0, 0), (0, 0)))      # (dx, lift) near, far
    def leg(hip, foot, mat, iron, toe=0):
        hp = (hip[0] + bx * 0.6, hip[1] + by)
        ank = (foot[0] - 1, GROUND - 5.0 - foot[1])
        kn, ank = ik(hp, ank, 9.5, 9.5, bend=1)
        c.path([hp, kn], [12.0, 9.0], mat, edge='line')
        c.path([kn, ank], [8.5, 7.0], mat, edge='line')
        with c.xform(toe, ank[0], ank[1], 0, 0):
            c.poly([(ank[0] - 5.5, ank[1] - 1.5), (ank[0] + 5.0, ank[1] - 2.0), (ank[0] + 10.5, ank[1] + 2.0), (ank[0] + 11.0, ank[1] + 5.0), (ank[0] - 6.0, ank[1] + 5.0)], iron, bevel=2.4, light=0.05, edge='line')
            c.path([(ank[0] - 5.0, ank[1] - 2.2), (ank[0] + 4.6, ank[1] - 2.6)], [3.2, 3.2], iron, light=0.3, edge='soft', cast=0)   # cuff
            if iron is IRON:
                c.stamp(ank[0] + 8, ank[1] + 3, ['W.W', 'w.w'], {'W': '#fff6d8', 'w': '#c8b8a8'})
    c_feet = [(44 + feet[0][0], feet[0][1]), (33 + feet[1][0], feet[1][1])]
    toes = p.get('toes', (0, 0))
    leg(R((33, 56)), R((c_feet[1][0], GROUND))[:1] + (c_feet[1][1],), HIDEF, IRONF, toes[1]) if rot == 0 else None
    if rot != 0:
        leg((33, 56), (c_feet[1][0], c_feet[1][1]), HIDEF, IRONF, toes[1])

    arms = p.get('arms', ((10, 30), (-10, 20)))  # (shoulder angle, elbow bend) near, far
    def arm(sh, a, mat, iron, big=1.0):
        el = pol(sh, a[0], 10.5)
        wr = pol(el, a[0] + a[1], 9.0)
        # one continuous limb (no seam at the elbow), a spiked iron bracer, a gauntleted fist
        c.path([sh, el, wr], [10.0 * big, 8.6 * big, 7.4 * big], mat, edge='line')
        fa = math.atan2(wr[1] - el[1], wr[0] - el[0])
        ux, uy = math.cos(fa), math.sin(fa)
        b0 = (wr[0] - ux * 4.5, wr[1] - uy * 4.5)
        c.path([b0, (wr[0] - ux * 0.5, wr[1] - uy * 0.5)], [8.4 * big, 8.8 * big], iron, light=0.1, edge='line', cast=1)
        if iron is IRON:
            c.path([(b0[0] + uy * 3.6, b0[1] - ux * 3.6), (b0[0] + uy * 6.6 - ux * 1.5, b0[1] - ux * 6.6 - uy * 1.5)], [2.6, 0.8], BONE, light=0.2, edge='line', cast=0)
        fx, fy = wr[0] + ux * 3.2, wr[1] + uy * 3.2
        k = 4.4 * big
        c.poly([(fx - k, fy - k * 0.9), (fx + k * 0.7, fy - k), (fx + k * 1.1, fy - k * 0.2), (fx + k, fy + k * 0.8), (fx - k * 0.6, fy + k), (fx - k * 1.1, fy + k * 0.2)],
               iron, bevel=2.2, light=0.05, edge='line', cast=2)
        if iron is IRON:      # knuckle studs catch the light
            c.stamp(int(fx + k * 0.6), int(fy - k * 0.6), ['W', 'w', '.', 'W', 'w'], {'W': '#c8c4e0', 'w': IRON.ramp[1]})
        return (fx, fy)
    # far arm
    with _Ctx(c, torso):
        arm((41, 30), arms[1], HIDEF, IRONF, 0.9)

    with _Ctx(c, torso):
        # ---------- torso ----------
        puff = p.get('puff', 0.0)
        for k, th in enumerate((198, 226, 256)):                                        # bone spines down the hunched back
            t = math.radians(th); bx0, by0 = 31 + 11.0 * math.cos(t), 35 + 9.2 * math.sin(t)
            L = (6.5, 8.5, 7.0)[k]
            tip = (bx0 + math.cos(t - 0.35) * L, by0 + math.sin(t - 0.35) * L)
            c.path([(bx0, by0), ((bx0 + tip[0]) / 2, (by0 + tip[1]) / 2), tip], [5.2, 3.4, 1.0], BONE, light=0.1, edge='line', cast=1)
        c.ellipse(31, 35, 12.5, 10.5, HIDE, light=0.0, edge='line')                      # hunched back
        c.ellipse(37.5, 43, 14.5 + puff * 0.6, 15.0, HIDE, rot=-10, light=0.03, edge='soft', cast=1)
        # belly plates with glowing lava seams
        pcx, pcy, prx, pry = 44.5 + puff, 45.5, 9.0 + puff * 0.5, 10.5
        def plate_tex(u, v, s, qx, qy):
            for k, g0 in enumerate((-0.42, 0.08, 0.56)):
                d = (v - g0 - u * u * 0.18) * pry
                if 0 <= d < 1.0:
                    hot = abs(u) < 0.55 + heat * 0.3
                    return (0, (L3 if heat > 0.6 else L2) if hot else L1)
                if 1.0 <= d < 2.0: return (0, L0 if abs(u) < 0.75 else PLATE.ramp[1])
                if -1.0 <= d < 0 and heat > 0.3: return (0, L1)
            return s
        c.ellipse(pcx, pcy, prx, pry, PLATE, rot=-8, light=-0.05, tex=plate_tex, edge='soft', cast=0)
    # near leg (over the torso)
    if rot == 0:
        leg(R((40, 57)), (c_feet[0][0], c_feet[0][1]), HIDE, IRON, toes[0])
    else:
        leg((40, 57), (c_feet[0][0], c_feet[0][1]), HIDE, IRON, toes[0])

    with _Ctx(c, torso):
        # ---------- head ----------
        with c.xform(hr, 45, 31, hx, hy):
            # far horn
            fh = [(51, 15), (53, 9), (57, 5), (62, 3.5), (67, 5)]
            c.path(fh, [5.5, 5.0, 4.0, 2.8, 1.2], BONEF, edge='line')
            # pointed ear
            c.path([(41, 19), (37, 14), (35.5, 11)], [4.5, 3.2, 1.2], HIDE, light=-0.1, edge='line')
            if jaw:
                c.ellipse(57.5, 34.0 + jaw * 0.45, 8.0, 3.6 + jaw * 0.55, MOUTH, light=0.2 + heat * 0.5, edge='line')
            # lower jaw with an underbite
            c.path([(47, 34.5 + jaw * 0.6), (55, 37.0 + jaw * 1.2), (63, 35.5 + jaw * 1.35)], [6.0, 6.2, 4.4], HIDE, light=-0.12, edge='line')
            c.ellipse(50, 25, 11.5, 10.5, HIDE, light=0.06, edge='line', cast=2)          # skull
            c.ellipse(59.5, 28.5, 8.0, 5.8, HIDE, light=0.1, edge='soft', cast=1)        # muzzle
            if jaw:
                c.stamp(55, 34, ['W.W.W.W', 'w...w..'], {'W': '#fff6d8', 'w': '#d8c4b0'})
                c.stamp(56, 35 + int(jaw * 1.2), ['.W.W.W'], {'W': '#fff6d8'})
            # tusk jutting up from the lower jaw
            c.stamp(62, 31 + int(round(jaw * 1.3)), ['.W.', 'oWo', 'oWw', 'oww'], {'W': '#fff6d8', 'w': '#d8c4b0', 'o': O}, anchor=(1, 0), over=True)
            # brow ridge
            c.path([(47, 18.5), (53, 19.5), (59, 23)], [4.2, 4.2, 3.0], HIDE, light=0.2, edge='soft', cast=1)
            rows, anc = EYES[p.get('eye', 'glare')]
            c.stamp(55, 25, rows, EYE_LEG, anchor=anc)
            c.stamp(65, 27, ['oo', 'r.'] if heat < 0.5 else ['YY', 'OO'], {'o': O, 'r': L0, 'Y': L2, 'O': L1})   # nostril
            if not jaw:
                c.stamp(53, 33, ['ooooooooo'], {'o': O})
            # near horn: sweeps up and forward to a wicked point
            nh = [(45, 19), (44.5, 12), (47, 6), (52, 2), (58, 0.5), (64, 2.5)]
            c.path(nh, [8.0, 7.6, 6.6, 5.2, 3.6, 1.4], BONE, light=0.06, edge='line', cast=2,
                   tex=lambda t, side, s, qx, qy: s - 0.45 if (0.1 < t < 0.85 and int(t * 22) % 4 == 0) else s)
            c.path([(42, 22), (45, 22.5), (49, 21.5)], [4.2, 4.6, 4.0], IRON, light=0.1, edge='line', cast=1)   # iron horn band
            c.mark('horn', 64, 2.5); c.mark('mouth', 66, 34 + jaw); c.mark('eye', 55, 25); c.mark('nose', 67, 27)
        # ---------- near arm with spiked pauldron ----------
        sh = (35, 31)
        wr = arm(sh, arms[0], HIDE, IRON)
        c.mark('fist', wr[0], wr[1])
        c.path([(33, 23), (31, 18.5)], [4.0, 1.2], IRON, light=0.2, edge='line')        # pauldron spike
        c.ellipse(34, 28, 8.0, 6.6, IRON, rot=-15, light=0.06, edge='line', cast=2)
        c.stamp(31, 25, ['.##', '##.'], {'#': '#ffffff'})
        # cape clasp
        c.stamp(41, 26, ['.y.', 'yYy', '.g.'], {'y': '#ffc93a', 'Y': '#fff0a0', 'g': '#d88a18'}, anchor=(1, 1))
        c.mark('ctr', 40, 50)
    return c


def P(**k): return k


def poses():
    ps = {}
    for i in range(4):   # idle: slow heavy breathing, the cape stirring
        ps['baron_idle%d' % (i + 1)] = P(by=[0, 0, 1, 1][i], puff=[0, .6, 1, .4][i], hy=[0, 0, 0, 1][i], wave=i / 8, arms=((8 + i % 2 * 2, 28), (-12, 22)), heat=[0, .2, .4, .2][i])
    for i in range(6):   # walk: a stomping six-frame cycle, arms swinging against the legs
        ph = i / 6 * math.tau
        nf = (math.cos(ph) * 7, max(0.0, math.sin(ph)) * 5)
        ff = (math.cos(ph + math.pi) * 7, max(0.0, math.sin(ph + math.pi)) * 5)
        ps['baron_walk%d' % (i + 1)] = P(feet=(nf, ff), by=[1, 0, 0, 1, 0, 0][i], lean=4, wave=i / 6, flare=.12,
                                          arms=((8 - math.cos(ph) * 18, 30), (-6 + math.cos(ph) * 18, 26)), hy=[0, 0, 1, 0, 0, 1][i],
                                          toes=(-14 if 0 < i < 3 else 0, -14 if 3 < i < 6 else 0))
    # roar (intro, phase change)
    ps['baron_roar1'] = P(lean=6, by=2, hr=10, arms=((20, 50), (10, 50)), eye='slit', heat=.5, puff=1)
    ps['baron_roar2'] = P(lean=-10, by=-1, hr=-22, jaw=5, arms=((-40, -20), (-60, -10)), eye='wide', heat=1, flare=.35, wave=.2, puff=1.5)
    ps['baron_roar3'] = P(lean=-12, by=-1, hr=-25, jaw=6, arms=((-46, -24), (-66, -6)), eye='wide', heat=1, flare=.45, wave=.5, puff=1.5)
    # fire breath: rear back and fill the chest, then blast
    ps['baron_inhale1'] = P(lean=-6, hr=-8, arms=((-10, 40), (-24, 30)), eye='slit', heat=.5, puff=1, wave=.1)
    ps['baron_inhale2'] = P(lean=-12, by=1, hr=-14, arms=((-22, 46), (-34, 34)), eye='shut', heat=1, puff=2, wave=.3, flare=.1)
    ps['baron_breath1'] = P(lean=14, by=1, hr=6, hx=1, jaw=6, arms=((-30, -10), (-40, 0)), eye='wide', heat=1, flare=.4, wave=.6, feet=((3, 0), (-3, 0)))
    ps['baron_breath2'] = P(lean=12, by=1, hr=4, hx=1, jaw=5, arms=((-26, -12), (-36, 0)), eye='glare', heat=.8, flare=.5, wave=.9, feet=((3, 0), (-3, 0)))
    # leap: crouch, rise, hammer down, impact
    ps['baron_crouch1'] = P(by=4, lean=8, hr=4, arms=((-20, 40), (-30, 36)), eye='slit', wave=.2)
    ps['baron_crouch2'] = P(by=8, lean=14, hr=6, arms=((-34, 50), (-44, 44)), eye='slit', wave=.4, capelift=-2)
    ps['baron_jump'] = P(by=-2, lean=-6, hr=-10, arms=((150, 20), (140, 20)), feet=((-2, 7), (-6, 4)), toes=(20, 25), flare=.75, wave=.2, eye='glare', jaw=2, free=True)
    ps['baron_slam'] = P(by=0, lean=14, hr=10, arms=((60, 20), (50, 20)), feet=((3, 5), (-2, 7)), toes=(-10, 10), flare=1.0, wave=.6, eye='wide', jaw=4, free=True)
    ps['baron_land1'] = P(by=10, lean=24, hr=4, arms=((10, 6), (0, 6)), feet=((5, 0), (-5, 0)), flare=.5, wave=.1, eye='shut', capelift=-3)
    ps['baron_land2'] = P(by=6, lean=14, hr=2, arms=((6, 20), (-6, 20)), feet=((4, 0), (-4, 0)), flare=.2, wave=.4, eye='glare')
    # charge: lower the horns, paw the ground, run
    for i in range(3):
        ps['baron_aim%d' % (i + 1)] = P(by=5, lean=30, hr=22, arms=((-40, 30), (-50, 30)), eye='slit', heat=.4, wave=i / 3, flare=.15,
                                         feet=((4, 0), ([-4, -9, -1][i], [0, 1, 3][i])), toes=(0, [0, -20, 10][i]))
    for i in range(4):
        ph = i / 4 * math.tau
        ps['baron_charge%d' % (i + 1)] = P(by=4 + (i % 2), lean=36, hr=26, eye='slit', heat=.6, flare=.8, wave=i / 4,
                                            feet=((math.cos(ph) * 9, max(0, math.sin(ph)) * 6), (math.cos(ph + math.pi) * 9, max(0, math.sin(ph + math.pi)) * 6)),
                                            arms=((-50 + math.cos(ph) * 10, 60), (-60 - math.cos(ph) * 10, 50)), toes=(-16 if i == 1 else 0, -16 if i == 3 else 0))
    # horns buried in the wall: heaving to pull free
    for i in range(3):
        ps['baron_stuck%d' % (i + 1)] = P(by=5 + [0, 1, 0][i], lean=40 - [0, 4, 8][i], hr=30 + [0, 4, 8][i], hx=[0, 0, 1][i], eye=['shut', 'wide', 'shut'][i], jaw=[0, 2, 0][i],
                                           arms=((30 - i * 6, -30), (20 - i * 6, -30)), feet=(([-2, -4, -1][i], 0), ([-10, -8, -12][i], [0, 2, 0][i])), toes=(0, [-10, -25, 0][i]), flare=.05, wave=i / 3, capelift=-4)
    ps['baron_hurt1'] = P(by=11, lean=50, hr=20, eye='wide', jaw=5, arms=((60, 30), (70, 30)), feet=((6, 0), (-12, 0)), capelift=-6, flare=.3, wave=.3)
    ps['baron_hurt2'] = P(by=7, lean=44, hr=28, eye='shut', jaw=3, arms=((40, 10), (50, 10)), feet=((4, 0), (-11, 0)), capelift=-5, flare=.2, wave=.6)
    # defeat: stagger, then sink to one knee
    ps['baron_stagger1'] = P(lean=-12, by=1, hr=-16, eye='ko', jaw=3, arms=((-70, -30), (60, 40)), feet=((-4, 0), (-6, 3)), flare=.3, wave=.2)
    ps['baron_stagger2'] = P(lean=-4, by=2, hr=8, eye='ko', jaw=2, arms=((50, 40), (-60, -20)), feet=((2, 2), (-3, 0)), flare=.2, wave=.6)
    ps['baron_kneel'] = P(by=9, lean=22, hr=24, eye='sad', arms=((14, 4), (-10, 30)), feet=((6, 0), (-10, 0)), toes=(0, 30), capelift=-5, wave=.3)
    return ps


def render_all():
    frames = []
    for name, pose in poses().items():
        c = build(pose)
        g = c.resolve()
        if pose.get('free'):
            ax, ay = OX + AX, OY + GROUND + 1
        else:
            for y in range(OY + GROUND + 1, c.h): g[y] = [None] * c.w
            ax, ay = OX + AX, OY + GROUND + 1
        rows, ax, ay, mk = crop(g, ax, ay, c.marks)
        frames.append((name, rows, ax, ay, {k: v for k, v in mk.items() if k in ('horn', 'mouth', 'eye', 'nose', 'fist')}))
    return frames


def variants():
    hot = lambda t: (lambda col: mixhex(col, '#c8302a', t))
    return {'baron_r': recolour([HIDE, PLATE], hot(0.30))}


if __name__ == '__main__':
    fr = render_all()
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    if args:
        sel = [f for f in fr if len(args) < 2 or any(k in f[0] for k in args[1].split(','))]
        sheet(args[0], sel, scale=int(args[2]) if len(args) > 2 else 5, cols=int(args[3]) if len(args) > 3 else 4)
    if '--nowrite' not in sys.argv:
        n = emit('baron', 'BG', fr, variants())
        print('baron: %d frames, %d bytes' % (len(fr), n))
