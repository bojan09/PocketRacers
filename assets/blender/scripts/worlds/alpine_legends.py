"""Alpine Legends: chalets, castle, cable car, fir forest and boulders."""
from .parts import *

SNOW, ROCK, ROCK2, WOOD, CREAM = '#f6faff', '#7c8088', '#989ca4', '#8a5a34', '#f2e8d4'


def fir_a(m):
    conifer(m, 10.5, 2.6, '#2f6a44', tiers=6, seed=2)


def fir_b(m):
    conifer(m, 7, 2.0, '#3a7a4c', tiers=5, seed=9)


def fir_snow(m):
    conifer(m, 9, 2.4, '#35705a', tiers=5, snow=SNOW, seed=4)


def _chalet(m, w, d, wall, wood, floors, flowers):
    h = 1.5
    m.box((0, h / 2, 0), (w, h / 2, d), ROCK2, bevel=0)
    m.box((0, h + 1.4, 0), (w * 0.98, 1.4, d * 0.98), wall, bevel=0)
    top = h + 2.8
    for k in range(floors):
        m.box((0, top + 1.35, 0), (w, 1.35, d), wood, bevel=0)
        m.box((0, top + 0.1, d + 0.7), (w * 1.05, 0.1, 0.75), wood, bevel=0)
        n = 5 if m.lod else 15
        for i in range(n):
            m.box((-w + 2 * w * i / (n - 1), top + 0.6, d + 1.4), (0.07, 0.45, 0.04), CREAM, bevel=0)
        m.box((0, top + 1.05, d + 1.4), (w * 1.05, 0.06, 0.08), wood, bevel=0)
        if flowers:
            for i in range(3 if m.lod else 7):
                rock(m, (-w * 0.85 + i * (w * 1.7 / (2 if m.lod else 6)), top + 1.15, d + 1.5), (0.35, 0.2, 0.2), ['#e8304a', '#ff8ac0'][i % 2], i, 0.2, 1)
        for x in (-w * 0.5, w * 0.5):
            m.box((x, top + 1.5, d + 0.04), (0.55, 0.6, 0.05), '#ffd890+', bevel=0)
            for s in (1, -1):
                m.box((x + s * 0.85, top + 1.5, d + 0.05), (0.26, 0.62, 0.05), '#3a8a5a', bevel=0)
        top += 2.7
    for x in (-w * 0.55, w * 0.55):
        m.box((x, h + 1.4, d), (0.5, 0.6, 0.06), '#ffd890+', bevel=0)
    m.box((0, 1.6, d), (0.6, 1.3, 0.08), '#5a3820', bevel=0)
    gable(m, (0, top, 0), w, d, w * 0.55, '#6a4630', wood, 1.3, 0.22, axis='z')
    m.box((w * 0.45, top + w * 0.5, -d * 0.3), (0.4, 1.1, 0.4), ROCK, bevel=0)


def chalet_a(m):
    _chalet(m, 4.6, 4.2, CREAM, WOOD, 1, True)


def chalet_b(m):
    _chalet(m, 5.6, 5, '#ffffff', '#a86a3a', 2, True)


def church(m):
    """White village church with an onion dome (landmark)."""
    m.box((0, 4, -3), (4, 4, 7), CREAM, bevel=0)
    gable(m, (0, 8, -3), 4, 7, 4, '#a0452e', CREAM, 0.5, 0.2, axis='z')
    m.box((0, 8.5, 6), (2.1, 8.5, 2.1), CREAM, bevel=0)
    m.box((0, 17.2, 6), (2.4, 0.25, 2.4), '#a0452e', bevel=0)
    m.lathe([(2.1, 17.4), (2.5, 18.8), (1.9, 20.4), (0.7, 21.6), (0.35, 22.8), (0.1, 24.4), (0, 24.4)], (0, 0, 6), '#3f8a6a', 'y', 12)
    m.ball((0, 24.7, 6), 0.3, '#f0c040!', segs=8, rings=5)
    m.cyl((0, 14.4, 8.15), 1.05, 0.06, '#ffffff', 'z', 16)
    m.box((0, 14.8, 8.25), (0.06, 0.45, 0.03), '#20242c', bevel=0)
    m.box((0.28, 14.4, 8.25), (0.34, 0.06, 0.03), '#20242c', bevel=0)
    m.prism([(-0.9, 0), (0.9, 0), (0.9, 2.2), (0, 3.2), (-0.9, 2.2)], 8.1, 8.2, '#6a4024', axis='z')
    for z in (-7, -3.5, 0):
        for s in (1, -1):
            m.box((s * 4.03, 4.2, z), (0.05, 1.5, 0.55), '#7ab4e0*', bevel=0)


