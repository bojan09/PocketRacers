"""Retro Arcade City: neon wireframes, giant cassettes, pixel blocks."""
from .parts import *

NIGHT = True
PINK, CYAN, PURP, YELL, NAVY = '#ff3ab4+', '#28e8ff+', '#9a5cff+', '#ffe04a+', '#1a1038'


def wire(m, pts, edges, t, mat):
    for a, b in edges:
        m.tube([pts[a], pts[b]], t, mat, sides=4, caps=False)


def pyramid(m):
    """Dark pyramid with glowing edges and rungs (landmark)."""
    w, h = 13, 19
    base = [(-w, 0, -w), (w, 0, -w), (w, 0, w), (-w, 0, w)]
    m._emit([(x * 0.985, y, z * 0.985) for x, y, z in base] + [(0, h * 0.985, 0)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], NAVY + '*')
    p = base + [(0, h, 0)]
    wire(m, p, [(0, 1), (1, 2), (2, 3), (3, 0), (0, 4), (1, 4), (2, 4), (3, 4)], 0.22, PINK)
    for k in range(1, 3 if m.lod else 7):
        t = k / (3 if m.lod else 7)
        q = [(x * (1 - t) * 1.004, h * t, z * (1 - t) * 1.004) for x, _, z in base]
        wire(m, q, [(0, 1), (1, 2), (2, 3), (3, 0)], 0.09, CYAN)
    m.ball((0, h + 2.4, 0), 1.3, YELL, segs=10, rings=7)


