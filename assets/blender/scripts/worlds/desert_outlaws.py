"""Desert Outlaws: layered mesas, a ghost town, rusty machines."""
from .parts import *

SAND = ['#c8703c', '#b8602f', '#d6854a', '#a85428', '#d99a5c']
WOOD, DARKW, PALE = '#9a6a42', '#5e3f28', '#c49a6a'


def mesa_a(m):
    strata(m, (0, 0, 0), [(15, -1), (13.4, 4), (12.6, 5), (11.6, 11), (12.2, 11.6), (11.0, 17), (11.4, 18), (10.4, 22)], SAND, 13, 3, 0.13, '#e0a86a')


def mesa_b(m):
    """A pair of slim buttes."""
    strata(m, (-5, 0, 0), [(8, -1), (6.4, 5), (5.4, 6), (4.8, 14), (5.2, 15), (4.6, 24), (4.9, 25), (4.2, 28)], SAND, 10, 5, 0.16, '#e0a86a')
    strata(m, (6, 0, 2), [(6, -1), (4.6, 4), (3.8, 5), (3.4, 11), (3.8, 12), (3.0, 16)], SAND[1:] + SAND[:1], 9, 8, 0.18, '#e0a86a')


def arch(m):
    """Natural rock arch over nothing in particular (landmark)."""
    n = 7 if m.lod else 15
    pts, rs = [], []
    for i in range(n + 1):
        a = math.pi * i / n
        pts.append((math.cos(a) * 13, max(-1, math.sin(a) * 17 - 0.5), math.sin(a * 2) * 1.2))
        rs.append(4.3 - 2.0 * math.sin(a) + 0.5 * math.sin(i * 2.3))
    m.tube(pts, rs, '#c8703c', sides=9)
    strata(m, (-13, 0, 0), [(7, -1), (5.8, 3), (4.8, 7)], SAND, 9, 2, 0.16)
    strata(m, (13, 0, 0), [(7.5, -1), (6.2, 3.4), (4.6, 8)], SAND, 9, 4, 0.16)
    m.sharp = 26


def _front(m, w, h, d, wall, trim, sign, ink=None):
    m.box((0, h * 0.38, -d / 2), (w * 0.96, h * 0.38, d / 2), wall, bevel=0)
    m.prism([(-w, 0), (w, 0), (w, h * 0.86), (w * 0.62, h * 0.86), (w * 0.55, h), (-w * 0.55, h), (-w * 0.62, h * 0.86), (-w, h * 0.86)], 0, 0.25, wall, axis='z')
    if not m.lod:
        for i in range(int(h / 0.42)):
            y = 0.4 + i * 0.42
            if y < h * 0.84:
                m.box((0, y, 0.27), (w, 0.02, 0.02), DARKW, bevel=0)
    m.box((0, h * 0.86, 0.3), (w * 1.04, 0.09, 0.12), trim, bevel=0)
    text(m, sign, 0, h * 0.71, 0.32, h * 0.115, ink or trim, depth=0.08)
    # Porch
    m.quad([(-w * 1.02, h * 0.5, 2.5), (w * 1.02, h * 0.5, 2.5), (w * 1.02, h * 0.6, 0.2), (-w * 1.02, h * 0.6, 0.2)], '#7a4a34', thick=0.1)
    m.box((0, 0.16, 1.3), (w * 1.02, 0.16, 1.3), PALE, bevel=0)
    n = 2 if m.lod else 4
    for i in range(n):
        m.box((-w + 2 * w * i / (n - 1), h * 0.26, 2.35), (0.08, h * 0.25, 0.08), trim, bevel=0)


def saloon(m):
    w, h = 4.6, 7.4
    _front(m, w, h, 7, '#a87a4c', '#5e2f22', 'SALOON', '#fff0c8')
    for x in (-2.8, 2.8):
        m.box((x, 2.1, 0.3), (0.75, 0.85, 0.05), '#2a2018', bevel=0)
        m.box((x, 2.1, 0.33), (0.6, 0.7, 0.05), '#ffd890+', bevel=0)
        m.box((x, 2.1, 0.4), (0.04, 0.72, 0.02), '#5e2f22', bevel=0)
    for s in (-1, 1):
        m.box((s * 0.52, 1.35, 0.42), (0.48, 0.7, 0.05), '#7a3a26', bevel=0.01, rot=(0, s * 14, 0))
    m.box((0, 1.5, 0.28), (1.05, 1.2, 0.03), '#1c1410', bevel=0)


