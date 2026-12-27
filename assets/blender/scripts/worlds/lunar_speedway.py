"""Lunar Speedway: colony domes, landers, dishes and a ring station."""
from .parts import *

REG, REG2, WHITE, FOIL, NAVY = '#8c8a90', '#a8a6ac', '#eef0f6', '#e0a840!', '#2a3450'


def dome_a(m):
    """Glass garden dome with a green interior."""
    m.lathe([(7.4, 0), (7.6, 0.6), (7.2, 1.4), (6.6, 1.4)], (0, 0, 0), WHITE, 'y', 20)
    n = 5
    r = 6.6
    for j in range(n):
        a0, a1 = j / n * math.pi / 2, (j + 1) / n * math.pi / 2
        m.lathe([(r * math.cos(a0), 1.4 + r * 0.86 * math.sin(a0)), (r * math.cos(a1) if j < n - 1 else 0.001, 1.4 + r * 0.86 * math.sin(a1))], (0, 0, 0), '#4f8a7a*' if j < 2 else '#6aa0b8*', 'y', 14)
    if not m.lod:
        for i in range(7):
            a = i / 7 * TAU
            m.tube([(math.cos(a) * r * math.cos(t) * 1.01, 1.4 + r * 0.87 * math.sin(t), math.sin(a) * r * math.cos(t) * 1.01) for t in (0, 0.4, 0.8, 1.2, 1.55)], 0.09, WHITE, sides=4)
    m.lathe([(7.62, 0.75), (7.7, 0.85), (7.5, 0.95)], (0, 0, 0), '#50e0ff+', 'y', 20)
    m.box((0, 1.4, 7.6), (1.5, 1.4, 1.2), WHITE, bevel=0.25)
    m.box((0, 1.2, 8.82), (0.8, 1.0, 0.05), '#ffb040+', bevel=0)
    m.sharp = 20


def modules(m):
    """Habitat tubes joined by a hub."""
    for x, z, ax in ((-5, 0, 'x'), (5, 0, 'x'), (0, -5, 'z')):
        m.cyl((x, 2.0, z), 1.8, 3.0, WHITE, ax, 14)
        for d in (-1.6, 1.6):
            c = (x + d, 2.0, z) if ax == 'x' else (x, 2.0, z + d)
            m.lathe([(1.82, -0.14), (1.95, 0), (1.82, 0.14)], c, '#ff7a30', ax, 14)
    m.ball((0, 2.2, 0), 2.6, WHITE, segs=16, rings=10)
    m.cyl((0, 1.6, 2.4), 1.0, 0.5, NAVY, 'z', 12)
    m.cyl((0, 1.6, 2.95), 0.7, 0.04, '#ffd890+', 'z', 12)
    for x in (-5.6, -4.4, 4.4, 5.6):
        m.cyl((x, 2.4, 1.76), 0.36, 0.08, '#8ae0ff+', 'z', 10)
    for x in (-6.8, -3.2, 3.2, 6.8):
        m.box((x, 0.25, 0), (0.25, 0.3, 1.5), '#5a6074', bevel=0)
    m.tube([(0, 4.7, 0), (0, 7.4, 0)], 0.07, '#8a90a4', sides=4)
    m.ball((0, 7.5, 0), 0.18, '#ff4040+', segs=6, rings=4)


def lander(m):
    """Gold-foil descent stage and cabin."""
    m.cyl((0, 2.5, 0), 2.5, 0.9, FOIL, 'y', 8)
    m.cyl((0, 1.3, 0), 0.6, 0.5, '#4a4e5c', 'y', 10, r2=0.35)
    m.box((0, 4.5, 0), (1.5, 1.2, 1.3), '#c8ccd8', bevel=0.4)
    m.cyl((0, 5.6, 0.5), 0.9, 0.6, '#d8dce6', 'z', 12)
    m.box((0, 4.3, 1.33), (0.45, 0.5, 0.05), NAVY, bevel=0)
    for s in (1, -1):
        m.prism([(s * 0.35, 4.9), (s * 1.0, 5.1), (s * 0.5, 5.5)][::s], 1.32, 1.38, '#1a2238*', axis='z')
        for z in (1, -1):
            m.tube([(s * 1.7, 2.9, z * 1.7), (s * 3.2, 0.2, z * 3.2)], 0.1, FOIL, sides=5)
            m.tube([(s * 1.5, 1.7, z * 1.5), (s * 3.0, 0.5, z * 3.0)], 0.07, FOIL, sides=4)
            m.cyl((s * 3.25, 0.1, z * 3.25), 0.5, 0.08, '#c8ccd8', 'y', 10)
    m.tube([(1.2, 5.6, 0), (2.0, 7.2, 0)], 0.04, '#8a90a4', sides=4)
    m.lathe([(0.1, 0), (0.7, 0.35), (0.65, 0.4), (0, 0.1)], (2.0, 7.2, 0), WHITE, 'y', 10)
    m.sharp = 25


