"""Arctic Rush: icebergs, a trapped ship, a research station."""
from .parts import *

ICE, ICE2, DEEP, SNOW = '#a8dcf4*', '#cdeefc*', '#6bb8e0*', '#f4f9ff'


def berg(m, pts, h, seed):
    """Tilted, faceted iceberg."""
    strata(m, (0, 0, 0), [((pts[0], pts[1]), -1), ((pts[0] * 0.96, pts[1] * 0.94), h * 0.25), ((pts[0] * 0.7, pts[1] * 0.75), h * 0.6), ((pts[0] * 0.36, pts[1] * 0.4), h)], [DEEP, ICE, ICE2], 9, seed, 0.24, SNOW)
    m.sharp = 18


def berg_a(m):
    berg(m, (9, 7), 15, 4)
    rock(m, (8, 1.2, 4), (3.2, 2.6, 2.6), ICE, 5, 0.3, top=SNOW)


def berg_b(m):
    berg(m, (6, 6), 8, 7)
    m.prism([(-5, 0), (-1, 0), (-2.4, 11), (-3.0, 11.5)], -2, 1.6, ICE2, axis='z')


def ice_arch(m):
    """Blue ice arch (landmark)."""
    n = 7 if m.lod else 14
    pts, rs = [], []
    for i in range(n + 1):
        a = math.pi * i / n
        pts.append((math.cos(a) * 12, max(-1, math.sin(a) * 15 - 0.5), math.sin(a * 3) * 0.8))
        rs.append(3.8 - 1.7 * math.sin(a) + 0.35 * math.sin(i * 1.9))
    m.tube(pts, rs, ICE, sides=8)
    if not m.lod:
        for i in range(4, n - 3):
            x, y, z = pts[i]
            m.cyl((x, y - rs[i] - 0.8, z), 0.28, 1.0, ICE2, 'y', 6, r2=0.28, rot=(180, 0, 0))
    for s in (1, -1):
        rock(m, (s * 12, 0.6, 1), (6, 2.6, 5), SNOW, 3 + s, 0.2)
    m.sharp = 26


def igloo(m):
    m.ball((0, 0, 0), (2.6, 2.3, 2.6), SNOW, segs=16, rings=7, half=True)
    n = 5 if m.lod else 9
    out = [(math.cos(math.pi * k / n) * 1.15, math.sin(math.pi * k / n) * 1.3) for k in range(n + 1)]
    m.prism(out, 1.6, 3.4, SNOW, axis='z')
    m.prism([(x * 0.68, y * 0.72) for x, y in out], 3.4, 3.44, '#223a58', axis='z')
    if not m.lod:
        for j in range(1, 5):
            r = 2.6 * math.cos(j * 0.3)
            y = 2.3 * math.sin(j * 0.3)
            m.lathe([(r + 0.005, y - 0.03), (r + 0.03, y), (r - 0.03, y + 0.03)], (0, 0, 0), '#c0dcf0', 'y', 16)


def cabin(m):
    """Trapper's log cabin under snow."""
    n = 3 if m.lod else 7
    for i in range(n):
        y = 0.22 + i * 2.9 / n
        r = 1.45 / n
        for s in (1, -1):
            m.cyl((0, y, s * 2.2), r, 3.1, '#7a5236', 'x', 6)
            m.cyl((s * 2.8, y, 0), r, 2.5, '#6a4630', 'z', 6)
    gable(m, (0, 2.95, 0), 2.9, 2.3, 1.7, SNOW, '#6a4630', 0.7, 0.4)
    m.box((-0.9, 1.1, 2.45), (0.5, 1.05, 0.06), '#4a2f20', bevel=0)
    m.box((1.2, 1.6, 2.45), (0.6, 0.45, 0.06), '#ffcf70+', bevel=0)
    m.box((1.8, 4.6, -0.6), (0.35, 1.0, 0.35), '#7e8898', bevel=0)
    m.box((1.8, 5.65, -0.6), (0.42, 0.12, 0.42), SNOW, bevel=0)


def snowpine_a(m):
    conifer(m, 8.5, 2.3, '#3c7a68', tiers=5, snow=SNOW, seed=3)


