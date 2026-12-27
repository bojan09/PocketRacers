"""Garage accessories every vehicle can wear. Car space: front is -z, up is y,
metres. Each part's origin is where it bolts on:

  top_*   roof topper, base centre           wing_*  rear wing, |x| = 1 is the body side
  hood_*  bonnet, on the surface             face_*  nose, centre of the front face
  ant_*   aerial, at its foot                pipe_*  exhaust tip, opening toward +z
  side_*  sill part for the +x side, z -0.5..0.5 between the wheels
"""
from .parts import *

GOLD, WHITE, BLACK, RED = '#f2b430!', '#f6f7fb', '#16181d', '#e0303c'
YEL, GRN, BLU, PNK, ORG, PUR, BRN = '#ffd23a', '#3fae52', '#2f7fe0', '#ff74b4', '#ff8a2a', '#8a5af0', '#7a4a2a'


# ------------------------------------------------------------------- toppers

def top_crown(m):
    m.lathe([(0.36, 0), (0.42, 0.04), (0.42, 0.12), (0.39, 0.15), (0.41, 0.34), (0.38, 0.34), (0.36, 0.1), (0, 0.1)], (0, 0, 0), GOLD, 'y', 18)
    for i in range(6):
        a = i / 6 * TAU
        c, s = math.cos(a), math.sin(a)
        m.cyl((c * 0.4, 0.44, s * 0.4), 0.1, 0.12, GOLD, 'y', 6, r2=0.0)
        m.ball((c * 0.4, 0.58, s * 0.4), 0.05, GOLD, segs=7, rings=4)
        m.ball((c * 0.42, 0.08, s * 0.42), 0.05, ['#e0303c*', '#2f7fe0*', '#3fae52*'][i % 3], segs=7, rings=4)
    m.ball((0, 0.16, 0), (0.34, 0.2, 0.34), '#a01c3c', segs=10, rings=6)


def top_duck(m):
    m.ball((0, 0.27, 0.06), (0.36, 0.27, 0.46), YEL, segs=14, rings=8)
    m.ball((0, 0.42, 0.46), (0.14, 0.14, 0.14), YEL, segs=8, rings=5)
    m.ball((0.3, 0.32, 0.12), (0.1, 0.15, 0.27), '#f7be1c', m=True, segs=8, rings=5)
    m.ball((0, 0.72, -0.22), 0.25, YEL, segs=13, rings=8)
    m.ball((0, 0.66, -0.47), (0.14, 0.05, 0.13), ORG, segs=9, rings=5)
    m.ball((0.12, 0.79, -0.4), (0.05, 0.06, 0.035), BLACK + '*', m=True, segs=7, rings=5)


def top_horn(m):
    for i, c in enumerate(('#ffb8dc', WHITE, '#c4a8ff', '#ffe070')):
        m.cyl((0, 0.11 + i * 0.22, -0.26 - i * 0.05), 0.18 - i * 0.043, 0.11, c, 'y', 12, r2=0.137 - i * 0.043, rot=(-12, 0, 0))
    for i, c in enumerate(('#ff74b4', '#c080ff', '#74c0ff', '#80e6a8', '#ffd866')):
        m.ball((0.05 * (-1) ** i, 0.1, 0.04 + i * 0.22), (0.15, 0.15 - i * 0.01, 0.16), c, segs=9, rings=6)


def top_fin(m):
    m.prism([(-0.58, 0), (0.54, 0), (0.33, 0.43), (0.31, 0.79), (0.43, 1.0), (0.07, 0.72), (-0.29, 0.36)], -0.07, 0.07, '#6f8296', bevel=0.03)
    m.box((0, 0.02, 0), (0.12, 0.02, 0.54), WHITE)


def top_propeller(m):
    """Beanie with a propeller."""
    cols = [RED, YEL, BLU, GRN, RED, YEL, BLU, GRN]
    n = 8
    for i in range(n):
        a0, a1 = i / n * TAU, (i + 1) / n * TAU
        pr = [(0.42, 0), (0.4, 0.16), (0.28, 0.32), (0.02, 0.4)]
        v = [(math.cos(a) * r, y, math.sin(a) * r) for r, y in pr for a in (a0, a1)]
        m._emit(v, [(2 * k + 1, 2 * k, 2 * k + 2, 2 * k + 3) for k in range(3)], cols[i])
    m.cyl((0, 0.48, 0), 0.03, 0.09, BLACK, 'y', 6)
    for s in (1, -1):
        m.box((s * 0.24, 0.57, 0), (0.22, 0.012, 0.07), YEL if s > 0 else RED, rot=(s * 14, 0, 0), bevel=0.01)
    m.ball((0, 0.58, 0), 0.05, WHITE, segs=7, rings=5)
    m.box((0, 0.03, -0.48), (0.26, 0.02, 0.16), BLU, bevel=0.015)


def top_party(m):
    for i in range(5):
        r0, r1 = 0.32 * (1 - i / 5), 0.32 * (1 - (i + 1) / 5)
        m.cyl((0, 0.07 + i * 0.15, 0), r0, 0.075, [PNK, WHITE, '#48c8e8', WHITE, YEL][i], 'y', 14, r2=max(r1, 0.004))
    m.ball((0, 0.78, 0), 0.09, YEL, segs=8, rings=6)


def top_cowboy(m):
    H = '#a8703c'
    n = 16
    top = [(math.cos(i / n * TAU) * 0.62, 0.05 + 0.2 * abs(math.cos(i / n * TAU)) ** 3, math.sin(i / n * TAU) * 0.5) for i in range(n)]
    inn = [(math.cos(i / n * TAU) * 0.28, 0.06, math.sin(i / n * TAU) * 0.3) for i in range(n)]
    m._emit(top + inn, [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)], H)
    m._emit([(x, y - 0.03, z) for x, y, z in top + inn], [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], '#8a5a2e')
    m.lathe([(0.3, 0.04), (0.31, 0.12)], (0, 0, 0), '#5a2f1a', 'y', 16)
    m.lathe([(0.3, 0.12), (0.27, 0.34), (0.2, 0.42), (0.08, 0.36), (0, 0.34)], (0, 0, 0), H, 'y', 14)


def top_tophat(m):
    m.lathe([(0, 0), (0.55, 0.02), (0.56, 0.06), (0.34, 0.06), (0.33, 0.62), (0.37, 0.7), (0, 0.71)], (0, 0, 0), BLACK + '*', 'y', 20)
    m.lathe([(0.342, 0.07), (0.345, 0.2)], (0, 0, 0), RED, 'y', 20)


def top_pirate(m):
    pts = [(-0.7, 0.1), (-0.45, 0.02), (0.45, 0.02), (0.7, 0.1), (0.42, 0.42), (0.16, 0.6), (-0.16, 0.6), (-0.42, 0.42)]
    m.prism(pts, -0.16, -0.08, BLACK, axis='z', bevel=0.02)
    m.prism(pts, 0.1, 0.18, BLACK, axis='z', bevel=0.02)
    m.ball((0, 0.2, 0.01), (0.36, 0.28, 0.24), BLACK, segs=12, rings=7)
    m.ball((0, 0.33, -0.17), (0.11, 0.1, 0.04), WHITE, segs=10, rings=6)
    m.box((0, 0.23, -0.18), (0.06, 0.04, 0.025), WHITE)
    m.ball((0.04, 0.34, -0.205), (0.026, 0.03, 0.02), BLACK, m=True, segs=6, rings=4)
    for r in (35, -35):
        m.box((0, 0.17, -0.17), (0.17, 0.02, 0.015), WHITE, rot=(0, 0, r), bevel=0.008)


