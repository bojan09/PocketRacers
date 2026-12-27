"""Pocket Racers modelling kit (Blender Python).

Everything is authored in *game space*: metres, x right, y up, -z forward,
origin on the ground. `finish()` converts to Blender's z-up space.

A model is built from
  * lofted shells   (`loft`)      smooth bodywork from profile curves,
  * projected regions (`region`)  crisp windows, lights, grilles and seams cut
                                  exactly into the shell,
  * booleans        (`cut`)       wheel arches, cockpits, intakes,
  * hard parts      (`box`, `prism`, `tube`, `lathe`, ...).
Every face carries a named material slot (see MATS) which the game maps to the
player's paint, glass, chrome and so on.
"""

import math

import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import tessellate_polygon

# slot: (base colour, metallic, roughness, emission strength)
MATS = {
    'body': ((0.80, 0.10, 0.12), 0.35, 0.25, 0),
    'accent': ((0.95, 0.70, 0.10), 0.35, 0.28, 0),
    'stripe': ((0.95, 0.95, 0.95), 0.10, 0.30, 0),
    'rim': ((0.75, 0.77, 0.80), 0.90, 0.25, 0),
    'trim': ((0.035, 0.037, 0.042), 0.0, 0.55, 0),
    'dark': ((0.012, 0.012, 0.015), 0.0, 0.90, 0),
    'glass': ((0.02, 0.035, 0.05), 0.0, 0.05, 0),
    'chrome': ((0.80, 0.82, 0.86), 1.0, 0.12, 0),
    'metal': ((0.32, 0.34, 0.37), 0.9, 0.40, 0),
    'rubber': ((0.022, 0.023, 0.026), 0.0, 0.85, 0),
    'wall': ((0.022, 0.023, 0.026), 0.0, 0.85, 0),
    'light': ((1.0, 0.97, 0.88), 0.0, 0.10, 1.5),
    'lamp': ((0.75, 0.02, 0.03), 0.0, 0.15, 0.6),
    'amber': ((1.0, 0.45, 0.05), 0.0, 0.20, 0.3),
    'glow': ((0.25, 0.85, 1.0), 0.0, 0.30, 2.0),
    'leather': ((0.30, 0.15, 0.08), 0.0, 0.65, 0),
    'gold': ((0.85, 0.60, 0.20), 1.0, 0.25, 0),
    'copper': ((0.72, 0.35, 0.18), 1.0, 0.30, 0),
}


def hex_rgb(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c)  # linear


# --------------------------------------------------------------- curves


class Curve:
    """Monotone cubic through (t, v) keys; repeat a t to make a crease."""

    def __init__(self, keys):
        if isinstance(keys, (int, float)):
            keys = [(0, keys)]
        self.runs = [[]]
        last = None
        for k in keys:
            t, v = k[0], k[1]
            if last is not None and abs(t - last) < 1e-6:
                self.runs.append([])
            elif len(k) > 2:  # (t, v, 1): smooth value, crease here
                self.runs[-1].append((t, v))
                self.runs.append([])
            self.runs[-1].append((t, v))
            last = t
        self.runs = [r for r in self.runs if r]
        self.keys = sorted({k[0] for k in keys})
        self.m = [self._slopes(r) for r in self.runs]

    @staticmethod
    def _slopes(r):
        n = len(r)
        if n < 2:
            return [0]
        d = [(r[i + 1][1] - r[i][1]) / ((r[i + 1][0] - r[i][0]) or 1e-9) for i in range(n - 1)]
        m = [d[0]] + [0] * (n - 2) + [d[-1]]
        for i in range(1, n - 1):
            if d[i - 1] * d[i] <= 0:
                m[i] = 0
            else:
                h0, h1 = r[i][0] - r[i - 1][0], r[i + 1][0] - r[i][0]
                w1, w2 = 2 * h1 + h0, h1 + 2 * h0
                m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i])
        return m

    def __call__(self, t):
        for r, m in zip(self.runs, self.m):
            if t <= r[-1][0] or r is self.runs[-1]:
                if t <= r[0][0] or len(r) == 1:
                    return r[0][1]
                if t >= r[-1][0]:
                    return r[-1][1]
                for i in range(len(r) - 1):
                    if t <= r[i + 1][0]:
                        h = r[i + 1][0] - r[i][0]
                        s = (t - r[i][0]) / h
                        s2, s3 = s * s, s * s * s
                        return ((2 * s3 - 3 * s2 + 1) * r[i][1] + (s3 - 2 * s2 + s) * h * m[i]
                                + (3 * s2 - 2 * s3) * r[i + 1][1] + (s3 - s2) * h * m[i + 1])
        return self.runs[-1][-1][1]


