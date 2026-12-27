"""Neon Tokyo: dense night-time city blocks, sign towers, shrine gates."""
from .parts import *

NIGHT = True
WALL = ['#3a3f58', '#4a3f5c', '#2f4256', '#54485a']
LIT = ['#ffd9a0+', '#ffeccc+', '#a8d8ff+', '#ff9ec4+']


def roof_kit(m, y, hx, hz, seed=1):
    g = rng(seed)
    if m.lod:
        m.box((0, y + 0.9, 0), (hx * 0.4, 0.9, hz * 0.4), '#2c2f42', bevel=0)
        return
    for _ in range(4):
        x, z = (g.random() - 0.5) * hx * 1.4, (g.random() - 0.5) * hz * 1.4
        m.box((x, y + 0.6, z), (0.8 + g.random() * 0.8, 0.6, 0.7), '#5b6075', bevel=0)
    m.cyl((hx * 0.5, y + 1.3, -hz * 0.4), 1.0, 1.0, '#6a6f86', 'y', 10)
    m.tube([(-hx * 0.6, y, hz * 0.3), (-hx * 0.6, y + 5, hz * 0.3)], 0.07, '#8a90a8', sides=5)
    m.ball((-hx * 0.6, y + 5, hz * 0.3), 0.16, '#ff4060+', segs=6, rings=4)


def tower_a(m):
    """Slim office tower with a full-height corner sign."""
    h, hx, hz = 34, 7, 7
    m.box((0, h / 2, 0), (hx, h / 2, hz), WALL[0], bevel=0.1)
    m.box((0, h + 0.4, 0), (hx + 0.25, 0.4, hz + 0.25), '#565c7c', bevel=0)
    windows(m, (0, h / 2, 0), (hx, h / 2, hz), LIT, rng(3), base=6, lit=0.55)
    m.box((0, 3.0, hz + 0.6), (hx, 0.25, 0.7), '#ff3d8b+', bevel=0)
    face_quad(m, '+z', (0, h / 2, 0), (hx, h / 2, hz), -hx + 0.8, hx - 0.8, 0.4, 2.6, '#ffe2b0+')
    m.box((hx + 0.7, h * 0.56, hz - 0.4), (0.6, h * 0.36, 0.35), '#1b1d30')
    for z in (1, -1):
        m.box((hx + 0.7, h * 0.56, hz - 0.4 + z * 0.38), (0.5, h * 0.35, 0.03), '#20e0ff+', bevel=0)
    text(m, 'TURBO', hx + 0.7, h * 0.32, hz + 0.05, 3.2, '#ffffff+', vertical=True)
    roof_kit(m, h + 0.8, hx, hz, 1)


def tower_b(m):
    """Stepped mansion block with balconies and a rooftop billboard."""
    m.box((0, 11, 0), (9, 11, 8), WALL[1], bevel=0.1)
    m.box((-1.5, 26, -1), (7, 4.2, 6.5), WALL[1], bevel=0.1)
    windows(m, (0, 11, 0), (9, 11, 8), LIT, rng(5), base=4.5, floor=3.1, bay=3.2, lit=0.7)
    windows(m, (-1.5, 26, -1), (7, 4.2, 6.5), LIT, rng(6), base=0.8, floor=3.2, bay=3)
    for i in range(1 if m.lod else 6):
        y = 7.2 + i * 2.62
        m.box((0, y, 8.6), (8.4, 0.12, 0.6), '#6b5f7c', bevel=0)
        m.box((0, y + 0.55, 9.15), (8.4, 0.5, 0.05), '#8e80a4', bevel=0)
    m.box((0, 3.1, 8.5), (9, 0.2, 0.7), '#30f0c0+', bevel=0)
    face_quad(m, '+z', (0, 11, 0), (9, 11, 8), -8, 8, 0.4, 2.7, '#ffd9a0+')
    for x in (-5, 5):
        m.tube([(x - 1.5, 30.2, 0), (x - 1.5, 36, 3)], 0.12, '#3b3f55', sides=4)
    m.box((-1.5, 34, 4), (7.2, 3.3, 0.25), '#14162a')
    m.box((-1.5, 34, 4.3), (6.8, 2.9, 0.05), '#ff3d8b+', bevel=0)
    text(m, 'DRIFT', -1.5, 32.6, 4.42, 2.8, '#ffffff+')
    roof_kit(m, 22, 8, 7, 2)