def top_chef(m):
    m.cyl((0, 0.16, 0), 0.3, 0.16, WHITE, 'y', 16, r2=0.32)
    for i in range(6):
        a = i / 6 * TAU
        m.ball((math.cos(a) * 0.26, 0.42, math.sin(a) * 0.26), 0.2, WHITE, segs=9, rings=6)
    m.ball((0, 0.5, 0), 0.24, WHITE, segs=9, rings=6)


def top_catears(m):
    for s in (1, -1):
        m.prism([(s * 0.22, 0), (s * 0.68, 0), (s * 0.56, 0.5)][::s], -0.06, 0.06, 'body', axis='z', bevel=0.025)
        m.prism([(s * 0.32, 0.05), (s * 0.6, 0.05), (s * 0.53, 0.36)][::s], -0.075, -0.062, PNK, axis='z')


def top_bunny(m):
    for s in (1, -1):
        m.ball((s * 0.24, 0.5, 0.02), (0.13, 0.52, 0.08), WHITE, segs=10, rings=8, rot=(0, 0, -s * 9))
        m.ball((s * 0.24, 0.5, -0.045), (0.075, 0.4, 0.045), PNK, segs=8, rings=7, rot=(0, 0, -s * 9))


def top_antlers(m):
    for s in (1, -1):
        m.tube([(s * 0.14, 0, 0), (s * 0.36, 0.3, 0.04), (s * 0.58, 0.52, 0), (s * 0.62, 0.86, -0.04)], [0.06, 0.05, 0.045, 0.02], BRN, sides=6)
        m.tube([(s * 0.36, 0.3, 0.04), (s * 0.3, 0.6, -0.04)], [0.045, 0.018], BRN, sides=5)
        m.tube([(s * 0.56, 0.5, 0), (s * 0.84, 0.66, 0)], [0.045, 0.018], BRN, sides=5)
        m.ball((s * 0.28, 0.08, -0.1), 0.09, '#f0c040!', segs=8, rings=5)


def top_viking(m):
    m.ball((0, 0, 0), (0.4, 0.38, 0.42), '#a8b0bc!', segs=14, rings=9)
    m.lathe([(0.41, 0.0), (0.44, 0.05), (0.4, 0.1)], (0, 0, 0), GOLD, 'y', 14)
    m.box((0, 0.2, -0.02), (0.04, 0.21, 0.42), GOLD, bevel=0.02)
    for s in (1, -1):
        m.tube([(s * 0.36, 0.14, 0), (s * 0.62, 0.2, 0), (s * 0.76, 0.42, 0), (s * 0.72, 0.68, 0)], [0.11, 0.09, 0.06, 0.012], '#f2e6c8', sides=8)


def top_halo(m):
    n = 12 if m.lod else 20
    m.tube([(math.cos(i / n * TAU) * 0.42, 0.6, math.sin(i / n * TAU) * 0.42) for i in range(n)], 0.05, '#ffe890+', sides=7, closed=True)
    m.tube([(0, 0, 0.36), (0, 0.6, 0.42)], 0.012, WHITE, sides=4)


def top_pizza(m):
    m.prism([(-0.5, 0.52), (0.5, 0.52), (0, -0.62)], 0.1, 0.16, '#ffcc48', axis='y', bevel=0.02)
    m.prism([(-0.48, 0.5), (0.48, 0.5), (0, -0.58)], 0.04, 0.1, '#e0a050', axis='y')
    m.tube([(-0.52, 0.12, 0.54), (0.52, 0.12, 0.54)], 0.09, '#c8803a', sides=8)
    for x, z in ((-0.2, 0.3), (0.18, 0.24), (0.0, -0.08), (0.02, 0.4)):
        m.cyl((x, 0.17, z), 0.1, 0.02, '#c8342c', 'y', 10)
    m.cyl((0, 0.02, 0.2), 0.2, 0.03, BLACK, 'y', 10)


def top_donut(m):
    n = 12 if m.lod else 18
    r = [(math.cos(i / n * TAU) * 0.36, 0.2, math.sin(i / n * TAU) * 0.36) for i in range(n)]
    m.tube(r, 0.2, '#d89a50', sides=9, closed=True)
    m.tube([(x, y + 0.05, z) for x, y, z in r], 0.185, PNK, sides=9, closed=True)
    g = rng(3)
    for i in range(0 if m.lod else 16):
        a = i * 2.4
        q = 0.27 + g.random() * 0.18
        m.box((math.cos(a) * q, 0.42 - abs(q - 0.36) * 0.35, math.sin(a) * q), (0.045, 0.012, 0.014), [YEL, WHITE, BLU, GRN][i % 4], rot=(0, g.random() * 180, 0), bevel=0)


def top_burger(m):
    m.lathe([(0, 0), (0.4, 0.01), (0.46, 0.08), (0.44, 0.15), (0, 0.15)], (0, 0, 0), '#d8924a', 'y', 16)
    m.cyl((0, 0.2, 0), 0.47, 0.05, '#5a2f1c', 'y', 14)
    m.box((0, 0.265, 0), (0.42, 0.012, 0.42), '#ffc83a', rot=(0, 30, 0), bevel=0)
    m.lathe([(0.3, 0.28), (0.52, 0.27), (0.5, 0.31), (0.3, 0.32)], (0, 0, 0), '#6cc04a', 'y', 16)
    m.cyl((0, 0.34, 0), 0.44, 0.03, RED, 'y', 14)
    m.lathe([(0.45, 0.37), (0.46, 0.44), (0.36, 0.6), (0.16, 0.68), (0, 0.69)], (0, 0, 0), '#e0a058', 'y', 16)
    for i in range(0 if m.lod else 10):
        a = i * 2.4
        q = 0.05 + 0.03 * i
        m.ball((math.cos(a) * q, 0.69 - q * q * 0.75, math.sin(a) * q), (0.025, 0.012, 0.016), '#fff2d0', segs=5, rings=3)


def top_icecream(m):
    m.cyl((0, 0.05, 0), 0.24, 0.05, '#c88a4a', 'y', 12)
    m.cyl((0, 0.35, 0), 0.12, 0.28, '#e0a860', 'y', 12, r2=0.27)
    for x, y, z, c in ((-0.14, 0.76, 0.02, PNK), (0.14, 0.76, 0.02, '#fff2d8'), (0, 1.0, 0, '#7a4a32')):
        m.ball((x, y, z), 0.21, c, segs=11, rings=7)
    m.ball((0, 1.24, 0), 0.07, RED + '*', segs=8, rings=5)


def top_cupcake(m):
    m.cyl((0, 0.18, 0), 0.26, 0.18, '#48c8e8', 'y', 12, r2=0.36)
    m.lathe([(0.4, 0.34), (0.42, 0.44), (0.3, 0.5), (0.32, 0.58), (0.2, 0.64), (0.2, 0.72), (0.05, 0.84), (0, 0.84)], (0, 0, 0), PNK, 'y', 14)
    m.ball((0, 0.88, 0), 0.08, RED + '*', segs=8, rings=5)


def top_banana(m):
    m.tube([(0, 0.5, -0.62), (0, 0.24, -0.46), (0, 0.12, -0.1), (0, 0.16, 0.26), (0, 0.4, 0.56)], [0.03, 0.12, 0.16, 0.14, 0.05], '#ffdc3c', sides=7)
    m.cyl((0, 0.54, -0.66), 0.04, 0.05, BRN, 'y', 6)


def top_pineapple(m):
    m.ball((0, 0.36, 0), (0.27, 0.37, 0.27), '#f0a828', segs=10, rings=8)
    for k in range(2 if m.lod else 3):
        for i in range(6):
            a = (i + k * 0.5) / 6 * TAU
            r = 0.26 - k * 0.07
            m.tube([(0, 0.68, 0), (math.cos(a) * r * 0.6, 0.86 + k * 0.05, math.sin(a) * r * 0.6), (math.cos(a) * r, 0.96 + k * 0.12, math.sin(a) * r)], [0.05, 0.045, 0.004], GRN, sides=4)
    m.sharp = 20