def spow(v, e):
    return math.copysign(abs(v) ** e, v)


def smoothstep(a, b, x):
    t = max(0.0, min(1.0, (x - a) / ((b - a) or 1e-9)))
    return t * t * (3 - 2 * t)


def circle(cx, cy, r, n=12, ry=None, rot=0):
    ry = ry or r
    return [(cx + math.cos(rot + i / n * math.tau) * r, cy + math.sin(rot + i / n * math.tau) * ry) for i in range(n)]


def rrect(cx, cy, hx, hy, r=0.02, n=3):
    """Rounded rectangle polygon."""
    out = []
    r = min(r, hx, hy)
    for k, (sx, sy) in enumerate([(1, 1), (-1, 1), (-1, -1), (1, -1)]):
        for i in range(n + 1):
            a = (k + i / n) * math.pi / 2
            out.append((cx + sx * (hx - r) + math.cos(a) * r, cy + sy * (hy - r) + math.sin(a) * r))
    return out


def is_convex(p):
    s = 0
    n = len(p)
    for i in range(n):
        a, b, c = p[i], p[(i + 1) % n], p[(i + 2) % n]
        k = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])
        if abs(k) < 1e-9:
            continue
        if s == 0:
            s = math.copysign(1, k)
        elif k * s < 0:
            return False
    return True


def shrink(p, d):
    """Inset a counter-clockwise outline by d."""
    n = len(p)
    out = []
    for i in range(n):
        a, b, c = p[i - 1], p[i], p[(i + 1) % n]
        u = (b[0] - a[0], b[1] - a[1])
        v = (c[0] - b[0], c[1] - b[1])
        lu, lv = math.hypot(*u) or 1e-9, math.hypot(*v) or 1e-9
        n1, n2 = (-u[1] / lu, u[0] / lu), (-v[1] / lv, v[0] / lv)
        k = d / max(0.35, 1 + n1[0] * n2[0] + n1[1] * n2[1])
        out.append((b[0] + (n1[0] + n2[0]) * k, b[1] + (n1[1] + n2[1]) * k))
    return out


def area2(p):
    return sum(p[i][0] * p[(i + 1) % len(p)][1] - p[(i + 1) % len(p)][0] * p[i][1] for i in range(len(p)))


# ---------------------------------------------------------------- model


