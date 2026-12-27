"""Shared building blocks for world props. Game space: metres, y up, the
side that faces the road is +z, origin on the ground."""

import math
import random

from kit import circle, rrect

TAU = math.tau


def rng(seed):
    return random.Random(seed)


def face_quad(m, face, c, h, u0, u1, v0, v1, mat, out=0.05):
    """Rectangle lying on a box face. face: '+z' '-z' '+x' '-x' '+y';
    u, v in metres from the middle / bottom of that face."""
    x, y, z = c
    hx, hy, hz = h
    b = y - hy
    if face in '+z-z':
        s = 1 if face == '+z' else -1
        p = [(x + s * u, b + v, z + s * (hz + out)) for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))]
    elif face == '+y':
        p = [(x + u, y + hy + out, z - v) for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))]
    else:
        s = 1 if face == '+x' else -1
        p = [(x + s * (hx + out), b + v, z - s * u) for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))]
    _flat(m, p, mat, face)


def _flat(m, p, mat, face):
    """A one-sided quad wound to face outward."""
    import bmesh
    from mathutils import Vector
    bm = bmesh.new()
    f = bm.faces.new([bm.verts.new(q) for q in p])
    bm.normal_update()
    want = {'+z': (0, 0, 1), '-z': (0, 0, -1), '+x': (1, 0, 0), '-x': (-1, 0, 0), '+y': (0, 1, 0)}[face]
    if f.normal.dot(Vector(want)) < 0:
        bmesh.ops.reverse_faces(bm, faces=[f])
    m._take(bm, mat)


def windows(m, c, h, mats, r, floor=3.4, bay=2.6, faces=('+z', '+x', '-x', '-z'), base=4.0, fill=0.66, lit=0.6, dark='#141a2c*', top=1.0):
    """Rows of windows: single panes up close, one strip per floor from afar."""
    for face in faces:
        w = (h[0] if face[1] == 'z' else h[2]) * 2 - 1.0
        n = max(1, int(w / bay))
        rows = max(1, int((h[1] * 2 - base - top) / floor))
        step = w / n
        fh = (h[1] * 2 - base - top) / rows
        for j in range(rows):
            v0 = base + j * fh + fh * (1 - fill) / 2
            v1 = v0 + fh * fill
            if m.lod:
                if j % 2 == 0:
                    face_quad(m, face, c, h, -w / 2, w / 2, v0, v0 + fh * (1 + fill), r.choice(mats) if r.random() < lit else dark)
                continue
            i = 0
            while i < n:
                k = 1 + (r.random() < 0.35)
                k = min(k, n - i)
                u = -w / 2 + i * step
                face_quad(m, face, c, h, u + 0.18, u + step * k - 0.18, v0, v1, r.choice(mats) if r.random() < lit else dark)
                i += k


def strips(m, c, h, mat, n, faces=('+z', '+x', '-x', '-z'), w=0.35, base=1.0):
    """Horizontal glowing bands around a building."""
    for i in range(n):
        y = c[1] - h[1] + base + (h[1] * 2 - base * 2) * (i + 0.5) / n
        m.box((c[0], y, c[2]), (h[0] + 0.12, w / 2, h[2] + 0.12), mat, bevel=0)


def rock(m, c, r, mat, seed=1, rough=0.28, sub=2, top=None, topy=0.62):
    """Faceted boulder: a displaced icosphere, squashed on the ground."""
    import bmesh
    from mathutils import Vector, noise
    r = r if isinstance(r, (tuple, list)) else (r, r, r)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=max(1, sub - m.lod), radius=1)
    off = Vector((seed * 3.7, seed * 1.3, seed * 7.1))
    for v in bm.verts:
        n = noise.noise(v.co * 1.7 + off) + 0.5 * noise.noise(v.co * 3.9 + off)
        v.co *= 1 + rough * n
        v.co = Vector((v.co.x * r[0] + c[0], max(-0.4, v.co.y * r[1] + c[1]), v.co.z * r[2] + c[2]))
    bm.normal_update()
    if top:
        i, j = m.mat(mat), m.mat(top)
        for f in bm.faces:
            f.material_index = j if f.normal.y > topy else i
        m._take(bm)
    else:
        m._take(bm, mat)
    m.sharp = 22