def store(m):
    _front(m, 3.6, 5.8, 6, '#8aa08c', '#efe6cc', 'BANK')
    m.box((0, 1.3, 0.3), (0.55, 1.1, 0.05), '#3a2a1e', bevel=0)
    for x in (-2.1, 2.1):
        m.box((x, 1.7, 0.3), (0.7, 0.7, 0.05), '#26201a', bevel=0)
        if not m.lod:
            for k in range(-2, 3):
                m.box((x + k * 0.24, 1.7, 0.38), (0.03, 0.7, 0.02), '#8a8a90!', bevel=0)


def watertower(m):
    for sx, sz in ((1, 1), (-1, 1), (-1, -1), (1, -1)):
        m.tube([(sx * 2.0, 0, sz * 2.0), (sx * 1.4, 8, sz * 1.4)], 0.16, DARKW, sides=5)
    for y in (2.6, 5.4):
        r = 2.0 - 0.6 * y / 8
        for a, b in (((1, 1), (-1, 1)), ((-1, 1), (-1, -1)), ((-1, -1), (1, -1)), ((1, -1), (1, 1))):
            m.tube([(a[0] * r, y, a[1] * r), (b[0] * r, y + (0 if m.lod else 2.2), b[1] * (r - 0.15))], 0.08, DARKW, sides=4)
    m.box((0, 8.1, 0), (2.2, 0.12, 2.2), PALE, bevel=0)
    m.cyl((0, 10.2, 0), 1.9, 2.0, WOOD, 'y', 16)
    for y in (8.8, 10.2, 11.6):
        m.lathe([(1.92, -0.07), (1.98, 0), (1.92, 0.07)], (0, y, 0), '#6a6a70!', 'y', 16)
    m.cyl((0, 12.9, 0), 2.2, 0.75, '#7a4a34', 'y', 16, r2=0.12)
    m.tube([(0, 8.4, 1.8), (0, 7.6, 2.6), (0, 6.6, 2.7)], 0.14, '#6a6a70!', sides=6)


def cactus(m, h, arms, seed):
    ribs = 8
    prof = [(0.34, 0), (0.42, h * 0.3), (0.4, h * 0.8), (0.28, h * 0.96), (0, h)]
    m.lathe([(r * (h / 4) ** 0.5, y) for r, y in prof], (0, 0, 0), '#4f8a4a', 'y', ribs)
    for s, y, u in arms:
        m.tube([(0, y, 0), (s * 0.75, y + 0.05, 0), (s * 0.95, y + 0.4, 0), (s * 0.97, y + u, 0)], [0.2, 0.22, 0.23, 0.19], '#4f8a4a', sides=ribs)
        m.ball((s * 0.97, y + u, 0), 0.19, '#4f8a4a', segs=8, rings=4)
    m.ball((0, h, 0), 0.16, '#ff7aa8', segs=7, rings=4)
    m.sharp = 50


def cactus_a(m):
    cactus(m, 5.4, [(1, 2.0, 1.9), (-1, 2.7, 1.5)], 1)


def cactus_b(m):
    cactus(m, 3.6, [(1, 1.5, 1.1)], 2)
    for x, z, r in ((-0.9, 0.7, 0.4), (0.95, 0.9, 0.32), (-0.5, 1.2, 0.26)):
        m.ball((x, r * 0.8, z), r, '#5f9a52', segs=9, rings=6)
        m.ball((x, r * 1.75, z), r * 0.28, '#ffd060', segs=6, rings=4)