def tower_c(m):
    """Rounded glass tower with light rings."""
    h = 46
    m.cyl((0, h / 2, 0), 7.5, h / 2, '#26385a*', 'y', 20)
    g = rng(8)
    n = 5 if m.lod else 13
    for i in range(n):
        y = 4 + (h - 7) * i / n
        m.lathe([(7.55, y), (7.6, y + 0.1), (7.6, y + (h - 7) / n * 0.5), (7.55, y + (h - 7) / n * 0.52)], (0, 0, 0), g.choice(['#ffe0a8+', '#9fd4ff+', '#1a2440*', '#ffd0a0+', '#1a2440*']), 'y', 20)
    for y in (3, h * 0.5, h - 0.5):
        m.lathe([(7.6, y - 0.25), (8.0, y - 0.2), (8.0, y + 0.2), (7.6, y + 0.25)], (0, 0, 0), '#a050ff+', 'y', 20)
    m.cyl((0, h + 1.6, 0), 4, 1.6, '#334468', 'y', 16, r2=3)
    m.tube([(0, h + 3, 0), (0, h + 13, 0)], [0.3, 0.06], '#9aa2c0', sides=6)
    m.ball((0, h + 13, 0), 0.3, '#ff4060+', segs=6, rings=4)


def arcade(m):
    """Corner game centre: a wrap-around screen and a glowing entrance."""
    m.box((0, 8, 0), (10, 8, 8), '#2b2740', bevel=0.15)
    m.box((0, 10.5, 8.2), (8.6, 4.2, 0.3), '#0d0f1e')
    cols = ['#ff2e88+', '#ffb020+', '#20e0ff+', '#9050ff+']
    nx, ny = (4, 2) if m.lod else (12, 6)
    g = rng(4)
    for i in range(nx):
        for j in range(ny):
            w, hh = 16.6 / nx / 2, 7.8 / ny / 2
            d = abs(i - (nx - 1) / 2) + abs(j - (ny - 1) / 2) * 1.4
            face_quad(m, '+z', (0, 10.5, 8.2), (8.6, 4.2, 0.3), -8.3 + i * 2 * w + 0.08, -8.3 + (i + 1) * 2 * w - 0.08, 0.3 + j * 2 * hh + 0.08, 0.3 + (j + 1) * 2 * hh - 0.08, cols[int(d * 0.8 + g.random() * 0.6) % 4], out=0.06)
    text(m, 'ARCADE', 0, 17, 7.6, 3, '#ffe14a+', depth=0.3)
    m.box((0, 16.6, 7.6), (8, 0.15, 0.2), '#ff2e88+', bevel=0)
    m.box((0, 4.9, 8.6), (9.6, 0.2, 0.9), '#ffe14a+', bevel=0)
    for x in (-6, 0, 6):
        m.box((x, 2.3, 8.1), (2.4, 2.1, 0.12), '#ffcf8a+', bevel=0)
        if not m.lod:
            for q in (-0.8, 0.8):
                m.box((x + q, 1.1, 8.35), (0.45, 1.0, 0.25), '#30264a', bevel=0)
                m.box((x + q, 1.6, 8.62), (0.32, 0.28, 0.02), '#40f0ff+', bevel=0)
    windows(m, (0, 8, 0), (10, 8, 8), LIT, rng(9), faces=('+x', '-x'), base=5, bay=3)


