"""Volcanic Inferno: basalt, lava falls, ruins and drilling rigs."""
from .parts import *

BAS, BAS2, ASH, LAVA, HOT = '#3a3236', '#4c4246', '#6a5c5a', '#ff5a14+', '#ffb030+'


def columns(m):
    """Hexagonal basalt columns, some still glowing at the foot."""
    g = rng(3)
    i = 0
    for q in range(-2, 3):
        for r in range(-2, 3):
            if abs(q + r) > 2 or (m.lod and (q + r) % 2):
                continue
            k = 1.45 if m.lod else 1
            x, z = (q + r / 2) * 1.75, r * 1.52
            h = 7.5 - (abs(q) + abs(r)) * 1.3 + g.random() * 3
            m.cyl((x, h / 2 - 0.3, z), 0.98 * k, h / 2 + 0.3, BAS if i % 2 else BAS2, 'y', 12 if m.lod else 6, cap=ASH)
            i += 1
    m.cyl((0, 0.05, 0), 5.4, 0.1, '#ff5a14+', 'y', 12, r2=4.6)


def spike_a(m):
    strata(m, (0, 0, 0), [((5, 4), -1), ((3.6, 3), 5), ((2.4, 2), 10), ((1.0, 0.9), 15), ((0.2, 0.2), 18)], [BAS, BAS2], 8, 5, 0.26)
    if not m.lod:
        for i in range(4):
            a = i * 1.7
            m.tube([(math.cos(a) * 4.2, 0.4, math.sin(a) * 3.5), (math.cos(a + 0.2) * 3.4, 3.4, math.sin(a + 0.2) * 3.0), (math.cos(a) * 2.6, 6.6, math.sin(a) * 2.2)], [0.26, 0.17, 0.05], LAVA, sides=4)


def spike_b(m):
    for x, z, s, sd in ((0, 0, 1, 2), (3, 1.2, 0.6, 5), (-2.6, 1.5, 0.45, 8)):
        strata(m, (x, 0, z), [(2.6 * s, -1), (1.9 * s, 3 * s), (1.1 * s, 6.5 * s), (0.15 * s, 9.5 * s)], [BAS2, BAS], 7, sd, 0.28)


def volcano(m):
    """Smoking cone with lava running down (landmark)."""
    prof = [((40, 38), -2), ((30, 29), 11), ((20, 19), 27), ((12, 11.6), 42), ((8, 7.8), 50)]
    strata(m, (0, 0, 0), prof, [BAS, BAS2, BAS, '#54464a'], 18, 7, 0.09, LAVA)
    for a0, w in ((1.3, 2.2), (2.2, 1.6), (0.5, 1.5), (3.9, 1.8), (5.2, 1.6)):
        L, R = [], []
        n = 4 if m.lod else 9
        for k in range(n + 1):
            t = k / n
            y = 50.6 - 50 * t
            r = 8 + 31.5 * t ** 1.05 + 1.3
            a = a0 + math.sin(t * 7 + a0) * 0.09
            q = w * (0.7 + 0.9 * t) / r
            L.append((math.cos(a - q) * r, y, math.sin(a - q) * r))
            R.append((math.cos(a + q) * r, y, math.sin(a + q) * r))
        m._emit(L + R, [(k, k + 1, n + 2 + k, n + 1 + k) for k in range(n)], LAVA if w < 2 else HOT)
    m.cyl((0, 50.3, 0), 7, 0.5, HOT, 'y', 14)