def wagon(m):
    """Wrecked covered wagon."""
    m.box((0, 1.15, 0), (1.0, 0.35, 1.9), WOOD, rot=(6, 0, 0))
    for i in range(3 if m.lod else 5):
        z = -1.6 + i * (0.8 if not m.lod else 1.6)
        m.tube([(math.cos(a) * 1.05, 1.4 + math.sin(a) * 1.35 - z * 0.1, z) for a in [math.pi * k / 8 for k in range(9)]], 0.05, DARKW, sides=4)
    n = 6 if m.lod else 10
    v = [(math.cos(math.pi * k / n) * 1.1, 1.42 + math.sin(math.pi * k / n) * 1.4 - z * 0.1, z) for z in (-1.7, 0.4) for k in range(n + 1)]
    m._emit(v, [(k, k + 1, n + 2 + k, n + 1 + k) for k in range(n)], '#e8d8b8')
    for x, y, z, t in ((1.15, 0.85, -1.2, 0), (-1.15, 0.85, -1.2, 0), (1.2, 0.7, 1.2, 18)):
        m.tube([(x, y + math.sin(a / 14 * TAU) * 0.78, z + math.cos(a / 14 * TAU) * 0.78) for a in range(14)], 0.07, DARKW, sides=5, closed=True)
        for k in range(4):
            a = k / 4 * math.pi
            m.tube([(x, y - math.sin(a) * 0.75, z - math.cos(a) * 0.75), (x, y + math.sin(a) * 0.75, z + math.cos(a) * 0.75)], 0.035, WOOD, sides=4)


def windpump(m):
    """Lattice wind pump with a many-bladed wheel."""
    lattice(m, (0, 0, 0), 1.6, 0.35, 11, '#8a7a6a', 5, 0.09)
    n = 9 if m.lod else 18
    for i in range(n):
        a = i / n * TAU
        c, s = math.cos(a), math.sin(a)
        m.quad([(c * 0.4 - s * 0.05, 11.6 + s * 0.4 + c * 0.05, 0.75), (c * 0.4 + s * 0.05, 11.6 + s * 0.4 - c * 0.05, 0.85), (c * 2.1 + s * 0.26, 11.6 + s * 2.1 - c * 0.26, 0.95), (c * 2.1 - s * 0.26, 11.6 + s * 2.1 + c * 0.26, 0.7)], '#d8d0c0', thick=0.02)
    m.cyl((0, 11.6, 0.6), 0.32, 0.3, '#7a3a26', 'z', 10)
    m.prism([(-0.2, 11.55), (-2.6, 12.2), (-2.9, 11.0), (-0.2, 11.45)], -0.03, 0.03, '#b5482c', axis='x')


def skull(m):
    """Sun-bleached skull of something enormous (landmark)."""
    B = '#efe4cc'
    m.ball((0, 3.6, -1.6), (3.0, 2.7, 3.2), B, segs=16, rings=10)
    m.prism([(-0.5, 4.6), (3.6, 3.1), (5.2, 1.6), (5.2, 0.7), (3.5, 0.4), (-0.5, 0.6)], -1.55, 1.55, B, bevel=0.35)
    for s in (1, -1):
        m.ball((s * 1.75, 4.1, 0.85), (0.95, 0.85, 0.85), '#2a1a14', segs=10, rings=7)
        m.ball((s * 0.55, 2.5, 4.9), (0.28, 0.42, 0.4), '#2a1a14', segs=8, rings=5)
        m.tube([(s * 2.3, 5.0, -1.4), (s * 4.8, 6.2, -1.2), (s * 6.4, 8.6, -0.4), (s * 6.2, 10.4, 0.4)], [0.85, 0.66, 0.4, 0.08], '#d8c6a0', sides=9)
        if not m.lod:
            for k in range(4):
                m.box((s * 1.35, 0.35, 1.6 + k * 0.95), (0.22, 0.45, 0.3), '#fff8e6', taper=0.6)
    m.sharp = 48