def snowpine_b(m):
    conifer(m, 5.6, 1.7, '#4a8a76', tiers=4, snow=SNOW, seed=8)


def ship(m):
    """Old expedition ship frozen into the ice (landmark)."""
    secs = []
    n = 5 if m.lod else 11
    for i in range(n):
        t = i / (n - 1)
        z = -15 + 30 * t
        w = 4.0 * (math.sin(math.pi * min(1, 0.14 + t * 0.78)) ** 0.55) * (1 if t > 0.12 else 0.75)
        d = 5.0 + 2.0 * (2 * t - 1) ** 2
        secs.append([(-w, d, z), (-w * 0.95, 2.6, z), (-w * 0.55, 0.2, z), (0, -0.8, z), (w * 0.55, 0.2, z), (w * 0.95, 2.6, z), (w, d, z)])
    m.loft('hull', secs, '#6a3b30')
    m.box((0, 5.1, 0), (3.5, 0.12, 13), '#b08a62', bevel=0)
    m.box((0, 6.6, 8.5), (2.6, 1.5, 3), '#e8e0d0')
    m.box((0, 7.0, 5.45), (2.2, 0.4, 0.05), '#ffd070+', bevel=0)
    m.cyl((0, 8.9, 8), 0.8, 1.6, '#c8402c', 'y', 12)
    m.cyl((0, 10.6, 8), 0.86, 0.3, '#20222a', 'y', 12)
    for z, h in ((-7, 17), (0.5, 20)):
        m.tube([(0, 5, z), (0, h, z)], [0.3, 0.12], '#8a6444', sides=6)
        m.tube([(-3.6, h * 0.72, z), (3.6, h * 0.72, z)], 0.12, '#8a6444', sides=5)
        for s in (1, -1):
            m.tube([(s * 3.6, 5.4, z + 1), (0, h * 0.95, z)], 0.04, '#4a4038', sides=3)
        if not m.lod:
            m.quad([(-3.2, h * 0.7, z), (3.2, h * 0.7, z), (2.4, h * 0.46, z + 0.7), (-1.4, h * 0.42, z + 0.5)], '#e8e4da', thick=0.05)
    m.tube([(0, 6.4, -14), (0, 9.4, -21)], [0.25, 0.08], '#8a6444', sides=5)
    for x, z, r in ((5, -8, 3), (-5.5, 3, 3.6), (4.6, 9, 3), (-3, -15, 3)):
        rock(m, (x, 0.2, z), (r, 1.7, r), ICE, int(z + 20), 0.25, top=SNOW)


def station(m):
    """Red research modules on legs."""
    for i, (x, z, c) in enumerate(((-5.2, 0, '#e0452e*'), (0, 0, '#3a86c8*'), (5.2, 0, '#e0452e*'))):
        m.box((x, 3.4, z), (2.4, 1.6, 2.6), c, bevel=0.45)
        m.box((x, 3.7, z + 2.62), (1.5, 0.55, 0.05), '#ffe0a0+', bevel=0)
        for sx in (-1, 1):
            for sz in (-1, 1):
                m.tube([(x + sx * 1.4, 2.0, z + sz * 1.5), (x + sx * 1.9, 0, z + sz * 2.0)], 0.14, '#5a6474', sides=5)
        if i < 2:
            m.cyl((x + 2.6, 3.4, z), 0.9, 0.6, '#aab4c4', 'x', 10)
    m.tube([(0, 5, -1), (0, 10, -1)], 0.1, '#8a94a4', sides=5)
    m.ball((0, 10.2, -1), 0.2, '#ff4040+', segs=6, rings=4)
    m.box((-5.2, 5.15, 0), (2.0, 0.18, 2.2), SNOW, bevel=0)
    m.box((5.2, 5.15, 0), (2.0, 0.18, 2.2), SNOW, bevel=0)


def radar(m):
    """Golf-ball radome."""
    m.cyl((0, 1.5, 0), 2.6, 1.5, '#8a94a8', 'y', 14)
    m.ball((0, 5.4, 0), 3.5, '#eef4fc', segs=14, rings=9)
    m.sharp = 8