def top_cactus(m):
    m.cyl((0, 0.13, 0), 0.2, 0.13, '#c8603a', 'y', 12, r2=0.26)
    m.tube([(0, 0.2, 0), (0, 0.75, 0), (0, 0.92, 0)], [0.17, 0.17, 0.06], GRN, sides=9)
    for s, y in ((1, 0.46), (-1, 0.6)):
        m.tube([(s * 0.14, y, 0), (s * 0.33, y, 0), (s * 0.35, y + 0.22, 0)], [0.08, 0.08, 0.05], GRN, sides=7)
    m.ball((0, 0.95, 0), 0.08, PNK, segs=7, rings=5)


def top_melon(m):
    m.prism([(math.cos(a) * 0.62, 0.62 + math.sin(a) * 0.6) for a in [math.pi + i / 12 * math.pi for i in range(13)]], -0.13, 0.13, '#3a9a4a', axis='z')
    m.prism([(math.cos(a) * 0.55, 0.625 + math.sin(a) * 0.53) for a in [math.pi + i / 12 * math.pi for i in range(13)]], -0.135, 0.135, WHITE, axis='z')
    m.prism([(math.cos(a) * 0.5, 0.63 + math.sin(a) * 0.48) for a in [math.pi + i / 12 * math.pi for i in range(13)]], -0.14, 0.14, '#ff4a5a', axis='z')
    for x, y in ((-0.25, 0.48), (0, 0.36), (0.25, 0.48), (-0.12, 0.52), (0.13, 0.52)):
        for s in (1, -1):
            m.ball((x, y, s * 0.142), (0.022, 0.04, 0.01), BLACK, segs=5, rings=4)


def top_frog(m):
    G = '#5cc84a'
    m.ball((0, 0.24, 0.05), (0.38, 0.26, 0.4), G, segs=13, rings=8)
    for s in (1, -1):
        m.ball((s * 0.18, 0.52, -0.16), 0.13, G, segs=9, rings=6)
        m.ball((s * 0.18, 0.54, -0.25), 0.085, WHITE, segs=8, rings=5)
        m.ball((s * 0.18, 0.54, -0.325), 0.04, BLACK, segs=6, rings=4)
        m.ball((s * 0.36, 0.1, 0.2), (0.14, 0.1, 0.24), G, segs=8, rings=5)
        m.ball((s * 0.26, 0.03, -0.32), (0.11, 0.03, 0.09), G, segs=7, rings=4)
    m.tube([(-0.22, 0.26, -0.29), (-0.1, 0.2, -0.35), (0.1, 0.2, -0.35), (0.22, 0.26, -0.29)], 0.014, '#2a6a2a', sides=4)
    m.box((0, 0.2, -0.4), (0.06, 0.012, 0.08), PNK, bevel=0.01)


def top_penguin(m):
    m.ball((0, 0.36, 0), (0.28, 0.37, 0.26), '#20283a', segs=12, rings=9)
    m.ball((0, 0.33, -0.07), (0.22, 0.31, 0.22), WHITE, segs=11, rings=8)
    m.ball((0, 0.78, 0), 0.2, '#20283a', segs=12, rings=8)
    m.cyl((0, 0.75, -0.24), 0.055, 0.07, ORG, 'z', 7, r2=0.055)
    m.ball((0.08, 0.83, -0.16), 0.04, WHITE, m=True, segs=7, rings=5)
    m.ball((0.08, 0.83, -0.19), 0.02, BLACK, m=True, segs=6, rings=4)
    m.ball((0.28, 0.42, 0), (0.05, 0.22, 0.11), '#20283a', m=True, segs=7, rings=6, rot=(0, 0, 16))
    m.ball((0.12, 0.03, -0.12), (0.1, 0.03, 0.14), ORG, m=True, segs=7, rings=4)
    m.tube([(math.cos(i / 9 * TAU) * 0.19, 0.6, math.sin(i / 9 * TAU) * 0.19) for i in range(9)], 0.045, RED, sides=6, closed=True)


def top_dino(m):
    """Row of back plates."""
    for i, h in enumerate((0.26, 0.42, 0.56, 0.44, 0.28)):
        z = -0.6 + i * 0.3
        m.prism([(z - 0.17, 0), (z + 0.17, 0), (z + 0.1, h * 0.55), (z + 0.03, h), (z - 0.12, h * 0.5)], -0.04, 0.04, ['#ff8a2a', '#ffc23a'][i % 2], bevel=0.015)


def top_ufo(m):
    m.lathe([(0, 0.16), (0.3, 0.16), (0.66, 0.3), (0.68, 0.34), (0.3, 0.46), (0.28, 0.46)], (0, 0, 0), '#a8b0c0!', 'y', 20)
    m.ball((0, 0.44, 0), (0.29, 0.26, 0.29), '#7ae8b0*', segs=12, rings=8, half=False)
    for i in range(8):
        a = i / 8 * TAU
        m.ball((math.cos(a) * 0.55, 0.27, math.sin(a) * 0.55), 0.05, ['#ffe04a+', '#ff5ab4+', '#5ae0ff+'][i % 3], segs=6, rings=4)
    m.cyl((0, 0.08, 0), 0.1, 0.09, BLACK, 'y', 8)


def top_rocket(m):
    m.lathe([(0.1, -0.66), (0.17, -0.6), (0.19, -0.1), (0.15, 0.3), (0.05, 0.62), (0, 0.66)], (0, 0.3, 0), [WHITE, WHITE, WHITE, RED, RED], 'z', 14, rot=(0, 180, 0))
    for k in (90, 210, 330):
        a = math.radians(k)
        c, s = math.cos(a), math.sin(a)
        v = [(c * r - s * t, 0.3 + s * r + c * t, z) for t in (-0.02, 0.02) for r, z in ((0.15, 0.2), (0.15, 0.6), (0.36, 0.74), (0.36, 0.55))]
        m._emit(v, [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], RED)
    m.cyl((0, 0.3, 0.7), 0.1, 0.05, '#ffb040+', 'z', 10)
    m.ball((0, 0.47, -0.1), (0.08, 0.04, 0.08), '#5ac8ff*', segs=8, rings=5)
    m.box((0, 0.06, 0), (0.05, 0.08, 0.3), BLACK)


def top_dish(m):
    m.cyl((0, 0.12, 0), 0.16, 0.12, '#5a6274', 'y', 10, r2=0.1)
    m.lathe([(0.04, 0), (0.3, 0.08), (0.46, 0.24), (0.44, 0.26), (0.28, 0.12), (0, 0.05)], (0, 0.3, 0), WHITE, 'y', 16, rot=(-42, 0, 0))
    m.tube([(0, 0.32, -0.02), (0, 0.6, -0.3)], 0.018, '#5a6274', sides=4)
    m.ball((0, 0.61, -0.31), 0.05, '#ff4a4a+', segs=7, rings=5)


def top_disco(m):
    m.cyl((0, 0.05, 0), 0.18, 0.05, BLACK, 'y', 12)
    m.ball((0, 0.44, 0), 0.36, '#dfe6f2!', segs=14, rings=9)
    m.sharp = 5
    if not m.lod:
        g = rng(8)
        for i in range(14):
            a, b = g.random() * TAU, (g.random() - 0.4) * 1.4
            c = math.cos(b)
            m.ball((math.cos(a) * c * 0.35, 0.44 + math.sin(b) * 0.35, math.sin(a) * c * 0.35), 0.045, ['#ff5ab4+', '#5ae0ff+', '#ffe04a+', '#9aff6a+'][i % 4], segs=4, rings=3)


