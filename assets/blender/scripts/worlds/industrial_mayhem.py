"""Industrial Mayhem: factories, stacked containers, cranes and presses."""
from .parts import *

STEEL, DARK, RUST, YEL = '#8a929e', '#33383f', '#a05632', '#f0b020'
BOX = ['#c8452e', '#2f6fa8', '#d89a2a', '#3f8a5c', '#7d8794']


def factory_a(m):
    """Saw-tooth roofed works with tall windows."""
    m.box((0, 5, 0), (14, 5, 8), '#8c5a48', bevel=0)
    m.box((0, 0.7, 0), (14.15, 0.7, 8.15), '#5a5e66', bevel=0)
    n = 4
    for i in range(n):
        x0 = -14 + i * 7
        m.prism([(x0, 10), (x0 + 7, 10), (x0 + 7, 13.6)], -8, 8, '#6c7480', axis='z')
        m.quad([(x0 + 7.05, 10.5, -7.4), (x0 + 7.05, 10.5, 7.4), (x0 + 7.05, 13.1, 7.4), (x0 + 7.05, 13.1, -7.4)][::-1], '#cfe8f4*')
    for i in range(3 if m.lod else 6):
        x = -11.6 + i * (4.64 if not m.lod else 11.6)
        m.box((x, 5.6, 8.05), (1.4, 2.6, 0.06), '#ffd890+' if i % 3 else '#26303c*', bevel=0)
        if not m.lod:
            for k in (-0.7, 0, 0.7):
                m.box((x + k, 5.6, 8.14), (0.05, 2.6, 0.03), DARK, bevel=0)
            for k in (-0.9, 0.9):
                m.box((x, 5.6 + k, 8.14), (1.4, 0.05, 0.03), DARK, bevel=0)
    m.tube([(11, 0, -3), (11, 24, -3)], [1.2, 0.85], '#8c5a48', sides=12)
    for y in (18, 20.5, 23):
        m.lathe([(1.02, y - 0.5), (1.06, y), (1.0, y + 0.5)], (11, 0, -3), '#efe8dc', 'y', 12)


def factory_b(m):
    """Refinery block wrapped in pipes and walkways."""
    m.box((0, 6, -1), (7, 6, 5), '#5c6672', bevel=0.1)
    m.box((-3, 14, -1), (3.4, 2.4, 4), '#6c7682', bevel=0.1)
    windows(m, (0, 6, -1), (7, 6, 5), ['#ffd890+'], rng(4), floor=4, bay=3, lit=0.35, base=1.5, faces=('+z', '+x', '-x'))
    for i, (x, c) in enumerate(((-5.6, RUST), (-4.6, YEL), (3.2, STEEL), (4.4, RUST))):
        m.tube([(x, 0, 5.2), (x, 9 + i, 5.2), (x, 10 + i, 4.2), (x, 10 + i, 0)], 0.32, c, sides=8)
        if not m.lod:
            for y in (2, 5, 8):
                m.lathe([(0.33, -0.12), (0.45, -0.12), (0.45, 0.12), (0.33, 0.12)], (x, y, 5.2), STEEL, 'y', 8)
    m.box((0, 7.4, 4.9), (7.2, 0.1, 1.0), DARK, bevel=0)
    m.tube([(-7.1, 8.4, 5.8), (7.1, 8.4, 5.8)], 0.05, YEL, sides=4)
    for i in range(2 if m.lod else 8):
        m.box((-7 + i * (2 if not m.lod else 14), 7.9, 5.8), (0.04, 0.5, 0.04), YEL, bevel=0)
    m.cyl((4, 14.5, -2), 1.1, 2.5, STEEL, 'y', 12)
    m.tube([(4, 17, -2), (4, 25, -2)], [0.5, 0.35], '#c8ccd4', sides=8)
    m.ball((4, 25.2, -2), 0.3, '#ff4030+', segs=6, rings=4)