def shopfront(m):
    """Two-storey noodle shop with lanterns and a tiled roof."""
    m.box((0, 2.6, 0), (4.6, 2.6, 3.6), '#4a3a36')
    m.box((0, 5.4, -0.6), (4.2, 1.6, 2.8), '#6a5646')
    gable(m, (0, 7.0, -0.6), 4.2, 2.8, 1.5, '#2d3550', '#6a5646', 0.6)
    m.quad([(-5, 4.6, 5.0), (5, 4.6, 5.0), (4.8, 5.3, 3.4), (-4.8, 5.3, 3.4)], '#323c5c', thick=0.14)
    face_quad(m, '+z', (0, 2.6, 0), (4.6, 2.6, 3.6), -4, 4, 0.7, 3.6, '#ffd08a+')
    if not m.lod:
        for i in range(9):
            m.box((-4 + i, 2.4, 3.7), (0.05, 1.5, 0.05), '#38261e', bevel=0)
        for i in range(5):
            m.box((-3.4 + i * 1.7, 3.75, 3.9), (0.75, 0.42, 0.03), '#d03a4a' if i % 2 else '#f4ead8', bevel=0)
        for i in range(4):
            x = -3.9 + i * 2.6
            m.ball((x, 4.05, 4.7), (0.36, 0.46, 0.36), '#ff5a3c+', segs=10, rings=6)
            m.cyl((x, 4.52, 4.7), 0.18, 0.05, '#1c1c28', 'y', 8)
        for x in (-2.4, 0.2, 2.6):
            m.cyl((x, 0.45, 4.6), 0.3, 0.45, '#7a4a30', 'y', 8)
    face_quad(m, '+z', (0, 5.4, -0.6), (4.2, 1.6, 2.8), -3.4, 3.4, 0.7, 2.5, '#ffe8c4+')
    text(m, 'RAMEN', 0, 7.2, 2.6, 1.3, '#ff3d5a+')


def sign_tower(m):
    """A stack of box signs on a steel mast."""
    m.box((0, 5, 0), (0.22, 5, 0.22), '#50566e', bevel=0)
    words = [('GO!', '#ff2e88+'), ('NEO', '#20e0ff+'), ('RACE', '#ffb020+'), ('24', '#50ff9a+')]
    y = 3.2
    for i, (w, c) in enumerate(words):
        s = 1 if i % 2 else -1
        m.box((s * 0.5, y + 0.8, 0.05), (1.7, 0.72, 0.24), '#14162a')
        for z in ((0.31,) if m.lod else (0.31, -0.21)):
            m.box((s * 0.5, y + 0.8, z), (1.6, 0.62, 0.02), c, bevel=0)
        if w != '24':
            text(m, w, s * 0.5, y + 0.38, 0.36, 0.9, '#ffffff+', depth=0.05)
        y += 1.66
    m.ball((0, 10.2, 0), 0.25, '#ff4060+', segs=8, rings=5)


def torii(m):
    """Giant vermilion shrine gate (landmark)."""
    R, K = '#d8402c', '#20222e'
    for s in (1, -1):
        m.tube([(s * 9.4, 0, 0), (s * 8.4, 17, 0)], [1.05, 0.85], R, sides=14)
        m.cyl((s * 9.35, 0.8, 0), 1.35, 0.8, K, 'y', 14)
    m.box((0, 13.4, 0), (10.2, 0.6, 0.55), R)
    m.box((0, 15.3, 0), (0.9, 1.4, 0.4), K)
    m.box((0, 15.3, 0.45), (0.65, 1.1, 0.05), '#ffd070+', bevel=0)
    n = 4 if m.lod else 12
    pts = [(-12.8 + 25.6 * i / n, 17.2 + 1.5 * (abs(-1 + 2 * i / n)) ** 2.4) for i in range(n + 1)]
    m.prism(pts + [(x, y + 1.0) for x, y in pts[::-1]], -0.85, 0.85, R, axis='z')
    m.prism([(x, y + 1.0) for x, y in pts] + [(x * 1.02, y + 1.5) for x, y in pts[::-1]], -1.15, 1.15, K, axis='z')


def pagoda(m):
    """Five-storey pagoda (landmark)."""
    y = 1.2
    m.box((0, 0.6, 0), (7, 0.6, 7), '#5c6072')
    for i in range(5):
        w = 5.0 - i * 0.62
        m.box((0, y + 1.6, 0), (w * 0.72, 1.6, w * 0.72), '#b5392c')
        for f in ('+z', '+x', '-x', '-z'):
            face_quad(m, f, (0, y + 1.6, 0), (w * 0.72, 1.6, w * 0.72), -w * 0.5, w * 0.5, 0.5, 2.6, '#ffd48c+')
        y += 3.0
        e = w * 1.36
        lo = [(-e, y + 0.35, -e), (0, y - 0.1, -e * 0.97), (e, y + 0.35, -e), (e * 0.97, y - 0.1, 0), (e, y + 0.35, e), (0, y - 0.1, e * 0.97), (-e, y + 0.35, e), (-e * 0.97, y - 0.1, 0)]
        q = w * 0.62
        hi = [(-q, y + 1.6, -q), (0, y + 1.6, -q), (q, y + 1.6, -q), (q, y + 1.6, 0), (q, y + 1.6, q), (0, y + 1.6, q), (-q, y + 1.6, q), (-q, y + 1.6, 0)]
        m._emit(lo + hi, [(k, (k + 1) % 8, 8 + (k + 1) % 8, 8 + k) for k in range(8)] + [tuple(range(8)), tuple(range(15, 7, -1))], '#2c3a58')
        y += 1.2
    m.tube([(0, y, 0), (0, y + 7, 0)], [0.22, 0.06], '#e0b050!', sides=8)
    if not m.lod:
        for k in range(7):
            m.lathe([(0.2, -0.05), (0.75 - k * 0.07, 0), (0.2, 0.05)], (0, y + 1 + k * 0.7, 0), '#e0b050!', 'y', 12)