def top_siren(m):
    m.box((0, 0.05, 0), (0.62, 0.05, 0.16), BLACK, bevel=0.03)
    m.box((0.36, 0.16, 0), (0.24, 0.08, 0.13), '#ff3a3a+', bevel=0.04)
    m.box((-0.36, 0.16, 0), (0.24, 0.08, 0.13), '#3a6aff+', bevel=0.04)
    m.box((0, 0.15, 0), (0.11, 0.07, 0.12), '#c8ccd6', bevel=0.02)


def top_taxi(m):
    m.box((0, 0.05, 0), (0.36, 0.04, 0.12), BLACK, bevel=0.02)
    m.prism([(-0.13, 0.09), (0.13, 0.09), (0.09, 0.32), (-0.09, 0.32)], -0.36, 0.36, '#ffd23a+', bevel=0.02)
    for s, a in ((1, 0), (-1, 180)):
        for i in range(8):
            for j in range(2):
                if (i + j) % 2:
                    m.box((-0.315 + i * 0.09, 0.14 + j * 0.05, s * (0.125 - j * 0.009)), (0.045, 0.025, 0.004), BLACK, bevel=0)


def top_lightbar(m):
    m.box((0, 0.12, 0), (0.66, 0.05, 0.07), BLACK, bevel=0.02)
    for i in range(5):
        m.cyl((-0.52 + i * 0.26, 0.14, -0.09), 0.095, 0.05, '#2a2e36', 'z', 12)
        m.cyl((-0.52 + i * 0.26, 0.14, -0.145), 0.08, 0.01, '#fff4d0+', 'z', 12)
    for s in (1, -1):
        m.box((s * 0.5, 0.05, 0), (0.03, 0.06, 0.05), BLACK, bevel=0)


def top_balloons(m):
    for x, y, z, c in ((-0.26, 1.2, 0.05, RED), (0.24, 1.34, 0, BLU), (0, 1.62, 0.12, YEL), (0.05, 1.14, -0.24, GRN)):
        m.ball((x, y, z), (0.2, 0.24, 0.2), c + '*', segs=11, rings=8)
        m.cyl((x, y - 0.25, z), 0.035, 0.02, c, 'y', 6, r2=0.0)
        m.tube([(x, y - 0.26, z), (x * 0.4, 0.5, z * 0.4), (0, 0, 0)], 0.008, WHITE, sides=3, caps=False)


def top_surf(m):
    for x, c, d in ((-0.24, '#ff6a5a', WHITE), (0.24, '#3ac0d8', YEL)):
        pts = [(math.sin(t * math.pi) ** 0.7 * 0.2 * s + x, -1.0 + 2.0 * t) for s, ts in ((1, [i / 9 for i in range(10)]), (-1, [i / 9 for i in range(9, -1, -1)])) for t in ts][:-1]
        m.prism(pts, 0.14, 0.2, c, axis='y', bevel=0.02)
        m.box((x, 0.205, 0), (0.025, 0.004, 0.9), d, bevel=0)
        m.prism([(0.62, 0.2), (0.86, 0.2), (0.9, 0.36)], x - 0.012, x + 0.012, BLACK)
    for z in (-0.42, 0.42):
        m.box((0, 0.07, z), (0.62, 0.03, 0.03), BLACK, bevel=0)


def top_canoe(m):
    n = 7
    L, R, K = [], [], []
    for i in range(n):
        t = i / (n - 1)
        w = math.sin(math.pi * (0.04 + 0.92 * t)) ** 0.6 * 0.3
        z = -1.15 + 2.3 * t
        up = 0.12 * (2 * t - 1) ** 4
        L.append((-w, 0.16 - up * 0.3, z))
        R.append((w, 0.16 - up * 0.3, z))
        K.append((0, 0.46 - up, z))
    m._emit(L + K, [(i + 1, i, n + i, n + i + 1) for i in range(n - 1)], '#d8502c')
    m._emit(R + K, [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)], '#d8502c')
    m.tube(L, 0.025, '#e8c890', sides=4)
    m.tube(R, 0.025, '#e8c890', sides=4)
    for z in (-0.45, 0.45):
        m.box((0, 0.08, z), (0.5, 0.03, 0.03), BLACK, bevel=0)
        m.box((0, 0.3, z), (0.3, 0.17, 0.02), '#2a2e36', bevel=0)


def top_cases(m):
    m.box((0, 0.05, 0), (0.56, 0.03, 0.6), BLACK, bevel=0)
    for x, y, z, hx, hy, hz, c in ((-0.18, 0.22, -0.02, 0.32, 0.14, 0.42, '#a8643a'), (0.34, 0.2, 0.05, 0.16, 0.12, 0.36, '#3a8ac0'), (-0.12, 0.48, 0.04, 0.26, 0.11, 0.32, '#e0b040')):
        m.box((x, y, z), (hx, hy, hz), c, bevel=0.03)
        for k in (-0.5, 0.5):
            m.box((x + hx * k, y, z), (0.02, hy + 0.008, hz + 0.008), '#5a3820', bevel=0)
    m.ball((0.3, 0.42, 0.1), 0.12, RED, segs=9, rings=6)