def lavafall(m):
    """Cliff with a lava fall into a glowing pool."""
    strata(m, (0, 0, -6), [((14, 8), -1), ((13, 7.2), 6), ((12, 6.6), 12), ((11, 6), 18)], [BAS, BAS2], 13, 9, 0.14, ASH)
    n = 5 if m.lod else 11
    for w, dz, mt in ((2.5, 0, LAVA), (1.0, 0.15, HOT)):
        L, R = [], []
        for k in range(n + 1):
            t = k / n
            y = 18.4 * (1 - t) + 0.2
            z = -0.7 + 3.0 * (1 - (1 - t) ** 2) + dz
            ww = w * (1 + 0.35 * t) + 0.2 * math.sin(k * 1.7)
            L.append((-ww, y, z))
            R.append((ww, y, z))
        m._emit(L + R, [(k, k + 1, n + 2 + k, n + 1 + k) for k in range(n)], mt)
    m.cyl((0, 0.1, 4.4), 5.4, 0.12, LAVA, 'y', 14)
    for i in range(7):
        a = i / 7 * math.pi + 0.1
        rock(m, (math.cos(a) * 5.6, 0.3, 4.4 + math.sin(a) * 5.0), (1.2, 0.9, 1.0), BAS, i)


def obsidian(m):
    """Glassy black shards."""
    g = rng(6)
    for i in range(5 if m.lod else 8):
        a = i * 2.4
        r = 0.2 + i * 0.24
        x, z = math.cos(a) * r, math.sin(a) * r
        h = 3.8 - i * 0.32
        w = 0.55 - i * 0.03
        m._emit([(x + math.cos(k * TAU / 5) * w, -0.1, z + math.sin(k * TAU / 5) * w) for k in range(5)] + [(x * 1.3 + math.cos(k * TAU / 5) * w * 0.8, h * 0.7, z * 1.3 + math.sin(k * TAU / 5) * w * 0.8) for k in range(5)] + [(x * 1.9 + g.random() * 0.2, h, z * 1.9)],
                [(k, (k + 1) % 5, 5 + (k + 1) % 5, 5 + k) for k in range(5)] + [(5 + k, 5 + (k + 1) % 5, 10) for k in range(5)], '#1e1a26*' if i % 2 else '#35203a*')
    m.sharp = 15


def charred(m):
    """Burnt tree with embers in the bark."""
    m.tube([(0, 0, 0), (0.25, 2.2, 0), (-0.1, 4.6, 0.2)], [0.4, 0.28, 0.16], '#241e20', sides=7)
    for x, y, z in ((1.7, 5.6, 0.4), (-1.6, 6.2, -0.3), (0.4, 7.0, 0.9), (-1.0, 4.6, 1.4)):
        m.tube([(0.05, 2.8 + y * 0.18, 0.1), (x * 0.55, y * 0.82, z * 0.5), (x, y, z)], [0.15, 0.09, 0.02], '#241e20', sides=5)
    m.tube([(0.1, 0.2, 0.36), (0.32, 1.6, 0.3), (0.22, 2.8, 0.26)], [0.06, 0.09, 0.02], LAVA, sides=4)


def rig(m):
    """Geothermal drilling rig."""
    m.box((0, 1.6, 0), (3.6, 0.25, 3.2), '#c87a2a', bevel=0)
    for x in (-3.2, 3.2):
        for z in (-2.8, 2.8):
            m.box((x, 0.8, z), (0.25, 0.8, 0.25), '#5a5458', bevel=0)
    lattice(m, (0, 1.8, 0), 1.8, 0.5, 15, '#c87a2a', 7, 0.13)
    m.tube([(0, 0, 0), (0, 16, 0)], 0.22, '#8a8490!', sides=7)
    m.box((-2.3, 2.7, 1.4), (1.0, 0.9, 1.2), '#e0d4c4')
    m.box((-2.3, 2.9, 2.62), (0.7, 0.35, 0.03), '#ffd890+', bevel=0)
    m.cyl((2.2, 2.7, 0.6), 0.75, 1.3, '#8a3a24', 'z', 12)
    m.ball((0, 17.2, 0), 0.3, '#ff4030+', segs=7, rings=4)
    m.cyl((0, 0.1, 0), 1.6, 0.15, LAVA, 'y', 10)