def strata(m, c, rings, mats, sides=11, seed=1, jag=0.16, top=None):
    """Layered cliff or mesa: rings of (radius, height) with rough outlines;
    mats cycle per layer."""
    r = rng(seed)
    if m.lod:
        sides = max(6, sides * 2 // 3)
    jit = [1 + (r.random() - 0.5) * 2 * jag for _ in range(sides)]
    loops = []
    for k, (rad, y) in enumerate(rings):
        rx, rz = rad if isinstance(rad, tuple) else (rad, rad)
        loops.append([(c[0] + math.cos(i / sides * TAU) * rx * (jit[i] + (r.random() - 0.5) * jag * 0.5), c[1] + y, c[2] + math.sin(i / sides * TAU) * rz * (jit[i] + (r.random() - 0.5) * jag * 0.5)) for i in range(sides)])
    for k in range(len(loops) - 1):
        v = loops[k] + loops[k + 1]
        f = [(i, (i + 1) % sides, sides + (i + 1) % sides, sides + i) for i in range(sides)]
        m._emit(v, f, mats[k % len(mats)])
    m._emit(loops[-1], [tuple(range(sides))], top or mats[-1])
    m.sharp = 24


def conifer(m, h, r, leaf, trunk='#5a3d28', tiers=5, snow=None, seed=1, sway=True):
    g = rng(seed)
    leaf = leaf + ('~' if sway else '')
    m.cyl((0, h * 0.09, 0), r * 0.13, h * 0.1, trunk, 'y', 6)
    n = 3 if m.lod else tiers
    sides = 6 if m.lod else 9
    for i in range(n):
        t = i / n
        y0 = h * (0.13 + 0.8 * t * 0.95)
        rr = r * (1 - t) ** 0.85 * (0.94 + g.random() * 0.12) + 0.05
        hh = h * (0.36 - 0.12 * t) * (5 / n) ** 0.4
        y1 = min(h, y0 + hh)
        # drooping skirt: ragged rim
        a0 = g.random() * TAU
        rim = [(math.cos(a0 + k / sides * TAU) * rr * (1.0 if k % 2 else 0.84), y0 - (0.0 if k % 2 else -h * 0.02), math.sin(a0 + k / sides * TAU) * rr * (1.0 if k % 2 else 0.84)) for k in range(sides)]
        v = rim + [(0, y1, 0), (0, y0 + hh * 0.18, 0)]
        m._emit(v, [(k, (k + 1) % sides, sides) for k in range(sides)] + [((k + 1) % sides, k, sides + 1) for k in range(sides)], leaf)
        if snow:
            q = 0.62
            cap = [(p[0] * q, p[1] + (y1 - p[1]) * (1 - q) + 0.05, p[2] * q) for p in rim]
            m._emit(cap + [(0, y1 + 0.08, 0)], [(k, (k + 1) % sides, sides) for k in range(sides)], snow)
    m.sharp = 30


def blob_tree(m, h, r, leaf, trunk='#6a4a30', seed=1, clumps=5, bend=0.0):
    """Broadleaf tree: a bent trunk and a few leafy clumps."""
    g = rng(seed)
    top = (bend * h, h * 0.62, 0)
    m.tube([(0, 0, 0), (bend * h * 0.3, h * 0.3, 0.05 * h), top], [r * 0.12, r * 0.085, r * 0.05], trunk, sides=7)
    n = 3 if m.lod else clumps
    for i in range(n):
        a = i / n * TAU + g.random()
        q = r * (0.62 if i else 0.7)
        p = (top[0] + (math.cos(a) * r * 0.5 if i else 0), h * (0.66 + 0.18 * g.random() if i else 0.84), math.sin(a) * r * 0.5 if i else 0)
        if i and not m.lod:
            m.tube([(top[0] * 0.8, h * 0.5, 0), p], [r * 0.045, r * 0.02], trunk, sides=5)
        rock(m, p, (q, q * 0.72, q), leaf + '~', seed + i, 0.2, 2)
    m.sharp = 40


def palm(m, h, lean, leaf='#3f9b46', trunk='#a5835b', n=9, seed=1, length=3.4, nuts='#5b3b22'):
    g = rng(seed)
    pts = [(lean * (t ** 1.7) * h, h * t, 0) for t in (0, 0.25, 0.5, 0.75, 1)]
    m.tube(pts, [0.27, 0.2, 0.17, 0.15, 0.13], trunk, sides=8)
    if not m.lod:
        for t in range(1, 9):
            u = t / 9
            m.cyl((lean * (u ** 1.7) * h, h * u, 0), 0.23 - 0.07 * u, 0.03, trunk, 'y', 7)
    cx, cy = pts[-1][0], h
    n = 6 if m.lod else n
    for i in range(n):
        a = i / n * TAU + g.random() * 0.3
        ln = length * (0.85 + g.random() * 0.3)
        up = 0.75 + g.random() * 0.35 - (0.5 if i % 3 == 0 else 0)
        ca, sa = math.cos(a), math.sin(a)
        seg = 2 if m.lod else 5
        L, R, M = [], [], []
        for k in range(seg + 1):
            t = k / seg
            d = ln * t
            y = cy + up * math.sin(t * 2.0) * 1.1 - 1.7 * t * t * ln * 0.36
            w = 0.62 * math.sin(math.pi * min(1, 0.12 + t * 0.9)) + 0.02
            M.append((cx + ca * d, y + 0.12, sa * d))
            L.append((cx + ca * d - sa * w, y - 0.16, sa * d + ca * w))
            R.append((cx + ca * d + sa * w, y - 0.16, sa * d - ca * w))
        v = L + M + R
        s = seg + 1
        f = []
        for k in range(seg):
            f += [(k, k + 1, s + k + 1, s + k), (s + k, s + k + 1, 2 * s + k + 1, 2 * s + k)]
        m._emit(v, f, leaf + '~')
    if nuts and not m.lod:
        for i in range(4):
            a = i * 1.7
            m.ball((cx + math.cos(a) * 0.24, cy - 0.2, math.sin(a) * 0.24), 0.16, nuts, segs=7, rings=4)


def lattice(m, c, w0, w1, h, mat, n=6, t=0.12, y0=0.0):
    """Four-legged lattice mast narrowing from w0 to w1."""
    n = max(2, n // 2) if m.lod else n
    lv = [(y0 + h * i / n, w0 + (w1 - w0) * (i / n)) for i in range(n + 1)]
    for sx, sz in ((1, 1), (-1, 1), (-1, -1), (1, -1)):
        m.tube([(c[0] + sx * lv[0][1], c[1] + lv[0][0], c[2] + sz * lv[0][1]), (c[0] + sx * lv[-1][1], c[1] + lv[-1][0], c[2] + sz * lv[-1][1])], t, mat, sides=4)
    q = [(1, 1), (-1, 1), (-1, -1), (1, -1)]
    for i in range(n):
        (ya, wa), (yb, wb) = lv[i], lv[i + 1]
        for k in range(4):
            a, b = q[k], q[(k + 1) % 4]
            if i % 2:
                a, b = b, a
            m.tube([(c[0] + a[0] * wa, c[1] + ya, c[2] + a[1] * wa), (c[0] + b[0] * wb, c[1] + yb, c[2] + b[1] * wb)], t * 0.6, mat, sides=4, caps=False)
            if not m.lod:
                a, b = q[k], q[(k + 1) % 4]
                m.tube([(c[0] + a[0] * wb, c[1] + yb, c[2] + a[1] * wb), (c[0] + b[0] * wb, c[1] + yb, c[2] + b[1] * wb)], t * 0.6, mat, sides=4, caps=False)


def gable(m, c, hx, hz, h, roof, wall, over=0.5, thick=0.16, axis='x'):
    """Pitched roof over a box top at c; ridge along the given axis."""
    x, y, z = c
    if axis == 'x':
        m.prism([(z - hz, y), (z + hz, y), (z, y + h)], x - hx, x + hx, wall)
        for s in (1, -1):
            m.quad([(x - hx - over, y - h * over / hz, z + s * (hz + over)), (x + hx + over, y - h * over / hz, z + s * (hz + over)), (x + hx + over, y + h, z), (x - hx - over, y + h, z)][::s], roof, thick=thick)
    else:
        m.prism([(x - hx, y), (x + hx, y), (x, y + h)], z - hz, z + hz, wall, axis='z')
        for s in (1, -1):
            m.quad([(x + s * (hx + over), y - h * over / hx, z - hz - over), (x + s * (hx + over), y - h * over / hx, z + hz + over), (x, y + h, z + hz + over), (x, y + h, z - hz - over)][::-s], roof, thick=thick)


def crate(m, s, mat, edge, c=(0, 0, 0)):
    x, y, z = c
    m.box((x, y + s, z), (s * 0.93,) * 3, mat, bevel=0)
    if m.lod:
        return
    t = s * 0.12
    for sy in (0, 1):
        for sx in (-1, 1):
            m.box((x + sx * (s - t), y + s + (s - t) * (2 * sy - 1), z), (t, t, s), edge, bevel=0)
            m.box((x, y + s + (s - t) * (2 * sy - 1), z + sx * (s - t)), (s, t, t), edge, bevel=0)
    for sx in (-1, 1):
        for sz in (-1, 1):
            m.box((x + sx * (s - t), y + s, z + sz * (s - t)), (t * 1.06, s * 1.015, t * 1.06), edge, bevel=0)


def drum(m, r, h, mat, band, c=(0, 0, 0)):
    x, y, z = c
    b = 0.05 * h
    m.lathe([(0, 0), (r * 0.95, 0), (r, 0.03 * h), (r, 0.32 * h), (r * 1.06, 0.34 * h), (r, 0.36 * h), (r, 0.64 * h), (r * 1.06, 0.66 * h), (r, 0.68 * h), (r, 0.97 * h), (r * 0.95, h), (r * 0.88, h - b), (0, h - b)],
            (x, y, z), [mat, mat, mat, band, band, mat, band, band, mat, mat, mat, band], 'y', 14)


def token(m, shape, col, rim='#fff3c0!'):
    """Floating collectible: a thick disc with a raised emblem on both faces."""
    m.cyl((0, 0, 0), 0.62, 0.075, col, 'z', 28)
    m.lathe([(0.56, -0.1), (0.68, -0.1), (0.7, 0), (0.68, 0.1), (0.56, 0.1)], (0, 0, 0), rim, 'z', 28)
    for s in (1, -1):
        for p in shape:
            m.prism([(x * s, y) for x, y in p][::s], s * 0.07, s * 0.12, rim, axis='z')


def star_poly(n, r0, r1, rot=math.pi / 2):
    return [(math.cos(rot + i / (2 * n) * TAU) * (r0 if i % 2 == 0 else r1), math.sin(rot + i / (2 * n) * TAU) * (r0 if i % 2 == 0 else r1)) for i in range(2 * n)]


def lamp_post(m, h, arm, pole, light, head=0.4, sides=8):
    """Street lamp: the arm reaches over the road (+z)."""
    m.cyl((0, 0.25, 0), 0.2, 0.25, pole, 'y', sides)
    m.tube([(0, 0.3, 0), (0, h * 0.8, 0), (0, h * 0.95, arm * 0.25), (0, h, arm)], [0.11, 0.08, 0.07, 0.06], pole, sides=sides)
    m.box((0, h - 0.02, arm + head * 0.5), (0.16, 0.06, head), pole)
    m.box((0, h - 0.1, arm + head * 0.5), (0.13, 0.03, head * 0.85), light, bevel=0)


def gate(m, w, h, fn):
    """Start gate spanning the road: fn draws a post at x and the beam."""
    fn(m, w, h)


def chequer(m, x0, x1, y0, y1, z, n, a='#ffffff', b='#12141c'):
    for i in range(n):
        for j in range(2):
            u0 = x0 + (x1 - x0) * i / n
            u1 = x0 + (x1 - x0) * (i + 1) / n
            v0 = y0 + (y1 - y0) * j / 2
            v1 = y0 + (y1 - y0) * (j + 1) / 2
            m.box(((u0 + u1) / 2, (v0 + v1) / 2, z), ((u1 - u0) / 2, (v1 - v0) / 2, 0.04), a if (i + j) % 2 else b, bevel=0)


# Seven-by-five block letters for signs that need no font files.
FONT = {
    'A': '01110100011000111111100011000110001', 'B': '11110100011000111110100011000111110', 'C': '01111100001000010000100001000001111',
    'D': '11110100011000110001100011000111110', 'E': '11111100001000011110100001000011111', 'F': '11111100001000011110100001000010000',
    'G': '01111100001000010011100011000101110', 'H': '10001100011000111111100011000110001', 'I': '11111001000010000100001000010011111',
    'K': '10001100101010011000101001001010001', 'L': '10000100001000010000100001000011111', 'M': '10001110111010110101100011000110001',
    'N': '10001110011010110011100011000110001', 'O': '01110100011000110001100011000101110', 'P': '11110100011000111110100001000010000',
    'R': '11110100011000111110101001001010001', 'S': '01111100001000001110000010000111110', 'T': '11111001000010000100001000010000100',
    'U': '10001100011000110001100011000101110', 'V': '10001100011000110001010100101000100', 'W': '10001100011000110101101011101110001',
    'X': '10001010100010000100001000101010001', 'Y': '10001010100010000100001000010000100', 'Z': '11111000010001000100010001000011111',
    '0': '01110100111010110101110011000101110', '1': '00100011000010000100001000010001110', '8': '01110100011000101110100011000101110', '!': '00100001000010000100001000000000100', ' ': '0' * 35,
}


def text(m, s, x, y, z, size, mat, depth=0.06, vertical=False, step=None):
    """Block-letter text centred at x, bottom at y, facing +z."""
    if m.lod:
        w = size * 0.8 * (1 if vertical else len(s))
        h = size * 1.2 * (len(s) if vertical else 1)
        m.box((x, y + h * 0.45, z), (w * 0.36, h * 0.3, depth / 2), mat, bevel=0)
        return
    px = size / 7
    adv = step or px * 6
    x0 = x - (0 if vertical else (len(s) - 1) * adv / 2)
    for i, ch in enumerate(s):
        g = FONT.get(ch, FONT[' '])
        cx = x if vertical else x0 + i * adv
        cy = y + (len(s) - 1 - i) * size * 1.2 if vertical else y
        for row in range(7):
            col = 0
            while col < 5:
                if g[row * 5 + col] == '1':
                    e = col
                    while e < 5 and g[row * 5 + e] == '1':
                        e += 1
                    a, b = (col - 2.5) * px, (e - 2.5) * px
                    m.box((cx + (a + b) / 2, cy + (6.5 - row) * px, z), ((b - a) / 2, px / 2, depth / 2), mat, bevel=0)
                    col = e
                else:
                    col += 1


__all__ = [n for n in dir() if not n.startswith('__')]
