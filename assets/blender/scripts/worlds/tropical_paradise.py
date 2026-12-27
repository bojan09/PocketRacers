"""Tropical Paradise: palms, waterfalls, tiki huts, a lighthouse."""
from .parts import *

LEAF, LEAF2, ROCK, MOSS = '#3f9b46', '#6cbf4a', '#7b7468', '#5f9a4c'
THATCH, BAMBOO = '#c9a25a', '#d8b56a'


def palm_a(m):
    palm(m, 7.4, 0.24, LEAF, seed=2)


def palm_b(m):
    palm(m, 5.2, -0.4, LEAF2, seed=5, n=8, length=3.0)
    palm(m, 6.4, 0.16, LEAF, seed=6, n=8, length=3.0)


def jungle_tree(m):
    blob_tree(m, 11, 4.4, '#2f7f3c', '#6b5238', 7, 6, 0.06)
    if not m.lod:
        for i in range(6):
            a = i / 6 * TAU
            m.prism([(0.3, 0), (1.5, 0), (0.3, 2.6)], -0.08, 0.08, '#6b5238') if i == 0 else m.tube([(math.cos(a) * 1.3, 0, math.sin(a) * 1.3), (math.cos(a) * 0.4, 1.8, math.sin(a) * 0.4)], [0.22, 0.12], '#6b5238', sides=5)
        for i in range(5):
            a = i * 1.3
            m.tube([(math.cos(a) * 2.2, 7.2, math.sin(a) * 2.2), (math.cos(a) * 2.5, 4.2 + (i % 3), math.sin(a) * 2.5)], 0.05, '#58a04a~', sides=3)


def fern(m):
    g = rng(3)
    for i in range(6 if m.lod else 11):
        a = i / 11 * TAU + g.random() * 0.4
        ln = 1.3 + g.random() * 0.8
        c, s = math.cos(a), math.sin(a)
        pts = [(0, 0.1), (ln * 0.4, 0.95), (ln * 0.8, 0.95), (ln, 0.5)]
        ws = [0.05, 0.26, 0.2, 0.0]
        L = [(c * d - s * w, y, s * d + c * w) for (d, y), w in zip(pts, ws)]
        R = [(c * d + s * w, y, s * d - c * w) for (d, y), w in zip(pts, ws)]
        m._emit(L + R, [(k, k + 1, 4 + k + 1, 4 + k) for k in range(3)], (LEAF if i % 2 else LEAF2) + '~')


def flowers(m):
    fern(m)
    g = rng(7)
    for i in range(7):
        a = i * 2.4
        r = 0.4 + g.random() * 0.9
        x, z, y = math.cos(a) * r, math.sin(a) * r, 0.9 + g.random() * 0.5
        m.tube([(x * 0.5, 0, z * 0.5), (x, y, z)], 0.025, LEAF, sides=3)
        m.cyl((x, y, z), 0.02, 0.05, ['#ff4f8a', '#ff9a2c', '#ffe04a'][i % 3], 'y', 7, r2=0.24)


def waterfall(m):
    """Jungle cliff with a waterfall and pool (landmark)."""
    strata(m, (0, 0, -7), [((17, 9), -1), ((16, 8.4), 6), ((15, 7.6), 7), ((14, 7), 14), ((13, 6.4), 15), ((12, 5.8), 21)], [ROCK, '#8a8274', '#6c665a'], 14, 5, 0.12, MOSS)
    n = 5 if m.lod else 12
    L, R = [], []
    for k in range(n + 1):
        t = k / n
        y = 21.6 * (1 - t) + 0.3
        z = -1.6 + 3.8 * (1 - (1 - t) ** 2) + 0.4
        w = 2.4 + t * 0.9
        L.append((-w, y, z))
        R.append((w, y, z))
    m._emit(L + R, [(k, k + 1, n + 2 + k, n + 1 + k) for k in range(n)], '#d8f6ff*')
    for x in (-1.3, 0.1, 1.5):
        m._emit([(x - 0.22, y, z + 0.09) for _, y, z in L] + [(x + 0.22, y, z + 0.09) for _, y, z in L], [(k, k + 1, n + 2 + k, n + 1 + k) for k in range(n)], '#ffffff')
    m.cyl((0, 0.12, 5), 6.6, 0.14, '#3fc4e0*', 'y', 18)
    for i in range(7):
        a = i / 7 * math.pi
        rock(m, (math.cos(a) * 6.6, 0.3, 5 + math.sin(a) * 6.2), (1.3, 0.9, 1.1), ROCK, i, top=MOSS)
    for i in range(3 if m.lod else 8):
        rock(m, (-12 + i * (3.4 if not m.lod else 9), 21.6 + (i % 2) * 0.6, -6 - (i % 3)), (2.4, 1.8, 2.2), LEAF, i + 20, 0.25)
    for s in (1, -1):
        rock(m, (s * 2.7, 0.6, 3.0), (1.0, 0.9, 0.9), '#ffffff', 40, 0.3)


