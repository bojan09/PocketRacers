"""Vehicle layer on top of kit.Model: bodies, cabins, arches and car parts."""

import math

from mathutils import Vector

from kit import Curve, Model, circle, rrect, smoothstep, spow

STEER = 0.3  # front-wheel lock drawn by the game (radians)


class Car(Model):
    def __init__(self, lod=0):
        super().__init__(lod)
        self.w = []  # wheels: x, z, r, w, steer, style
        self.exh = []
        self.info = {}
        self.arch = {}

    # -- wheels --------------------------------------------------------------

    def wheels(self, fz, rz, track, r, w, style='five', rtrack=None, rr=None, rw=None, rstyle=None, steer=STEER, mid=None):
        """Front/rear axle z, half track, radius, width and rim design."""
        rtrack, rr, rw = rtrack or track, rr or r, rw or w
        rows = [(fz, track, r, w, style, True)]
        for z in mid or []:
            rows.append((z, rtrack, rr, rw, rstyle or style, False))
        rows.append((rz, rtrack, rr, rw, rstyle or style, False))
        self.w = [dict(x=s * t, z=z, r=rad, w=wd, steer=st, style=sty) for z, t, rad, wd, sty, st in rows for s in (-1, 1)]
        self.info['maxSteer'] = steer
        return self

    def wheel(self, x, z, r, w, style='five', steer=False, y=None):
        """One extra wheel (three-wheelers, bikes, odd layouts)."""
        self.w.append(dict(x=x, z=z, r=r, w=w, steer=steer, style=style, y=y if y is not None else r))
        self.info.setdefault('maxSteer', STEER)

    # -- body ------------------------------------------------------------------

    def body(self, w, top, bot, belt=None, nu=3.2, nl=4.5, crown=1.0, haunch=(), mat='body', name='body', n=22, k=6, waist=None, cap=True, xoff=0.0, fender=0.035, gap=0.05):
        """Main shell. Keys are (z, value) along the car, front to back.

        w half width · top/bot heights of the centre line · belt height of the
        widest point · nu/nl squareness above/below it (2 = round, 8 = box) ·
        haunch (z, length, out, up) bulges over the wheels · waist (y, height,
        depth) pinches the flanks · fender = metal kept above the wheel arches
        (None = let the arches cut through).
        """
        W, T, B = Curve(w), Curve(top), Curve(bot)
        L = Curve(belt if belt is not None else [(0, None)]) if belt is not None else None
        NU, NL = Curve(nu), Curve(nl)
        z0, z1 = w[0][0], w[-1][0]
        if self.lod:
            n, k = max(8, n * 2 // 5), max(4, k // 2)
        zs = {round(z0 + (z1 - z0) * i / n, 4) for i in range(n + 1)}
        near = (z1 - z0) / n * 0.45
        for c in (W, T, B) + ((L,) if L else ()):
            for q in c.keys:
                if z0 <= q <= z1:
                    zs = {z for z in zs if abs(z - q) > near or z in (z0, z1)} | {round(q, 4)}
        zs = sorted(zs)
        secs = []
        for z in zs:
            hw, yt, yb = max(0.004, W(z)), T(z), B(z)
            yl = L(z) if L else (yt + yb) / 2
            yl = min(max(yl, yb + 0.01), yt - 0.005)
            eu, el = 2 / NU(z), 2 / NL(z)
            right = []
            for i in range(2 * k + 1):
                if i <= k:
                    t = i / k * math.pi / 2
                    x, y = spow(math.sin(t), el) * hw, yl - spow(math.cos(t), el) * (yl - yb)
                else:
                    t = (i - k) / k * math.pi / 2
                    x, y = spow(math.cos(t), eu) * hw, yl + spow(math.sin(t), eu) * (yt - yl)
                right.append([x, y])
            for hz, hl, ax, ay in haunch:
                g = math.exp(-(((z - hz) / hl) ** 2))
                if g < 0.01:
                    continue
                for p in right:
                    u = p[0] / hw
                    s = smoothstep(yb, yl, p[1])
                    p[1] += ay * g * smoothstep(0.35, 0.92, u) * s
                    p[0] += ax * g * smoothstep(0.55, 0.98, u) * s
            if fender is not None:
                # Metal over the wheels: a broad crown that clears the arch.
                for q in self.w:
                    if q['x'] <= 0.05:
                        continue
                    a = self.info.get('maxSteer', STEER) if q['steer'] else 0
                    R = q['r'] + gap + q['w'] / 2 * math.sin(a) * 0.8
                    dz = z - q['z']
                    if abs(dz) > R * 1.5:
                        continue
                    req = (q.get('y') or q['r']) + R + fender - 0.5 * dz * dz / R
                    xi = (abs(q['x']) - q['w'] / 2 - 0.06 - (q['r'] + 0.03) * math.sin(a)) / hw
                    for p in right[k:]:
                        d = req - p[1]
                        if d > -0.05:
                            lift = d if d > 0.05 else (d + 0.05) ** 2 / 0.2
                            p[1] += lift * smoothstep(xi - 0.26, xi, p[0] / hw)
            if waist and waist[2]:
                wy, wh, wd = waist
                for p in right:
                    p[0] -= wd * math.exp(-(((p[1] - wy) / wh) ** 2)) * smoothstep(0.7, 0.98, p[0] / hw)
            loop = [(xoff + x, y, z) for x, y in right] + [(xoff - x, y, z) for x, y in right[-2:0:-1]]
            secs.append(loop)
        self.loft(name, secs, mat, cap)
        self.info.setdefault('span', (z0, z1))
        return self

    def arches(self, gap=0.05, shape='round', lift=0.0, deep=0.0, only=None, name='body', squash=1.0, steer=None):
        """Cut wheel arches with room for the steered tyre."""
        cutters = []
        ms = self.info.get('maxSteer', STEER) if steer is None else steer
        for i, q in enumerate(self.w):
            if abs(q['x']) < 0.05 or (only is not None and i not in only):
                continue
            a = ms if q['steer'] else 0.0
            R = q['r'] + gap + q['w'] / 2 * math.sin(a) * 0.8
            cy = q.get('y') or q['r']
            cy += lift
            xin = abs(q['x']) - q['w'] / 2 * math.cos(a) - (q['r'] + 0.03) * math.sin(a) - 0.05 - deep
            s = math.copysign(1, q['x'])
            if shape == 'square':
                poly = [(q['z'] - R * 1.12, -0.3), (q['z'] - R * 1.05, cy + R * 0.45), (q['z'] - R * 0.62, cy + R), (q['z'] + R * 0.62, cy + R), (q['z'] + R * 1.05, cy + R * 0.45), (q['z'] + R * 1.12, -0.3)]
            else:
                m = 9 if self.lod else 20
                poly = [(q['z'] - R, -0.3)] + [(q['z'] - math.cos(t / m * math.pi) * R, cy + math.sin(t / m * math.pi) * R * squash) for t in range(m + 1)] + [(q['z'] + R, -0.3)]
            cutters.append(self.solid(poly, s * xin, s * 3.0))
            self.arch[i] = (R, cy, shape, squash)
        self.cut(name, cutters)
        return self

    def flares(self, w=0.05, out=0.03, mat='body', a0=0.0, a1=1.0, only=None, name='body', tuck=0.012, drop=0.0):
        """Wheel-arch lips that follow the cut edge."""
        for i, q in enumerate(self.w):
            if q['x'] < 0 or i not in self.arch or (only is not None and i not in only):
                continue
            R, cy, shape, sq = self.arch[i]
            m = 7 if self.lod else 16
            if shape == 'square':
                poly = [(q['z'] - R * 1.12, cy - R * 0.35 - drop), (q['z'] - R * 1.05, cy + R * 0.45), (q['z'] - R * 0.62, cy + R), (q['z'] + R * 0.62, cy + R), (q['z'] + R * 1.05, cy + R * 0.45), (q['z'] + R * 1.12, cy - R * 0.35 - drop)]
            else:
                poly = [(q['z'] - math.cos((a0 + (a1 - a0) * t / m) * math.pi) * R, cy + math.sin((a0 + (a1 - a0) * t / m) * math.pi) * R * sq) for t in range(m + 1)]
            tree = self.bvh(name)
            lim = abs(q['x']) - q['w'] * 0.8

            def surf(z, y, d, k):
                p = tree.ray_cast(Vector((4, max(0.12, y + d.y * k), z + d.z * k)), Vector((-1, 0, 0)))[0]
                return p.x if p and p.x > lim else None

            rows = []
            for z, y in poly:
                d = Vector((0, y - (cy - 0.15 * R), z - q['z'])).normalized()
                rows.append([z, y, d, surf(z, y, d, 0.02), surf(z, y, d, w + 0.01)])
            ok = [i for i, r in enumerate(rows) if r[3] is not None]
            rings = []
            for i, (z, y, d, base, far) in enumerate(rows):
                if base is None:
                    base = rows[min(ok, key=lambda j: abs(j - i))][3] if ok else abs(q['x']) + q['w'] / 2
                far = base if far is None else far
                rings.append([(base - 0.03, y - d.y * 0.004, z - d.z * 0.004), (max(base, far) + out, y - d.y * 0.004, z - d.z * 0.004),
                              (max(base, far) + out * 0.92, y + d.y * w * 0.55, z + d.z * w * 0.55), (far - tuck, y + d.y * w, z + d.z * w)])
            v = [p for r in rings for p in r]
            f = [(a * 4 + b, a * 4 + b + 1, a * 4 + b + 5, a * 4 + b + 4) for a in range(len(rings) - 1) for b in range(3)]
            f += [(0, 1, 2, 3), tuple(len(v) - 4 + b for b in (3, 2, 1, 0))]
            self._emit(v, f, mat, True)
        return self

    # -- cabin ----------------------------------------------------------------

    def cabin(self, roof, base, y0, half, tumble=0.16, n=5.0, mat='body', name='cabin', crown=0.0, ns=22, k=7, sink=0.12):
        """Greenhouse shell. roof = (z, y) profile from windscreen foot to
        rear-screen foot; base/half = half width at belt height y0; tumble =
        how much narrower the roof is than the belt (metres)."""
        R = Curve(roof)
        H = Curve(half)
        z0, z1 = roof[0][0], roof[-1][0]
        top = max(y for _, y, *_ in roof)
        yb = y0 - sink
        if self.lod:
            ns, k = max(7, ns // 3), 4
        zs = {round(z0 + (z1 - z0) * i / ns, 4) for i in range(ns + 1)}
        gap = (z1 - z0) / ns * 0.45
        for q in R.keys + H.keys:
            if z0 < q < z1:
                zs = {z for z in zs if abs(z - q) > gap or z in (z0, z1)} | {round(q, 4)}
        secs = []
        for z in sorted(zs):
            y = max(R(z), yb + 0.02)
            hw = H(z)
            right = [(0, yb), (hw * 0.5, yb)]
            for i in range(2 * k + 1):
                t = i / (2 * k) * math.pi / 2
                sx, sy = spow(math.cos(t), 2 / n), spow(math.sin(t), 2 / n)
                h = sy * (y - yb)
                right.append((sx * (hw - tumble * max(0, h - sink) / max(0.05, top - y0)), yb + h))
            if crown:
                right = [(x, y_ + crown * (1 - (x / hw) ** 2) * smoothstep(y - 0.05, y, y_)) for x, y_ in right]
            secs.append([(x, y_, z) for x, y_ in right] + [(-x, y_, z) for x, y_ in right[-2:0:-1]])
        self.loft(name, secs, mat)
        self.cab = dict(R=R, H=H, y0=y0, top=top, z0=z0, z1=z1, tumble=tumble, name=name)
        self.info['cabin'] = (z0, z1, top)
        return self

    def _cabx(self, z, y):
        c = self.cab
        return c['H'](z) - c['tumble'] * max(0, y - c['y0']) / max(0.05, c['top'] - c['y0'])

    def side_glass(self, a, b, pillars=(), y0=None, mt=0.05, pw=0.045, rake=0.0, y1=None, mat='glass', rim='trim', inset=0.012, r_end=0.0, name=None):
        """Side windows between z = a and b, under the roof line.
        pillars: z of each pillar; rake leans them; y1 caps the height."""
        c = self.cab
        y0 = y0 if y0 is not None else c['y0'] + 0.03
        edges = [a] + [p for q in pillars for p in (q - pw / 2, q + pw / 2)] + [b]
        for s, e in zip(edges[::2], edges[1::2]):
            m = 5 if self.lod else 12
            pts = []
            for i in range(m + 1):
                z = s + (e - s) * i / m
                y = c['R'](z) - mt
                if y1:
                    y = min(y, y1)
                if y > y0 + 0.012:
                    zz = z + rake * (y - y0) * (1 if s != a or i else 1)
                    pts.append((max(s, min(e, zz)) if not rake else zz, y))
            if len(pts) < 2:
                continue
            poly = [(pts[0][0] - (rake * (pts[0][1] - y0) if rake else 0), y0), *pts, (pts[-1][0] - (rake * (pts[-1][1] - y0) if rake else 0), y0)]
            poly = clean(poly)
            self.region(name or c['name'], poly, 'side', mat, inset=inset, rim=rim, face=0.3)
        return self

    def screen(self, y0, y1, mx=0.06, mxt=None, rear=False, mat='glass', rim='trim', inset=0.014, zlim=None, name=None):
        """Windscreen (or rear window) between two heights, mx from each side."""
        c = self.cab
        zs = [c['z0'] + (c['z1'] - c['z0']) * i / 200 for i in range(201)]
        if rear:
            zs = zs[::-1]

        def z_at(y):
            for z in zs:
                if c['R'](z) >= y:
                    return z
            return zs[-1]

        m = 3 if self.lod else 6
        right = []
        for i in range(m + 1):
            y = y0 + (y1 - y0) * i / m
            mm = mx + ((mxt if mxt is not None else mx) - mx) * i / m
            right.append((max(0.02, self._cabx(z_at(y), y) - mm), y))
        poly = clean([(x, y) for x, y in right] + [(-x, y) for x, y in right[::-1]])
        mid = z_at(c['top'] - 0.004)
        lim = zlim or ((c['z0'] - 1, mid + 0.05) if not rear else (mid - 0.05, c['z1'] + 1))
        self.region(name or c['name'], poly, 'rear' if rear else 'front', mat, m=False, inset=inset, rim=rim, face=0.12, lim=lim)
        return self

    # -- lights and openings ------------------------------------------------------

    def lights(self, poly, rear=False, mat=None, rim='trim', inset=0.01, depth=0.0, name='body', m=True, lim=None, face=0.1):
        """Painted-in lamp following the body surface."""
        self.region(name, poly, 'rear' if rear else 'front', mat or ('lamp' if rear else 'light'), m, inset, depth, rim, lim, face)
        return self

    def round_lamp(self, x, y, r, z=None, rear=False, ring='chrome', mat=None, name='body', bulge=0.35, proud=0.02, m=True):
        """Separate round lamp with a bezel."""
        s = 1 if rear else -1
        if z is None:
            z = (self.rearz if rear else self.frontz)(name, x, y)
        mat = mat or ('lamp' if rear else 'light')
        lens = [(r * 0.86 * math.cos(a), s * (proud + r * bulge * math.sin(a))) for a in (0, 0.5, 1.0, math.pi / 2)]
        lens[-1] = (0, s * (proud + r * bulge))
        self.lathe([(r, -s * r * 0.9), (r, s * proud * 0.6), (r * 0.95, s * proud), (r * 0.86, s * proud * 0.7)], (x, y, z), ring, 'z', 14, m)
        self.lathe([(p[0], p[1]) for p in lens], (x, y, z), mat, 'z', 14, m)

    def opening(self, poly, view='front', depth=0.05, rim='body', inset=0.012, floor='dark', m=False, name='body', lim=None, face=0.1):
        """Sunken intake / grille mouth."""
        self.region(name, poly, view, floor, m, inset, -depth, rim, lim, face)
        return self

    def slats(self, x, ys, z=None, r=0.008, mat='chrome', rear=False, name='body', m=False, back=0.01, x0=None, n=5):
        """Horizontal grille bars following the nose."""
        if self.lod:
            ys = ys[::2]
        for y in ys:
            xs = [(x0 if x0 is not None else -x) + (x - (x0 if x0 is not None else -x)) * i / n for i in range(n + 1)]
            pts = [(q, y, z if z is not None else ((self.rearz(name, q, y) - back) if rear else (self.frontz(name, q, y) + back))) for q in xs]
            self.tube(pts, r, mat, m, 5)

    def vbars(self, xs, y0, y1, z=None, r=0.007, mat='chrome', name='body', m=True, back=0.01):
        for x in (xs[::2] if self.lod else xs):
            z0 = z if z is not None else self.frontz(name, x, y0) + back
            z1 = z if z is not None else self.frontz(name, x, y1) + back
            self.tube([(x, y0, z0), (x, y1, z1)], r, mat, m, 5)

    def vents(self, z, y, n=3, dz=0.06, h=0.05, lean=0.3, mat='dark', name='body', w=0.018):
        """Row of side vents."""
        if self.lod:
            return
        for i in range(n):
            q = z + i * dz
            self.region(name, [(q, y - h), (q + w, y - h), (q + w + lean * h * 2, y + h), (q + lean * h * 2, y + h)], 'side', mat, True, 0, -0.02, mat)

    # -- bolt-ons --------------------------------------------------------------------

    def mirrors(self, z, y, size=(0.075, 0.05, 0.05), mat='body', arm=0.09, style='pod', name=None):
        """Door mirrors with their glass facing back."""
        x = max([self.side(s, z, y - d) for s in ([name] if name else [n for n in ('body', 'cabin') if n in self.shells]) for d in (0.0, 0.05, 0.1, 0.16, 0.24)])
        sx, sy, sz = size
        cx = x + arm + sx * 0.6
        if self.lod:
            self.box((cx, y, z), (sx, sy, sz), mat, True, 0)
            return
        self.tube([(x - 0.03, y - 0.05, z + 0.02), (cx - sx * 0.4, y - 0.01, z)], 0.012, 'trim', True, 5)
        if style == 'round':
            self.lathe([(0, -sz), (sy * 0.7, -sz * 0.7), (sy, 0.0), (sy * 0.95, sz * 0.3)], (cx, y, z), mat, 'z', 10, True)
            self.lathe([(sy * 0.95, 0), (0, 0.001)], (cx, y, z + sz * 0.3), 'chrome', 'z', 10, True)
        else:
            self.ball((cx, y, z), (sx, sy, sz), mat, True, 10, 6)
            self.box((cx, y, z + sz * 0.62), (sx * 0.78, sy * 0.72, sz * 0.28), 'trim', True, 0)
            self.box((cx, y, z + sz * 0.93), (sx * 0.68, sy * 0.6, 0.004), 'chrome', True, 0)

    def handles(self, zs, y, mat='trim', name='body', l=0.07):
        if self.lod:
            return
        for z in zs:
            self.box((self.side(name, z, y) + 0.008, y, z), (0.012, 0.011, l), mat, True, 0.004)

    def exhaust(self, pts, r=0.035, l=0.09, mat='chrome', m=True, oval=1.0, tip=True):
        """Tail pipes at (x, y, z); also marks nitro flame positions."""
        for x, y, z in pts:
            if tip:
                s = 8 if self.lod else 12
                self.lathe([(r * 0.8, -l), (r, -l), (r, l * 0.5), (r * 0.8, l * 0.5), (r * 0.72, -l * 0.3), (0, -l * 0.3)], (x, y, z), [mat, mat, mat, 'dark', 'dark'], 'z', s, m)
            for sx in ((1, -1) if m else (1,)):
                self.exh.append([round(sx * x, 3), y, round(z + l * 0.6, 3)])

    def flame_at(self, *pts):
        for p in pts:
            self.exh.append(list(p))

    def side_pipes(self, x, y, z0, z1, r=0.04, mat='chrome', heads=0, end=True):
        self.tube([(x - 0.05, y + 0.02, z0 - 0.06), (x, y, z0), (x, y, z1)], r, mat, True, 8)
        for i in range(heads if not self.lod else 0):
            z = z0 - 0.02 - i * 0.12
            self.tube([(x - 0.16, y + 0.2, z - 0.06), (x - 0.03, y + 0.12, z - 0.02), (x, y, z + 0.08)], r * 0.62, mat, True, 6)
        if end:
            for s in (1, -1):
                self.exh.append([s * x, y, z1 + 0.02])

    def wing(self, z, y, half, chord=0.3, mat='accent', posts=(0.45,), post_y=None, end=(0.05, 0.12), thick=0.025, angle=8, neck='post', curve=0.0, post_mat='trim', dz=0.05):
        """Rear wing: aerofoil plank, end plates and posts."""
        c = chord / 2
        prof = [(-c, 0), (-c * 0.6, thick * 0.6), (c * 0.2, thick * 0.55), (c, thick * 0.1), (c, -thick * 0.1), (-c * 0.2, -thick * 0.7), (-c * 0.8, -thick * 0.6)]
        a = math.radians(-angle)
        prof = [(z + p * math.cos(a) + q * math.sin(a), y - p * math.sin(a) + q * math.cos(a)) for p, q in prof]
        if curve:
            m = 4 if self.lod else 8
            v, f = [], []
            for i in range(m + 1):
                u = -1 + 2 * i / m
                v += [(u * half, q - curve * u * u, p) for p, q in prof]
            k = len(prof)
            for i in range(m):
                f += [(i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j) for j in range(k)]
            f += [tuple(range(k)), tuple(range(len(v) - 1, len(v) - k - 1, -1))]
            self._emit(v, f, mat)
        else:
            self.prism(prof, -half, half, mat)
        if end:
            eh, ed = end
            self.box((half, y - curve - ed * 0.25, z), (0.008, ed, c + 0.03), post_mat if mat == 'trim' else mat, True, 0)
        for x in posts:
            py = post_y if post_y is not None else self.topy('body', x, z - 0.02)
            if neck == 'swan':
                self.tube([(x, py - 0.02, z - 0.16), (x, y + 0.09, z - 0.2), (x, y + 0.1, z - 0.08), (x, y, z)], 0.014, post_mat, True, 5)
            else:
                self.prism([(z - 0.05 + dz, py - 0.03), (z + 0.05 + dz, py - 0.03), (z + 0.04, y), (z - 0.06, y)], x - 0.012, x + 0.012, post_mat, True)

    def splitter(self, y, half, d=0.06, t=0.012, mat='trim', name='body', winglets=False):
        """Front lip plate following the nose."""
        m = 6 if self.lod else 12
        xs = [half * (-1 + 2 * i / m) for i in range(m + 1)]
        front = [(x, self.frontz(name, x, y + 0.035) - d) for x in xs]
        back = max(z for _, z in front) + 0.12
        self.prism(front + [(half, back), (-half, back)], y - t, y + t, mat, axis='y')
        if winglets:
            z = front[-1][1]
            self.box((half, y + 0.06, z + 0.12), (0.01, 0.06, 0.13), mat, True, 0)

    def skirt(self, z0, z1, y=0.13, out=0.02, mat='trim', h=0.035, w=0.08, name='body'):
        """Side sill blade that hugs the body."""
        m = 3 if self.lod else 7
        v, f = [], []
        for i in range(m + 1):
            z = z0 + (z1 - z0) * i / m
            x = max(self.side(name, z, y + h * 1.4), self.side(name, z, y + h)) + out
            v += [(x - w, y - h, z), (x, y - h, z), (x - 0.008, y + h * 0.4, z), (x - out - 0.012, y + h * 1.6, z)]
        for i in range(m):
            f += [(i * 4 + j, i * 4 + j + 1, i * 4 + j + 5, i * 4 + j + 4) for j in range(3)]
        f += [(3, 2, 1, 0), tuple(m * 4 + j for j in range(4))]
        self._emit(v, f, mat, True)

    def diffuser(self, half, y0=0.12, y1=0.3, l=0.35, fins=5, mat='trim', name='body', out=0.03):
        """Upswept rear tray with fins, tucked under the tail."""
        z = self.rearz(name, 0, y1 + 0.03) + out
        self.quad([(-half, y0, z - l), (half, y0, z - l), (half, y1, z), (-half, y1, z)], mat, thick=0.012)
        if self.lod:
            return
        for i in range(fins):
            x = half * (-1 + 2 * (i + 0.5) / fins)
            self.prism([(z - l, y0 - 0.02), (z + 0.01, y0 + 0.02), (z + 0.01, y1), (z - l, y0 + 0.01)], x - 0.006, x + 0.006, mat)

    def scoop(self, z, x=0.0, w=0.16, h=0.09, l=0.4, mat='body', name='body', mouth='dark', m=False, back=False, y=None):
        """Raised scoop with an open mouth (front or back)."""
        y = y if y is not None else min(self.topy(name, x, z), self.topy(name, x, z + l)) - 0.02
        yt = max(self.topy(name, x, z), self.topy(name, x, z + l))
        top = yt + h
        a, b = (z, z + l) if not back else (z + l, z)
        v = [(x - w, y, a), (x + w, y, a), (x + w * 0.86, top, a), (x - w * 0.86, top, a), (x - w * 0.8, y, b), (x + w * 0.8, y, b), (x + w * 0.6, y + 0.03, b), (x - w * 0.6, y + 0.03, b)]
        self._emit(v, [(0, 1, 5, 4), (3, 2, 6, 7), (0, 4, 7, 3), (1, 2, 6, 5), (4, 5, 6, 7), (0, 1, 2, 3)], mat, m, bevel=0.012)
        e = -0.004 if not back else 0.004
        q = 0.82
        self.quad([(x - w * q, y + 0.02, a + e), (x + w * q, y + 0.02, a + e), (x + w * 0.72, top - 0.018, a + e), (x - w * 0.72, top - 0.018, a + e)], mouth, m)

    def louvres(self, zs, half, mat='trim', name='cabin', h=0.02, d=0.05, lift=0.012, k=6):
        """Horizontal slats laid over a sloping window or deck."""
        if self.lod:
            zs = zs[::2]
        for z in zs:
            xs = [half * (-1 + 2 * i / k) for i in range(k + 1)]
            v, f = [], []
            for x in xs:
                y = self.topy(name, x, z)
                y2 = self.topy(name, x, z + d)
                v += [(x, y + lift, z), (x, max(y, y2) + lift + h, z + d), (x, y2 + lift * 0.3, z + d)]
            for i in range(k):
                for j in range(3):
                    f.append((i * 3 + j, i * 3 + (j + 1) % 3, i * 3 + 3 + (j + 1) % 3, i * 3 + 3 + j))
            f += [(0, 1, 2), (3 * k, 3 * k + 1, 3 * k + 2)]
            self._emit(v, f, mat)

    def bumper(self, z, y, half, r=0.03, mat='chrome', wrap=0.22, over=(), bow=0.05, flat=2.2, rear=False):
        """Chrome blade bumper wrapping the corners."""
        s = 1 if rear else -1
        pts = [(-half, y, z - s * wrap), (-half * 0.93, y, z - s * 0.05), (-half * 0.5, y, z + s * bow * 0.7), (0, y, z + s * bow), (half * 0.5, y, z + s * bow * 0.7), (half * 0.93, y, z - s * 0.05), (half, y, z - s * wrap)]
        if self.lod:
            pts = [pts[0], pts[1], pts[5], pts[6]]
        self.tube(pts, r, mat, sides=8, flat=flat)
        for x in over:
            self.box((x, y, z + s * bow * 0.9), (0.025, r * flat * 1.5, 0.035), mat, True, 0.012)

    def plate(self, y, z=None, rear=True, name='body', mat='stripe'):
        """Number plate."""
        if self.lod:
            return
        z = z if z is not None else (self.rearz if rear else self.frontz)(name, 0, y)
        self.box((0, y, z + (0.008 if rear else -0.008)), (0.16, 0.05, 0.006), mat, bevel=0)

    def cockpit(self, z, hx, hz, y0=0.3, r=0.12, x=0.0, name='body', mat='dark', rim=None):
        """Open cockpit cut into the bodywork."""
        self.cut(name, [self.solid(rrect(x, z, hx, hz, r, 2 if self.lod else 4), y0, 3.0, 'y')], mat)
        if rim:
            pts = [(px, self.topy(name, px + (0.03 if px > x else -0.03), pz + (0.03 if pz > z else -0.03)) + 0.005, pz) for px, pz in rrect(x, z, hx, hz, r, 2 if self.lod else 3)]
            self.tube(pts, 0.022, rim, closed=True, sides=6)

    def windshield(self, z, half, h=0.3, rake=0.25, y=None, curve=0.18, frame='chrome', x=0.0, name='body', top=0.9, k=8, post=True):
        """Free-standing curved screen for open cars."""
        k = 4 if self.lod else k
        lo, hi = [], []
        for i in range(k + 1):
            u = -1 + 2 * i / k
            zz = z + curve * u * u
            yy = (y if y is not None else self.topy(name, x + u * half * 0.98, zz)) - 0.01
            lo.append((x + u * half, yy, zz))
            hi.append((x + u * half * top, (y if y is not None else self.topy(name, x, z)) + h * (1 - 0.12 * u * u), zz + rake))
        v = lo + hi
        f = [(i, i + 1, k + 2 + i, k + 1 + i) for i in range(k)]
        self._emit(v, f, 'glass')
        if frame:
            self.tube([lo[0], *hi, lo[-1]] if post else hi, 0.012, frame, sides=5)

    def fin(self, z0, z1, x, h, mat='body', w=0.03, lean=0.0, name='body', peak=0.85, m=True):
        """Tail fin rising towards the back."""
        end = self.rearz(name, 0, self.topy(name, 0, z0) - 0.12) - 0.12
        a, b = self.topy(name, x, z0) - 0.03, self.topy(name, x, min(z1, end)) - 0.05
        zp = z0 + (z1 - z0) * peak
        self.prism([(z0, a), (z1, b), (z1 + lean, b + h * 0.75), (zp + lean, b + h)], x - w, x + w * 0.4, mat, m, 0.012)

    def pod(self, c, r, z0, z1, mat='body', m=True, n=3.0, tail=0.35, nose=0.25, k=None, name=None, end=0.12):
        """Streamlined closed pod (fender, float, engine nacelle): half width
        r[0], half height r[1], running from z0 to z1."""
        k = k or (5 if self.lod else 9)
        L = z1 - z0
        prof = [(0, end), (nose * 0.25, 0.62), (nose * 0.6, 0.88), (nose, 1.0), (1 - tail, 0.98), (1 - tail * 0.45, 0.78), (1 - tail * 0.12, 0.42), (1, end)]
        P = Curve(prof)
        secs = []
        for i in range(k + 1):
            t = i / k
            s = P(t)
            secs.append([(c[0] + spow(math.cos(a), 2 / n) * r[0] * s, c[1] + spow(math.sin(a), 2 / n) * r[1] * s, z0 + L * t) for a in [j / (8 if self.lod else 14) * math.tau for j in range(8 if self.lod else 14)]])
        kk = len(secs[0])
        v = [p for s in secs for p in s]
        f = [(i * kk + j, i * kk + (j + 1) % kk, (i + 1) * kk + (j + 1) % kk, (i + 1) * kk + j) for i in range(k) for j in range(kk)]
        f += [tuple(range(kk)), tuple(range(len(v) - 1, len(v) - kk - 1, -1))]
        self._emit(v, f, mat, m)

    def fender(self, i, w=0.16, a0=0.02, a1=0.98, gap=0.045, thick=0.03, mat='body', sweep=0.0, crown=0.03, x=None):
        """Separate mudguard arched over wheel i; sweep trails it backwards."""
        q = self.w[i]
        R = q['r'] + gap
        cy = q.get('y') or q['r']
        m = 8 if self.lod else 16
        cols = [-1, -0.6, 0, 0.6, 1]
        v = []
        for k in range(m + 1):
            t = (a0 + (a1 - a0) * k / m)
            a = t * math.pi
            ext = sweep * max(0, t - 0.5) * 2
            y, z = cy + math.sin(a) * R, q['z'] - math.cos(a) * R + ext * 0.8
            if sweep and t > 0.5:
                y = cy + math.sin(a) * R * (1 - 0.15 * (t - 0.5))
            d = (math.sin(a), -math.cos(a))
            for u in cols:
                h = crown * (1 - u * u)
                v.append(((x if x is not None else abs(q['x'])) + u * w, y + d[0] * h, z + d[1] * h))
            for u in cols[::-1]:
                h = crown * (1 - u * u) - thick
                v.append(((x if x is not None else abs(q['x'])) + u * w * 0.94, y + d[0] * h, z + d[1] * h))
        n = len(cols) * 2
        f = [(a * n + b, a * n + (b + 1) % n, (a + 1) * n + (b + 1) % n, (a + 1) * n + b) for a in range(m) for b in range(n)]
        f += [tuple(range(n)), tuple(range(len(v) - 1, len(v) - n - 1, -1))]
        self._emit(v, f, mat, abs(q['x']) > 0.01)

    def seat(self, x, y, z, mat='leather', w=0.2, h=0.5, m=True, lean=14):
        self.box((x, y, z), (w, 0.07, 0.22), mat, m, 0.03)
        self.box((x, y + h * 0.5, z + 0.22 + h * 0.12), (w, h * 0.5, 0.06), mat, m, 0.03, 0.85, (lean, 0, 0))

    def steering(self, x, y, z, r=0.16, mat='trim', tilt=62):
        n = 10
        a = math.radians(tilt)
        pts = [(x + math.cos(i / n * math.tau) * r, y + math.sin(i / n * math.tau) * r * math.sin(a), z + math.sin(i / n * math.tau) * r * math.cos(a)) for i in range(n)]
        self.tube(pts, 0.013, mat, closed=True, sides=5)
        self.tube([(x, y, z), (x, y - 0.12, z - 0.22)], 0.014, mat, sides=5)

    def driver(self, x, y, z, suit='accent', helmet='stripe', arms=True, visor='glass', s=1.0):
        """Helmeted driver; y is the hip height."""
        self.ball((x, y + 0.36 * s, z), (0.2 * s, 0.26 * s, 0.14 * s), suit, segs=10, rings=6)
        self.ball((x, y + 0.7 * s, z - 0.02), (0.135 * s, 0.15 * s, 0.15 * s), helmet, segs=12, rings=8)
        if self.lod:
            return
        self.box((x, y + 0.71 * s, z - 0.125 * s), (0.1 * s, 0.04 * s, 0.045 * s), visor, bevel=0.015)
        if arms:
            for k in (-1, 1):
                self.tube([(x + k * 0.18 * s, y + 0.46 * s, z), (x + k * 0.22 * s, y + 0.28 * s, z - 0.16 * s), (x + k * 0.12 * s, y + 0.32 * s, z - 0.36 * s)], 0.045 * s, suit, sides=6)

    def cage(self, pts_list, r=0.022, mat='trim', m=False):
        for p in pts_list:
            self.tube(p, r, mat, m, 6)

    def roundel(self, z, y, r=0.17, mat='stripe', name='body', view='side'):
        """Race-number disc painted on the bodywork."""
        self.region(name, circle(z, y, r, 8 if self.lod else 18), view, mat, m=view == 'side')

    def stripe(self, x0, x1, z0, z1, mat='stripe', name='body', view='top', m=True, face=0.12):
        self.region(name, [(x0, z0), (x1, z0), (x1, z1), (x0, z1)], view, mat, m, face=face)

    def band(self, pts, mat='stripe', name='body', view='side', m=True, face=0.2):
        self.region(name, pts, view, mat, m, face=face)

    def spare(self, c, r, w, axis='z', style=None):
        """Static spare tyre."""
        self.lathe([(r * 0.55, -w / 2), (r * 0.9, -w / 2), (r, -w * 0.3), (r, w * 0.3), (r * 0.9, w / 2), (r * 0.55, w / 2)], c, 'rubber', axis, 16)
        self.lathe([(0, -w * 0.3), (r * 0.56, -w * 0.42), (r * 0.56, w * 0.42), (r * 0.2, w * 0.35), (0, w * 0.4)], c, 'rim', axis, 12)

    def engine_block(self, c, s=1.0, stacks=4, headers=True, blower=False, mat='metal'):
        """Exposed V engine with intake stacks (or a belt-driven blower)."""
        x, y, z = c
        self.box((x, y, z), (0.17 * s, 0.14 * s, 0.28 * s), mat, bevel=0.02)
        for k in (-1, 1):
            self.box((x + k * 0.19 * s, y + 0.12 * s, z), (0.08 * s, 0.07 * s, 0.26 * s), 'chrome', bevel=0.02, rot=(0, 0, -k * 38))
        if blower:
            self.box((x, y + 0.28 * s, z), (0.12 * s, 0.09 * s, 0.22 * s), 'chrome', bevel=0.02)
            self.box((x, y + 0.42 * s, z), (0.13 * s, 0.055 * s, 0.17 * s), 'accent', bevel=0.02)
            self.box((x, y + 0.43 * s, z - 0.172 * s), (0.1 * s, 0.035 * s, 0.006), 'dark', bevel=0)
            self.box((x, y + 0.15 * s, z - 0.3 * s), (0.05 * s, 0.17 * s, 0.02), 'rubber', bevel=0)
        else:
            for i in range(stacks):
                q = z + (i - (stacks - 1) / 2) * 0.12 * s
                for k in (-1, 1):
                    self.lathe([(0.026 * s, 0), (0.028 * s, 0.12 * s), (0.045 * s, 0.17 * s), (0.02 * s, 0.13 * s), (0, 0.12 * s)], (x + k * 0.07 * s, y + 0.14 * s, q), ['chrome', 'chrome', 'chrome', 'dark'], 'y', 8)
        if headers and not self.lod:
            for i in range(4):
                q = z + (i - 1.5) * 0.12 * s
                self.tube([(x + 0.24 * s, y + 0.06 * s, q), (x + 0.33 * s, y - 0.02 * s, q + 0.03), (x + 0.35 * s, y - 0.12 * s, q + 0.12)], 0.022 * s, 'metal', True, 6)


def clean(poly, eps=1e-4):
    out = []
    for p in poly:
        if not out or math.hypot(p[0] - out[-1][0], p[1] - out[-1][1]) > eps:
            out.append(p)
    if len(out) > 1 and math.hypot(out[0][0] - out[-1][0], out[0][1] - out[-1][1]) <= eps:
        out.pop()
    return out


__all__ = ['Car', 'Curve', 'circle', 'rrect']