class Model:
    """Accumulates geometry in one bmesh. lod 0 = full detail, 1 = far."""

    def __init__(self, lod=0):
        self.lod = lod
        self.bm = bmesh.new()
        self.slots = []
        self.flat = 0.9  # degrees; flatter neighbours are merged
        self.sharp = 38  # degrees; edges sharper than this split normals
        self.shells = {}

    def mat(self, name):
        if name not in self.slots:
            self.slots.append(name)
        return self.slots.index(name)

    # -- assembling -------------------------------------------------------

    def _take(self, bm, mat=None):
        """Merge a temporary bmesh (faces already carry slots unless mat)."""
        if mat is not None:
            i = self.mat(mat)
            for f in bm.faces:
                f.material_index = i
        for f in bm.faces:
            f.smooth = True
        me = bpy.data.meshes.new('t')
        bm.to_mesh(me)
        bm.free()
        self.bm.from_mesh(me)
        bpy.data.meshes.remove(me)

    def _emit(self, verts, faces, mat, m=False, xf=None, bevel=0, smooth=True):
        """Add a polygon soup part; m mirrors it to -x."""
        bm = bmesh.new()
        vs = [bm.verts.new(v) for v in verts]
        for f in faces:
            try:
                bm.faces.new([vs[i] for i in f])
            except ValueError:
                pass
        bm.normal_update()
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        if bevel and self.lod == 0:
            bmesh.ops.bevel(bm, geom=[e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle() > 0.6],
                            offset=bevel, segments=1, affect='EDGES', clamp_overlap=True)
        if xf is not None:
            bmesh.ops.transform(bm, matrix=xf, verts=bm.verts)
        if m:
            other = bm.copy()
            bmesh.ops.transform(other, matrix=Matrix.Diagonal((-1, 1, 1, 1)), verts=other.verts)
            bmesh.ops.reverse_faces(other, faces=other.faces)
            self._take(other, mat)
        self._take(bm, mat)

    # -- primitives (all in game space) ------------------------------------

    def box(self, c, h, mat, m=False, bevel=0.012, taper=1.0, rot=None, shear=0.0):
        """Box at centre c with half sizes h. taper scales the top face,
        shear slides it along z. rot = (rx, ry, rz) degrees about c."""
        x, y, z = h
        t = taper if isinstance(taper, (tuple, list)) else (taper, taper)
        v = [(-x, -y, -z), (x, -y, -z), (x, -y, z), (-x, -y, z),
             (-x * t[0], y, -z * t[1] + shear), (x * t[0], y, -z * t[1] + shear),
             (x * t[0], y, z * t[1] + shear), (-x * t[0], y, z * t[1] + shear)]
        f = [(0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]
        xf = Matrix.Translation(c)
        if rot:
            xf = xf @ euler(rot)
        self._emit(v, f, mat, m, xf, min(bevel, min(h) * 0.6))

    def prism(self, poly, x0, x1, mat, m=False, bevel=0.0, axis='x'):
        """Extrude a polygon. axis x: (z, y) outline; y: (x, z); z: (x, y)."""
        def p(a, u):
            return {'x': (u, a[1], a[0]), 'y': (a[0], u, a[1]), 'z': (a[0], a[1], u)}[axis]
        n = len(poly)
        v = [p(a, x0) for a in poly] + [p(a, x1) for a in poly]
        f = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))]
        f += [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
        self._emit(v, f, mat, m, None, bevel)

    def tube(self, path, r, mat, m=False, sides=8, closed=False, caps=True, flat=1.0):
        """Round bar along 3D points. r may be a list (one per point)."""
        if self.lod:
            sides = max(4, sides // 2)
        pts = [Vector(p) for p in path]
        n = len(pts)
        rs = r if isinstance(r, (list, tuple)) else [r] * n
        rings = []
        nrm = None
        for i, p in enumerate(pts):
            a = pts[(i - 1) % n] if (closed or i > 0) else p
            b = pts[(i + 1) % n] if (closed or i < n - 1) else p
            t = (b - a).normalized()
            if nrm is None:
                up = Vector((0, 1, 0)) if abs(t.y) < 0.9 else Vector((0, 0, 1))
                nrm = (up - t * up.dot(t)).normalized()
            else:
                nrm = (nrm - t * nrm.dot(t)).normalized()
            bi = t.cross(nrm)
            rings.append([p + (nrm * math.cos(k / sides * math.tau) * flat + bi * math.sin(k / sides * math.tau)) * rs[i] for k in range(sides)])
        v = [tuple(q) for ring in rings for q in ring]
        f = []
        for i in range(n if closed else n - 1):
            j = (i + 1) % n
            for k in range(sides):
                l = (k + 1) % sides
                f.append((i * sides + k, i * sides + l, j * sides + l, j * sides + k))
        if caps and not closed:
            f += [tuple(range(sides)), tuple(range(n * sides - 1, (n - 1) * sides - 1, -1))]
        self._emit(v, f, mat, m)

    def lathe(self, profile, c, mat, axis='x', sides=16, m=False, rot=None, arc=None):
        """Revolve (radius, height) points about an axis through c.
        `mat` may be a list: one slot per profile segment."""
        if self.lod:
            sides = max(6, sides // 2)
        base = {'x': Matrix.Rotation(-math.pi / 2, 4, 'Z'), 'y': Matrix.Identity(4), 'z': Matrix.Rotation(math.pi / 2, 4, 'X')}[axis]
        xf = Matrix.Translation(c) @ (euler(rot) if rot else Matrix.Identity(4)) @ base
        n = len(profile)
        ring = sides if arc is None else sides + 1
        span = math.tau if arc is None else arc
        v = [(r * math.cos(k / sides * span), h, r * math.sin(k / sides * span)) for r, h in profile for k in range(ring)]
        mats = mat if isinstance(mat, (list, tuple)) else [mat] * (n - 1)
        for name in dict.fromkeys(mats):
            f = []
            for i in range(n - 1):
                if mats[i] != name:
                    continue
                for k in range(sides):
                    l = (k + 1) % ring
                    q = (i * ring + k, i * ring + l, (i + 1) * ring + l, (i + 1) * ring + k)
                    if profile[i][0] < 1e-6:
                        q = (i * ring, (i + 1) * ring + l, (i + 1) * ring + k)
                    elif profile[i + 1][0] < 1e-6:
                        q = (i * ring + k, i * ring + l, (i + 1) * ring)
                    f.append(q)
            used = sorted({i for q in f for i in q})
            re = {o: i for i, o in enumerate(used)}
            self._emit([v[i] for i in used], [tuple(re[i] for i in q) for q in f], name, m, xf)

    def cyl(self, c, r, h, mat, axis='x', sides=14, m=False, r2=None, cap=None, rot=None):
        """Solid cylinder / cone: half length h."""
        r2 = r if r2 is None else r2
        self.lathe([(0, -h), (r, -h), (r2, h), (0, h)], c, [cap or mat, mat, cap or mat], axis, sides, m, rot)

    def ball(self, c, r, mat, m=False, segs=12, rings=7, half=False, rot=None):
        """Ellipsoid (r may be a 3-tuple); half keeps the upper part."""
        if self.lod:
            segs, rings = max(6, segs * 2 // 3), max(4, rings * 2 // 3)
        r = r if isinstance(r, (tuple, list)) else (r, r, r)
        lo = 0 if half else -math.pi / 2
        prof = [(max(0.0, math.cos(lo + (math.pi / 2 - lo) * i / rings)), math.sin(lo + (math.pi / 2 - lo) * i / rings)) for i in range(rings + 1)]
        prof[-1] = (0, 1)
        if not half:
            prof[0] = (0, -1)
        else:
            prof = [(0, 0)] + prof
        bm_c = (0, 0, 0)
        keep = self.bm
        self.bm = bmesh.new()
        self.lathe(prof, bm_c, mat, 'y', segs)
        tmp, self.bm = self.bm, keep
        xf = Matrix.Translation(c) @ (euler(rot) if rot else Matrix.Identity(4)) @ Matrix.Diagonal((*r, 1))
        bmesh.ops.transform(tmp, matrix=xf, verts=tmp.verts)
        if m:
            o = tmp.copy()
            bmesh.ops.transform(o, matrix=Matrix.Diagonal((-1, 1, 1, 1)), verts=o.verts)
            bmesh.ops.reverse_faces(o, faces=o.faces)
            self._take(o)
        self._take(tmp)

    def quad(self, pts, mat, m=False, thick=0.0):
        """Flat polygon through 3D points, optionally given thickness."""
        n = len(pts)
        if not thick:
            self._emit(pts, [tuple(range(n))], mat, m)
            return
        P = [Vector(p) for p in pts]
        nn = Vector((0, 0, 0))
        for i in range(n):
            nn += P[i].cross(P[(i + 1) % n])
        nn = nn.normalized() * thick
        v = [tuple(p) for p in P] + [tuple(p + nn) for p in P]
        f = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
        self._emit(v, f, mat, m)

    # -- lofted shells ------------------------------------------------------

    def loft(self, name, sections, mat, cap=True):
        """Closed shell from equal-length closed point loops (front to back)."""
        bm = bmesh.new()
        rings = [[bm.verts.new(p) for p in s] for s in sections]
        k = len(rings[0])
        mi = self.mat(mat)
        for a, b in zip(rings, rings[1:]):
            for i in range(k):
                j = (i + 1) % k
                f = bm.faces.new((a[i], b[i], b[j], a[j]))
                f.material_index = mi
        if cap:
            for r in (rings[0], rings[-1]):
                f = bm.faces.new(r)
                f.material_index = mi
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
        bmesh.ops.dissolve_degenerate(bm, dist=1e-4, edges=bm.edges)
        bm.normal_update()
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        self.shells[name] = bm
        return bm

    def bvh(self, name):
        bm = self.shells[name]
        bm.normal_update()
        return BVHTree.FromBMesh(bm)

    def hit(self, name, origin, direction):
        """First surface point of a shell along a ray (or None)."""
        p, n, i, d = self.bvh(name).ray_cast(Vector(origin), Vector(direction))
        return p

    def side(self, name, z, y, out=0.0):
        """x of the shell's right-hand surface at (z, y)."""
        p = self.hit(name, (6, y, z), (-1, 0, 0))
        return (p.x if p else 0.0) + out

    def topy(self, name, x, z, out=0.0):
        p = self.hit(name, (x, 9, z), (0, -1, 0))
        return (p.y if p else 0.0) + out

    def frontz(self, name, x, y, out=0.0):
        p = self.hit(name, (x, y, -20), (0, 0, 1))
        return (p.z if p else 0.0) - out

    def rearz(self, name, x, y, out=0.0):
        p = self.hit(name, (x, y, 20), (0, 0, -1))
        return (p.z if p else 0.0) + out

    # -- regions -------------------------------------------------------------

    def region(self, name, poly, view, mat, m=True, inset=0.0, depth=0.0, rim=None, lim=None, face=0.08):
        """Cut a 2D outline into a shell by projection and repaint it.

        view: 'side' (z, y) · 'front'/'rear' (x, y) · 'top'/'under' (x, z).
        m mirrors the outline across x = 0. inset/depth sink the area with a
        `rim`-coloured border. lim = (lo, hi) keeps faces whose coordinate
        along the view axis lies in range.
        """
        bm = self.shells[name]
        axis, sign = {'side': (0, 1), 'front': (2, -1), 'rear': (2, 1), 'top': (1, 1), 'under': (1, -1)}[view]
        ia, ib = {0: (2, 1), 2: (0, 1), 1: (0, 2)}[axis]
        jobs = [(poly, sign)]
        if m:
            jobs.append((poly, -1) if view == 'side' else ([(-a, b) for a, b in poly], sign))
        for pg, sg in jobs:
            if area2(pg) < 0:
                pg = pg[::-1]
            got = self._paint(bm, pg, axis, sg, ia, ib, face, lim)
            if not got:
                continue
            # Split faces inherit this tag, so the inner outline only ever
            # repaints pieces of this region.
            tag = bm.faces.layers.int.get('region') or bm.faces.layers.int.new('region')
            got = self._paint(bm, pg, axis, sg, ia, ib, face, lim)
            self.tags = getattr(self, 'tags', 0) + 1
            for f in got:
                f[tag] = self.tags
            outer = rim or mat
            for f in got:
                f.material_index = self.mat(outer if inset else mat)
            if inset:
                got = self._paint(bm, shrink(pg, inset), axis, sg, ia, ib, face, lim, self.tags)
                for f in got:
                    f.material_index = self.mat(mat)
            if depth and got and self.lod == 0:
                r = bmesh.ops.extrude_face_region(bm, geom=got)
                bmesh.ops.delete(bm, geom=[f for f in got if f.is_valid], context='FACES_ONLY')
                mv = [g for g in r['geom'] if isinstance(g, bmesh.types.BMVert)]
                d = Vector((0, 0, 0))
                d[axis] = sg * depth
                bmesh.ops.translate(bm, verts=mv, vec=d)
                new = {g for g in r['geom'] if isinstance(g, bmesh.types.BMFace)}
                wall = self.mat(outer)
                for v in mv:
                    for f in v.link_faces:
                        if f not in new:
                            f.material_index = wall
        bm.normal_update()

    def _paint(self, bm, pg, axis, sg, ia, ib, face, lim, within=None):
        """Faces of a shell exactly under a 2D outline (cutting as needed)."""
        parts = [pg] if is_convex(pg) else [[pg[i] for i in t] for t in tessellate_polygon([[Vector((a, b, 0)) for a, b in pg]])]
        got = []
        for part in parts:
            if area2(part) < 0:
                part = part[::-1]
            got += self._clip(bm, part, axis, sg, ia, ib, face, lim, within)
        return [f for f in dict.fromkeys(got) if f.is_valid]

    def _clip(self, bm, poly, axis, sign, ia, ib, face, lim, within=None):
        bm.normal_update()
        lo = [min(p[k] for p in poly) - 1e-4 for k in (0, 1)]
        hi = [max(p[k] for p in poly) + 1e-4 for k in (0, 1)]
        cand = []
        tag = bm.faces.layers.int.get('region') if within is not None else None
        for f in bm.faces:
            if f.normal[axis] * sign < face or (tag and f[tag] != within):
                continue
            c = f.calc_center_median()
            if axis == 0 and c.x * sign <= 0:
                continue
            if lim and not (lim[0] <= c[axis] <= lim[1]):
                continue
            a = [v.co[ia] for v in f.verts]
            b = [v.co[ib] for v in f.verts]
            if max(a) < lo[0] or min(a) > hi[0] or max(b) < lo[1] or min(b) > hi[1]:
                continue
            cand.append(f)
        n = len(poly)
        for i in range(n):
            if not cand:
                return []
            p, q = poly[i], poly[(i + 1) % n]
            dx, dy = q[0] - p[0], q[1] - p[1]
            l = math.hypot(dx, dy)
            if l < 1e-6:
                continue
            nn = Vector((0, 0, 0))
            nn[ia], nn[ib] = dy / l, -dx / l  # outward
            co = Vector((0, 0, 0))
            co[ia], co[ib] = p
            geom = list({e for f in cand for e in f.edges}) + list({v for f in cand for v in f.verts}) + cand
            r = bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-5, plane_co=co, plane_no=nn)
            pool = set(f for f in cand if f.is_valid) | {g for g in r['geom'] if isinstance(g, bmesh.types.BMFace)}
            cand = [f for f in pool if (f.calc_center_median() - co).dot(nn) < 0]
        return cand

    def seam(self, name, pts, view='side', w=0.007, mat='dark', m=True, lim=None):
        """Panel gap along a polyline (full detail only)."""
        if self.lod:
            return
        for a, b in zip(pts, pts[1:]):
            dx, dy = b[0] - a[0], b[1] - a[1]
            l = math.hypot(dx, dy)
            if l < 1e-5:
                continue
            nx, ny = -dy / l * w / 2, dx / l * w / 2
            ex, ey = dx / l * w / 2, dy / l * w / 2
            self.region(name, [(a[0] - ex + nx, a[1] - ey + ny), (a[0] - ex - nx, a[1] - ey - ny),
                               (b[0] + ex - nx, b[1] + ey - ny), (b[0] + ex + nx, b[1] + ey + ny)], view, mat, m, lim=lim)

    # -- booleans ------------------------------------------------------------

    def cut(self, name, cutters, mat='dark', op='DIFFERENCE'):
        """Subtract closed (verts, faces) solids from a shell."""
        bm = self.shells[name]
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
        mi = self.mat(mat)
        me = bpy.data.meshes.new('shell')
        bm.to_mesh(me)
        ob = bpy.data.objects.new('shell', me)
        bpy.context.scene.collection.objects.link(ob)
        slot = [bpy.data.materials.get(f'slot_{s}') or bpy.data.materials.new(f'slot_{s}') for s in self.slots]
        for m in slot:
            me.materials.append(m)
        cb = bmesh.new()
        for verts, faces in cutters:
            vs = [cb.verts.new(v) for v in verts]
            for f in faces:
                cb.faces.new([vs[i] for i in f]).material_index = mi
        bmesh.ops.recalc_face_normals(cb, faces=cb.faces)
        cm = bpy.data.meshes.new('cutter')
        cb.to_mesh(cm)
        cb.free()
        for m in slot:
            cm.materials.append(m)
        co = bpy.data.objects.new('cutter', cm)
        bpy.context.scene.collection.objects.link(co)
        md = ob.modifiers.new('b', 'BOOLEAN')
        md.operation = op
        md.solver = 'EXACT'
        md.use_self = len(cutters) > 2
        md.object = co
        md.material_mode = 'TRANSFER'
        dg = bpy.context.evaluated_depsgraph_get()
        dg.update()
        out = ob.evaluated_get(dg).to_mesh()
        order = [self.mat(m.name[5:].split('.')[0]) if m else 0 for m in out.materials]
        bm.clear()
        bm.from_mesh(out)
        for f in bm.faces:
            f.material_index = order[f.material_index]
        ob.evaluated_get(dg).to_mesh_clear()
        for o in (ob, co):
            d = o.data
            bpy.data.objects.remove(o)
            bpy.data.meshes.remove(d)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
        bm.normal_update()

    @staticmethod
    def solid(poly, u0, u1, axis='x'):
        """Closed prism usable as a cutter."""
        def p(a, u):
            return {'x': (u, a[1], a[0]), 'y': (a[0], u, a[1]), 'z': (a[0], a[1], u)}[axis]
        n = len(poly)
        return ([p(a, u0) for a in poly] + [p(a, u1) for a in poly],
                [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)])

    # -- output ---------------------------------------------------------------

    def object(self, name, sharp=None):
        """Join everything into one Blender object (z-up)."""
        for bm in self.shells.values():
            self._take(bm)
        self.shells = {}
        bm = self.bm
        # Merge almost-flat neighbours that the region cuts left behind.
        bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(3.0 if self.lod else self.flat), verts=bm.verts, edges=bm.edges, delimit={'MATERIAL', 'NORMAL'})
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3], quad_method='BEAUTY', ngon_method='BEAUTY')
        bmesh.ops.dissolve_degenerate(bm, dist=2e-4, edges=bm.edges)
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
        # game (x, y, z) -> Blender (x, -z, y)
        bmesh.ops.transform(bm, matrix=Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1))), verts=bm.verts)
        me = bpy.data.meshes.new(name)
        bm.to_mesh(me)
        bm.free()
        for s in self.slots:
            me.materials.append(material(s))
        me.shade_smooth()
        me.set_sharp_from_angle(angle=math.radians(sharp or self.sharp))
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        md = ob.modifiers.new('WeightedNormal', 'WEIGHTED_NORMAL')
        md.keep_sharp = True
        md.weight = 70
        return ob