def top_tree(m):
    m.box((0, 0.08, 0), (0.14, 0.08, 0.14), RED, bevel=0.01)
    for i in range(3):
        m.cyl((0, 0.36 + i * 0.27, 0), 0.38 - i * 0.09, 0.19, '#2f9048', 'y', 10, r2=0.05)
    m.ball((0, 1.14, 0), 0.08, '#ffe04a+', segs=6, rings=4)
    for i in range(9):
        a, y = i * 2.4, 0.26 + i * 0.075
        r = 0.36 - (i // 3) * 0.09
        m.ball((math.cos(a) * r * 0.85, y, math.sin(a) * r * 0.85), 0.045, ['#ff4a4a+', '#ffd23a+', '#4ac0ff+'][i % 3], segs=6, rings=4)


def top_pumpkin(m):
    for i in range(8):
        a = i / 8 * TAU
        m.ball((math.cos(a) * 0.17, 0.3, math.sin(a) * 0.17), (0.24, 0.3, 0.24), '#f08a24', segs=8, rings=7)
    m.tube([(0, 0.55, 0), (0.05, 0.72, 0.03)], [0.06, 0.04], '#4a7a2a', sides=6)
    for s in (1, -1):
        m.prism([(s * 0.06, 0.36), (s * 0.2, 0.36), (s * 0.13, 0.48)][::s], -0.43, -0.36, '#ffe06a+', axis='z')
    m.prism([(-0.2, 0.26), (-0.1, 0.2), (0, 0.24), (0.1, 0.2), (0.2, 0.26), (0.1, 0.13), (-0.1, 0.13)], -0.43, -0.36, '#ffe06a+', axis='z')


def top_gift(m):
    m.box((0, 0.27, 0), (0.33, 0.27, 0.33), '#e0405a', bevel=0.02)
    m.box((0, 0.275, 0), (0.07, 0.275, 0.34), YEL, bevel=0)
    m.box((0, 0.275, 0), (0.34, 0.275, 0.07), YEL, bevel=0)
    for s in (1, -1):
        m.tube([(0, 0.56, 0), (s * 0.2, 0.76, 0), (s * 0.3, 0.62, 0), (0, 0.56, 0)], 0.045, YEL, sides=6)


def top_snowman(m):
    m.ball((0, 0.26, 0), 0.3, WHITE, segs=13, rings=8)
    m.ball((0, 0.68, 0), 0.21, WHITE, segs=12, rings=8)
    m.cyl((0, 0.68, -0.28), 0.04, 0.09, ORG, 'z', 6, r2=0.04)
    m.ball((0.08, 0.76, -0.18), 0.028, BLACK, m=True, segs=5, rings=4)
    for y in (0.22, 0.36):
        m.ball((0, y, -0.29), 0.03, BLACK, segs=5, rings=4)
    m.cyl((0, 0.96, 0), 0.14, 0.09, BLACK, 'y', 10)
    m.cyl((0, 0.87, 0), 0.22, 0.012, BLACK, 'y', 12)
    m.tube([(math.cos(i / 9 * TAU) * 0.2, 0.52, math.sin(i / 9 * TAU) * 0.2) for i in range(9)], 0.045, RED, sides=5, closed=True)


def top_ball(m):
    """Football."""
    m.cyl((0, 0.04, 0), 0.22, 0.04, BLACK, 'y', 12)
    m.ball((0, 0.42, 0), 0.36, WHITE, segs=16, rings=10)
    p = (1 + 5 ** 0.5) / 2
    for a in (1, -1):
        for b in (p, -p):
            for v in ((0, a, b), (a, b, 0), (b, 0, a)):
                k = 0.35 / math.hypot(*v)
                m.ball((v[0] * k, 0.42 + v[1] * k, v[2] * k), 0.1, BLACK, segs=5, rings=4)


def top_robot(m):
    m.box((0, 0.28, 0), (0.34, 0.26, 0.28), '#9ab0c8!', bevel=0.05)
    m.box((0, 0.32, -0.27), (0.27, 0.15, 0.03), '#1a2434*', bevel=0.02)
    for s in (1, -1):
        m.cyl((s * 0.12, 0.34, -0.31), 0.055, 0.01, '#5af0ff+', 'z', 10)
        m.cyl((s * 0.38, 0.3, 0), 0.08, 0.05, ORG, 'x', 9)
    m.box((0, 0.22, -0.305), (0.12, 0.015, 0.006), '#5af0ff+', bevel=0)
    m.tube([(0, 0.54, 0), (0, 0.74, 0)], 0.02, '#5a6274', sides=5)
    m.ball((0, 0.78, 0), 0.07, '#ff4a4a+', segs=8, rings=5)


def top_bowl(m):
    """Goldfish bowl."""
    m.lathe([(0.24, 0), (0.42, 0.18), (0.44, 0.36), (0.36, 0.42)], (0, 0, 0), '#5ac0e8*', 'y', 16)
    m.cyl((0, 0.41, 0), 0.365, 0.01, '#a8e8ff', 'y', 16)
    m.lathe([(0.36, 0.42), (0.32, 0.58), (0.36, 0.62), (0.4, 0.6)], (0, 0, 0), '#d8f2ff*', 'y', 16)
    m.ball((0.04, 0.5, -0.02), (0.08, 0.1, 0.17), ORG, segs=9, rings=6)
    m.prism([(0.12, 0.5), (0.3, 0.62), (0.3, 0.42)], 0.03, 0.05, ORG)
    m.ball((0.04, 0.54, -0.13), (0.085, 0.025, 0.025), BLACK, segs=6, rings=4)


def top_umbrella(m):
    m.tube([(0, 0, 0), (0, 0.98, 0)], 0.025, '#e8d8b0', sides=6)
    n = 8
    for i in range(n):
        a0, a1 = i / n * TAU, (i + 1) / n * TAU
        v = [(0, 1.06, 0), (math.cos(a0) * 0.42, 0.94, math.sin(a0) * 0.42), (math.cos(a1) * 0.42, 0.94, math.sin(a1) * 0.42), (math.cos(a0) * 0.7, 0.74, math.sin(a0) * 0.7), (math.cos(a1) * 0.7, 0.74, math.sin(a1) * 0.7)]
        c = [RED, WHITE][i % 2]
        m._emit(v, [(0, 2, 1), (1, 2, 4, 3)], c)
        m._emit([(x, y - 0.012, z) for x, y, z in v], [(0, 1, 2), (1, 3, 4, 2)], c)
    m.ball((0, 1.08, 0), 0.035, YEL, segs=6, rings=4)


def top_key(m):
    """Wind-up toy key."""
    m.cyl((0, 0.14, 0), 0.06, 0.14, GOLD, 'y', 9)
    n = 12
    for s in (1, -1):
        m.tube([(s * 0.24 + math.cos(i / n * TAU) * 0.18, 0.46 + math.sin(i / n * TAU) * 0.18, 0) for i in range(n)], 0.06, GOLD, sides=7, closed=True)
    m.ball((0, 0.4, 0), 0.1, GOLD, segs=9, rings=6)


def top_octopus(m):
    m.ball((0, 0.44, 0), (0.3, 0.34, 0.3), PUR, segs=13, rings=9)
    for i in range(8):
        a = (i + 0.5) / 8 * TAU
        c, s = math.cos(a), math.sin(a)
        m.tube([(c * 0.2, 0.22, s * 0.2), (c * 0.42, 0.06, s * 0.42), (c * 0.58, 0.05, s * 0.58), (c * 0.64, 0.16, s * 0.64)], [0.1, 0.08, 0.055, 0.02], PUR, sides=6)
    for s in (1, -1):
        m.ball((s * 0.11, 0.46, -0.26), 0.08, WHITE, segs=8, rings=5)
        m.ball((s * 0.11, 0.46, -0.325), 0.038, BLACK, segs=6, rings=4)


def top_flame(m):
    """Burning hot-rod plume."""
    for x, z, h, r, c in ((0, 0, 0.8, 0.26, '#ff5a1a+'), (0.2, 0.12, 0.5, 0.18, '#ff8a1a+'), (-0.2, 0.08, 0.58, 0.18, '#ff8a1a+'), (0, -0.16, 0.5, 0.17, '#ffd23a+')):
        m.lathe([(r * 0.6, 0), (r, h * 0.22), (r * 0.7, h * 0.52), (r * 0.25, h * 0.85), (0, h)], (x, 0, z), c, 'y', 8)


def top_castle(m):
    m.box((0, 0.2, 0), (0.4, 0.2, 0.4), '#c8ccd8', bevel=0.01)
    for x in (-0.4, 0.4):
        for z in (-0.4, 0.4):
            m.cyl((x, 0.32, z), 0.13, 0.32, '#e0e4ee', 'y', 10)
            m.cyl((x, 0.78, z), 0.17, 0.15, PNK, 'y', 10, r2=0.0)
    m.cyl((0, 0.55, 0), 0.18, 0.3, '#e0e4ee', 'y', 10)
    m.cyl((0, 1.03, 0), 0.23, 0.2, BLU, 'y', 10, r2=0.0)
    m.box((0, 0.13, -0.41), (0.1, 0.13, 0.01), BRN, bevel=0)


def top_shuttle(m):
    """Paper plane."""
    m._emit([(0, 0.3, -0.8), (-0.6, 0.42, 0.6), (-0.06, 0.36, 0.6), (0, 0.1, 0.6), (0.06, 0.36, 0.6), (0.6, 0.42, 0.6)], [(0, 2, 1), (0, 3, 2), (0, 4, 3), (0, 5, 4), (0, 1, 2), (0, 2, 3), (0, 3, 4), (0, 4, 5)], WHITE)
    m.tube([(0, 0, 0.2), (0, 0.2, 0.2)], 0.03, BLACK, sides=5)
    m.sharp = 5


# --------------------------------------------------------------------- wings

def _posts(m, x, h, z=0.0, d=0.12, mat='trim', lean=0.05):
    for s in (1, -1):
        m.prism([(z - d, -0.06), (z + d, -0.06), (z + d * 0.8 + lean, h), (z - d * 0.6 + lean, h)], s * x - 0.015, s * x + 0.015, mat)


def _plane(m, y, z, w, d, mat, t=0.022, tilt=-9):
    a = math.radians(tilt)
    pts = [(-d, 0.004), (-d * 0.6, t), (d * 0.2, t * 0.9), (d, 0.004), (d * 0.2, -t * 0.4), (-d * 0.6, -t * 0.6)]
    m.prism([(z + u * math.cos(a) + v * math.sin(a), y - u * math.sin(a) + v * math.cos(a)) for u, v in pts], -w, w, mat)


def wing_lip(m):
    m.prism([(-0.16, -0.03), (0.12, -0.03), (0.15, 0.09), (0.1, 0.09), (-0.02, 0.03)], -0.86, 0.86, 'body')


def wing_ducktail(m):
    m.prism([(-0.4, -0.05), (0.12, -0.05), (0.2, 0.2), (0.15, 0.21), (-0.1, 0.07)], -0.84, 0.84, 'body', bevel=0.01)
    m.box((0, 0.2, 0.18), (0.8, 0.012, 0.02), 'accent', bevel=0)


def wing_wing(m):
    _posts(m, 0.52, 0.24)
    _plane(m, 0.26, 0.05, 0.92, 0.17, 'accent')
    m.box((0.92, 0.23, 0.05), (0.014, 0.075, 0.19), 'body', m=True, bevel=0.008)


def wing_gt(m):
    _posts(m, 0.45, 0.42, lean=0.1)
    _plane(m, 0.45, 0.1, 1.0, 0.21, 'accent')
    m.box((1.0, 0.41, 0.1), (0.014, 0.14, 0.24), 'body', m=True, bevel=0.01)
    m.box((0, 0.5, 0.29), (0.98, 0.022, 0.006), 'stripe', bevel=0)


def wing_swan(m):
    for s in (1, -1):
        m.tube([(s * 0.42, -0.04, -0.12), (s * 0.42, 0.4, -0.02), (s * 0.42, 0.58, 0.1), (s * 0.42, 0.5, 0.2)], [0.03, 0.026, 0.026, 0.02], 'metal', sides=6)
    _plane(m, 0.46, 0.18, 1.02, 0.22, 'accent')
    m.box((1.02, 0.42, 0.18), (0.012, 0.13, 0.25), 'stripe', m=True, bevel=0.01)


def wing_double(m):
    _posts(m, 0.5, 0.52, lean=0.08)
    _plane(m, 0.28, 0.04, 0.9, 0.17, 'accent')
    _plane(m, 0.54, 0.1, 0.96, 0.19, 'body')
    m.box((0.95, 0.4, 0.07), (0.014, 0.2, 0.23), 'accent', m=True, bevel=0.01)


def wing_fins(m):
    for s in (1, -1):
        v = [(s * (0.66 + o), y, z) for o, y, z in ((0, -0.05, -0.45), (0, -0.05, 0.2), (0.16, 0.5, 0.34), (0.15, 0.5, 0.16))]
        w = [(x + s * 0.03, y, z) for x, y, z in v]
        m._emit(v + w, [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)] if s > 0 else [(3, 2, 1, 0), (4, 5, 6, 7), (1, 5, 4, 0), (2, 6, 5, 1), (3, 7, 6, 2), (0, 4, 7, 3)], 'body')
        m.box((s * 0.84, 0.5, 0.25), (0.022, 0.014, 0.09), '#ff4a4a+', bevel=0)


