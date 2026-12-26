"""Rim and tyre designs. Unit wheel: radius 1, width 1, axis x, outer face +x.
The game bakes the real radius and width when a vehicle is loaded."""

import math

from kit import Model


def tyre(m, rim=0.68, tread='road', wall=0.16):
    """Tyre cross-section, rounder for tall sidewalls."""
    s = 22
    p = [(rim, 0.44), (rim + (1 - rim) * 0.45, 0.5), (0.955, 0.46), (0.995, 0.36), (1.0, 0.0), (0.995, -0.36), (0.955, -0.46), (rim + (1 - rim) * 0.45, -0.5), (rim, -0.44)]
    if tread == 'slick':
        p = [(rim, 0.46), (rim + (1 - rim) * 0.6, 0.5), (0.985, 0.47), (1.0, 0.4), (1.0, -0.4), (0.985, -0.47), (rim + (1 - rim) * 0.6, -0.5), (rim, -0.46)]
    if tread == 'balloon':
        p = [(rim, 0.36), (rim + (1 - rim) * 0.5, 0.5), (0.9, 0.44), (0.98, 0.26), (1.0, 0.0), (0.98, -0.26), (0.9, -0.44), (rim + (1 - rim) * 0.5, -0.5), (rim, -0.36)]
    m.lathe(p, (0, 0, 0), 'rubber', 'x', s)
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


STYLES = dict(five=five, twin=twin, mesh=mesh, turbine=turbine, dish=dish, steelie=steelie, wire=wire, wood=wood, rally=rally, beadlock=beadlock,
              aero=aero, slick=slick, cover=cover, blade=blade, ring=ring, star=star, candy=candy, roller=roller, tractor=tractor)


def build(style, lod=0):
    m = Model(lod)
    STYLES[style](m)
    return m