def euler(rot):
    rx, ry, rz = (math.radians(a) for a in rot)
    return Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Rotation(rz, 4, 'Z')


def material(slot):
    """Blender material for a slot. '#rrggbb' = fixed colour; add '*' for
    glossy, '!' for metal, '+' for glowing."""
    if slot in bpy.data.materials:
        return bpy.data.materials[slot]
    mt = bpy.data.materials.new(slot)
    mt.use_nodes = True
    if slot.startswith('#'):
        col = hex_rgb(slot[1:7])
        fl = slot[7:]
        metal, rough, em = (1.0 if '!' in fl else 0.0), (0.2 if '*' in fl or '!' in fl else 0.7), (1.6 if '+' in fl else 0)
    else:
        col, metal, rough, em = MATS[slot]
    b = mt.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (*col, 1)
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough
    if slot in ('body', 'accent', 'stripe') or slot.endswith('*'):
        b.inputs['Coat Weight'].default_value = 0.8
        b.inputs['Coat Roughness'].default_value = 0.05
    if em:
        b.inputs['Emission Color'].default_value = (*col, 1)
        b.inputs['Emission Strength'].default_value = em
    mt.diffuse_color = (*col, 1)
    return mt


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    if s.world is None:
        s.world = bpy.data.worlds.new('World')