def wing_bat(m):
    for s in (1, -1):
        p = [(0.08, 0.1), (0.1, 0.42), (0.42, 0.62), (1.05, 0.72), (0.96, 0.44), (0.76, 0.5), (0.68, 0.26), (0.46, 0.34), (0.36, 0.1)]
        m.prism([(s * x, y) for x, y in p][::s], 0.02, 0.06, 'trim', axis='z')
        for x, y in ((1.05, 0.72), (0.76, 0.5), (0.46, 0.34)):
            m.tube([(s * 0.1, 0.42, 0.04), (s * (0.1 + (x - 0.1) * 0.55), 0.42 + (y - 0.42) * 0.55 + 0.05, 0.04), (s * x, y, 0.04)], [0.028, 0.02, 0.008], 'accent', sides=5)
    m.box((0, 0.05, 0.04), (0.12, 0.1, 0.05), 'trim')


def wing_heart(m):
    _posts(m, 0.4, 0.2)
    _plane(m, 0.22, 0.04, 0.8, 0.16, 'accent')
    for s in (1, -1):
        h = [(0, -0.13), (0.15, 0.03), (0.15, 0.1), (0.09, 0.15), (0, 0.09), (-0.09, 0.15), (-0.15, 0.1), (-0.15, 0.03)]
        m.prism([(0.04 + u, 0.26 + v) for u, v in h], s * 0.8 - 0.02, s * 0.8 + 0.02, '#ff4a8a', bevel=0.008)


def wing_star(m):
    _posts(m, 0.45, 0.32)
    _plane(m, 0.34, 0.06, 0.88, 0.18, 'body')
    st = star_poly(5, 0.24, 0.1)
    for s in (1, -1):
        for i in range(0, 10, 2):
            q = [st[i - 1], st[i], st[(i + 1) % 10]]
            m.prism([(0.06 + a, 0.36 + b) for a, b in q], s * 0.89 - 0.02, s * 0.89 + 0.02, GOLD)
        m.prism([(0.06 + st[i][0], 0.36 + st[i][1]) for i in range(1, 10, 2)], s * 0.89 - 0.02, s * 0.89 + 0.02, GOLD)


def wing_angel(m):
    """Feathered wings."""
    for s in (1, -1):
        for k, (L, a, y) in enumerate(((1.0, 38, 0.2), (0.86, 22, 0.14), (0.68, 6, 0.09), (0.48, -8, 0.04))):
            c, q = math.cos(math.radians(a)), math.sin(math.radians(a))
            p = [(0, -0.05), (L * 0.55, -0.1), (L, 0.02), (L * 0.6, 0.1), (0, 0.07)]
            m.prism([(s * (0.18 + u * c - v * q), y + u * q + v * c) for u, v in p][::s], 0.0 + k * 0.025, 0.02 + k * 0.025, WHITE, axis='z', bevel=0.006)
        m.ball((s * 0.18, 0.13, 0.04), (0.1, 0.17, 0.07), WHITE, segs=8, rings=6)


def wing_jet(m):
    """Twin rocket boosters."""
    for s in (1, -1):
        m.lathe([(0, -0.55), (0.09, -0.42), (0.14, -0.2), (0.14, 0.2), (0.1, 0.3), (0.13, 0.42), (0.1, 0.42), (0.07, 0.3), (0, 0.28)], (s * 0.42, 0.2, 0), ['accent', 'accent', 'body', 'metal', 'metal', 'dark', '#ff9a3a+', '#ffd05a+'], 'z', 14)
        m.box((s * 0.42, 0.04, 0), (0.03, 0.1, 0.2), 'trim', bevel=0)


# --------------------------------------------------------------------- hoods

def hood_scoop(m):
    m.prism([(-0.34, 0), (0.42, -0.02), (0.1, 0.1), (-0.32, 0.12)], -0.24, 0.24, 'body', bevel=0.02)
    m.box((0, 0.055, -0.335), (0.19, 0.035, 0.012), 'dark', bevel=0)


def hood_twin(m):
    for s in (1, -1):
        m.prism([(-0.26, 0), (0.4, -0.02), (0.1, 0.07), (-0.24, 0.09)], s * 0.24 - 0.12, s * 0.24 + 0.12, 'body', bevel=0.015)
        m.box((s * 0.24, 0.04, -0.255), (0.09, 0.026, 0.01), 'dark', bevel=0)


def hood_blower(m):
    m.box((0, 0.05, 0.02), (0.2, 0.1, 0.27), 'metal', bevel=0.02)
    m.box((0, 0.19, 0.02), (0.17, 0.06, 0.24), 'chrome', bevel=0.03)
    for i in range(0 if m.lod else 5):
        m.box((0, 0.255, -0.16 + i * 0.09), (0.16, 0.01, 0.02), 'chrome', bevel=0)
    m.prism([(-0.26, 0.26), (0.18, 0.26), (0.18, 0.34), (-0.26, 0.4)], -0.2, 0.2, 'chrome', bevel=0.02)
    for x in (-0.13, 0, 0.13):
        m.box((x, 0.335, -0.262), (0.05, 0.045, 0.01), RED, bevel=0)
    m.cyl((0, 0.13, -0.3), 0.09, 0.03, 'metal', 'z', 10)