def cube_tower(m):
    """Offset neon-edged cubes."""
    y = 0
    for i, (s, x, z, c) in enumerate(((4.4, 0, 0, PURP), (3.6, 0.8, -0.4, CYAN), (4.0, -0.6, 0.4, PINK), (3.0, 0.4, 0, YELL), (2.2, -0.2, 0.2, CYAN))):
        m.box((x, y + s, z), (s, s, s), NAVY + '*', bevel=0)
        e = s * 1.005
        q = [(x + a * e, y + s + b * e, z + d * e) for b in (-1, 1) for a, d in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        wire(m, q, [(0, 1), (1, 2), (2, 3), (3, 0), (4, 5), (5, 6), (6, 7), (7, 4), (0, 4), (1, 5), (2, 6), (3, 7)], 0.13, c)
        if not m.lod:
            g = rng(i)
            for _ in range(9):
                a, b = g.randint(-2, 2) * s * 0.36, g.randint(-2, 2) * s * 0.36
                m.box((x + a, y + s + b, z + s * 1.004), (s * 0.12, s * 0.12, 0.03), c, bevel=0)
        y += 2 * s


def bar_tower(m):
    """Building shaped like a spectrum analyser."""
    g = rng(12)
    for i in range(5):
        x = -6 + i * 3
        n = 4 + (i * 7) % 5 + g.randint(0, 3)
        m.box((x, n * 1.35 + 0.4, 0), (1.35, n * 1.35 + 0.4, 2.4), NAVY + '*', bevel=0)
        for k in range(0, n, 2 if m.lod else 1):
            c = CYAN if k < n * 0.5 else PURP if k < n * 0.75 else PINK
            m.box((x, 1.2 + k * 2.7, 2.45), (1.1, 0.95, 0.05), c, bevel=0)


def neon_palm(m):
    """Palm drawn in neon tubes."""
    pts = [(0.9 * (t ** 1.6), 7 * t, 0) for t in (0, 0.25, 0.5, 0.75, 1)]
    m.tube(pts, 0.14, PINK, sides=5)
    for i in range(7):
        a = math.pi * (-0.12 + 1.24 * i / 6)
        c, s = math.cos(a), math.sin(a)
        for z in ((0,) if m.lod else (-0.8, 0.8)):
            m.tube([(0.9, 7, 0), (0.9 + c * 1.5, 7 + s * 1.2 + 0.5, z * 0.7), (0.9 + c * 2.9, 7 + s * 1.3 - 0.7, z * 1.6)], 0.075, CYAN, sides=4)


def cassette(m):
    """Colossal cassette standing on edge (landmark)."""
    m.box((0, 7.5, 0), (11.5, 7.2, 1.0), '#ff8a3c*', bevel=0.35)
    m.box((0, 8.4, 1.0), (9.6, 4.6, 0.12), '#fff0d0', bevel=0.05)
    for y, c in ((12.2, '#ff3ab4'), (11.5, '#ffb020'), (10.8, '#28c8e8')):
        m.box((0, y, 1.14), (9.4, 0.28, 0.03), c, bevel=0)
    m.box((0, 7.2, 1.14), (5.6, 1.7, 0.05), '#2a1a3a', bevel=0)
    for x in (-3.5, 3.5):
        m.cyl((x, 7.2, 1.25), 1.35, 0.1, '#ffffff', 'z', 16)
        for k in range(6):
            a = k / 6 * TAU
            m.box((x + math.cos(a) * 0.85, 7.2 + math.sin(a) * 0.85, 1.38), (0.28, 0.12, 0.05), '#2a1a3a', rot=(0, 0, math.degrees(a)), bevel=0)
    m.box((0, 7.2, 1.22), (1.6, 1.0, 0.04), '#6a3a8a', bevel=0)
    m.prism([(-7, 0.4), (7, 0.4), (6.2, 3.0), (-6.2, 3.0)], 0.9, 1.4, '#e8702c', axis='z')
    for s in (1, -1):
        m.box((s * 8.8, 0.8, 0), (1.6, 0.8, 1.8), NAVY, bevel=0.1)


def joystick(m):
    """Giant joystick and buttons (landmark)."""
    m.box((0, 1.6, 0), (8, 1.6, 5.5), '#2a2050*', bevel=0.4)
    m.box((0, 0.4, 0), (8.2, 0.12, 5.7), CYAN, bevel=0)
    m.lathe([(2.2, 0), (1.9, 0.6), (0.7, 1.0), (0.7, 0)], (-3.4, 3.2, 0), '#14102a', 'y', 16)
    m.tube([(-3.4, 3.6, 0), (-2.8, 10.4, 0.6)], [0.5, 0.42], '#c8ccd8!', sides=9)
    m.ball((-2.7, 11.6, 0.7), 2.1, '#ff3050*', segs=16, rings=10)
    for x, z, c in ((2.4, 1.8, YELL), (5.0, 0.6, PINK), (2.6, -1.8, CYAN), (5.4, -2.6, PURP)):
        m.cyl((x, 3.5, z), 1.05, 0.35, c, 'y', 16, r2=0.95)
        m.lathe([(1.15, 0), (1.3, 0.15), (1.15, 0.2)], (x, 3.2, z), '#14102a', 'y', 16)


def cabinet(m):
    """Man-high arcade machine, twice life size."""
    p = [(-1.4, 0), (1.2, 0), (1.2, 1.9), (1.7, 2.2), (1.7, 2.5), (0.8, 2.9), (0.5, 4.4), (1.2, 4.7), (1.2, 5.5), (-1.4, 5.5)]
    m.prism(p, -1.4, 1.4, '#3a2a78*', bevel=0.05)
    for s in (1, -1):
        m.prism([(z * 0.94, y * 0.985 + 0.04) for z, y in p], s * 1.41, s * 1.45, '#ff3ab4', bevel=0)
    m.quad([(-1.2, 3.0, 0.82), (1.2, 3.0, 0.82), (1.2, 4.3, 0.55), (-1.2, 4.3, 0.55)], CYAN, thick=0.03)
    m.box((0, 5.1, 1.22), (1.3, 0.34, 0.03), YELL, bevel=0)
    text(m, 'PLAY', 0, 4.84, 1.28, 0.55, '#3a1060', depth=0.04)
    m.tube([(-0.6, 2.5, 1.35), (-0.6, 2.9, 1.4)], 0.05, '#c8ccd8', sides=5)
    m.ball((-0.6, 3.0, 1.42), 0.13, '#ff3050', segs=8, rings=5)
    for x, c in ((0.2, PINK), (0.55, YELL), (0.9, CYAN)):
        m.cyl((x, 2.55, 1.35), 0.12, 0.05, c, 'y', 8)
    m.box((0, 1.0, 1.21), (0.5, 0.55, 0.03), '#14102a', bevel=0)


def boombox(m):
    m.box((0, 1.6, 0), (2.8, 1.5, 0.6), '#d8dce8*', bevel=0.12)
    for s in (1, -1):
        m.cyl((s * 1.75, 1.45, 0.62), 0.95, 0.06, '#1c1830', 'z', 18)
        m.lathe([(0.95, 0), (1.05, 0.06), (0.95, 0.12)], (s * 1.75, 1.45, 0.62), PINK, 'z', 18)
        m.cyl((s * 1.75, 1.45, 0.7), 0.35, 0.06, CYAN, 'z', 12)
    m.box((0, 1.2, 0.62), (0.62, 0.4, 0.04), '#1c1830', bevel=0)
    for i in range(5):
        m.box((-0.52 + i * 0.26, 2.05 + 0.1 * ((i * 3) % 4) * 0.5, 0.63), (0.09, 0.12 + 0.05 * ((i * 3) % 4), 0.02), YELL, bevel=0)
    m.tube([(-2.2, 3.0, 0), (-2.2, 3.7, 0), (2.2, 3.7, 0), (2.2, 3.0, 0)], 0.12, '#1c1830', sides=6)
    m.tube([(2.4, 3.1, -0.4), (3.6, 5.6, -0.4)], 0.04, '#c8ccd8', sides=4)


def grid_sphere(m):
    """Wire globe on a plinth."""
    m.box((0, 0.8, 0), (2.4, 0.8, 2.4), NAVY + '*', bevel=0.1)
    m.box((0, 1.62, 0), (2.45, 0.06, 2.45), PINK, bevel=0)
    m.ball((0, 5.6, 0), 3.2, NAVY + '*', segs=14, rings=9)
    n = 10 if m.lod else 20
    for i in range(2 if m.lod else 4):
        a = i / (2 if m.lod else 4) * math.pi
        m.tube([(math.cos(a) * math.cos(k / n * TAU) * 3.26, 5.6 + math.sin(k / n * TAU) * 3.26, math.sin(a) * math.cos(k / n * TAU) * 3.26) for k in range(n)], 0.07, CYAN, sides=4, closed=True)
    for h in (-1.8, 0, 1.8):
        r = math.sqrt(3.26 ** 2 - h * h)
        m.tube([(math.cos(k / n * TAU) * r, 5.6 + h, math.sin(k / n * TAU) * r) for k in range(n)], 0.07, CYAN, sides=4, closed=True)


def tetro(m):
    """Falling-block sculpture."""
    s = 1.0
    for cells, c in ((((0, 0), (1, 0), (2, 0), (1, 1)), '#9a5cff'), (((3, 0), (3, 1), (3, 2), (4, 0)), '#ff8a3c'), (((0, 1), (0, 2), (1, 2), (1, 3)), '#28c8e8'), (((2, 1), (2, 2), (2, 3), (2, 4)), '#ff3ab4')):
        for x, y in cells:
            m.box(((x - 2) * 2 * s, s + y * 2 * s, 0), (s * 0.95, s * 0.95, s * 0.95), c + '*', bevel=0.12)
            if not m.lod:
                m.box(((x - 2) * 2 * s, s + y * 2 * s, s * 0.96), (s * 0.55, s * 0.55, 0.03), c + '+', bevel=0)


def lamp(m):
    """Zig-zag neon street light."""
    m.box((0, 0.2, 0), (0.3, 0.2, 0.3), NAVY, bevel=0.03)
    m.tube([(0, 0.3, 0), (0, 2.2, 0), (0.5, 2.8, 0), (-0.1, 3.6, 0), (0.4, 4.4, 0), (0, 5.2, 0), (0, 6.2, 1.2)], 0.07, PURP, sides=5)
    m.ball((0, 6.1, 1.35), 0.32, YELL, segs=9, rings=6)


def ghost(m):
    """Friendly sheet ghost with a party hat, drifting across the road."""
    n = 12
    G = '#c8f4ff+'
    m.lathe([(0.55, 0.3), (0.85, 0.7), (0.9, 1.4), (0.75, 2.0), (0.4, 2.35), (0, 2.42)], (0, 0, 0), G, 'y', n)
    m.tube([(0, 0.6, -0.1), (0.1, 0.25, -0.7), (-0.1, 0.35, -1.3)], [0.5, 0.3, 0.04], G, sides=7)
    for s in (1, -1):
        m.tube([(s * 0.75, 1.3, 0.1), (s * 1.25, 1.6, 0.35), (s * 1.35, 2.0, 0.45)], [0.2, 0.17, 0.08], G, sides=6)
        m.ball((s * 0.3, 1.72, 0.72), (0.13, 0.2, 0.1), '#24145a', segs=7, rings=5)
        m.ball((s * 0.52, 1.42, 0.7), (0.12, 0.07, 0.06), PINK, segs=6, rings=4)
    m.ball((0, 1.36, 0.8), (0.16, 0.12, 0.08), '#24145a', segs=7, rings=4)
    m.cyl((0.12, 2.68, 0), 0.32, 0.36, PINK, 'y', 9, r2=0.02)
    m.ball((0.12, 3.08, 0), 0.1, YELL, segs=6, rings=4)


def zap(m):
    """Lightning fence; only solid while it is on."""
    for s in (1, -1):
        m.box((s * 2.3, 0.7, 0), (0.18, 0.7, 0.24), NAVY + '*', bevel=0.04)
        m.ball((s * 2.3, 1.6, 0), 0.28, CYAN, segs=9, rings=6)
    for y, z in ((0.6, 0.05), (1.2, -0.05)):
        m.tube([(-2.2 + i * 0.4, y + (0.2 if i % 2 else -0.2), z) for i in range(12)], 0.05, YELL, sides=4)


def bouncer(m):
    """Pinball bumper."""
    m.cyl((0, 0.18, 0), 1.7, 0.18, NAVY + '*', 'y', 20)
    m.lathe([(1.7, 0.2), (1.8, 0.35), (1.6, 0.5)], (0, 0, 0), PINK, 'y', 20)
    m.lathe([(1.35, 0.35), (1.2, 0.6), (0.6, 0.78), (0, 0.82)], (0, 0, 0), '#ffffff', 'y', 20)
    s = star_poly(5, 0.95, 0.42)
    for i in range(0, 10, 2):
        m.prism([s[i - 1], s[i], s[(i + 1) % 10]], 0.8, 0.88, YELL, axis='y')
    m.prism([s[i] for i in range(1, 10, 2)], 0.8, 0.88, YELL, axis='y')


def pixelblock(m):
    """Question-free prize block."""
    m.box((0, 0.5, 0), (0.48, 0.48, 0.48), '#ffb020', bevel=0.05)
    for f in ('+z', '-z', '+x', '-x'):
        for u, v in ((-0.36, 0.1), (0.24, 0.1), (-0.36, 0.72), (0.24, 0.72)):
            face_quad(m, f, (0, 0.5, 0), (0.48, 0.48, 0.48), u, u + 0.12, v, v + 0.12, '#7a3a10', out=0.01)
        face_quad(m, f, (0, 0.5, 0), (0.48, 0.48, 0.48), -0.14, 0.14, 0.34, 0.62, '#fff4c0+', out=0.01)


def neoncube(m):
    m.box((0, 0.45, 0), (0.42, 0.42, 0.42), NAVY + '*', bevel=0)
    q = [(a * 0.43, 0.45 + b * 0.43, d * 0.43) for b in (-1, 1) for a, d in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    wire(m, q, [(0, 1), (1, 2), (2, 3), (3, 0), (4, 5), (5, 6), (6, 7), (7, 4), (0, 4), (1, 5), (2, 6), (3, 7)], 0.04, CYAN)


def cone(m):
    for i in range(4):
        m.cyl((0, 0.12 + i * 0.24, 0), 0.36 - i * 0.085, 0.12, PINK if i % 2 else YELL, 'y', 12, r2=0.3 - i * 0.085)
    m.box((0, 0.03, 0), (0.42, 0.03, 0.42), NAVY, bevel=0)


def token_(m):
    # Pixel heart.
    rows = ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000']
    px = 0.11
    out = []
    for j, r in enumerate(rows):
        i = 0
        while i < 7:
            if r[i] == '1':
                e = i
                while e < 7 and r[e] == '1':
                    e += 1
                y = (2.5 - j) * px
                out.append([((i - 3.5) * px, y - px / 2), ((e - 3.5) * px, y - px / 2), ((e - 3.5) * px, y + px / 2), ((i - 3.5) * px, y + px / 2)])
                i = e
            else:
                i += 1
    token(m, out, '#8a2cff+', '#ff5ab8+')


def gate_(m):
    for s in (1, -1):
        for d, c in ((0, PINK), (0.5, PURP), (1.0, CYAN)):
            m.tube([(s * (10.3 + d), 0, 0), (s * (10.3 + d), 6.6 + d * 0.7, 0), (s * (8.4 + d * 0.6), 9.0 + d * 0.8, 0)], 0.16, c, sides=6)
    for d, c in ((0, PINK), (0.5, PURP), (1.0, CYAN)):
        m.tube([(-8.4 - d * 0.6, 9.0 + d * 0.8, 0), (8.4 + d * 0.6, 9.0 + d * 0.8, 0)], 0.16, c, sides=6)
    m.box((0, 7.4, 0), (8.2, 1.15, 0.25), NAVY, bevel=0.05)
    text(m, 'ARCADE CITY', 0, 6.8, 0.32, 1.25, YELL, depth=0.1)
    chequer(m, -10.0, 10.0, 5.5, 6.1, 0, 30)


PROPS = dict(pyramid=pyramid, cube_tower=cube_tower, bar_tower=bar_tower, neon_palm=neon_palm, cassette=cassette, joystick=joystick, cabinet=cabinet, boombox=boombox, grid_sphere=grid_sphere, tetro=tetro, lamp=lamp,
             ghost=ghost, zap=zap, bouncer=bouncer, pixelblock=pixelblock, neoncube=neoncube, cone=cone, token=token_, gate=gate_)