def castle(m):
    """Fairy-tale castle on its crag (landmark)."""
    strata(m, (0, 0, 0), [((17, 13), -1), ((14, 11), 6), ((12, 9.4), 13), ((10.4, 8), 17)], [ROCK, ROCK2, ROCK], 12, 4, 0.14, '#6f9a58')
    W, B = '#f0ece4', '#3a5a8c'
    y = 16.6
    m.box((0, y + 4, 0), (6.5, 4, 4), W, bevel=0)
    gable(m, (0, y + 8, 0), 6.5, 4, 3.4, B, W, 0.4, 0.2)
    for x, z, r, h in ((-7, 3.6, 1.7, 13), (7, 3.2, 1.6, 15), (5.6, -4, 1.9, 21), (-5.4, -3.6, 1.4, 17), (0.4, 4.4, 1.2, 11)):
        m.cyl((x, y + h / 2, z), r, h / 2, W, 'y', 12)
        m.lathe([(r * 1.2, y + h - 0.9), (r * 1.25, y + h)], (x, 0, z), W, 'y', 12)
        m.cyl((x, y + h + r * 1.5, z), r * 1.35, r * 1.5, B, 'y', 12, r2=0.05)
        for k in range(1 if m.lod else 3):
            m.box((x, y + h * (0.35 + 0.22 * k), z + r), (0.22, 0.5, 0.06), '#ffd890+', bevel=0)
    for i in range(4):
        m.box((-4.4 + i * 2.9, y + 4.6, 4.04), (0.45, 1.0, 0.05), '#ffd890+', bevel=0)
    rock(m, (11, 1, 7), (4, 3.4, 3.6), ROCK, 8, top='#6f9a58')


def crag(m):
    strata(m, (0, 0, 0), [((8, 6), -1), ((6.6, 5), 4), ((5.4, 4.2), 9), ((3.4, 2.8), 14), ((1.4, 1.2), 17.5)], [ROCK, ROCK2, ROCK, SNOW], 10, 6, 0.2, SNOW)


def rocks(m):
    rock(m, (0, 0.7, 0), (1.9, 1.5, 1.6), ROCK, 3, top=ROCK2)
    rock(m, (1.8, 0.3, 0.7), (0.9, 0.7, 0.8), ROCK2, 6)


def pylon(m):
    """Cable-car pylon."""
    lattice(m, (0, 0, 0), 1.7, 0.6, 15, '#c8402c', 6, 0.13)
    m.box((0, 15.2, 0), (3.2, 0.25, 0.4), '#c8402c', bevel=0)
    for x in (-2.8, 2.8):
        m.cyl((x, 15.7, 0), 0.4, 0.12, '#33383f', 'x', 10)
        m.tube([(x, 16.0, -26), (x, 15.0, -13), (x, 16.0, 0), (x, 15.0, 13), (x, 16.0, 26)], 0.05, '#33383f', sides=3, caps=False)


def gondola(m):
    m.box((0, 1.3, 0), (1.0, 1.1, 1.3), '#e8402c*', bevel=0.28)
    m.box((0, 1.6, 0), (1.03, 0.5, 1.0), '#22384e*', bevel=0)
    m.box((0, 1.6, 0), (0.75, 0.5, 1.33), '#22384e*', bevel=0)
    m.box((0, 0.7, 0), (1.03, 0.1, 1.34), '#ffffff', bevel=0)
    m.tube([(0, 2.4, 0), (0, 3.4, 0.2), (0, 4.4, 0)], 0.08, '#33383f', sides=5)
    m.box((0, 4.5, 0), (0.12, 0.12, 0.6), '#33383f', bevel=0)


def hayrack(m):
    m.box((0, 1.5, 0), (2.4, 1.3, 1.6), '#a87a48', bevel=0)
    for i in range(0 if m.lod else 9):
        m.box((-2.3 + i * 0.57, 1.5, 1.62), (0.2, 1.28, 0.03), WOOD, bevel=0)
    for x in (-2.2, 2.2):
        for z in (-1.4, 1.4):
            m.box((x, 0.15, z), (0.2, 0.15, 0.2), ROCK2, bevel=0)
    gable(m, (0, 2.8, 0), 2.4, 1.6, 1.2, '#6a5a4c', WOOD, 0.5, 0.14)
    m.box((0, 1.2, 1.66), (0.55, 0.9, 0.03), '#e0c060', bevel=0)


def cow(m):
    W, K = '#fbf6ee', '#4a3428'
    m.ball((0, 1.15, 0), (0.48, 0.45, 0.95), W, segs=12, rings=7)
    m.ball((0.25, 1.3, -0.3), (0.3, 0.32, 0.36), K, segs=8, rings=5)
    m.ball((-0.3, 1.2, 0.35), (0.24, 0.28, 0.3), K, segs=8, rings=5)
    for x in (-0.28, 0.28):
        for z in (-0.6, 0.6):
            m.cyl((x, 0.38, z), 0.09, 0.38, W, 'y', 6)
    m.ball((0, 1.55, 1.1), (0.24, 0.27, 0.34), W, segs=9, rings=6)
    m.ball((0, 1.44, 1.38), (0.2, 0.16, 0.14), '#f0a8a0', segs=8, rings=5)
    for s in (1, -1):
        m.ball((s * 0.32, 1.68, 1.0), (0.17, 0.07, 0.08), K, segs=6, rings=4)
        m.tube([(s * 0.13, 1.78, 1.05), (s * 0.2, 1.98, 1.1)], [0.04, 0.01], '#e8dcc0', sides=5)
        m.ball((s * 0.13, 1.62, 1.38), 0.035, '#181818', segs=5, rings=3)
    m.cyl((0, 1.1, 1.15), 0.1, 0.1, '#e0b040!', 'y', 7, r2=0.06)
    m.tube([(0, 1.4, -0.93), (0.05, 0.8, -1.1)], [0.03, 0.05], K, sides=4)
    m.sharp = 60