def hood_stacks(m):
    """Eight velocity trumpets."""
    m.box((0, 0.03, 0), (0.24, 0.05, 0.32), 'metal', bevel=0.02)
    for x in (-0.12, 0.12):
        for i in range(4):
            m.lathe([(0.03, 0.06), (0.035, 0.18), (0.062, 0.23), (0.05, 0.225), (0.02, 0.17), (0, 0.17)], (x, 0, -0.24 + i * 0.16), ['chrome', 'chrome', 'chrome', 'dark', 'dark'], 'y', 9)


def hood_vents(m):
    for s in (1, -1):
        for i in range(5):
            m.prism([(-0.26 + i * 0.12, -0.01), (-0.18 + i * 0.12, -0.01), (-0.18 + i * 0.12, 0.035)], s * 0.26 - 0.13, s * 0.26 + 0.13, 'dark')


def hood_turbo(m):
    """Single giant turbo."""
    n = 14
    m.tube([(math.cos(i / n * TAU) * 0.17, 0.2 + math.sin(i / n * TAU) * 0.17, 0.06) for i in range(n)], [0.05 + 0.05 * i / n for i in range(n)], 'metal', sides=8, closed=True)
    m.lathe([(0.12, 0.06), (0.17, -0.2), (0.19, -0.22), (0.14, -0.2), (0.1, 0), (0, 0)], (0, 0.2, 0), ['chrome', 'chrome', 'chrome', 'dark', 'dark'], 'z', 14)
    m.ball((0, 0.2, -0.1), (0.05, 0.05, 0.08), 'accent', segs=8, rings=5)
    m.cyl((0, 0.0, 0.05), 0.12, 0.06, 'metal', 'y', 10)


def hood_ornament(m):
    """Leaping star mascot."""
    m.cyl((0, 0.03, -0.1), 0.05, 0.03, 'chrome', 'y', 8)
    m.tube([(0, 0.05, -0.1), (0, 0.16, -0.16)], 0.018, 'chrome', sides=5)
    st = star_poly(5, 0.13, 0.055)
    for i in range(0, 10, 2):
        m.prism([(x, 0.26 + y) for x, y in (st[i - 1], st[i], st[(i + 1) % 10])], -0.19, -0.15, GOLD, axis='z')
    m.prism([(st[i][0], 0.26 + st[i][1]) for i in range(1, 10, 2)], -0.19, -0.15, GOLD, axis='z')


# --------------------------------------------------------------------- faces

def face_lashes(m):
    for s in (1, -1):
        for k in range(4):
            x = s * (0.42 + k * 0.1)
            m.tube([(x, 0.1, 0.02), (x + s * 0.03, 0.19, -0.05), (x + s * (0.05 + 0.02 * k), 0.3 - 0.01 * k, -0.06)], [0.018, 0.014, 0.004], BLACK, sides=5)


def face_moustache(m):
    for s in (1, -1):
        m.tube([(0, 0.02, -0.03), (s * 0.2, -0.05, -0.05), (s * 0.42, 0.0, -0.04), (s * 0.56, 0.14, -0.02)], [0.07, 0.085, 0.05, 0.012], '#4a2c1a', sides=7)


def face_nose(m):
    m.ball((0, 0.02, -0.08), 0.15, '#ff3a3a*', segs=13, rings=9)


def face_teeth(m):
    n = 8
    m.box((0, 0.09, -0.015), (0.52, 0.02, 0.025), RED, bevel=0.01)
    for i in range(n):
        x = -0.455 + i * 0.13
        m._emit([(x - 0.06, 0.08, -0.035), (x + 0.06, 0.08, -0.035), (x, -0.07, -0.05), (x - 0.06, 0.08, 0.0), (x + 0.06, 0.08, 0.0)], [(0, 2, 1), (0, 3, 2), (1, 2, 4), (3, 4, 2), (0, 1, 4, 3)], WHITE)


def face_bullbar(m):
    for s in (1, -1):
        m.tube([(s * 0.36, -0.22, 0.04), (s * 0.38, -0.05, -0.12), (s * 0.36, 0.2, -0.12)], 0.032, 'metal', sides=7)
    for y, w in ((0.2, 0.36), (0.02, 0.62), (-0.12, 0.4)):
        m.tube([(-w, y, -0.12 if w < 0.5 else -0.06), (-w * 0.6, y, -0.14), (w * 0.6, y, -0.14), (w, y, -0.12 if w < 0.5 else -0.06)], 0.032, 'metal', sides=7)
    for s in (1, -1):
        m.cyl((s * 0.18, 0.12, -0.16), 0.075, 0.03, 'trim', 'z', 11)
        m.cyl((s * 0.18, 0.12, -0.195), 0.062, 0.008, '#fff0b0+', 'z', 11)


def face_splitter(m):
    n = 9
    F = [(math.sin((i / (n - 1) - 0.5) * 2.2) / math.sin(1.1) * 0.92, -0.16 + 0.2 * abs(i / (n - 1) * 2 - 1) ** 2.4) for i in range(n)]
    pts = F + [(0.92, 0.2), (-0.92, 0.2)]
    m.prism(pts, -0.235, -0.205, 'accent', axis='y')
    for s in (1, -1):
        m.tube([(s * 0.34, -0.21, -0.12), (s * 0.32, -0.02, 0.0)], 0.012, 'metal', sides=5)


def face_wreath(m):
    n = 12
    g = rng(5)
    for i in range(n):
        a = i / n * TAU
        m.ball((math.cos(a) * 0.17, 0.02 + math.sin(a) * 0.17, -0.04), (0.075, 0.075, 0.05), ['#2f9048', '#3fae52'][i % 2], segs=7, rings=5)
        if i % 3 == 0:
            m.ball((math.cos(a) * 0.17, 0.02 + math.sin(a) * 0.17, -0.09), 0.026, RED, segs=5, rings=4)
    for s in (1, -1):
        m.prism([(0, -0.14), (s * 0.11, -0.08), (s * 0.11, -0.2)][::s], -0.11, -0.07, RED, axis='z')


# -------------------------------------------------------------------- aerials

def _whip(m, h=0.9):
    m.cyl((0, 0.02, 0), 0.03, 0.02, BLACK, 'y', 7)
    m.tube([(0, 0, 0), (0, h * 0.5, 0.05), (0, h, 0.16)], [0.012, 0.009, 0.007], BLACK, sides=4)


def ant_whip(m):
    _whip(m)
    m.ball((0, 0.92, 0.165), 0.022, BLACK, segs=6, rings=4)


def ant_smile(m):
    _whip(m, 0.8)
    m.ball((0, 0.86, 0.15), 0.1, YEL, segs=11, rings=7)
    m.ball((0.035, 0.89, 0.06), 0.014, BLACK, m=True, segs=5, rings=4)
    m.tube([(-0.05, 0.84, 0.062), (0, 0.815, 0.052), (0.05, 0.84, 0.062)], 0.009, BLACK, sides=4)


def _flag(m, h, c, chequer_=False):
    _whip(m, h)
    n = 6
    for i in range(n):
        for j in range(4):
            z0, z1 = 0.15 + i * 0.085, 0.15 + (i + 1) * 0.085
            y0 = h - 0.02 - j * 0.085
            w = lambda z: 0.04 * math.sin((z - 0.15) * 11)
            col = (WHITE if (i + j) % 2 else BLACK) if chequer_ else c[j % len(c)]
            v = [(w(z0), y0, z0), (w(z1), y0, z1), (w(z1), y0 - 0.085, z1), (w(z0), y0 - 0.085, z0)]
            m._emit(v, [(0, 1, 2, 3), (3, 2, 1, 0)], col)