def _container(m, x, y, z, c, L=6.1, yaw=0):
    m.box((x, y + 1.3, z), (L / 2, 1.27, 1.2), c, bevel=0, rot=(0, yaw, 0))
    if m.lod:
        return
    a = math.radians(yaw)
    n = 11
    for i in range(n):
        u = -L / 2 + 0.4 + i * (L - 0.8) / (n - 1)
        for s in (1, -1):
            m.box((x + u * math.cos(a) + s * 1.21 * math.sin(a), y + 1.3, z - u * math.sin(a) + s * 1.21 * math.cos(a)), (0.11, 1.12, 0.05), c, bevel=0, rot=(0, yaw, 0))
    for s in (1, -1):
        m.box((x + s * (L / 2 + 0.02) * math.cos(a), y + 1.3, z - s * (L / 2 + 0.02) * math.sin(a)), (0.03, 1.1, 0.03), '#dfe4ea', bevel=0, rot=(0, yaw, 0))


def containers_a(m):
    """Neat stack, two by three."""
    for i, (x, y, c) in enumerate(((-3.2, 0, 0), (3.2, 0, 1), (-3.2, 2.6, 2), (3.2, 2.6, 3), (-2.6, 5.2, 4))):
        _container(m, x, y, 0, BOX[c])
    _container(m, 0, 0, -2.6, BOX[3])
    _container(m, -3, 2.6, -2.6, BOX[0])


def containers_b(m):
    """Untidy stack with one hanging over."""
    _container(m, 0, 0, 0, BOX[2])
    _container(m, 0.6, 2.6, 0.2, BOX[0], yaw=9)
    _container(m, -1.0, 5.2, 0, BOX[1], yaw=-14)
    _container(m, 1, 0, -2.7, BOX[4])


def crane(m):
    """Ship-to-shore gantry crane (landmark)."""
    for x in (-7, 7):
        for z in (-5, 5):
            m.box((x, 11, z), (0.55, 11, 0.55), YEL, bevel=0)
        m.box((x, 16, 0), (0.4, 0.5, 5), YEL, bevel=0)
        m.tube([(x, 2, -5), (x, 15.6, 5)], 0.22, YEL, sides=4)
    for z in (-5, 5):
        m.box((0, 21.6, z), (7.6, 0.6, 0.5), YEL, bevel=0)
        m.box((0, 1.0, z), (8, 0.5, 0.7), DARK, bevel=0)
    for x in (-1.4, 1.4):
        m.box((x, 23, 6), (0.35, 0.7, 20), YEL, bevel=0)
    n = 3 if m.lod else 9
    for i in range(n):
        z = -13 + i * 38 / (n - 1)
        m.box((0, 23, z), (1.5, 0.2, 0.2), DARK, bevel=0)
    m.tube([(0, 22, -3), (0, 33, -1)], 0.5, YEL, sides=6)
    for z in (24, 10, -13):
        for x in (-1.2, 1.2):
            m.tube([(0, 32.6, -1), (x, 23.6, z)], 0.09, DARK, sides=4)
    m.box((0, 21.2, 9), (1.3, 1.1, 1.5), '#e8ecf2')
    m.box((0, 21.0, 10.55), (1.0, 0.7, 0.05), '#22303e*', bevel=0)
    m.box((0, 24.8, -10), (1.9, 1.6, 2.6), STEEL)
    for x in (-0.6, 0.6):
        m.tube([(x, 22.5, 16), (x, 13, 16)], 0.05, DARK, sides=4)
    _container(m, 0, 10.2, 16, BOX[0])
    m.ball((0, 33.4, -1), 0.35, '#ff4030+', segs=6, rings=4)