def spire(m):
    """Lattice broadcast tower lit from below (landmark)."""
    lattice(m, (0, 0, 0), 9, 3, 24, '#ff5a3c+', 6, 0.42)
    m.box((0, 24.6, 0), (4.4, 1.2, 4.4), '#e8ecf6')
    m.box((0, 24.8, 0), (4.5, 0.5, 4.5), '#ffd9a0+', bevel=0)
    lattice(m, (0, 25.8, 0), 2.6, 0.9, 22, '#fff2e0+', 6, 0.26)
    m.cyl((0, 48.6, 0), 1.7, 0.9, '#e8ecf6', 'y', 12)
    m.tube([(0, 49, 0), (0, 62, 0)], [0.45, 0.1], '#ff5a3c+', sides=6)


def sakura(m):
    blob_tree(m, 6.4, 2.6, '#ff9cc8', '#4a3040', 11, 6, 0.08)


def lantern_pole(m):
    lamp_post(m, 6.6, 1.7, '#3a3f56', '#ffd9a0+', 0.5)
    m.ball((0, 4.4, 0.75), (0.38, 0.52, 0.38), '#ff5a3c+', segs=10, rings=6)
    m.tube([(0, 5.0, 0), (0, 5.05, 0.75)], 0.04, '#3a3f56', sides=4)


def wires_pole(m):
    """Utility pole crowded with transformers and cables."""
    m.cyl((0, 5, 0), 0.2, 5, '#6d7086', 'y', 8, r2=0.15)
    for y in (8.4, 9.3):
        m.box((0, y, 0), (1.5, 0.07, 0.07), '#454a60', bevel=0)
        for x in (-1.3, -0.6, 0.6, 1.3):
            m.cyl((x, y + 0.18, 0), 0.06, 0.12, '#c8cede', 'y', 6)
    m.cyl((0.45, 7.2, 0.1), 0.38, 0.6, '#9aa0b4', 'y', 10)
    m.cyl((-0.5, 6.5, 0), 0.3, 0.45, '#8a90a6', 'y', 10)
    if not m.lod:
        for x in (-1.3, 0.6, 1.3):
            m.tube([(x, 8.6, 0), (x * 0.9, 7.7, 4), (x * 0.8, 7.5, 8)], 0.025, '#181a26', sides=3)


def vending(m):
    for i, c in enumerate(('#e8425a', '#3a78e8', '#f4f6fc')):
        x = (i - 1) * 1.15
        m.box((x, 0.95, 0), (0.54, 0.95, 0.4), c, bevel=0.03)
        m.box((x, 1.25, 0.41), (0.42, 0.5, 0.02), '#e8fbff+', bevel=0)
        if not m.lod:
            for r in range(3):
                for k in range(4):
                    m.cyl((x - 0.3 + k * 0.2, 0.95 + r * 0.3, 0.45), 0.055, 0.09, ['#ff5a5a', '#50c878', '#ffb020', '#4080ff'][(r + k) % 4], 'y', 6)
            m.box((x, 0.38, 0.41), (0.34, 0.12, 0.02), '#101220', bevel=0)