def hut(m):
    """Stilt hut with a thatched roof."""
    for x in (-2, 2):
        for z in (-1.8, 1.8):
            m.cyl((x, 1.6, z), 0.13, 1.6, BAMBOO, 'y', 6)
    m.box((0, 1.5, 0.3), (2.7, 0.1, 2.7), '#b08a52', bevel=0)
    m.box((0, 2.6, -0.3), (1.9, 1.0, 1.6), BAMBOO)
    m.box((0, 2.5, 1.32), (0.6, 0.85, 0.05), '#6a4a2c', bevel=0)
    for x in (-1.3, 1.3):
        m.box((x, 2.8, 1.32), (0.35, 0.35, 0.05), '#ffe0a0+', bevel=0)
    m.lathe([(3.5, 3.2), (2.5, 4.3), (1.1, 5.5), (0.15, 6.2)], (0, 0, 0), THATCH, 'y', 10)
    m.lathe([(3.5, 3.2), (0.2, 3.9)], (0, 0, 0), '#8a6a34', 'y', 10)
    for i in range(3):
        m.box((0, 0.35 + i * 0.42, 3.6 - i * 0.32), (0.6, 0.05, 0.2), '#b08a52', bevel=0)
    m.sharp = 26


def beachbar(m):
    m.box((0, 0.6, 0.9), (2.4, 0.6, 0.25), BAMBOO, bevel=0.04)
    m.box((0, 1.25, 0.95), (2.6, 0.06, 0.42), '#8a5a34', bevel=0)
    m.box((0, 1.3, -1.6), (2.3, 1.3, 0.12), '#c86a4a', bevel=0)
    for x in (-2.3, 2.3):
        for z in (-1.5, 0.9):
            m.cyl((x, 1.5, z), 0.09, 1.5, BAMBOO, 'y', 6)
    gable(m, (0, 2.9, -0.3), 2.5, 1.5, 1.3, THATCH, '#8a6a34', 0.7, 0.2)
    if not m.lod:
        for i, c in enumerate(('#ff4f6a', '#50c0a0', '#ffc040', '#5a8af0', '#ff8a40')):
            m.cyl((-1.6 + i * 0.8, 1.45, -1.35), 0.09, 0.2, c, 'y', 7)
            m.box((-1.6 + i * 0.8, 1.2, -1.35), (0.36, 0.04, 0.14), '#8a5a34', bevel=0)
        for x in (-1.5, 0, 1.5):
            m.cyl((x, 0.72, 1.9), 0.28, 0.05, '#c86a4a', 'y', 10)
            m.cyl((x, 0.36, 1.9), 0.06, 0.36, '#8a5a34', 'y', 6)
    text(m, 'ALOHA', 0, 3.15, 1.75, 0.7, '#ffffff', depth=0.1)


def boards(m):
    """Surfboards stuck in the sand."""
    for x, c, d, r in ((-0.8, '#ff5a6a*', '#ffffff*', 6), (0, '#30b8d0*', '#ffe04a*', -4), (0.85, '#ffb030*', '#e03a5a*', 9)):
        a = math.radians(r)
        pts = [(math.sin(t * TAU) * 0.3 * (1 - 0.25 * math.cos(t * TAU)), 1.25 - math.cos(t * TAU) * 1.35) for t in [i / 16 for i in range(16)]]
        pts = [(x + px * math.cos(a) + py * math.sin(a) * 0.5, py * math.cos(a) - px * math.sin(a)) for px, py in pts]
        m.prism(pts, -0.05, 0.05, c, axis='z', bevel=0.02)
        m.box((x + 1.2 * math.sin(a) * 0.5, 1.25, 0.06), (0.05, 1.05, 0.012), d, rot=(0, 0, -r * 0.5), bevel=0)


