"""Rim and tyre designs. Unit wheel: radius 1, width 1, axis x, outer face +x.
The game bakes the real radius and width when a vehicle is loaded."""

import math

from kit import Model


def tyre(m, rim=0.68, tread='road', wall=0.16):
    """Tyre cross-section, rounder for tall sidewalls. The band on the outer
    sidewall is its own slot, so tyres can have coloured or white walls."""
    s = 22
    d = 1 - rim
    if tread == 'slick':
        p = [(rim, 0.46), (rim + d * 0.28, 0.483), (rim + d * 0.6, 0.5), (0.985, 0.47), (1.0, 0.4), (1.0, -0.4), (0.985, -0.47), (rim + d * 0.6, -0.5), (rim, -0.46)]
    elif tread == 'balloon':
        p = [(rim, 0.36), (rim + d * 0.2, 0.42), (rim + d * 0.5, 0.5), (0.9, 0.44), (0.98, 0.26), (1.0, 0.0), (0.98, -0.26), (0.9, -0.44), (rim + d * 0.5, -0.5), (rim, -0.36)]
    else:
        p = [(rim, 0.44), (rim + d * 0.2, 0.468), (rim + d * 0.5, 0.5), (0.955, 0.46), (0.995, 0.36), (1.0, 0.0), (0.995, -0.36), (0.955, -0.46), (rim + d * 0.45, -0.5), (rim, -0.44)]
    m.lathe(p, (0, 0, 0), ['rubber', 'wall'] + ['rubber'] * (len(p) - 3), 'x', s)
    if tread == 'mud':
        n = 9 if m.lod else 18
        for i in range(n):
            a = i / n * 360
            for x, o in ((0.3, 0), (-0.3, 180 / n)):
                r = math.radians(a + o)
                m.box((x, math.cos(r) * 1.0, math.sin(r) * 1.0), (0.2, 0.045, 0.085), 'rubber', bevel=0, rot=(a + o, 0, 0))
    if tread == 'groove' and not m.lod:
        for x in (-0.2, 0.2):
            m.lathe([(1.003, x - 0.03), (1.003, x + 0.03)], (0, 0, 0), 'dark', 'x', s)


def barrel(m, r=0.68, x=0.40, depth=0.35, lip='rim', back=True, hub=True):
    """Rim lip and the dark barrel behind the spokes, with a brake disc."""
    m.lathe([(r + 0.015, x + 0.04), (r + 0.01, x + 0.055), (r - 0.045, x + 0.05), (r - 0.05, x)], (0, 0, 0), lip, 'x', 22)
    m.lathe([(r - 0.05, x), (r - 0.07, x - depth), (0, x - depth)], (0, 0, 0), 'dark', 'x', 18)
    if hub and not m.lod:
        m.lathe([(r * 0.74, x - depth + 0.03), (r * 0.72, x - depth + 0.05), (0.2, x - depth + 0.05)], (0, 0, 0), 'metal', 'x', 18)


def radial(m, n, fn, off=0.0):
    for i in range(n):
        fn(math.radians(360 / n * i + off), 360 / n * i + off)


def bar(m, a, r0, r1, w0, w1, x0, x1, t, mat='rim', twist=0.0):
    """One spoke from radius r0 to r1 at angle a, tapering in width."""
    ca, sa = math.cos(a), math.sin(a)
    cb, sb = math.cos(a + twist), math.sin(a + twist)

    def p(r, w, x, c, s):
        return (x, c * r - s * w, s * r + c * w)

    v = [p(r0, -w0, x0, ca, sa), p(r0, w0, x0, ca, sa), p(r1, w1, x1, cb, sb), p(r1, -w1, x1, cb, sb),
         p(r0, -w0 * 1.3, x0 - t, ca, sa), p(r0, w0 * 1.3, x0 - t, ca, sa), p(r1, w1 * 1.3, x1 - t, cb, sb), p(r1, -w1 * 1.3, x1 - t, cb, sb)]
    m._emit(v, [(0, 1, 2, 3), (0, 4, 5, 1), (1, 5, 6, 2), (3, 2, 6, 7), (0, 3, 7, 4)], mat)