def silos(m):
    for x, h, c in ((-3.2, 13, '#c8ccd4'), (0.6, 15, '#d8dce2'), (4.4, 12, '#c8ccd4')):
        m.lathe([(1.8, 0), (1.8, h), (1.2, h + 1.4), (0.3, h + 1.9), (0, h + 1.9)], (x, 0, 0), c, 'y', 14)
        for y in ((h * 0.5,) if m.lod else (h * 0.25, h * 0.5, h * 0.75)):
            m.lathe([(1.81, y - 0.12), (1.9, y), (1.81, y + 0.12)], (x, 0, 0), STEEL, 'y', 14)
    m.box((0.6, 16.6, 0), (6.5, 0.35, 0.6), YEL, bevel=0)
    m.tube([(-3.2, 14.5, 0), (-3.2, 16.4, 0)], 0.3, DARK, sides=6)
    m.tube([(4.4, 13.5, 0), (4.4, 16.4, 0)], 0.3, DARK, sides=6)


def sphere_tank(m):
    m.ball((0, 5.4, 0), 4.2, '#e8ecf2*', segs=18, rings=11)
    m.lathe([(4.23, -0.18), (4.36, 0), (4.23, 0.18)], (0, 5.4, 0), '#e0452e', 'y', 18)
    for i in range(6):
        a = i / 6 * TAU
        m.tube([(math.cos(a) * 3.9, 0, math.sin(a) * 3.9), (math.cos(a) * 3.8, 4.6, math.sin(a) * 3.8)], 0.22, STEEL, sides=6)
    m.tube([(0, 9.6, 0), (0, 10.4, 0), (3, 10.4, 0), (4.6, 8, 0), (4.6, 0, 0)], 0.16, YEL, sides=6)
    m.sharp = 40


def cooling(m):
    """Cooling tower with steam-white rim (landmark)."""
    prof = [(11, 0), (9.6, 5), (8.2, 11), (7.4, 17), (7.2, 21), (7.6, 26), (8.0, 28)]
    m.lathe(prof + [(7.6, 28), (7.0, 22)], (0, 0, 0), ['#b8bcc4', '#b0b4bc', '#b8bcc4', '#b0b4bc', '#e0452e', '#f0f2f6', '#f0f2f6', '#5a5e66'], 'y', 22)
    for i in range(0 if m.lod else 11):
        a = i / 11 * TAU
        m.box((math.cos(a) * 10.9, 0.9, math.sin(a) * 10.9), (0.5, 0.9, 1.0), DARK, rot=(0, -math.degrees(a), 0), bevel=0)
    m.sharp = 40


def pipes(m):
    """Pipe rack."""
    for x in (-5, 0, 5):
        for z in (-0.9, 0.9):
            m.box((x, 2.4, z), (0.14, 2.4, 0.14), DARK, bevel=0)
        for y in (3.0, 4.5):
            m.box((x, y, 0), (0.12, 0.12, 1.2), DARK, bevel=0)
    for y, z, r, c in ((3.45, -0.6, 0.3, RUST), (3.4, 0.1, 0.25, YEL), (3.45, 0.75, 0.28, STEEL), (4.95, -0.4, 0.3, '#3f8a5c'), (4.95, 0.45, 0.3, STEEL)):
        m.tube([(-7, y, z), (7, y, z)], r, c, sides=8)
        if not m.lod:
            for x in (-3, 3):
                m.lathe([(r, -0.12), (r + 0.12, -0.12), (r + 0.12, 0.12), (r, 0.12)], (x, y, z), STEEL, 'x', 8)
    m.tube([(3.4, 3.4, 1.0), (3.4, 1.2, 1.3)], 0.1, YEL, sides=5)
    m.lathe([(0.42, -0.05), (0.5, 0), (0.42, 0.05)], (3.4, 1.7, 1.55), '#e0452e', 'z', 12)


def floodlight(m):
    m.box((0, 0.3, 0), (0.45, 0.3, 0.45), YEL, bevel=0.04)
    m.tube([(0, 0.5, 0), (0, 7.6, 0)], [0.13, 0.09], STEEL, sides=7)
    m.box((0, 7.7, 0.15), (1.0, 0.08, 0.08), DARK, bevel=0)
    for x in (-0.65, 0.65):
        m.box((x, 7.75, 0.4), (0.4, 0.28, 0.14), DARK, rot=(28, 0, 0), bevel=0.02)
        m.box((x, 7.68, 0.56), (0.34, 0.22, 0.02), '#fff0c8+', rot=(28, 0, 0), bevel=0)