def oilpump(m):
    """Nodding donkey."""
    m.box((0, 0.2, 0), (1.0, 0.2, 3.2), '#6a6058', bevel=0)
    for s in (1, -1):
        m.tube([(s * 0.8, 0.3, 0.8), (0, 4.2, 0)], 0.14, '#b5482c', sides=4)
        m.tube([(s * 0.8, 0.3, -0.8), (0, 4.2, 0)], 0.14, '#b5482c', sides=4)
    m.box((0, 4.5, 0.1), (0.2, 0.28, 3.3), '#d08a30', rot=(-10, 0, 0))
    m.prism([(3.0, 5.9), (3.9, 5.4), (4.2, 4.7), (3.9, 3.8), (3.2, 3.4), (3.0, 4.6)], -0.25, 0.25, '#d08a30')
    m.tube([(0, 3.7, 3.95), (0, 0.3, 3.95)], 0.05, '#3a3a40', sides=4)
    m.cyl((0, 1.6, -2.5), 1.0, 0.24, '#6a6a70', 'x', 14)
    m.tube([(0.3, 1.6, -2.2), (0.25, 4.0, -2.9)], 0.09, '#3a3a40', sides=4)


def deadtree(m):
    m.tube([(0, 0, 0), (0.2, 1.6, 0), (-0.1, 3.2, 0.2)], [0.3, 0.2, 0.13], '#7a624c', sides=6)
    for i, (x, y, z) in enumerate(((1.5, 4.0, 0.4), (-1.5, 4.4, -0.3), (0.5, 5.0, 0.9), (-0.7, 3.4, 1.3))):
        s = (0.1, 1.7 + i * 0.4, 0.05)
        m.tube([s, ((s[0] + x) / 2, (s[1] + y) / 2 - 0.1, z * 0.5), (x, y, z)], [0.12, 0.08, 0.02], '#7a624c', sides=5)


def rocks(m):
    rock(m, (0, 0.8, 0), (2.0, 1.5, 1.6), '#b8602f', 4, top='#d6854a')
    rock(m, (2.1, 0.4, 0.7), (1.0, 0.8, 0.9), '#a85428', 7)
    rock(m, (-1.7, 0.3, 1.1), (0.8, 0.6, 0.7), '#c8703c', 9)


def signpost(m):
    m.tube([(0, 0, 0), (0.06, 3.4, 0)], 0.1, DARKW, sides=6)
    for y, s, c in ((2.9, 1, PALE), (2.3, -1, WOOD), (1.75, 1, PALE)):
        m.prism([(-0.9 * s, y - 0.22), (0.9 * s, y - 0.22), (1.25 * s, y), (0.9 * s, y + 0.22), (-0.9 * s, y + 0.22)][::s], 0.08, 0.18, c, axis='z')


def tumbleweed(m):
    g = rng(3)
    for i in range(7 if m.lod else 16):
        a, b = g.random() * TAU, g.random() * math.pi
        ax = (math.sin(b) * math.cos(a), math.cos(b), math.sin(b) * math.sin(a))
        u = (math.cos(a) * math.cos(b), -math.sin(b), math.sin(a) * math.cos(b))
        w = (-math.sin(a), 0, math.cos(a))
        r = 0.6 + g.random() * 0.2
        n = 7
        m.tube([(sum((0,)) + (u[0] * math.cos(k / n * TAU) + w[0] * math.sin(k / n * TAU)) * r, 0.8 + (u[1] * math.cos(k / n * TAU) + w[1] * math.sin(k / n * TAU)) * r, (u[2] * math.cos(k / n * TAU) + w[2] * math.sin(k / n * TAU)) * r) for k in range(n)], 0.028, ['#b08a50', '#8a6a3c'][i % 2], sides=3, closed=True)


