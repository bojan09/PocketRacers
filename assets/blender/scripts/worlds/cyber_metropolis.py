"""Cyberpunk Metropolis: chrome arcologies, hologram adverts, light lanes."""
from .parts import *

NIGHT = True
HOLO = ['#28f0ff+', '#ff36d0+', '#8a5cff+', '#50ffb0+']
HULL = '#2a3148*'


def fins(m, h, r0, r1, n, mat, glow, y0=0.0):
    """Radial fins that taper up a tower."""
    for i in range(n):
        a = i / n * TAU
        c, s = math.cos(a), math.sin(a)
        p = [(r0, y0), (r0 * 1.0, y0 + h * 0.12), (r1, y0 + h * 0.8), (r1 * 0.5, y0 + h), (0.2, y0 + h), (0.2, y0)]
        t = 0.35
        v = [(c * u - s * k, y, s * u + c * k) for k in (-t, t) for u, y in p]
        k = len(p)
        m._emit(v, [tuple(range(k)), tuple(range(2 * k - 1, k - 1, -1))] + [(j, (j + 1) % k, k + (j + 1) % k, k + j) for j in range(k)], mat)
        if not m.lod:
            m.tube([(c * u * 1.01, y, s * u * 1.01) for u, y in p[:4]], 0.12, glow, sides=4, caps=False)


def spire_a(m):
    """Finned needle tower."""
    m.lathe([(8, 0), (7, 4), (4.4, 18), (3.4, 40), (1.6, 58), (0.2, 66)], (0, 0, 0), HULL, 'y', 14)
    fins(m, 56, 9.5, 4.2, 5, '#39415e*', '#28f0ff+')
    for y, r in ((10, 6.0), (24, 4.3), (38, 3.6), (50, 2.6)):
        m.lathe([(r, y - 0.5), (r + 0.35, y), (r, y + 0.5)], (0, 0, 0), '#ff36d0+', 'y', 14)


def spire_b(m):
    """Twin blades joined by sky bridges."""
    for s, h in ((-1, 52), (1, 42)):
        m.prism([(s * 2, 0), (s * 9, 0), (s * 7.6, h * 0.72), (s * 2.6, h)][::s], -4, 4, '#303850*', axis='z', bevel=0.2)
        n = 5 if m.lod else 14
        for i in range(n):
            y = 3 + (h * 0.7) * i / n
            x0, x1 = 2.6, 8.7 - 1.4 * (y / (h * 0.72))
            m.box((s * (x0 + x1) / 2, y, 4.05), ((x1 - x0) / 2, 0.42, 0.04), ['#9fe8ff+', '#101830*', '#ffd9a0+', '#101830*'][(i * 7 + (s > 0)) % 4], bevel=0)
        m.tube([(s * 9.05, 0.5, 4.1), (s * 7.65, h * 0.72, 4.1), (s * 2.6, h, 4.1)], 0.13, '#ff36d0+' if s < 0 else '#28f0ff+', sides=4)
    for y in (14, 26, 36):
        m.box((0, y, 0), (2.6, 0.9, 1.6), '#4a5474*')
        m.box((0, y, 1.65), (2.5, 0.5, 0.04), '#ffe0b0+', bevel=0)


def arcology(m):
    """Terraced pyramid city with hanging gardens."""
    w = [13, 11, 9, 7, 5]
    y = 0
    for i, r in enumerate(w):
        h = 6
        m.box((0, y + h / 2, 0), (r, h / 2, r * 0.9), '#343d58*', bevel=0.3)
        windows(m, (0, y + h / 2, 0), (r, h / 2, r * 0.9), ['#9fe8ff+', '#ffd9a0+', '#ff9ae8+'], rng(i + 2), floor=2.6, bay=2.4, base=0.6, top=0.8, lit=0.55)
        m.box((0, y + h, 0), (r + 0.3, 0.22, r * 0.9 + 0.3), HOLO[i % 4], bevel=0)
        if not m.lod and i < 4:
            for k in range(9):
                a = -1 + k / 4
                rock(m, (a * (r - 1), y + h + 0.6, r * 0.9 - 0.9), (1.0, 0.8, 0.8), '#2fae7a', k + i * 9, sub=1)
        y += h
    m.tube([(0, y, 0), (0, y + 14, 0)], [0.6, 0.1], '#5a6688*', sides=6)
    m.lathe([(2.2, -0.2), (2.6, 0), (2.2, 0.2)], (0, y + 6, 0), '#28f0ff+', 'y', 18)