def ant_flag(m):
    _flag(m, 1.05, ['accent', 'accent', 'stripe', 'stripe'])


def ant_chequer(m):
    _flag(m, 1.05, None, True)


def ant_rainbow(m):
    _flag(m, 1.05, [RED, ORG, GRN, BLU])


def ant_star(m):
    _whip(m, 0.8)
    st = star_poly(5, 0.13, 0.055)
    for i in range(0, 10, 2):
        m.prism([(x, 0.9 + y) for x, y in (st[i - 1], st[i], st[(i + 1) % 10])], 0.13, 0.17, '#ffe04a+', axis='z')
    m.prism([(st[i][0], 0.9 + st[i][1]) for i in range(1, 10, 2)], 0.13, 0.17, '#ffe04a+', axis='z')


def ant_heart(m):
    _whip(m, 0.8)
    h = [(0, -0.12), (0.12, 0.02), (0.12, 0.08), (0.07, 0.12), (0, 0.07), (-0.07, 0.12), (-0.12, 0.08), (-0.12, 0.02)]
    m.prism([(x, 0.9 + y) for x, y in h], 0.12, 0.18, '#ff4a7a', axis='z', bevel=0.015)


def ant_tail(m):
    _whip(m, 0.85)
    m.tube([(0, 0.8, 0.13), (0, 0.66, 0.24), (0, 0.46, 0.28), (0, 0.28, 0.25)], [0.025, 0.075, 0.08, 0.012], '#c8702c', sides=7)
    m.ball((0, 0.33, 0.265), (0.05, 0.08, 0.05), WHITE, segs=7, rings=5)


def ant_pinwheel(m):
    _whip(m, 0.8)
    for i, c in enumerate((RED, YEL, BLU, GRN)):
        a = i / 4 * TAU
        q = lambda x, y: (math.cos(a) * x - math.sin(a) * y, 0.86 + math.sin(a) * x + math.cos(a) * y)
        m.prism([q(0, 0), q(0.17, 0.0), q(0.12, 0.12)], 0.1, 0.12, c, axis='z')
    m.ball((0, 0.86, 0.09), 0.03, WHITE, segs=6, rings=4)


# -------------------------------------------------------------------- exhausts

def pipe_big(m):
    m.lathe([(0.075, -0.16), (0.08, 0.08), (0.085, 0.1), (0.066, 0.1), (0.06, -0.06), (0, -0.06)], (0, 0, 0), ['chrome', 'chrome', 'chrome', 'dark', 'dark'], 'z', 14)


def pipe_blue(m):
    m.lathe([(0.07, -0.16), (0.075, -0.02), (0.078, 0.04), (0.078, 0.1), (0.06, 0.1), (0.055, -0.06), (0, -0.06)], (0, 0, 0), ['#c8b088!', '#a878c8!', '#4a7ae0!', '#4a7ae0!', 'dark', 'dark'], 'z', 14)


def pipe_quad(m):
    for x in (-0.05, 0.05):
        for y in (-0.045, 0.045):
            m.lathe([(0.042, -0.16), (0.045, 0.08), (0.034, 0.08), (0.03, -0.04), (0, -0.04)], (x, y, 0), ['chrome', 'chrome', 'dark', 'dark'], 'z', 9)


def _shape_pipe(m, pts, mat):
    n = len(pts)
    k = 0.74
    v = [(x, y, z) for z, s in ((-0.16, 0.8), (0.1, 1), (0.1, k), (-0.04, k)) for x, y in [(p * s, q * s) for p, q in pts]]
    for r in range(3):
        m._emit(v, [(r * n + i, r * n + (i + 1) % n, (r + 1) * n + (i + 1) % n, (r + 1) * n + i) for i in range(n)], mat if r < 2 else 'dark')
    m._emit(v[3 * n:], [tuple(range(n))], 'dark')
    m.sharp = 20


def pipe_star(m):
    _shape_pipe(m, star_poly(5, 0.13, 0.065), GOLD)


def pipe_heart(m):
    _shape_pipe(m, [(0, -0.11), (0.11, 0.01), (0.115, 0.07), (0.065, 0.11), (0, 0.06), (-0.065, 0.11), (-0.115, 0.07), (-0.11, 0.01)], '#ff6a9a!')


def pipe_cannon(m):
    m.lathe([(0.07, -0.2), (0.085, -0.02), (0.085, 0.02), (0.075, 0.04), (0.08, 0.2), (0.105, 0.24), (0.105, 0.28), (0.075, 0.28), (0.07, 0), (0, 0)], (0, 0, 0), ['trim'] * 7 + ['dark', 'dark'], 'z', 14)


def pipe_rocket(m):
    m.lathe([(0.06, -0.18), (0.07, 0.0), (0.13, 0.16), (0.14, 0.18), (0.11, 0.17), (0.05, 0.02), (0, 0.02)], (0, 0, 0), ['metal', 'metal', 'metal', '#ff9a3a+', '#ffd05a+', '#fff0b0+'], 'z', 14)


def pipe_stack(m):
    """Upswept stack."""
    m.tube([(0, 0, -0.14), (0, 0, 0.04), (0, 0.12, 0.13), (0, 0.42, 0.15)], 0.05, 'chrome', sides=10)
    m.lathe([(0.055, 0.36), (0.065, 0.5), (0.05, 0.5), (0.045, 0.4), (0, 0.4)], (0, 0, 0.15), ['chrome', 'chrome', 'dark', 'dark'], 'y', 10)


# ----------------------------------------------------------------------- sides

def side_skirts(m):
    m.prism([(0.0, 0.0), (0.075, -0.04), (0.085, -0.02), (0.0, 0.1)], -0.5, 0.5, 'accent', axis='z')


def side_pipes(m):
    m.tube([(-0.02, 0.05, -0.46), (0.06, 0.02, -0.38), (0.06, 0.0, 0.36), (0.08, 0.0, 0.47)], 0.05, 'chrome', sides=9)
    for i in range(3):
        m.box((0.105, 0.012, -0.2 + i * 0.2), (0.012, 0.03, 0.06), 'metal', bevel=0)


def side_steps(m):
    m.box((0.08, -0.02, 0), (0.09, 0.016, 0.46), 'trim', bevel=0.006)
    for i in range(3):
        m.box((0.08, -0.002, -0.3 + i * 0.3), (0.07, 0.004, 0.1), 'metal', bevel=0)
        m.tube([(-0.03, 0.06, -0.3 + i * 0.3), (0.05, -0.02, -0.3 + i * 0.3)], 0.014, 'trim', sides=4)


def side_wings(m):
    """Stubby jet wings."""
    v = [(0.0, 0.1, -0.24), (0.46, 0.14, 0.12), (0.46, 0.14, 0.3), (0.0, 0.1, 0.3)]
    m._emit([(x, y - 0.012, z) for x, y, z in v] + [(x, y + 0.012, z) for x, y, z in v], [(0, 1, 2, 3), (7, 6, 5, 4), (1, 0, 4, 5), (2, 1, 5, 6), (3, 2, 6, 7)], 'accent')
    m.lathe([(0, -0.2), (0.035, -0.08), (0.035, 0.16), (0.02, 0.2), (0, 0.2)], (0.46, 0.14, 0.2), ['stripe', 'body', 'metal', '#ff9a3a+'], 'z', 9)


PROPS = {k: v for k, v in sorted(globals().items()) if callable(v) and getattr(v, '__module__', '') == __name__ and k.split('_')[0] in ('top', 'wing', 'hood', 'face', 'ant', 'pipe', 'side')}