def snowfence(m):
    """Roadside marker posts and planks."""
    for x in (-1.6, 0, 1.6):
        m.box((x, 0.7, 0), (0.08, 0.7, 0.08), WOOD, bevel=0)
        m.box((x, 1.46, 0), (0.1, 0.06, 0.1), SNOW, bevel=0)
    for y in (0.45, 0.8, 1.15):
        m.box((0, y, 0.1), (1.9, 0.08, 0.03), '#a87a48', bevel=0)


def lamp(m):
    """Timber post with an iron lantern."""
    m.box((0, 1.9, 0), (0.11, 1.9, 0.11), WOOD, bevel=0)
    m.box((0, 3.6, 0.45), (0.07, 0.07, 0.55), WOOD, bevel=0)
    m.box((0, 3.05, 0.85), (0.17, 0.24, 0.17), '#ffd070+', bevel=0)
    m.cyl((0, 3.42, 0.85), 0.28, 0.12, '#2a2c32', 'y', 6, r2=0.04)


def boulder(m):
    """Rolling rock: centred at its own height so it turns about its middle."""
    rock(m, (0, 1.5, 0), 1.55, ROCK, 6, 0.22, 2)


def logs(m):
    for x, y in ((-0.34, 0.2), (0.06, 0.2), (0.44, 0.2), (-0.14, 0.53), (0.25, 0.53), (0.06, 0.86)):
        m.cyl((x, y, 0), 0.19, 0.55, WOOD, 'z', 8, cap='#e0c090')


def milkcan(m):
    m.lathe([(0, 0), (0.27, 0), (0.29, 0.05), (0.29, 0.6), (0.17, 0.78), (0.17, 0.9), (0.22, 0.93), (0.22, 1.0), (0, 1.03)], (0, 0, 0), '#c8ccd4!', 'y', 12)
    for s in (1, -1):
        m.tube([(s * 0.26, 0.55, 0), (s * 0.38, 0.62, 0), (s * 0.26, 0.72, 0)], 0.025, '#c8ccd4!', sides=4)


def haybale(m):
    m.box((0, 0.36, 0), (0.62, 0.36, 0.4), '#e0c060', bevel=0.05)
    for x in (-0.3, 0.3):
        m.box((x, 0.36, 0), (0.03, 0.375, 0.415), WOOD, bevel=0)


def token_(m):
    # Edelweiss.
    petals = []
    for i in range(7):
        a = i / 7 * TAU + math.pi / 2
        c, s = math.cos(a), math.sin(a)
        petals.append([(c * u - s * v, s * u + c * v) for u, v in ((0.1, -0.05), (0.3, -0.11), (0.48, 0), (0.3, 0.11), (0.1, 0.05))])
    token(m, petals, '#3a8a5a*', '#ffffff!')
    for s in (1, -1):
        m.cyl((0, 0, s * 0.12), 0.11, 0.04, '#ffd040', 'z', 10)


def gate_(m):
    for s in (1, -1):
        m.box((s * 10.8, 4.3, 0), (0.5, 4.3, 0.5), WOOD, bevel=0.04)
        m.box((s * 10.8, 0.6, 0), (0.8, 0.6, 0.8), ROCK2, bevel=0.05)
        m.tube([(s * 10.4, 5.6, 0), (s * 8.4, 7.6, 0)], 0.2, WOOD, sides=6)
    m.box((0, 7.4, 0), (10.8, 1.0, 0.28), '#c8402c', bevel=0.04)
    gable(m, (0, 8.5, 0), 11.2, 0.9, 1.0, '#6a4630', WOOD, 0.35, 0.18)
    m.box((0, 8.45, 0), (11.2, 0.12, 0.6), WOOD, bevel=0)
    text(m, 'ALPINE LEGENDS', 0, 6.85, 0.34, 1.1, '#ffffff', depth=0.1)
    for x in (-9.4, 9.4):
        m.box((x, 7.4, 0.3), (0.5, 0.15, 0.03), '#ffffff', bevel=0)
        m.box((x, 7.4, 0.3), (0.15, 0.5, 0.03), '#ffffff', bevel=0)
    chequer(m, -10.2, 10.2, 5.6, 6.2, 0, 30)


PROPS = dict(fir_a=fir_a, fir_b=fir_b, fir_snow=fir_snow, chalet_a=chalet_a, chalet_b=chalet_b, church=church, castle=castle, crag=crag, rocks=rocks, pylon=pylon, gondola=gondola, hayrack=hayrack, cow=cow,
             snowfence=snowfence, lamp=lamp, boulder=boulder, logs=logs, milkcan=milkcan, haybale=haybale, token=token_, gate=gate_)