def ring_tower(m):
    """Landmark: a colossal ring held between two pylons."""
    n = 14 if m.lod else 36
    pts = [(math.cos(i / n * TAU) * 17, 25 + math.sin(i / n * TAU) * 17, 0) for i in range(n)]
    m.tube(pts, 1.7, '#3a4462*', sides=10, closed=True)
    for r, mt in ((15.1, '#28f0ff+'), (18.9, '#ff36d0+')):
        m.tube([(math.cos(i / n * TAU) * r, 25 + math.sin(i / n * TAU) * r, 0) for i in range(n)], 0.24, mt, sides=5, closed=True)
    for s in (1, -1):
        m.prism([(s * 22, 0), (s * 15, 0), (s * 17, 26), (s * 19.4, 26)][::-s], -2.2, 2.2, '#2a3148*', axis='z', bevel=0.2)
    m.box((0, 3.6, 0), (5, 3.6, 3), '#343d58*', bevel=0.2)
    if not m.lod:
        for i in range(12):
            a = i / 12 * TAU
            m.box((math.cos(a) * 17, 25 + math.sin(a) * 17, 0), (0.5, 0.5, 2.1), '#8a5cff+', rot=(0, 0, math.degrees(a)), bevel=0)


def holo_ad(m):
    """Projector base with a floating advert."""
    m.cyl((0, 0.5, 0), 1.6, 0.5, HULL, 'y', 12, r2=1.2)
    m.cyl((0, 1.05, 0), 0.9, 0.06, '#28f0ff+', 'y', 12)
    m.box((0, 7.2, 0), (3.4, 3.6, 0.05), '#123a6a+', bevel=0)
    for s in (1, -1):
        m.box((s * 3.5, 7.2, 0), (0.07, 3.7, 0.09), '#28f0ff+', bevel=0)
        m.box((0, 7.2 + s * 3.7, 0), (3.5, 0.07, 0.09), '#28f0ff+', bevel=0)
    # A little racing car in lights.
    car = [(-2.6, 5.4), (2.7, 5.4), (2.8, 6.2), (1.6, 6.5), (0.8, 7.3), (-1.0, 7.4), (-1.8, 6.6), (-2.7, 6.4)]
    m.prism(car, 0.08, 0.14, '#ff36d0+', axis='z')
    for x in (-1.6, 1.7):
        m.cyl((x, 5.4, 0.16), 0.62, 0.06, '#28f0ff+', 'z', 12)
        m.cyl((x, 5.4, 0.22), 0.3, 0.04, '#123a6a+', 'z', 10)
    text(m, 'NITRO', 0, 8.3, 0.14, 1.7, '#ffffff+')