def conveyor(m):
    """Inclined conveyor feeding a coal heap."""
    m.box((0, 5, -2), (0.9, 0.25, 9.5), STEEL, rot=(-24, 0, 0), bevel=0)
    m.box((0, 5.3, -2), (0.7, 0.1, 9.5), '#1e2024', rot=(-24, 0, 0), bevel=0)
    for z, h in ((-8, 2.3), (-2, 4.7), (4, 7.2)):
        for x in (-0.8, 0.8):
            m.tube([(x * 1.8, 0, z), (x, h, z)], 0.1, YEL, sides=4)
    rock(m, (0, 0.4, 8.6), (4.2, 3.2, 3.6), '#2c2e34', 5, 0.16)


def forklift(m):
    """Forklift that shuttles across (drives toward +z)."""
    m.box((0, 0.85, -0.3), (0.62, 0.42, 1.0), YEL + '*', bevel=0.08)
    m.box((0, 0.95, -1.15), (0.6, 0.5, 0.3), DARK, bevel=0.1)
    for x in (-0.56, 0.56):
        for z in (0.45, -0.85):
            m.tube([(x, 1.2, z), (x, 2.3, z * 0.8)], 0.05, DARK, sides=4)
        m.cyl((x, 0.36, 0.45), 0.36, 0.14, '#16171a', 'x', 12)
        m.cyl((x, 0.3, -0.95), 0.3, 0.13, '#16171a', 'x', 12)
    m.box((0, 2.33, -0.2), (0.62, 0.05, 0.72), DARK, bevel=0)
    for x in (-0.36, 0.36):
        m.box((x, 1.5, 0.92), (0.06, 1.5, 0.08), DARK, bevel=0)
        m.box((x, 0.34, 1.55), (0.09, 0.04, 0.6), STEEL, bevel=0)
    crate(m, 0.55, '#b88a54', '#7a5a34', (0, 0.4, 1.65))
    m.ball((0, 2.48, -0.2), 0.12, '#ffb020+', segs=7, rings=4)
    m.box((0, 1.5, -0.35), (0.25, 0.32, 0.18), '#e06a2a', bevel=0.05)
    m.ball((0, 1.98, -0.33), 0.17, '#ffd020', segs=8, rings=5)


def hook(m):
    """Crane hook with a hanging steel load; origin at the road, cable up."""
    m.box((0, 1.1, 0), (1.35, 0.6, 1.0), RUST, bevel=0.03)
    for x in (-0.9, 0, 0.9):
        m.box((x, 1.1, 0), (0.12, 0.66, 1.06), YEL, bevel=0)
    for x in (-1.1, 1.1):
        m.tube([(x, 1.7, 0), (0, 3.3, 0)], 0.06, DARK, sides=4)
    m.box((0, 3.6, 0), (0.28, 0.4, 0.2), YEL, bevel=0.05)
    m.tube([(0, 3.9, 0), (0, 13, 0)], 0.07, DARK, sides=4)


def press(m):
    """Stamping press head: rises and slams."""
    m.box((0, 0.55, 0), (1.9, 0.55, 1.5), STEEL, bevel=0.08)
    m.box((0, 0.12, 0), (1.95, 0.12, 1.55), YEL, bevel=0)
    for i in range(6):
        m.box((-1.6 + i * 0.64, 0.12, 1.57), (0.16, 0.12, 0.01), '#1c1e22', bevel=0)
    m.box((0, 1.3, 0), (1.3, 0.25, 1.0), DARK)
    m.cyl((0, 5.5, 0), 0.5, 4.2, '#c8ccd4!', 'y', 12)