def cap(m, r=0.14, x=0.42, mat='rim', dome=0.04):
    m.lathe([(r, x - 0.1), (r, x), (r * 0.6, x + dome), (0, x + dome * 1.2)], (0, 0, 0), mat, 'x', 12)


def five(m):
    tyre(m, 0.7)
    barrel(m, 0.7)
    radial(m, 5, lambda a, d: bar(m, a, 0.1, 0.67, 0.1, 0.075, 0.38, 0.42, 0.09))
    cap(m, 0.15, 0.38)


def twin(m):
    tyre(m, 0.73, 'groove')
    barrel(m, 0.73)
    for o in (-9, 9):
        radial(m, 5, lambda a, d: bar(m, a, 0.12, 0.7, 0.045, 0.04, 0.37, 0.43, 0.08), o)
    cap(m, 0.16, 0.37)


def mesh(m):
    tyre(m, 0.68)
    barrel(m, 0.68, depth=0.4)
    n = 8 if m.lod else 14
    for t in (0.35, -0.35):
        radial(m, n, lambda a, d: bar(m, a, 0.16, 0.63, 0.022, 0.022, 0.24, 0.36, 0.05, 'rim', t))
    cap(m, 0.18, 0.26)


def turbine(m):
    tyre(m, 0.74, 'groove')
    barrel(m, 0.74)
    radial(m, 9 if not m.lod else 6, lambda a, d: bar(m, a, 0.14, 0.71, 0.05, 0.1, 0.36, 0.42, 0.06, 'rim', 0.42))
    cap(m, 0.17, 0.37)


def dish(m):
    """Deep-dish steel five hole, muscle style."""
    tyre(m, 0.62, 'groove')
    m.lathe([(0.635, 0.45), (0.6, 0.46), (0.56, 0.42), (0.54, 0.16), (0.2, 0.2)], (0, 0, 0), ['chrome', 'chrome', 'chrome', 'rim'], 'x', 22)
    m.lathe([(0.2, 0.2), (0.15, 0.3), (0, 0.32)], (0, 0, 0), 'chrome', 'x', 12)
    radial(m, 5, lambda a, d: m.cyl((0.19, math.cos(a) * 0.37, math.sin(a) * 0.37), 0.085, 0.015, 'dark', 'x', 10))


def steelie(m):
    tyre(m, 0.6)
    m.lathe([(0.62, 0.42), (0.57, 0.43), (0.53, 0.3), (0.42, 0.34), (0.3, 0.26), (0.22, 0.32), (0, 0.33)], (0, 0, 0), 'rim', 'x', 20)
    radial(m, 8, lambda a, d: m.box((0.315, math.cos(a) * 0.47, math.sin(a) * 0.47), (0.02, 0.03, 0.06), 'dark', bevel=0, rot=(d, 0, 0)))


def wire(m):
    """Wire wheel with a knock-off spinner."""
    tyre(m, 0.72, 'balloon')
    m.lathe([(0.735, 0.32), (0.69, 0.34), (0.66, 0.26), (0.68, -0.26)], (0, 0, 0), 'chrome', 'x', 22)
    m.lathe([(0.675, -0.1), (0, -0.1)], (0, 0, 0), 'dark', 'x', 16)
    n = 10 if m.lod else 20
    for i in range(n):
        a = i / n * math.tau
        b = a + (0.32 if i % 2 else -0.32)
        x0 = 0.28 if i % 2 else 0.1
        m.tube([(x0, math.cos(a) * 0.12, math.sin(a) * 0.12), (0.12, math.cos(b) * 0.68, math.sin(b) * 0.68)], 0.012, 'chrome', sides=4, caps=False)
    m.cyl((0.18, 0, 0), 0.13, 0.13, 'chrome', 'x', 12, r2=0.1)
    for k in (0, 90):
        m.box((0.33, 0, 0), (0.025, 0.17, 0.035), 'chrome', bevel=0.01, rot=(k, 0, 0))