def lighthouse(m):
    """Striped lighthouse on a rock (landmark)."""
    rock(m, (0, 0.6, 0), (8, 3.0, 7), ROCK, 3, 0.2, 3, MOSS)
    prof = [(3.0, 2.4), (2.7, 6.4), (2.45, 10.4), (2.2, 14.4), (2.0, 18.4)]
    m.lathe(prof, (0, 0, 0), ['#ffffff', '#e8402c', '#ffffff', '#e8402c'], 'y', 18)
    m.cyl((0, 18.6, 0), 2.7, 0.2, '#33405a', 'y', 18)
    m.cyl((0, 20, 0), 1.35, 1.2, '#fff0b0+', 'y', 12)
    for i in range(6):
        a = i / 6 * TAU
        m.tube([(math.cos(a) * 1.4, 18.7, math.sin(a) * 1.4), (math.cos(a) * 1.4, 21.2, math.sin(a) * 1.4)], 0.07, '#33405a', sides=4)
    m.lathe([(2.0, 21.2), (1.4, 22.2), (0.2, 23.0), (0, 23.1)], (0, 0, 0), '#e8402c', 'y', 14)
    m.box((0, 3.4, 2.85), (0.6, 1.0, 0.12), '#33405a', bevel=0)
    for y in (8, 12, 16):
        m.box((0, y, 2.55 - (y - 8) * 0.06), (0.3, 0.45, 0.1), '#33405a', bevel=0)


def tiki(m):
    """Carved tiki figure."""
    W, D = '#8a5a34', '#5a3820'
    m.lathe([(0.75, 0), (0.85, 1.0), (0.75, 1.8), (0.95, 2.4), (0.95, 3.8), (0.7, 4.3)], (0, 0, 0), W, 'y', 12)
    m.cyl((0, 4.45, 0), 0.72, 0.2, D, 'y', 12, r2=0.9)
    for s in (1, -1):
        m.ball((s * 0.4, 3.3, 0.78), (0.26, 0.2, 0.16), '#fff4d8', segs=9, rings=5)
        m.ball((s * 0.4, 3.3, 0.92), (0.11, 0.11, 0.08), D, segs=7, rings=4)
        m.box((s * 0.4, 3.62, 0.86), (0.32, 0.09, 0.12), D, rot=(0, 0, -s * 14), bevel=0.02)
        m.tube([(s * 0.8, 1.8, 0.2), (s * 1.0, 1.2, 0.5), (s * 0.4, 0.95, 0.85)], 0.17, W, sides=7)
    m.box((0, 3.0, 0.98), (0.15, 0.32, 0.18), D, bevel=0.04)
    m.box((0, 2.55, 0.88), (0.55, 0.2, 0.14), '#d8442c', bevel=0.03)
    for i in range(5):
        m.box((-0.36 + i * 0.18, 2.62, 1.02), (0.06, 0.08, 0.03), '#fff4d8', bevel=0)
    if not m.lod:
        for i in range(7):
            a = math.pi * (i + 0.5) / 7
            m.quad([(math.cos(a) * 0.3 - 0.12, 4.5, 0), (math.cos(a) * 0.3 + 0.12, 4.5, 0), (math.cos(a) * 1.2, 4.6 + math.sin(a) * 1.1, 0)], ['#ff8a30', '#30b060', '#ffd040'][i % 3] + '~', thick=0.04)