def buggy(m):
    """Outlaw buggy that cuts across the road (drives toward +z)."""
    m.box((0, 0.75, 0.1), (0.62, 0.24, 1.35), '#3a3a40', bevel=0.05)
    m.prism([(1.6, 0.6), (1.6, 0.85), (0.6, 1.15), (0.6, 0.6)], -0.55, 0.55, '#b5482c')
    m.box((0, 1.05, -0.95), (0.5, 0.35, 0.45), '#6a6a70', bevel=0.05)
    for s in (1, -1):
        m.tube([(s * 0.6, 1.0, 0.65), (s * 0.52, 1.95, 0.05), (s * 0.52, 1.95, -0.7), (s * 0.6, 1.1, -1.3)], 0.05, '#d08a30', sides=5)
        for z, r in ((1.15, 0.48), (-1.1, 0.6)):
            m.cyl((s * 0.98, r, z), r, 0.2, '#1c1a1a', 'x', 12)
            m.cyl((s * 1.16, r, z), r * 0.45, 0.04, '#c0b090', 'x', 8)
        m.ball((s * 0.35, 1.0, 1.6), 0.13, '#fff0c0+', segs=7, rings=4)
    m.ball((0, 1.5, -0.15), 0.24, '#d0a060', segs=8, rings=6)
    m.cyl((0, 1.68, -0.15), 0.42, 0.03, '#5e3f28', 'y', 10)
    m.cyl((0, 1.8, -0.15), 0.2, 0.12, '#5e3f28', 'y', 8)


def barrel_(m):
    m.lathe([(0, 0), (0.3, 0), (0.4, 0.3), (0.42, 0.5), (0.4, 0.7), (0.3, 1.0), (0.25, 0.95), (0, 0.95)], (0, 0, 0), WOOD, 'y', 14)
    for y in (0.22, 0.78):
        m.lathe([(0.375, y - 0.05), (0.41, y), (0.375, y + 0.05)], (0, 0, 0), '#5a5a62!', 'y', 14)


def crate_(m):
    crate(m, 0.48, PALE, WOOD)


def hay(m):
    m.cyl((0, 0.55, 0), 0.55, 0.6, '#d8b050', 'x', 14)
    for x in (-0.3, 0.3):
        m.lathe([(0.555, -0.04), (0.575, 0), (0.555, 0.04)], (x, 0.55, 0), '#8a5a30', 'x', 14)


def boulder(m):
    """Rolling sandstone: centred at its own height so it turns about its middle."""
    rock(m, (0, 1.5, 0), 1.55, '#b0653a', 9, 0.2, 2)


def token_(m):
    # Sheriff's star.
    s = star_poly(5, 0.46, 0.2)
    token(m, [s] if False else [[s[i - 1], s[i], s[(i + 1) % 10]] for i in range(0, 10, 2)] + [[s[i] for i in range(1, 10, 2)]], '#c85a28*', '#ffd860!')


def gate_(m):
    for s in (1, -1):
        for d in (-0.7, 0.7):
            m.tube([(s * 10.6 + d * 0.6, 0, d), (s * 10.6, 8.6, 0)], 0.24, DARKW, sides=7)
        m.tube([(s * 10.6, 6, 0), (s * 8.6, 8, 0)], 0.16, DARKW, sides=6)
        m.ball((s * 10.6, 9.3, 0), (0.55, 0.5, 0.7), '#efe4cc', segs=10, rings=6)
        for q in (1, -1):
            m.tube([(s * 10.6 + q * 0.4, 9.5, 0), (s * 10.6 + q * 1.3, 9.9, 0.1), (s * 10.6 + q * 1.5, 10.6, 0.3)], [0.16, 0.11, 0.02], '#d8c6a0', sides=6)
    m.box((0, 7.5, 0), (10.4, 0.95, 0.2), WOOD, bevel=0.05)
    m.box((0, 8.5, 0), (10.9, 0.18, 0.3), DARKW, bevel=0)
    text(m, 'OUTLAW PASS', 0, 6.95, 0.27, 1.15, '#ffe0a0', depth=0.12)
    chequer(m, -10.2, 10.2, 5.7, 6.4, 0, 30)


PROPS = dict(mesa_a=mesa_a, mesa_b=mesa_b, arch=arch, saloon=saloon, store=store, watertower=watertower, cactus_a=cactus_a, cactus_b=cactus_b, wagon=wagon, windpump=windpump, skull=skull, oilpump=oilpump,
             deadtree=deadtree, rocks=rocks, signpost=signpost, tumbleweed=tumbleweed, buggy=buggy, barrel=barrel_, crate=crate_, hay=hay, boulder=boulder, token=token_, gate=gate_)