def holo_koi(m):
    """A giant hologram fish circling a rooftop projector."""
    m.box((0, 6, 0), (4.5, 6, 4.5), '#2c3550*', bevel=0.2)
    windows(m, (0, 6, 0), (4.5, 6, 4.5), ['#9fe8ff+', '#ff9ae8+'], rng(5), base=3)
    m.cyl((0, 12.4, 0), 1.4, 0.4, '#28f0ff+', 'y', 12)
    n = 5 if m.lod else 12
    ring = []
    for i in range(n + 1):
        t = i / n
        a = t * 2.6
        r = 0.15 + 1.5 * math.sin(math.pi * min(1, t * 1.02 + 0.06)) ** 0.8
        ring.append(((math.cos(a) * 4.6 - 1, 17 + math.sin(t * 4) * 0.8, math.sin(a) * 4.6 - 2), r))
    m.tube([p for p, _ in ring], [r for _, r in ring], '#ff7a50+', sides=8)
    (x, y, z), _ = ring[-1]
    m._emit([(x, y, z), (x - 1.6, y + 2.2, z - 1.6), (x - 1.0, y, z - 1.0), (x - 1.8, y - 2.0, z - 1.6)], [(0, 1, 2), (0, 2, 3)], '#ffd0a0+')
    for k in (n // 4, n // 2):
        (x, y, z), r = ring[k]
        m._emit([(x, y + r * 0.8, z), (x + 0.6, y + r + 1.4, z + 0.4), (x - 1.0, y + r * 0.7, z + 0.9)], [(0, 1, 2)], '#ffd0a0+')


def monorail(m):
    """Pylon and beam of an overhead rail, with a parked pod."""
    m.tube([(0, 0, 0), (0, 9, 0)], [1.2, 0.8], '#39415e*', sides=8)
    m.box((0, 9.8, 0), (3.4, 0.6, 1.0), '#39415e*')
    for x in (-2.4, 2.4):
        m.box((x, 10.8, 0), (0.45, 0.45, 12), '#4a5474*', bevel=0)
        m.box((x, 10.4, 0), (0.12, 0.05, 12), '#28f0ff+', bevel=0)
    m.box((2.4, 12.6, 1), (1.3, 1.3, 5), '#e4ecfa*', bevel=0.4)
    m.box((2.4, 12.9, 1), (1.34, 0.45, 4.2), '#16203c*', bevel=0)
    m.box((2.4, 12.05, 1), (1.33, 0.08, 4.6), '#ff36d0+', bevel=0)


def hover_lamp(m):
    """Street light: a ring floating on a blade."""
    m.prism([(-0.35, 0), (0.35, 0), (0.12, 6.2), (-0.12, 6.4)], -0.09, 0.09, '#39415e*', axis='x')
    m.lathe([(0.75, -0.1), (0.95, 0), (0.75, 0.1), (0.62, 0)], (0, 6.7, 0.9), '#c8f6ff+', 'y', 18)
    m.box((0, 3, 0), (0.1, 2.6, 0.02), '#28f0ff+', bevel=0)


def light_tree(m):
    """Fibre-optic tree."""
    m.tube([(0, 0, 0), (0.1, 2, 0), (0, 3.6, 0)], [0.3, 0.2, 0.14], '#39415e*', sides=7)
    g = rng(4)
    for i in range(6 if m.lod else 16):
        a = i * 2.4
        r = 1.2 + g.random() * 1.6
        y = 4.4 + g.random() * 1.8
        m.tube([(0, 3.2, 0), (math.cos(a) * r * 0.5, y, math.sin(a) * r * 0.5), (math.cos(a) * r, y - 0.5, math.sin(a) * r)], [0.05, 0.035, 0.025], '#2fd0a0', sides=4, caps=False)
        m.ball((math.cos(a) * r, y - 0.55, math.sin(a) * r), 0.24, HOLO[i % 4], segs=6, rings=4)


def data_pylon(m):
    m.box((0, 2.6, 0), (0.7, 2.6, 0.7), '#222a42*', bevel=0.1)
    for i in range(3 if m.lod else 8):
        m.box((0, 0.7 + i * (0.6 if not m.lod else 1.6), 0), (0.74, 0.07, 0.74), HOLO[i % 4], bevel=0)
    m.cyl((0, 5.5, 0), 0.4, 0.3, '#28f0ff+', 'y', 6)


def drone(m):
    """Cargo drone that drifts across the lanes."""
    m.box((0, 1.2, 0), (0.75, 0.42, 1.0), '#ffb020*', bevel=0.12)
    m.box((0, 1.25, 1.02), (0.5, 0.14, 0.04), '#ff3040+', bevel=0)
    for sx in (-1, 1):
        for sz in (-1, 1):
            m.tube([(sx * 0.6, 1.3, sz * 0.7), (sx * 1.15, 1.6, sz * 1.05)], 0.08, '#2a3148', sides=5)
            m.lathe([(0.4, -0.08), (0.52, 0), (0.4, 0.08)], (sx * 1.2, 1.65, sz * 1.1), '#2a3148', 'y', 12)
            m.cyl((sx * 1.2, 1.65, sz * 1.1), 0.38, 0.015, '#8ae8ff+', 'y', 10)
    m.box((0, 0.5, 0), (0.55, 0.32, 0.6), '#50607e', bevel=0.04)


def lasergate(m):
    """Posts and beams; only solid while the beams are on."""
    for s in (1, -1):
        m.box((s * 2.5, 1.3, 0), (0.16, 1.3, 0.22), '#2a3148*', bevel=0.04)
        m.ball((s * 2.5, 2.7, 0), 0.2, '#ff3040+', segs=8, rings=5)
    for y in (0.45, 1.05, 1.65, 2.25):
        m.cyl((0, y, 0), 0.05, 2.4, '#ff3040+', 'x', 5)


def bot(m):
    """Street-cleaning robot."""
    m.cyl((0, 0.35, 0), 0.42, 0.3, '#e4ecfa*', 'y', 12)
    m.ball((0, 0.65, 0), 0.42, '#e4ecfa*', segs=12, rings=6, half=True)
    m.box((0, 0.76, 0.33), (0.24, 0.09, 0.08), '#28f0ff+', bevel=0)
    m.cyl((0, 0.07, 0), 0.48, 0.07, '#2a3148', 'y', 12)
    m.tube([(0.1, 1.05, 0), (0.1, 1.35, 0)], 0.02, '#8a96b4', sides=4)
    m.ball((0.1, 1.38, 0), 0.06, '#ff36d0+', segs=6, rings=4)


def datacube(m):
    m.box((0, 0.5, 0), (0.42, 0.42, 0.42), '#182444*', bevel=0.05)
    for s in (1, -1):
        for t in (1, -1):
            m.box((s * 0.42, 0.5, t * 0.42), (0.045, 0.46, 0.045), '#28f0ff+', bevel=0)
            m.box((0, 0.5 + s * 0.42, t * 0.42), (0.46, 0.045, 0.045), '#28f0ff+', bevel=0)
            m.box((s * 0.42, 0.5 + t * 0.42, 0), (0.045, 0.045, 0.46), '#28f0ff+', bevel=0)
    m.box((0, 0.5, 0), (0.16, 0.16, 0.5), '#ff36d0+', bevel=0)


def lane_barrier(m):
    m.prism([(-0.32, 0), (0.32, 0), (0.14, 0.75), (-0.14, 0.75)], -0.85, 0.85, '#50607e*', axis='x')
    m.box((0, 0.8, 0), (0.86, 0.05, 0.1), '#ffb020+', bevel=0)


def token_(m):
    # Micro-chip.
    pins = []
    for i in (-0.18, 0, 0.18):
        pins += [[(i - 0.04, 0.24), (i + 0.04, 0.24), (i + 0.04, 0.44), (i - 0.04, 0.44)], [(i - 0.04, -0.44), (i + 0.04, -0.44), (i + 0.04, -0.24), (i - 0.04, -0.24)],
                 [(0.24, i - 0.04), (0.44, i - 0.04), (0.44, i + 0.04), (0.24, i + 0.04)], [(-0.44, i - 0.04), (-0.24, i - 0.04), (-0.24, i + 0.04), (-0.44, i + 0.04)]]
    token(m, [[(-0.24, -0.24), (0.24, -0.24), (0.24, 0.24), (-0.24, 0.24)]] + pins, '#18a0ff+', '#d8f6ff!')


def gate_(m):
    for s in (1, -1):
        m.prism([(s * 13, 0), (s * 10.3, 0), (s * 10.3, 6.4), (s * 11.4, 9.6)][::-s], -0.6, 0.6, '#2a3148*', axis='z', bevel=0.08)
        m.tube([(s * 10.25, 0.2, 0.62), (s * 10.25, 6.4, 0.62), (s * 11.4, 9.6, 0.62)], 0.09, '#28f0ff+', sides=4)
    m.prism([(-10.6, 6.6), (10.6, 6.6), (11.2, 9.2), (-11.2, 9.2)], -0.3, 0.3, '#182036*', axis='z')
    m.box((0, 6.55, 0), (10.6, 0.09, 0.36), '#ff36d0+', bevel=0)
    text(m, 'METROPOLIS', 0, 7.2, 0.36, 1.45, '#28f0ff+', depth=0.1)
    chequer(m, -10.2, 10.2, 5.8, 6.4, 0, 30)


PROPS = dict(spire_a=spire_a, spire_b=spire_b, arcology=arcology, ring_tower=ring_tower, holo_ad=holo_ad, holo_koi=holo_koi, monorail=monorail, hover_lamp=hover_lamp, light_tree=light_tree,
             data_pylon=data_pylon, drone=drone, lasergate=lasergate, bot=bot, datacube=datacube, lane_barrier=lane_barrier, token=token_, gate=gate_)