def press_frame(m):
    """Fixed frame that a press runs in."""
    for s in (1, -1):
        m.box((s * 9.6, 5.2, 0), (0.7, 5.2, 1.5), '#5c6672', bevel=0.06)
        m.box((s * 9.6, 5.2, 1.55), (0.3, 4.6, 0.05), YEL, bevel=0)
        m.ball((s * 9.6, 7.4, 1.7), 0.25, '#ff4030+', segs=7, rings=4)
    m.box((0, 10.4, 0), (10.4, 0.9, 1.7), '#5c6672', bevel=0.06)
    m.box((0, 9.4, 0), (2.4, 0.5, 1.7), YEL, bevel=0)


def pallet(m):
    for y in (0.08, 0.3, 0.52):
        for i in range(4):
            m.box((-0.42 + i * 0.28, y + 0.07, 0), (0.11, 0.025, 0.5), '#b88a54', bevel=0)
        for z in (-0.42, 0, 0.42):
            m.box((0, y, z), (0.52, 0.05, 0.05), '#8a6238', bevel=0)


def drum_(m):
    drum(m, 0.34, 1.0, '#2f6fa8', '#d8dce2')


def drums(m):
    drum(m, 0.34, 1.0, '#e0452e', '#f0f2f6', (-0.36, 0, 0))
    drum(m, 0.34, 1.0, '#f0b020', '#33383f', (0.36, 0, 0.1))


def barrier(m):
    m.prism([(-0.35, 0), (0.35, 0), (0.3, 0.2), (0.12, 0.35), (0.09, 0.9), (-0.09, 0.9), (-0.12, 0.35), (-0.3, 0.2)], -1.2, 1.2, '#c0c4cc')
    for i in range(3):
        m.box((-0.8 + i * 0.8, 0.66, 0.12), (0.2, 0.12, 0.02), '#e0452e', bevel=0)


def token_(m):
    # Cog.
    out = []
    for i in range(8):
        a = i / 8 * TAU
        c, s = math.cos(a), math.sin(a)
        out.append([(c * 0.3 - s * v, s * 0.3 + c * v) if u == 0 else (c * 0.47 - s * v, s * 0.47 + c * v) for u, v in ((0, -0.09), (1, -0.06), (1, 0.06), (0, 0.09))])
    ring = [[(math.cos(i / 8 * TAU) * 0.18, math.sin(i / 8 * TAU) * 0.18), (math.cos(i / 8 * TAU) * 0.33, math.sin(i / 8 * TAU) * 0.33), (math.cos((i + 1) / 8 * TAU) * 0.33, math.sin((i + 1) / 8 * TAU) * 0.33), (math.cos((i + 1) / 8 * TAU) * 0.18, math.sin((i + 1) / 8 * TAU) * 0.18)] for i in range(8)]
    token(m, ring + out, '#e07a20*', '#dfe4ea!')


def gate_(m):
    for s in (1, -1):
        lattice(m, (s * 10.9, 0, 0), 0.6, 0.6, 9.4, YEL, 6, 0.1)
        m.ball((s * 10.9, 9.8, 0), 0.32, '#ff8020+', segs=8, rings=5)
    m.box((0, 7.4, 0), (10.3, 1.1, 0.35), DARK, bevel=0.05)
    for y in (6.2, 8.6):
        for i in range(8 if m.lod else 20):
            w = 10.3 / (8 if m.lod else 20)
            m.box((-10.3 + w + i * 2 * w, y, 0), (w, 0.14, 0.4), YEL if i % 2 else '#1c1e22', bevel=0)
    text(m, 'MAYHEM WORKS', 0, 6.85, 0.4, 1.15, YEL, depth=0.1)
    chequer(m, -10.2, 10.2, 5.4, 6.0, 0, 30)


PROPS = dict(factory_a=factory_a, factory_b=factory_b, containers_a=containers_a, containers_b=containers_b, crane=crane, silos=silos, sphere_tank=sphere_tank, cooling=cooling, pipes=pipes, floodlight=floodlight,
             conveyor=conveyor, forklift=forklift, hook=hook, press=press, press_frame=press_frame, pallet=pallet, drum=drum_, drums=drums, barrier=barrier, token=token_, gate=gate_)