def wood(m):
    """Artillery wheel with wooden spokes."""
    tyre(m, 0.78, 'balloon')
    m.lathe([(0.8, 0.26), (0.76, 0.28), (0.72, 0.2), (0.72, -0.2), (0.76, -0.28), (0.8, -0.26)], (0, 0, 0), 'rim', 'x', 22)
    radial(m, 8 if m.lod else 12, lambda a, d: m.tube([(0.05, math.cos(a) * 0.14, math.sin(a) * 0.14), (0.02, math.cos(a) * 0.73, math.sin(a) * 0.73)], [0.055, 0.042], 'rim', sides=6, caps=False))
    m.cyl((0.08, 0, 0), 0.17, 0.12, 'gold', 'x', 14, r2=0.12)
    m.ball((0.2, 0, 0), 0.09, 'gold', segs=8, rings=5)


def rally(m):
    """Chunky rally wheel, slightly dished, with a gravel tyre."""
    tyre(m, 0.64, 'mud')
    barrel(m, 0.64, depth=0.3)
    radial(m, 8 if not m.lod else 6, lambda a, d: bar(m, a, 0.14, 0.6, 0.075, 0.055, 0.3, 0.38, 0.09))
    cap(m, 0.2, 0.31)


def beadlock(m):
    tyre(m, 0.55, 'mud')
    m.lathe([(0.6, 0.43), (0.6, 0.49), (0.5, 0.5), (0.48, 0.44)], (0, 0, 0), 'accent', 'x', 20)
    if not m.lod:
        radial(m, 12, lambda a, d: m.box((0.505, math.cos(a) * 0.55, math.sin(a) * 0.55), (0.012, 0.018, 0.018), 'chrome', bevel=0, rot=(d, 0, 0)))
    m.lathe([(0.5, 0.44), (0.46, 0.2), (0.2, 0.24)], (0, 0, 0), 'rim', 'x', 16)
    radial(m, 6, lambda a, d: m.box((0.235, math.cos(a) * 0.33, math.sin(a) * 0.33), (0.02, 0.07, 0.05), 'dark', bevel=0, rot=(d, 0, 0)))
    m.cyl((0.28, 0, 0), 0.19, 0.12, 'metal', 'x', 10, r2=0.13)


def aero(m):
    """Closed aero disc with a slim ring of slots."""
    tyre(m, 0.76, 'groove')
    m.lathe([(0.775, 0.44), (0.73, 0.46), (0.7, 0.43), (0.2, 0.5), (0, 0.51)], (0, 0, 0), ['rim', 'rim', 'trim', 'trim'], 'x', 24)
    radial(m, 6, lambda a, d: bar(m, a, 0.2, 0.68, 0.05, 0.012, 0.515, 0.455, 0.02, 'accent'))


def slick(m):
    """Centre-lock racing slick."""
    tyre(m, 0.62, 'slick')
    barrel(m, 0.62, 0.36, 0.3)
    radial(m, 6, lambda a, d: bar(m, a, 0.13, 0.59, 0.07, 0.05, 0.22, 0.38, 0.08))
    m.cyl((0.27, 0, 0), 0.12, 0.08, 'accent', 'x', 8)
    if not m.lod:
        m.lathe([(0.8, 0.503), (0.86, 0.503)], (0, 0, 0), 'amber', 'x', 22)


def cover(m):
    """Fifties hub cap and whitewall."""
    tyre(m, 0.6, 'balloon')
    m.lathe([(0.63, 0.462), (0.8, 0.495)], (0, 0, 0), 'stripe', 'x', 22)
    m.lathe([(0.61, 0.38), (0.55, 0.42), (0.5, 0.36), (0.36, 0.42), (0.2, 0.44), (0.12, 0.52), (0, 0.54)], (0, 0, 0), ['chrome', 'chrome', 'rim', 'chrome', 'chrome', 'chrome'], 'x', 20)


def blade(m):
    """Forged hypercar blade."""
    tyre(m, 0.78, 'groove')
    barrel(m, 0.78)
    radial(m, 7, lambda a, d: (bar(m, a, 0.12, 0.76, 0.07, 0.03, 0.36, 0.45, 0.09), bar(m, a, 0.4, 0.76, 0.012, 0.09, 0.405, 0.45, 0.04, 'accent', 0.12)))
    cap(m, 0.15, 0.37, 'accent')