def boat(m):
    """Outrigger sailing boat on the sand."""
    secs = []
    for i in range(7):
        t = i / 6
        z = -3 + 6 * t
        w = 0.75 * math.sin(math.pi * (0.06 + 0.88 * t)) ** 0.7
        y = 0.35 * (2 * t - 1) ** 2
        secs.append([(-w, 0.95 + y, z), (-w * 0.7, 0.35 + y, z), (0, 0.1 + y, z), (w * 0.7, 0.35 + y, z), (w, 0.95 + y, z)])
    m.loft('h', secs, '#e8503c*')
    m.box((0, 0.98, 0), (0.6, 0.05, 2.2), '#f0dcb0', bevel=0)
    m.tube([(1.9, 0.3, -2), (1.95, 0.25, 0), (1.9, 0.3, 2)], [0.06, 0.16, 0.06], '#f0dcb0', sides=6)
    for z in (-1, 1):
        m.tube([(0, 1.0, z), (1.0, 1.1, z), (1.9, 0.35, z)], 0.05, '#8a5a34', sides=4)
    m.tube([(0, 1, -0.6), (0, 6.2, -0.4)], 0.07, '#8a5a34', sides=5)
    m._emit([(0, 1.6, -0.6), (0, 6.1, -0.4), (0.25, 1.7, 2.7)], [(0, 1, 2), (0, 2, 1)], '#fff4d8~')
    m._emit([(0.02, 3.4, -0.52), (0.02, 4.2, -0.48), (0.17, 3.0, 1.55), (0.21, 2.4, 2.1)], [(0, 1, 2, 3), (3, 2, 1, 0)], '#30b8d0~')


def rocks(m):
    rock(m, (0, 0.6, 0), (1.9, 1.4, 1.6), ROCK, 4, top=MOSS)
    rock(m, (1.9, 0.3, 0.8), (1.0, 0.7, 0.9), '#8a8274', 8, top=MOSS)


def umbrella(m):
    m.tube([(0, 0, 0), (0.15, 2.4, 0)], 0.045, '#e8e0d0', sides=5)
    n = 8
    for k in range(n):
        a0, a1 = k / n * TAU, (k + 1) / n * TAU
        m._emit([(0.16, 2.75, 0), (0.15 + math.cos(a0) * 1.6, 2.15, math.sin(a0) * 1.6), (0.15 + math.cos(a1) * 1.6, 2.15, math.sin(a1) * 1.6)], [(0, 1, 2), (0, 2, 1)], '#ff5a6a' if k % 2 else '#ffffff')
    m.box((-1.4, 0.32, 0.5), (0.4, 0.05, 0.9), '#30b8d0', bevel=0.02)
    m.box((-1.4, 0.55, -0.5), (0.4, 0.05, 0.4), '#30b8d0', rot=(50, 0, 0), bevel=0.02)


def torch(m):
    """Flame torch: the world's roadside light."""
    m.tube([(0, 0, 0), (0.03, 2.6, 0)], 0.07, BAMBOO, sides=6)
    m.cyl((0.03, 2.75, 0), 0.12, 0.2, '#6a4a2c', 'y', 8, r2=0.2)
    m.lathe([(0.0, 0), (0.17, 0.12), (0.12, 0.35), (0, 0.65)], (0.03, 2.92, 0), '#ffb040+', 'y', 7)


def crab(m):
    """Giant beach crab on the march."""
    R = '#f0502c'
    m.ball((0, 0.75, 0), (1.05, 0.5, 0.75), R, segs=14, rings=8)
    for s in (1, -1):
        m.tube([(s * 0.35, 1.05, 0.5), (s * 0.4, 1.5, 0.62)], 0.05, R, sides=5)
        m.ball((s * 0.4, 1.56, 0.64), 0.13, '#ffffff', segs=8, rings=5)
        m.ball((s * 0.4, 1.57, 0.75), 0.06, '#1c1c28', segs=6, rings=4)
        m.tube([(s * 0.85, 0.75, 0.4), (s * 1.45, 0.95, 0.75), (s * 1.35, 1.2, 1.15)], [0.13, 0.12, 0.14], R, sides=6)
        m.ball((s * 1.3, 1.35, 1.4), (0.3, 0.22, 0.38), R, segs=9, rings=6)
        m.cyl((s * 1.12, 1.45, 1.75), 0.1, 0.22, '#ffd0a0', 'z', 6, r2=0.02)
        for k in range(3):
            z = -0.45 + k * 0.36
            m.tube([(s * 0.8, 0.7, z), (s * 1.4, 0.85, z * 1.3), (s * 1.75, 0.0, z * 1.5)], [0.09, 0.07, 0.03], R, sides=5)
    m.sharp = 55