def rocket(m):
    """Moon freighter on its pad (landmark)."""
    m.cyl((0, 0.5, 0), 7.5, 0.5, '#5a6074', 'y', 8)
    m.lathe([(7.0, 1.02), (6.6, 1.06), (6.4, 1.02)], (0, 0, 0), '#ffb040+', 'y', 8)
    m.lathe([(1.6, 3.6), (2.7, 6), (2.9, 12), (2.7, 20), (1.9, 26), (0.8, 30), (0, 32)], (0, 0, 0), [WHITE, WHITE, WHITE, '#ff5a30', WHITE, '#ff5a30'], 'y', 18)
    for i in range(3):
        a = i / 3 * TAU + math.pi / 2
        c, s = math.cos(a), math.sin(a)
        p = [(2.6, 5.2), (2.8, 11), (5.4, 5.4), (5.8, 1.0), (5.0, 1.0), (4.6, 4.0)]
        v = [(c * u - s * k, y, s * u + c * k) for k in (-0.22, 0.22) for u, y in p]
        m._emit(v, [tuple(range(6)), tuple(range(11, 5, -1))] + [(j, (j + 1) % 6, 6 + (j + 1) % 6, 6 + j) for j in range(6)], '#ff5a30')
    m.lathe([(0.9, 4.2), (1.6, 2.2), (1.4, 2.2), (0.7, 4.0)], (0, 0, 0), '#4a4e5c', 'y', 14)
    for y in (15, 18, 22):
        m.cyl((0, y, 2.75 - (y - 15) * 0.06), 0.6, 0.12, '#8ae0ff+', 'z', 12)
        m.lathe([(0.6, 0), (0.78, 0.1), (0.6, 0.16)], (0, y, 2.75 - (y - 15) * 0.06), '#8a90a4', 'z', 12)
    lattice(m, (8.6, 1, 0), 1.0, 0.9, 24, '#c84028', 8, 0.12)
    for y in (13, 21):
        m.box((5.6, y, 0), (2.8, 0.2, 0.5), '#c84028', bevel=0)


def ring_station(m):
    """Spoked wheel station on tall legs (landmark)."""
    n = 14 if m.lod else 28
    R = 13
    m.tube([(math.cos(i / n * TAU) * R, 19, math.sin(i / n * TAU) * R) for i in range(n)], 1.9, WHITE, sides=10, closed=True)
    m.tube([(math.cos(i / n * TAU) * (R + 1.75), 19.2, math.sin(i / n * TAU) * (R + 1.75)) for i in range(n)], 0.3, '#8ae0ff+', sides=4, closed=True)
    for i in range(4):
        a = i / 4 * TAU + 0.4
        m.tube([(math.cos(a) * 2, 19, math.sin(a) * 2), (math.cos(a) * 12, 19, math.sin(a) * 12)], 0.6, '#c8ccd8', sides=7)
        m.tube([(math.cos(a) * 9, 18, math.sin(a) * 9), (math.cos(a) * 11.5, 0, math.sin(a) * 11.5)], [0.6, 0.9], '#7a8094', sides=7)
    m.lathe([(0, 14.5), (2.2, 15), (3.0, 17), (3.0, 21), (2.0, 23.5), (0.6, 25), (0, 25)], (0, 0, 0), [WHITE, WHITE, '#ff7a30', WHITE, WHITE, WHITE], 'y', 16)
    m.tube([(0, 25, 0), (0, 31, 0)], [0.2, 0.05], '#8a90a4', sides=5)
    m.ball((0, 31.2, 0), 0.35, '#ff4040+', segs=6, rings=4)