def ice_spikes(m):
    g = rng(5)
    for i in range(6 if m.lod else 9):
        a = i * 2.4
        r = 0.3 + i * 0.26
        h = 3.6 - i * 0.26
        x, z = math.cos(a) * r, math.sin(a) * r
        m._emit([(x + math.cos(k * TAU / 5) * 0.46, -0.1, z + math.sin(k * TAU / 5) * 0.46) for k in range(5)] + [(x * 1.7 + g.random() * 0.2, h, z * 1.7)], [(k, (k + 1) % 5, 5) for k in range(5)], ICE if i % 2 else ICE2)
    m.sharp = 15


def penguins(m):
    for x, z, s, r in ((0, 0, 1, 0), (-0.8, 0.35, 0.85, 20), (0.75, 0.3, 0.7, -25)):
        a = math.radians(r)
        def q(px, py, pz):
            return (x + (px * math.cos(a) + pz * math.sin(a)) * s, py * s, z + (pz * math.cos(a) - px * math.sin(a)) * s)
        m.ball(q(0, 0.55, 0), (0.32 * s, 0.5 * s, 0.3 * s), '#20283a', segs=10, rings=7)
        m.ball(q(0, 0.5, 0.09), (0.25 * s, 0.4 * s, 0.24 * s), '#ffffff', segs=9, rings=6)
        m.ball(q(0, 1.1, 0.02), 0.21 * s, '#20283a', segs=9, rings=6)
        m.cyl(q(0, 1.07, 0.24), 0.05 * s, 0.08 * s, '#ffa030', 'z', 5, r2=0.01)
        for sd in (1, -1):
            m.ball(q(sd * 0.14, 0.05, 0.12), (0.12 * s, 0.05 * s, 0.17 * s), '#ffa030', segs=6, rings=4)
            m.ball(q(sd * 0.09, 1.15, 0.18), 0.035 * s, '#ffffff', segs=5, rings=3)
    m.sharp = 60


def flagline(m):
    """Route marker: striped pole with a pennant and a lamp."""
    for i in range(5):
        m.cyl((0, 0.35 + i * 0.7, 0), 0.08, 0.35, '#ff5a2c' if i % 2 else '#ffffff', 'y', 7)
    m._emit([(0, 3.4, 0), (0, 2.7, 0), (1.3, 3.05, 0.1)], [(0, 1, 2), (0, 2, 1)], '#ff5a2c~')
    m.ball((0, 3.65, 0), 0.14, '#ffd070+', segs=7, rings=5)


def plough(m):
    """Snow plough that crosses the road (drives toward +z)."""
    m.box((0, 1.1, -0.4), (1.05, 0.45, 2.3), '#ff8a1c*', bevel=0.08)
    m.box((0, 2.1, -0.1), (0.95, 0.7, 0.9), '#ff8a1c*', bevel=0.1)
    m.box((0, 2.2, -0.1), (0.97, 0.36, 0.92), '#1c2838*', bevel=0)
    m.box((0, 1.95, -1.9), (1.0, 0.55, 0.85), '#8a94a4', bevel=0.05)
    n = 7
    v = []
    for sx in (-1, 1):
        for k in range(n):
            a = -0.9 + k / (n - 1) * 1.9
            v.append((sx * 1.75, 0.95 + math.sin(a) * 0.9, 2.75 - math.cos(a) * 0.55 + sx * 0.25))
    m._emit(v + [(x, y, z - 0.12) for x, y, z in v], [(k, k + 1, n + k + 1, n + k) for k in range(n - 1)] + [(2 * n + k + 1, 2 * n + k, 3 * n + k, 3 * n + k + 1) for k in range(n - 1)], '#ffd020*')
    for s in (1, -1):
        m.box((s * 1.0, 0.5, -0.4), (0.3, 0.5, 2.2), '#23262e', bevel=0.18)
        m.ball((s * 0.6, 1.4, 1.95), 0.15, '#fff4d0+', segs=7, rings=4)
    m.ball((0, 2.95, -0.1), 0.16, '#ffb020+', segs=7, rings=4)