def ribs(m):
    """Fossil ribcage half buried in ash (landmark-sized arch)."""
    B = '#d8c8b0'
    n = 4 if m.lod else 7
    for i in range(n):
        t = i / (n - 1)
        z = -7 + 14 * t
        s = 3.0 + 3.6 * math.sin(math.pi * (0.18 + 0.7 * t))
        for sx in (1, -1):
            m.tube([(sx * 0.3, s * 1.45, z), (sx * s * 0.75, s * 1.35, z + 0.3), (sx * s, s * 0.75, z + 0.6), (sx * s * 0.8, -0.4, z + 0.8)], [0.4, 0.42, 0.36, 0.2], B, sides=7)
        m.ball((0, s * 1.48, z), (0.62, 0.6, 0.85), B, segs=9, rings=6)
    m.sharp = 45


def temple(m):
    """Ruined temple with a burning altar (landmark)."""
    S = '#8a7468'
    for i, (w, h) in enumerate(((11, 1.2), (9.6, 1.2), (8.2, 1.2))):
        m.box((0, h * (i + 0.5), 0), (w, h / 2, w * 0.72), S if i % 2 else '#9a8478', bevel=0.06)
    for k, (x, h) in enumerate(((-6, 7.5), (-3, 7.5), (0, 0), (3, 7.5), (6, 5.0))):
        for z in (4.6, -4.6):
            hh = h if z > 0 else 7.5
            if not hh:
                continue
            m.cyl((x, 3.6 + hh / 2, z), 0.62, hh / 2, S, 'y', 10, r2=0.54)
            m.box((x, 3.75, z), (0.8, 0.18, 0.8), '#9a8478', bevel=0)
            if hh > 7:
                m.box((x, 11.2, z), (0.85, 0.2, 0.85), '#9a8478', bevel=0)
    m.box((-4.5, 11.9, 4.6), (3.0, 0.55, 0.8), '#9a8478', bevel=0.05)
    m.box((0, 11.9, -4.6), (7.2, 0.55, 0.8), '#9a8478', bevel=0.05)
    m.box((5.4, 4.2, 6.4), (2.2, 0.5, 0.7), '#9a8478', bevel=0.05, rot=(0, 24, 10))
    m.cyl((0, 4.6, 0), 1.4, 1.0, S, 'y', 10, r2=1.8)
    m.lathe([(1.3, 0), (1.0, 1.0), (0.5, 2.2), (0, 3.4)], (0, 5.6, 0), HOT, 'y', 9)


def rocks(m):
    rock(m, (0, 0.7, 0), (1.9, 1.4, 1.6), BAS, 4, top=ASH)
    rock(m, (1.9, 0.3, 0.6), (0.9, 0.7, 0.9), BAS2, 7)
    m.cyl((0.3, 0.05, 0.4), 2.2, 0.06, LAVA, 'y', 9)


def brazier(m):
    """Iron fire basket: this world's roadside light."""
    m.tube([(0, 0, 0), (0, 2.8, 0)], 0.09, '#2a2428', sides=6)
    m.lathe([(0.15, 2.7), (0.5, 3.0), (0.55, 3.4), (0.45, 3.4), (0.3, 3.1), (0, 3.1)], (0, 0, 0), '#2a2428', 'y', 10)
    m.lathe([(0.42, 3.25), (0.32, 3.7), (0.12, 4.2), (0, 4.6)], (0, 0, 0), HOT, 'y', 7)


def vent(m):
    """Lava spout crater; the renderer adds the fountain."""
    m.lathe([(2.3, -0.2), (1.8, 0.2), (1.2, 0.42), (0.85, 0.25), (0.8, -0.3)], (0, 0, 0), [BAS, BAS2, ASH, BAS], 'y', 11)
    m.cyl((0, 0.05, 0), 0.95, 0.08, HOT, 'y', 11)