def dish(m):
    """Deep-space antenna tilted to the sky."""
    m.cyl((0, 1.6, 0), 1.7, 1.6, WHITE, 'y', 10, r2=1.1)
    m.box((0, 4.0, 0), (1.3, 1.0, 0.9), '#c8ccd8', bevel=0.15)
    r = [(0.4, -0.2), (2.2, 0.35), (3.9, 1.5), (5.0, 2.9), (4.8, 2.95), (3.7, 1.7), (2.1, 0.6), (0, 0.2)]
    m.lathe(r, (0, 5.4, 0.5), [WHITE, WHITE, WHITE, '#ff7a30', '#d8dce6', '#d8dce6', '#d8dce6'], 'y', 18, rot=(48, 0, 0))
    from mathutils import Matrix, Vector
    q = Matrix.Rotation(math.radians(48), 4, 'X')
    tip = q @ Vector((0, 4.6, 0)) + Vector((0, 5.4, 0.5))
    for k in range(3):
        a = k / 3 * TAU
        b = q @ Vector((math.cos(a) * 3.7, 1.6, math.sin(a) * 3.7)) + Vector((0, 5.4, 0.5))
        m.tube([tuple(b), tuple(tip)], 0.07, '#8a90a4', sides=4)
    m.ball(tuple(tip), 0.4, '#ff4040+', segs=8, rings=5)
    m.sharp = 40


def solar(m):
    """Tracking solar array."""
    for x in (-3.4, 0, 3.4):
        m.tube([(x, 0, 0), (x, 2.2, 0)], 0.12, '#8a90a4', sides=5)
        m.box((x, 2.6, 0), (1.55, 0.06, 1.7), '#1c3a8c*', rot=(38, 0, 0), bevel=0)
        if not m.lod:
            for k in (-0.75, 0, 0.75):
                m.box((x + k, 2.63, 0.02), (0.03, 0.06, 1.7), '#c8ccd8', rot=(38, 0, 0), bevel=0)
            m.box((x, 2.63, 0.02), (1.55, 0.06, 0.03), '#c8ccd8', rot=(38, 0, 0), bevel=0)


def rock_a(m):
    rock(m, (0, 1.6, 0), (3.6, 3.2, 3.0), REG, 4, 0.3, top=REG2)
    rock(m, (3.2, 0.5, 1.4), (1.5, 1.1, 1.3), '#7a787e', 8, top=REG2)


def rock_b(m):
    rock(m, (0, 0.6, 0), (1.7, 1.2, 1.5), REG2, 6)
    rock(m, (1.6, 0.25, 0.6), (0.8, 0.6, 0.7), REG, 9)
    rock(m, (-1.2, 0.2, 0.9), (0.6, 0.45, 0.6), REG, 12)


def crater(m):
    """Low crater rim."""
    n = 9 if m.lod else 16
    g = rng(5)
    j = [1 + (g.random() - 0.5) * 0.14 for _ in range(n)]
    loops = [[(math.cos(i / n * TAU) * r * j[i], y * (0.8 + 0.5 * j[(i * 3) % n] - 0.3), math.sin(i / n * TAU) * r * j[i]) for i in range(n)] for r, y in ((7, -0.4), (5.2, 1.3), (4.6, 1.4), (3.4, 0.1))]
    for k, c in ((0, REG), (1, REG2), (2, '#76747a')):
        m._emit(loops[k] + loops[k + 1], [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], c)
    m._emit(loops[3], [tuple(range(n))], '#6a686e')
    m.sharp = 25


def flag(m):
    m.tube([(0, 0, 0), (0, 3.6, 0)], 0.05, '#d8dce6', sides=5)
    m.tube([(0, 3.55, 0), (2.0, 3.55, 0)], 0.03, '#d8dce6', sides=4)
    n = 5
    v = [(k * 0.4, y, math.sin(k * 1.5) * 0.12) for y in (3.5, 2.3) for k in range(n + 1)]
    m._emit(v, [(k, k + 1, n + 2 + k, n + 1 + k) for k in range(n)], '#ff7a30')
    m.cyl((1.0, 2.9, 0.1), 0.32, 0.07, '#ffffff', 'z', 12)