def icicle(m):
    """Cluster of hanging ice that drops onto the road."""
    for x, z, r, h in ((0, 0, 0.75, 3.3), (0.8, 0.2, 0.42, 2.1), (-0.8, -0.2, 0.46, 2.4), (0.2, 0.75, 0.36, 1.7), (-0.3, -0.7, 0.34, 1.6)):
        m._emit([(x + math.cos(k * TAU / 6) * r, 3.4, z + math.sin(k * TAU / 6) * r) for k in range(6)] + [(x, 3.4 - h, z)], [((k + 1) % 6, k, 6) for k in range(6)] + [tuple(range(6))], ICE if r > 0.5 else ICE2)
    m.sharp = 15


def snowman(m):
    for y, r in ((0.4, 0.44), (0.98, 0.32), (1.42, 0.22)):
        m.ball((0, y, 0), r, SNOW, segs=11, rings=7)
    m.cyl((0, 1.42, 0.3), 0.05, 0.13, '#ff8a1c', 'z', 6, r2=0.01)
    m.cyl((0, 1.62, 0), 0.26, 0.02, '#26304a', 'y', 10)
    m.cyl((0, 1.76, 0), 0.17, 0.14, '#26304a', 'y', 10)
    for s in (1, -1):
        m.ball((s * 0.08, 1.48, 0.19), 0.03, '#26304a', segs=5, rings=3)
        m.tube([(s * 0.28, 1.0, 0), (s * 0.7, 1.25, 0.05)], 0.025, '#6a4630', sides=4)
    m.sharp = 60


def iceblock(m):
    m.box((0, 0.45, 0), (0.48, 0.45, 0.45), ICE, bevel=0.07)
    m.box((0.05, 1.05, 0), (0.32, 0.2, 0.3), ICE2, bevel=0.05, rot=(0, 20, 0))


def supply(m):
    crate(m, 0.46, '#e0452e', '#ffffff')


def token_(m):
    # Snowflake: three bars.
    bars = []
    for i in range(3):
        a = i / 3 * math.pi
        c, s = math.cos(a), math.sin(a)
        bars.append([(c * u - s * v, s * u + c * v) for u, v in ((-0.46, -0.045), (0.46, -0.045), (0.46, 0.045), (-0.46, 0.045))])
        for e in (1, -1):
            for t in (1, -1):
                b = a + t * 0.8
                p = (c * 0.26 * e, s * 0.26 * e)
                d = (math.cos(b) * 0.17 * e, math.sin(b) * 0.17 * e)
                n = (-d[1] * 0.2, d[0] * 0.2)
                bars.append([(p[0] - n[0], p[1] - n[1]), (p[0] + d[0] - n[0], p[1] + d[1] - n[1]), (p[0] + d[0] + n[0], p[1] + d[1] + n[1]), (p[0] + n[0], p[1] + n[1])][:: 1])
    token(m, bars, '#2f9ae0*', '#f2fbff!')


def gate_(m):
    for s in (1, -1):
        m.box((s * 10.9, 4.2, 0), (0.7, 4.2, 0.6), ICE, bevel=0.18)
        rock(m, (s * 10.9, 0.3, 0), (1.9, 1.0, 1.5), SNOW, 4 + s, 0.2)
        m.ball((s * 10.9, 8.9, 0), 0.62, '#9fe4ff+', segs=12, rings=7)
    m.box((0, 7.4, 0), (10.3, 1.1, 0.4), '#e0452e*', bevel=0.12)
    m.box((0, 8.62, 0), (10.4, 0.18, 0.55), SNOW, bevel=0.05)
    text(m, 'ARCTIC RUSH', 0, 6.8, 0.47, 1.2, '#ffffff', depth=0.1)
    chequer(m, -10.2, 10.2, 5.6, 6.25, 0, 30)
    if not m.lod:
        for i in range(14):
            x = -9.6 + i * 1.48
            m.cyl((x, 5.35, 0), 0.02, 0.25 + 0.12 * (i % 3), ICE2, 'y', 5, r2=0.12)


PROPS = dict(berg_a=berg_a, berg_b=berg_b, ice_arch=ice_arch, igloo=igloo, cabin=cabin, snowpine_a=snowpine_a, snowpine_b=snowpine_b, ship=ship, station=station, radar=radar, ice_spikes=ice_spikes, penguins=penguins,
             flagline=flagline, plough=plough, icicle=icicle, snowman=snowman, iceblock=iceblock, supply=supply, token=token_, gate=gate_)