def boulder(m):
    """Glowing boulder."""
    rock(m, (0, 1.5, 0), 1.5, BAS, 9, 0.22, 2)
    n = 9
    for t in (0, 1.2):
        m.tube([(math.cos(i / n * TAU) * 1.5, 1.5 + math.sin(i / n * TAU) * 1.5 * math.cos(t), math.sin(i / n * TAU) * 1.5 * math.sin(t) + 0.02) for i in range(n)], 0.12, LAVA, sides=4, closed=True)


def rockpile(m):
    for x, y, z, r, s in ((-0.4, 0.3, 0, 0.45, 1), (0.42, 0.28, 0.1, 0.42, 2), (0, 0.3, 0.45, 0.4, 3), (0.02, 0.8, 0.12, 0.38, 4)):
        rock(m, (x, y, z), r, BAS2 if s % 2 else BAS, s, 0.25, 1)


def crystal(m):
    for x, z, h, c in ((0, 0, 1.3, '#ff7a40+'), (0.32, 0.12, 0.8, '#ffb060+'), (-0.3, 0.1, 0.7, '#ff5a50+')):
        m._emit([(x + math.cos(k * TAU / 5) * 0.2, 0, z + math.sin(k * TAU / 5) * 0.2) for k in range(5)] + [(x * 1.4 + math.cos(k * TAU / 5) * 0.2, h * 0.7, z * 1.4 + math.sin(k * TAU / 5) * 0.2) for k in range(5)] + [(x * 1.6, h, z * 1.6)],
                [(k, (k + 1) % 5, 5 + (k + 1) % 5, 5 + k) for k in range(5)] + [(5 + k, 5 + (k + 1) % 5, 10) for k in range(5)], c)
    rock(m, (0, 0.1, 0), (0.6, 0.25, 0.5), BAS, 3, 0.2, 1)


def drum_(m):
    drum(m, 0.34, 1.0, '#8a3a24', '#e0b040')


def token_(m):
    # Flame.
    token(m, [[(0, -0.42), (0.26, -0.26), (0.3, 0.02), (0.12, 0.2), (0.06, 0.46), (-0.12, 0.2), (-0.28, 0.06), (-0.28, -0.24)][::1]], '#a02c10*', '#ffc040!')


def gate_(m):
    for s in (1, -1):
        strata(m, (s * 11.2, 0, 0), [((2.0, 1.8), -0.5), ((1.5, 1.3), 3), ((1.15, 1.0), 6.4), ((1.0, 0.9), 9.4)], [BAS, BAS2, BAS], 7, 3 + s, 0.18)
        m.lathe([(0.8, 9.3), (0.6, 10.2), (0.2, 11.2), (0, 11.8)], (s * 11.2, 0, 0), HOT, 'y', 8)
        m.tube([(s * 10.1, 0.5, 0.9), (s * 10.3, 3.5, 0.8), (s * 10.4, 7, 0.6)], [0.13, 0.1, 0.05], LAVA, sides=4)
    m.prism([(-10.6, 6.3), (10.6, 6.3), (10.2, 8.4), (4, 8.9), (-3, 8.6), (-10.2, 8.8)], -0.35, 0.35, BAS, axis='z', bevel=0.08)
    m.box((0, 6.28, 0), (10.4, 0.1, 0.4), LAVA, bevel=0)
    text(m, 'INFERNO', 0, 6.75, 0.42, 1.5, HOT, depth=0.12)
    chequer(m, -10.2, 10.2, 5.5, 6.1, 0, 30)


PROPS = dict(columns=columns, spike_a=spike_a, spike_b=spike_b, volcano=volcano, lavafall=lavafall, obsidian=obsidian, charred=charred, rig=rig, ribs=ribs, temple=temple, rocks=rocks, brazier=brazier, vent=vent,
             boulder=boulder, rockpile=rockpile, crystal=crystal, drum=drum_, token=token_, gate=gate_)