def geyser(m):
    """Blow-hole in wet rock."""
    m.lathe([(2.4, -0.2), (1.9, 0.12), (1.3, 0.22), (0.95, 0.12), (0.85, -0.4)], (0, 0, 0), [ROCK, ROCK, '#8a8274', '#4a463e'], 'y', 12)
    m.cyl((0, -0.12, 0), 0.95, 0.08, '#9fe8f4*', 'y', 12)


def coconuts(m):
    for x, z, y in ((-0.25, 0, 0.2), (0.25, 0.02, 0.2), (0, 0.32, 0.2), (0.02, 0.1, 0.55)):
        m.ball((x, y, z), 0.23, '#7a5230', segs=9, rings=6)


def crate_(m):
    crate(m, 0.45, '#d8b56a', '#a8783c')
    for i in range(5):
        m.ball((-0.24 + (i % 3) * 0.24, 0.92, -0.12 + (i // 3) * 0.26), 0.13, ['#ff9a2c', '#ffd040', '#e84a3c'][i % 3], segs=7, rings=5)


def beachball(m):
    n = 6
    for k in range(n):
        m.lathe([(0.001, -0.42), (0.21, -0.364), (0.364, -0.21), (0.42, 0), (0.364, 0.21), (0.21, 0.364), (0.001, 0.42)], (0, 0.42, 0), ['#ff4f5a*', '#ffffff*', '#30a0f0*', '#ffffff*', '#ffd040*', '#ffffff*'][k], 'y', 3, rot=(0, k * 60, 0), arc=TAU / 6)


def token_(m):
    # Scallop shell.
    fan = []
    for i in range(5):
        a0, a1 = math.radians(25 + i * 26), math.radians(25 + (i + 1) * 26 - 5)
        fan.append([(0, -0.34), (math.cos(a0) * 0.42, math.sin(a0) * 0.72 - 0.34), (math.cos((a0 + a1) / 2) * 0.46, math.sin((a0 + a1) / 2) * 0.78 - 0.34), (math.cos(a1) * 0.42, math.sin(a1) * 0.72 - 0.34)])
    token(m, fan, '#ff8a7a*', '#fff0e0!')


def gate_(m):
    for s in (1, -1):
        for d in (-0.32, 0.32):
            m.cyl((s * 10.7, 4.3, d), 0.26, 4.3, BAMBOO, 'y', 8)
            for k in range(6):
                m.lathe([(0.27, -0.05), (0.31, 0), (0.27, 0.05)], (s * 10.7, 0.8 + k * 1.45, d), '#a8783c', 'y', 8)
        for i in range(6):
            a = i / 6 * TAU + 0.4
            m._emit([(s * 10.7, 8.7, 0), (s * 10.7 + math.cos(a) * 1.4 - math.sin(a) * 0.35, 9.3, math.sin(a) * 1.4 + math.cos(a) * 0.35), (s * 10.7 + math.cos(a) * 2.6, 8.2, math.sin(a) * 2.6), (s * 10.7 + math.cos(a) * 1.4 + math.sin(a) * 0.35, 9.3, math.sin(a) * 1.4 - math.cos(a) * 0.35)], [(0, 1, 2), (0, 2, 3)], LEAF + '~')
    n = 12
    pts = [(-10.6 + 21.2 * i / n, 7.9 + 0.7 * math.sin(math.pi * i / n)) for i in range(n + 1)]
    m.prism([(x, y - 1.9) for x, y in pts] + pts[::-1], -0.12, 0.12, '#30a8b8', axis='z')
    m.tube([(x, y, 0) for x, y in pts], 0.17, BAMBOO, sides=6)
    m.tube([(x, y - 1.9, 0) for x, y in pts], 0.17, BAMBOO, sides=6)
    text(m, 'PARADISE', 0, 6.95, 0.17, 1.2, '#fff4d8', depth=0.1)
    chequer(m, -10.2, 10.2, 5.4, 6.0, 0, 30)


PROPS = dict(palm_a=palm_a, palm_b=palm_b, jungle_tree=jungle_tree, fern=fern, flowers=flowers, waterfall=waterfall, hut=hut, beachbar=beachbar, boards=boards, lighthouse=lighthouse, tiki=tiki, boat=boat, rocks=rocks,
             umbrella=umbrella, torch=torch, crab=crab, geyser=geyser, coconuts=coconuts, crate=crate_, beachball=beachball, token=token_, gate=gate_)