def ring(m):
    """Hubless light ring for the concept machines."""
    m.lathe([(0.82, 0.42), (0.9, 0.5), (1.0, 0.34), (1.0, -0.34), (0.9, -0.5), (0.82, -0.42)], (0, 0, 0), 'rubber', 'x', 24)
    m.lathe([(0.82, 0.42), (0.76, 0.4), (0.74, 0.3), (0.74, -0.3)], (0, 0, 0), ['glow', 'trim', 'trim'], 'x', 24)
    m.lathe([(0.75, 0.22), (0.35, 0.3), (0, 0.32)], (0, 0, 0), 'trim', 'x', 18)
    radial(m, 3, lambda a, d: bar(m, a, 0.05, 0.74, 0.14, 0.05, 0.345, 0.3, 0.05, 'rim', 0.5))


def star(m):
    tyre(m, 0.68)
    barrel(m, 0.68, 0.38, 0.32, 'chrome')
    radial(m, 6, lambda a, d: bar(m, a, 0.05, 0.65, 0.17, 0.02, 0.44, 0.38, 0.08, 'chrome'))
    m.ball((0.45, 0, 0), 0.08, 'chrome', segs=8, rings=5)


def candy(m):
    """Peppermint swirl for the silly class."""
    tyre(m, 0.74, 'balloon')
    m.lathe([(0.75, 0.36), (0.7, 0.4), (0, 0.46)], (0, 0, 0), 'stripe', 'x', 24)
    radial(m, 6, lambda a, d: bar(m, a, 0.02, 0.69, 0.01, 0.16, 0.475, 0.41, 0.02, 'body', 0.7))


def roller(m):
    """Small hard castor wheel."""
    m.lathe([(0.5, 0.4), (0.92, 0.5), (1.0, 0.36), (1.0, -0.36), (0.92, -0.5), (0.5, -0.4)], (0, 0, 0), 'rubber', 'x', 18)
    m.lathe([(0.52, 0.41), (0.4, 0.3), (0.2, 0.42), (0, 0.42)], (0, 0, 0), 'rim', 'x', 14)