def tram(m):
    """Neon street tram crossing the road (faces +z)."""
    m.box((0, 1.9, 0), (1.25, 1.3, 4.6), '#28b8a0*', bevel=0.12)
    m.box((0, 2.35, 0), (1.29, 0.5, 4.2), '#ffeac0+', bevel=0)
    m.box((0, 2.35, 0), (1.05, 0.5, 4.64), '#ffeac0+', bevel=0)
    m.box((0, 1.15, 0), (1.3, 0.12, 4.64), '#ff2e88+', bevel=0)
    m.box((0, 3.35, 0), (1.05, 0.18, 4.2), '#e8ecf6', bevel=0.05)
    m.box((0, 0.42, 0), (1.05, 0.28, 3.9), '#20222e', bevel=0)
    for z in (-2.6, 2.6):
        m.cyl((0, 0.36, z), 0.36, 1.1, '#14151c', 'x', 12)
    for s in (1, -1):
        for x in (-0.75, 0.75):
            m.box((x, 1.35, s * 4.62), (0.2, 0.12, 0.04), '#ffffff+' if s > 0 else '#ff3040+', bevel=0)
    m.tube([(0, 3.5, 0), (0, 4.6, -1), (0, 5.2, 0)], 0.05, '#50566e', sides=4)


def barrier(m):
    """Lit construction barrier."""
    m.box((0, 0.42, 0), (0.85, 0.36, 0.12), '#f4f6fc', bevel=0.03)
    for x in (-0.55, 0, 0.55):
        m.quad([(x - 0.2, 0.1, 0.13), (x + 0.02, 0.1, 0.13), (x + 0.24, 0.74, 0.13), (x + 0.02, 0.74, 0.13)], '#ff3d5a+')
    m.box((0, 0.05, 0), (0.8, 0.05, 0.3), '#2a2c3c', bevel=0)
    m.ball((0, 0.92, 0), 0.13, '#ffb020+', segs=8, rings=5)


def bin_(m):
    m.lathe([(0, 0), (0.3, 0), (0.36, 0.8), (0.4, 0.82), (0.4, 0.92), (0.2, 1.08), (0, 1.1)], (0, 0, 0), ['#3f7f8c', '#3f7f8c', '#66b0bc', '#66b0bc', '#66b0bc', '#66b0bc'], 'y', 12)
    m.box((0, 0.5, 0.35), (0.14, 0.14, 0.03), '#e8fbff', bevel=0)


def fishbox(m):
    crate(m, 0.42, '#58b0d8', '#e8f4fc')
    crate(m, 0.32, '#e8f4fc', '#58b0d8', (0.08, 0.84, 0))


def token_(m):
    # A lucky-coin with a square hole.
    token(m, [[(-0.17, 0.17), (-0.17, -0.17), (0.17, -0.17), (0.17, 0.17)], [(-0.05, 0.28), (0.05, 0.28), (0.05, 0.46), (-0.05, 0.46)], [(-0.05, -0.46), (0.05, -0.46), (0.05, -0.28), (-0.05, -0.28)],
              [(0.28, -0.05), (0.46, -0.05), (0.46, 0.05), (0.28, 0.05)], [(-0.46, -0.05), (-0.28, -0.05), (-0.28, 0.05), (-0.46, 0.05)]], '#ff4fa0+')


def gate_(m):
    """Start gate: neon frame with twin sign towers."""
    for s in (1, -1):
        m.box((s * 10.8, 4.4, 0), (0.55, 4.4, 0.55), '#1b1d30')
        for z in (1, -1):
            m.box((s * 10.8, 4.4, z * 0.57), (0.12, 4.2, 0.03), '#ff2e88+', bevel=0)
        m.box((s * 10.8, 9.4, 0), (0.8, 0.6, 0.8), '#20e0ff+')
    m.box((0, 7.6, 0), (10.4, 1.15, 0.35), '#14162a')
    for y in (6.35, 8.85):
        m.box((0, y, 0), (10.4, 0.1, 0.42), '#20e0ff+', bevel=0)
    text(m, 'NEON TOKYO', 0, 6.95, 0.42, 1.35, '#ff4fa0+', depth=0.1)
    chequer(m, -10.2, 10.2, 5.6, 6.2, 0, 30)


PROPS = dict(tower_a=tower_a, tower_b=tower_b, tower_c=tower_c, arcade=arcade, shopfront=shopfront, sign_tower=sign_tower, torii=torii, pagoda=pagoda, spire=spire, sakura=sakura,
             lantern_pole=lantern_pole, wires_pole=wires_pole, vending=vending, tram=tram, barrier=barrier, bin=bin_, fishbox=fishbox, token=token_, gate=gate_)