def lamp(m):
    """Bollard light: a glowing column under a shade."""
    m.cyl((0, 0.2, 0), 0.45, 0.2, '#5a6074', 'y', 8)
    m.cyl((0, 2.0, 0), 0.11, 1.7, WHITE, 'y', 8)
    m.cyl((0, 3.9, 0), 0.2, 0.32, '#a8ecff+', 'y', 10)
    m.lathe([(0.75, 4.2), (0.7, 4.32), (0, 4.5)], (0, 0, 0), WHITE, 'y', 12)


def alien(m):
    """Small green neighbour, waving."""
    G = '#7ae05a'
    m.ball((0, 0.8, 0), (0.42, 0.6, 0.36), G, segs=11, rings=8)
    m.ball((0, 1.7, 0), (0.55, 0.45, 0.45), G, segs=12, rings=8)
    m.ball((0, 1.75, 0.34), (0.26, 0.27, 0.18), '#ffffff', segs=9, rings=6)
    m.ball((0, 1.75, 0.49), (0.12, 0.13, 0.08), '#181828', segs=7, rings=4)
    m.tube([(0.36, 1.0, 0), (0.75, 1.3, 0.1), (0.85, 1.85, 0.1)], 0.09, G, sides=6)
    m.tube([(-0.36, 1.0, 0), (-0.65, 0.7, 0.15)], 0.09, G, sides=6)
    for s in (1, -1):
        m.ball((s * 0.2, 0.12, 0.08), (0.17, 0.13, 0.24), G, segs=7, rings=4)
        m.tube([(s * 0.18, 2.05, 0), (s * 0.34, 2.45, 0)], 0.03, G, sides=4)
        m.ball((s * 0.35, 2.5, 0), 0.08, '#ffb040+', segs=6, rings=4)
    m.sharp = 60


def rover(m):
    """Six-wheeled rover that patrols the road (drives toward +z)."""
    m.box((0, 0.95, 0), (0.7, 0.24, 1.35), WHITE, bevel=0.07)
    m.box((0, 1.24, -0.3), (0.72, 0.05, 0.95), '#1c3a8c*', bevel=0)
    for s in (1, -1):
        for z in (-1.1, 0, 1.1):
            m.cyl((s * 0.95, 0.38, z), 0.38, 0.17, '#4a4e5c', 'x', 11)
            m.cyl((s * 1.13, 0.38, z), 0.16, 0.03, FOIL, 'x', 8)
        m.tube([(s * 0.75, 0.8, -1.1), (s * 0.8, 0.95, 0), (s * 0.75, 0.8, 1.1)], 0.06, '#8a90a4', sides=5)
    m.tube([(0, 1.2, 0.9), (0, 2.0, 1.0)], 0.06, '#8a90a4', sides=5)
    m.box((0, 2.1, 1.02), (0.32, 0.13, 0.13), WHITE, bevel=0.03)
    for x in (-0.17, 0.17):
        m.cyl((x, 2.1, 1.17), 0.08, 0.03, '#50e0ff+', 'z', 8)
    m.lathe([(0.05, 0), (0.42, 0.2), (0.38, 0.24), (0, 0.08)], (0.35, 1.7, -0.9), WHITE, 'y', 10)
    m.tube([(0.35, 1.2, -0.9), (0.35, 1.7, -0.9)], 0.04, '#8a90a4', sides=4)


def lasergate(m):
    for s in (1, -1):
        m.box((s * 2.5, 1.2, 0), (0.2, 1.2, 0.26), WHITE, bevel=0.06)
        m.box((s * 2.5, 1.2, 0.27), (0.08, 1.0, 0.02), '#ff4040+', bevel=0)
    for y in (0.5, 1.15, 1.8):
        m.cyl((0, y, 0), 0.055, 2.35, '#ff5a40+', 'x', 5)