def tractor(m):
    """Lugged farm tyre."""
    m.lathe([(0.56, 0.4), (0.75, 0.5), (0.9, 0.46), (0.93, 0.0), (0.9, -0.46), (0.75, -0.5), (0.56, -0.4)], (0, 0, 0), 'rubber', 'x', 20)
    n = 8 if m.lod else 14
    for i in range(n):
        for s in (1, -1):
            a = math.radians(360 / n * (i + (0.5 if s < 0 else 0)))
            b = a + 0.22
            v = lambda x, r, t: (x, math.cos(t) * r, math.sin(t) * r)
            w = 0.05
            m._emit([v(s * 0.48, 0.88, a - w), v(s * 0.48, 0.88, a + w), v(0, 0.92, b + w), v(0, 0.92, b - w), v(s * 0.48, 0.99, a - w * 0.7), v(s * 0.48, 0.99, a + w * 0.7), v(0, 1.0, b + w * 0.7), v(0, 1.0, b - w * 0.7)],
                    [(4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 'rubber')
    m.lathe([(0.58, 0.36), (0.52, 0.38), (0.48, 0.12), (0.2, 0.2), (0, 0.22)], (0, 0, 0), 'rim', 'x', 16)


def face(m, r=0.66, mat='rim', edge='chrome', x=0.38, dome=0.05):
    """Closed, gently domed wheel face for the picture wheels."""
    m.lathe([(r + 0.03, x + 0.05), (r, x + 0.07), (r - 0.05, x + 0.05), (r - 0.06, x)], (0, 0, 0), edge, 'x', 22)
    m.lathe([(r - 0.06, x), (r * 0.5, x + dome * 0.8), (0, x + dome)], (0, 0, 0), mat, 'x', 20)


def stamp(m, pts, mat, x=0.42, t=0.035, a=0.0, r=0.0, s=1.0):
    """Raised flat shape on the wheel face: points (across, up), turned by `a`
    degrees and moved out by `r`."""
    c, q = math.cos(math.radians(a)), math.sin(math.radians(a))
    out = [((u * s) * c - (v * s + r) * q, (u * s) * q + (v * s + r) * c) for u, v in pts]
    m.prism(out, x - 0.03, x + t, mat)


def oval(rx, ry, n=10, cx=0.0, cy=0.0):
    return [(cx + math.cos(i / n * math.tau) * rx, cy + math.sin(i / n * math.tau) * ry) for i in range(n)]


def split(m):
    """Two-piece rim: polished dish, bolted centre."""
    tyre(m, 0.7, 'groove')
    m.lathe([(0.715, 0.45), (0.68, 0.47), (0.64, 0.44), (0.6, 0.2)], (0, 0, 0), 'chrome', 'x', 24)
    m.lathe([(0.6, 0.05), (0, 0.05)], (0, 0, 0), 'dark', 'x', 16)
    radial(m, 10, lambda a, d: bar(m, a, 0.1, 0.6, 0.06, 0.035, 0.24, 0.24, 0.08))
    if not m.lod:
        radial(m, 20, lambda a, d: m.cyl((0.25, math.cos(a) * 0.57, math.sin(a) * 0.57), 0.018, 0.02, 'gold', 'x', 5))
    cap(m, 0.15, 0.27, 'gold')


def ten(m):
    tyre(m, 0.76, 'groove')
    barrel(m, 0.76)
    radial(m, 6 if m.lod else 10, lambda a, d: bar(m, a, 0.08, 0.73, 0.035, 0.022, 0.36, 0.43, 0.06))
    cap(m, 0.13, 0.36)


def vortex(m):
    """Five sails wound like a whirlpool."""
    tyre(m, 0.72)
    barrel(m, 0.72)

    def sail(a, d):
        n = 3 if m.lod else 6
        L, R = [], []
        for i in range(n + 1):
            t = i / n
            r = 0.1 + 0.6 * t
            b = a + 0.95 * t * t
            w = 0.24 * (1 - t) + 0.12 * t
            L.append((0.4 + 0.04 * t, math.cos(b - w) * r, math.sin(b - w) * r))
            R.append((0.34 + 0.02 * t, math.cos(b + w) * r, math.sin(b + w) * r))
        m._emit(L + R, [(k, n + 1 + k, n + 2 + k, k + 1) for k in range(n)] + [(k + 1, n + 2 + k, n + 1 + k, k) for k in range(n)], 'rim')
    radial(m, 5, sail)
    cap(m, 0.13, 0.4, 'accent')


def snow(m):
    """Snowflake: six arms with side twigs."""
    tyre(m, 0.7)
    barrel(m, 0.7, depth=0.28)
    radial(m, 6, lambda a, d: bar(m, a, 0.0, 0.67, 0.035, 0.03, 0.4, 0.4, 0.06))
    for k, r in ((0.17, 0.28), (0.13, 0.46)):
        def twig(a, d, k=k, r=r):
            for s in (1, -1):
                p = (math.cos(a) * r, math.sin(a) * r)
                e = a + s * 0.95
                q = (p[0] + math.cos(e) * k, p[1] + math.sin(e) * k)
                m.tube([(0.385, *p), (0.385, *q)], 0.026, 'rim', sides=4)
        radial(m, 6, twig)
    cap(m, 0.1, 0.4)


def hexa(m):
    """Honeycomb face."""
    tyre(m, 0.7, 'groove')
    face(m, 0.7, 'dark', 'rim', 0.36, 0.03)
    R = 0.125
    for q in range(-2, 3):
        for r in range(-2, 3):
            if abs(q + r) > 2 or (m.lod and (q or r) and abs(q) + abs(r) > 2):
                continue
            y, z = R * 1.78 * (q + r / 2), R * 1.54 * r
            m.tube([(0.41, y + math.cos(math.radians(60 * i + 30)) * R, z + math.sin(math.radians(60 * i + 30)) * R) for i in range(6)], 0.022, 'rim', sides=4, closed=True)
    m.cyl((0.42, 0, 0), 0.08, 0.03, 'accent', 'x', 6)


def cross(m):
    """Big X, off-road show truck style."""
    tyre(m, 0.62, 'mud')
    barrel(m, 0.62, 0.4, 0.3, 'chrome')
    radial(m, 4, lambda a, d: bar(m, a, 0.0, 0.6, 0.13, 0.1, 0.4, 0.42, 0.1), 45)
    if not m.lod:
        radial(m, 4, lambda a, d: m.cyl((0.43, math.cos(a) * 0.46, math.sin(a) * 0.46), 0.035, 0.02, 'accent', 'x', 7), 45)
    cap(m, 0.17, 0.42, 'accent')


def flower(m):
    tyre(m, 0.74)
    face(m, 0.72, 'accent')
    radial(m, 7, lambda a, d: stamp(m, oval(0.13, 0.19, 9), 'rim', a=d, r=0.38))
    m.ball((0.42, 0, 0), (0.07, 0.17, 0.17), '#ffd23a', segs=12, rings=6)


def hearts(m):
    tyre(m, 0.74)
    face(m, 0.72, 'rim')
    h = [(0, -0.14), (0.14, 0.02), (0.14, 0.09), (0.08, 0.14), (0, 0.08), (-0.08, 0.14), (-0.14, 0.09), (-0.14, 0.02)]
    radial(m, 5, lambda a, d: stamp(m, h, '#ff4a7a', a=d, r=0.42))
    stamp(m, h, '#ff4a7a', x=0.44, s=0.8)


def gear(m):
    """Clockwork: two meshing cogs."""
    tyre(m, 0.72)
    barrel(m, 0.72, depth=0.3)

    def cog(cy, cz, r, n, mat, x):
        m.lathe([(r * 0.86, -0.03), (r * 0.86, 0.03), (r * 0.42, 0.03), (r * 0.42, -0.03)], (x, cy, cz), mat, 'x', 14)
        for i in range(n):
            a = i / n * math.tau
            m.box((x, cy + math.cos(a) * r * 0.92, cz + math.sin(a) * r * 0.92), (0.03, r * 0.12, r * 0.13), mat, bevel=0, rot=(math.degrees(a), 0, 0))
        m.cyl((x, cy, cz), r * 0.2, 0.05, 'chrome', 'x', 8)
        for k in (0, 60, 120):
            m.box((x, cy, cz), (0.02, r * 0.45, r * 0.08), mat, bevel=0, rot=(k, 0, 0))
    cog(0, 0, 0.36, 10, 'gold', 0.38)
    radial(m, 3, lambda a, d: cog(math.cos(a) * 0.5, math.sin(a) * 0.5, 0.17, 7, 'rim', 0.41))


def paw(m):
    tyre(m, 0.74)
    face(m, 0.72, 'rim')
    stamp(m, [(-0.2, -0.24), (0.2, -0.24), (0.26, -0.12), (0.14, 0.05), (0, 0.1), (-0.14, 0.05), (-0.26, -0.12)], 'accent')
    for u, v, a in ((-0.33, 0.1, 24), (-0.12, 0.3, 8), (0.12, 0.3, -8), (0.33, 0.1, -24)):
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        stamp(m, [(u + p * c - q * s, v + p * s + q * c) for p, q in oval(0.085, 0.12, 9)], 'accent')


def smile(m):
    tyre(m, 0.74)
    face(m, 0.72, '#ffd23a', '#e0a020', 0.38, 0.07)
    for s in (1, -1):
        stamp(m, oval(0.065, 0.11, 9, s * 0.2, 0.16), '#1a1a22', x=0.45)
    n = 8
    o = [(math.cos(math.radians(200 + 140 * i / n)) * 0.42, math.sin(math.radians(200 + 140 * i / n)) * 0.42 + 0.04) for i in range(n + 1)]
    k = [(x * 0.86, y * 0.8 + 0.0) for x, y in o][::-1]
    m._emit([(0.455, y, x) for x, y in o] + [(0.455, y, x) for x, y in k[::-1]], [(i, i + 1, n + 2 + i, n + 1 + i) for i in range(n)] + [(n + 1 + i, n + 2 + i, i + 1, i) for i in range(n)], '#1a1a22')


def halo(m):
    """Lit ring behind five slim spokes."""
    tyre(m, 0.76, 'groove')
    barrel(m, 0.76, depth=0.28)
    n = 14 if m.lod else 24
    m.tube([(0.36, math.cos(i / n * math.tau) * 0.62, math.sin(i / n * math.tau) * 0.62) for i in range(n)], 0.035, 'glow', sides=6, closed=True)
    radial(m, 5, lambda a, d: bar(m, a, 0.1, 0.73, 0.06, 0.03, 0.4, 0.44, 0.05, 'trim'))
    cap(m, 0.13, 0.4, 'glow')


def bolt(m):
    """Three lightning bolts."""
    tyre(m, 0.72)
    barrel(m, 0.72)
    z = [(-0.05, 0.0), (0.12, 0.0), (0.03, 0.27), (0.17, 0.27), (-0.03, 0.7), (0.0, 0.38), (-0.14, 0.38)]
    radial(m, 3, lambda a, d: stamp(m, z, 'accent', a=d, x=0.42, t=0.03))
    radial(m, 3, lambda a, d: bar(m, a, 0.0, 0.7, 0.045, 0.04, 0.38, 0.4, 0.06), 60)
    cap(m, 0.14, 0.43)


def claw(m):
    """Three slashes across a dark face."""
    tyre(m, 0.72, 'groove')
    face(m, 0.72, 'trim', 'rim')
    for k, h in ((-0.24, 0.8), (0, 1.0), (0.24, 0.8)):
        stamp(m, [(k - 0.08, -0.48 * h), (k + 0.03, -0.1), (k + 0.1, 0.5 * h), (k - 0.03, 0.1)], 'accent')


def gem(m):
    """Cut diamond."""
    tyre(m, 0.74)
    barrel(m, 0.74, 0.36, 0.1)
    n = 8
    r = [[(x, math.cos((i + o) / n * math.tau) * q, math.sin((i + o) / n * math.tau) * q) for i in range(n)] for q, x, o in ((0.7, 0.36, 0), (0.46, 0.5, 0.5), (0.26, 0.56, 0.5))]
    v = r[0] + r[1] + r[2]
    f = [(i, n + i, (i + 1) % n) for i in range(n)] + [((i + 1) % n, n + i, n + (i + 1) % n) for i in range(n)] + [(n + i, 2 * n + i, 2 * n + (i + 1) % n, n + (i + 1) % n) for i in range(n)] + [tuple(2 * n + i for i in range(n))]
    m._emit(v, [t[::-1] for t in f], '#7ae0ff*')
    m.sharp = 8


def pizza(m):
    tyre(m, 0.76)
    m.lathe([(0.78, 0.36), (0.74, 0.44), (0.66, 0.42), (0.64, 0.4)], (0, 0, 0), '#c8803a', 'x', 20)
    m.lathe([(0.65, 0.4), (0, 0.43)], (0, 0, 0), '#ffcc48', 'x', 18)
    radial(m, 6, lambda a, d: m.cyl((0.425, math.cos(a) * 0.42, math.sin(a) * 0.42), 0.1, 0.02, '#c8342c', 'x', 9))
    radial(m, 3, lambda a, d: bar(m, a, -0.64, 0.64, 0.008, 0.008, 0.445, 0.445, 0.02, '#a8602a'), 30)
    m.cyl((0.44, 0, 0), 0.09, 0.015, '#4a9a3a', 'x', 8)


def donut(m):
    tyre(m, 0.76)
    n = 12 if m.lod else 20
    ring_ = lambda q, x: [(x, math.cos(i / n * math.tau) * q, math.sin(i / n * math.tau) * q) for i in range(n)]
    m.lathe([(0.78, 0.34), (0, 0.3)], (0, 0, 0), 'dark', 'x', 16)
    m.tube(ring_(0.46, 0.3), 0.25, '#ff8ac4', sides=8, closed=True)
    for i in range(0 if m.lod else 14):
        a = i * 2.4
        q = 0.36 + 0.2 * ((i * 7) % 10) / 10
        m.box((0.54 - abs(q - 0.46) * 0.5, math.cos(a) * q, math.sin(a) * q), (0.012, 0.045, 0.014), ['#ffffff', '#ffe04a', '#4ac0ff', '#7ae05a'][i % 4], rot=(i * 47, 0, 0), bevel=0)


def web(m):
    """Spider web."""
    tyre(m, 0.74)
    barrel(m, 0.74, depth=0.25)
    radial(m, 8, lambda a, d: bar(m, a, 0.0, 0.72, 0.016, 0.016, 0.4, 0.4, 0.03))
    for q in (0.24, 0.44, 0.62):
        for i in range(8):
            a, b = i / 8 * math.tau, (i + 1) / 8 * math.tau
            mid = (a + b) / 2
            m.tube([(0.39, math.cos(a) * q, math.sin(a) * q), (0.39, math.cos(mid) * q * 0.84, math.sin(mid) * q * 0.84), (0.39, math.cos(b) * q, math.sin(b) * q)], 0.014, 'rim', sides=3 if m.lod else 4, caps=False)
    m.ball((0.42, 0, 0), (0.05, 0.11, 0.08), 'accent', segs=8, rings=5)


def football(m):
    tyre(m, 0.74)
    face(m, 0.72, '#ffffff', 'chrome', 0.36, 0.1)
    pent = lambda r, o=90: [(math.cos(math.radians(72 * i + o)) * r, math.sin(math.radians(72 * i + o)) * r) for i in range(5)]
    stamp(m, pent(0.2), '#16181d', x=0.45, t=0.03)
    radial(m, 5, lambda a, d: stamp(m, [(-0.13, 0.12), (0.13, 0.12), (0.09, -0.02), (-0.09, -0.02)], '#16181d', x=0.39, t=0.035, a=d, r=0.52))
    radial(m, 5, lambda a, d: bar(m, a, 0.18, 0.52, 0.01, 0.01, 0.47, 0.42, 0.02, '#16181d'))


def prop(m):
    """Aeroplane propeller."""
    tyre(m, 0.74)
    barrel(m, 0.74, depth=0.24)
    radial(m, 4, lambda a, d: stamp(m, [(-0.05, 0.0), (0.05, 0.0), (0.14, 0.42), (0.08, 0.68), (-0.08, 0.68), (-0.06, 0.4)], 'rim', a=d, x=0.4, t=0.02))
    radial(m, 4, lambda a, d: stamp(m, [(0.105, 0.58), (0.08, 0.685), (-0.08, 0.685), (-0.07, 0.58)], '#ffd23a', a=d, x=0.405, t=0.02))
    m.lathe([(0.16, 0.38), (0.14, 0.46), (0.06, 0.54), (0, 0.55)], (0, 0, 0), 'accent', 'x', 12)


def sun(m):
    """Sunburst with a dozen rays."""
    tyre(m, 0.72, 'groove')
    face(m, 0.72, 'accent')
    radial(m, 6 if m.lod else 12, lambda a, d: stamp(m, [(-0.07, 0.24), (0.07, 0.24), (0.0, 0.62)], 'rim', a=d))
    m.lathe([(0.24, 0.44), (0.22, 0.47), (0, 0.5)], (0, 0, 0), 'rim', 'x', 16)


STYLES = dict(five=five, twin=twin, mesh=mesh, turbine=turbine, dish=dish, steelie=steelie, wire=wire, wood=wood, rally=rally, beadlock=beadlock,
              aero=aero, slick=slick, cover=cover, blade=blade, ring=ring, star=star, candy=candy, roller=roller, tractor=tractor,
              split=split, ten=ten, vortex=vortex, snow=snow, hexa=hexa, cross=cross, flower=flower, hearts=hearts, gear=gear, paw=paw,
              smile=smile, halo=halo, bolt=bolt, claw=claw, gem=gem, pizza=pizza, donut=donut, web=web, football=football, prop=prop, sun=sun)


def build(style, lod=0):
    m = Model(lod)
    STYLES[style](m)
    return m