def bouncer(m):
    """Launch plate."""
    m.cyl((0, 0.15, 0), 1.75, 0.15, '#4a4e5c', 'y', 8)
    m.cyl((0, 0.34, 0), 1.3, 0.05, '#50e0ff+', 'y', 8)
    for k in range(3):
        m.prism([(-0.7, 0.5 - k * 0.5), (0, 0.05 - k * 0.5), (0.7, 0.5 - k * 0.5), (0.7, 0.72 - k * 0.5), (0, 0.27 - k * 0.5), (-0.7, 0.72 - k * 0.5)], 0.39, 0.42, '#ffffff', axis='y')


def crate_(m):
    m.box((0, 0.45, 0), (0.45, 0.45, 0.45), WHITE, bevel=0.08)
    m.box((0, 0.45, 0), (0.47, 0.12, 0.47), '#ff7a30', bevel=0)
    m.box((0, 0.68, 0.46), (0.16, 0.06, 0.02), '#50e0ff+', bevel=0)


def tank(m):
    for x in (-0.3, 0.3):
        m.lathe([(0, 0), (0.2, 0.03), (0.26, 0.15), (0.26, 0.95), (0.18, 1.12), (0, 1.18)], (x, 0, 0), WHITE if x < 0 else '#50a0e0', 'y', 12)
        m.lathe([(0.265, 0.5), (0.28, 0.55), (0.265, 0.6)], (x, 0, 0), '#ff7a30', 'y', 12)
    m.tube([(-0.3, 1.15, 0), (-0.2, 1.35, 0), (0.2, 1.35, 0), (0.3, 1.15, 0)], 0.035, '#8a90a4', sides=4)


def cheese(m):
    """The moon is made of it, after all."""
    m.prism([(-0.55, -0.4), (0.6, 0), (-0.55, 0.4)], 0, 0.55, '#ffd040', axis='y', bevel=0.03)
    for x, y, z in ((-0.2, 0.35, 0.29), (0.1, 0.2, 0.2), (-0.4, 0.18, 0.36)):
        m.ball((x, y, z), 0.09, '#e0a020', segs=7, rings=4)


def token_(m):
    # Ringed planet.
    c = [(math.cos(i / 14 * TAU) * 0.26, math.sin(i / 14 * TAU) * 0.26) for i in range(14)]
    ring = []
    for i in range(12):
        a0, a1 = i / 12 * TAU, (i + 1) / 12 * TAU
        if 0.35 < (a0 % TAU) / math.pi < 0.6:
            continue
        def q(a, r):
            x, y = math.cos(a) * r, math.sin(a) * r * 0.32
            return (x * 0.92 - y * 0.39, x * 0.39 + y * 0.92)
        ring.append([q(a0, 0.4), q(a0, 0.5), q(a1, 0.5), q(a1, 0.4)])
    token(m, [c] + ring, '#4a3a9a*', '#d8e4ff!')


def gate_(m):
    for s in (1, -1):
        m.tube([(s * 11.4, 0, 0), (s * 11.0, 5, 0), (s * 9.4, 8.2, 0)], [0.9, 0.7, 0.55], WHITE, sides=10)
        m.lathe([(0.95, -0.2), (1.1, 0), (0.95, 0.2)], (s * 11.25, 2.2, 0), '#ff7a30', 'y', 12)
        m.ball((s * 9.2, 8.9, 0), 0.5, '#50e0ff+', segs=9, rings=6)
    m.box((0, 7.5, 0), (9.6, 1.0, 0.35), NAVY, bevel=0.2)
    m.box((0, 8.6, 0), (9.2, 0.12, 0.3), WHITE, bevel=0)
    m.box((0, 6.4, 0), (9.2, 0.12, 0.3), '#50e0ff+', bevel=0)
    text(m, 'LUNAR SPEEDWAY', 0, 7.0, 0.42, 1.05, '#ffffff+', depth=0.08)
    chequer(m, -10.2, 10.2, 5.6, 6.2, 0, 30)


PROPS = dict(dome_a=dome_a, modules=modules, lander=lander, rocket=rocket, ring_station=ring_station, dish=dish, solar=solar, rock_a=rock_a, rock_b=rock_b, crater=crater, flag=flag, lamp=lamp, alien=alien, rover=rover,
             lasergate=lasergate, bouncer=bouncer, crate=crate_, tank=tank, cheese=cheese, token=token_, gate=gate_)
