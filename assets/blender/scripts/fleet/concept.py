"""Futuristic concepts: the motor show, but you can drive it."""

import math

from fleet import registry

VEHICLES, car = registry()


def ring_pts(cx, cy, cz, rx, ry, n=18, axis='z'):
    pts = []
    for i in range(n):
        a = i / n * math.tau
        u, v = rx * math.cos(a), ry * math.sin(a)
        pts.append((cx + u, cy + v, cz) if axis == 'z' else (cx + u, cy, cz + v) if axis == 'y' else (cx, cy + v, cz + u))
    return pts


@car('origami')
def origami(c):
    """Show-stand wedge: one straight line from nose to tail."""
    c.sharp = 10
    c.wheels(-1.3, 1.25, .8, .32, .24, 'dish')
    c.body(w=[(-2.15, .8), (-1.9, .9), (0, .92), (1.8, .92), (1.9, .9)], top=[(-2.15, .3), (-1.3, .66), (-.5, .82), (.6, 1.02), (1.3, .98), (1.9, .84)],
           bot=[(-2.15, .2), (-1.9, .13), (1.7, .13), (1.9, .4)], belt=[(-2.15, .26), (0, .5), (1.9, .62)], nu=[(-2, 7), (0, 3.2), (1.9, 5)], nl=8, n=12, k=5, fender=.02)
    c.arches(.05, 'square')
    c.region('body', [(-.62, -.72), (.62, -.72), (.42, .42), (-.42, .42)], 'top', 'glass', False, .014, rim='trim', face=.15)
    c.region('body', [(-.66, .56), (.5, .6), (.5, .92), (.2, .88)], 'side', 'glass', True, .014, rim='trim', face=.12)
    c.lights([(-.0, .27), (.8, .3), (.8, .275), (0, .245)], inset=0)
    c.region('body', [(-.8, .44), (.8, .44), (.7, .8), (-.7, .8)], 'rear', 'trim', False, .01)
    if not c.lod:
        for i in range(8):
            c.lights([(.08 + i * .08, .6), (.13 + i * .08, .6), (.12 + i * .078, .7), (.075 + i * .078, .7)], True, inset=0)
    else:
        c.lights([(.08, .6), (.7, .6), (.66, .7), (.08, .7)], True, inset=0)
    for i in range(4):
        z = .62 + i * .22
        c.prism([(z, 1.02 - i * .012), (z + .18, 1.04 - i * .02), (z + .18, 1.02 - i * .02), (z, .99 - i * .012)], -.4 - i * .03, .4 + i * .03, 'accent')
    c.band([(-2.0, .2), (1.8, .2), (1.8, .23), (-2.0, .23)], 'glow')
    c.seam('body', [(-.9, .66), (-.8, .2)])
    c.exhaust([(.3, .5, 1.9)], .04)
    c.splitter(.18, .8, .03)


@car('levitar')
def levitar(c):
    """Hover coupe: no wheels, four thrust rings."""
    c.w = []
    c.info['hover'] = .28
    c.info['maxSteer'] = .4
    c.body(w=[(-2.2, .3), (-1.9, .56), (-1.0, .72), (0, .72), (1.2, .74), (2.0, .56), (2.2, .4)], top=[(-2.2, .62), (-1.8, .74), (-1.0, .86), (0, .94), (1.2, .94), (2.0, .84), (2.2, .74)],
           bot=[(-2.2, .5), (-1.6, .36), (1.8, .36), (2.2, .54)], belt=.62, nu=2.4, nl=2.6, fender=None)
    c.cabin(roof=[(-1.1, .84), (-.5, 1.16), (0, 1.28), (.6, 1.24), (1.5, .98), (1.9, .84)], base=0, y0=.92, half=[(-1.1, .4), (0, .56), (.7, .52), (1.9, .2)], tumble=.16, n=2.4, mat='glass')
    c.seam('cabin', [(.02, -.5), (.02, 1.4)], 'top', .02, 'body')
    for sx in (1, -1):
        for z in (-1.35, 1.35):
            x = .98 * sx
            c.lathe([(.3, -.08), (.4, -.06), (.43, 0), (.4, .07), (.32, .08), (.29, 0), (.3, -.08)], (x, .5, z), ['body', 'body', 'accent', 'trim', 'dark', 'dark'], 'y', 20)
            c.lathe([(0, -.03), (.29, -.03), (.29, -.02), (0, -.02)], (x, .46, z), 'glow', 'y', 18)
            c.lathe([(0, .02), (.08, .03), (.06, .08), (0, .1)], (x, .46, z), 'metal', 'y', 10)
            if not c.lod:
                for k in range(5):
                    a = k * math.tau / 5
                    c.box((x + .17 * math.cos(a), .5, z + .17 * math.sin(a)), (.12, .006, .03), 'metal', bevel=0, rot=(18, -math.degrees(a), 0))
            c.tube([(.6 * sx, .6, z * .96), (.72 * sx, .56, z)], .06, 'trim', sides=8)
    c.lights([(.0, .66), (.44, .68), (.46, .65), (0, .62)], inset=0)
    c.lights([(0, .74), (.5, .72), (.5, .69), (0, .7)], True, inset=0)
    c.box((0, .36, 0), (.36, .03, 1.2), 'glow', bevel=.01)
    c.fin(1.3, 2.3, .4, .34, 'accent', .014, .08)
    c.exhaust([(.16, .6, 2.18)], .07)
    c.band([(-1.7, .56), (1.8, .56), (1.8, .59), (-1.7, .59)], 'accent')


@car('orbis')
def orbis(c):
    """Rolls on four glowing spheres under floating mudguards."""
    c.wheels(-1.25, 1.25, .74, .34, .5, 'roller', steer=.7)
    c.body(w=[(-1.8, .28), (-1.5, .42), (-.6, .5), (.6, .5), (1.5, .44), (1.8, .3)], top=[(-1.8, .74), (-1.4, .86), (-.6, .92), (.6, .94), (1.4, .9), (1.8, .78)],
           bot=[(-1.8, .54), (-1.4, .4), (-.6, .3), (.6, .3), (1.4, .4), (1.8, .56)], belt=.66, nu=2.4, nl=2.8, fender=None)
    c.ball((0, .92, 0), (.62, .62, 1.05), 'glass', segs=18, rings=12, half=True)
    c.tube([(0, .92, -1.06), (0, 1.36, -.72), (0, 1.55, 0), (0, 1.36, .72), (0, .92, 1.06)], .03, 'body', sides=7)
    c.tube([(.63, .92, 0), (.44, 1.37, 0), (0, 1.55, 0), (-.44, 1.37, 0), (-.63, .92, 0)], .03, 'body', sides=7)
    c.tube(ring_pts(0, .93, 0, .64, 1.08, 20, 'y'), .035, 'accent', closed=True, sides=7)
    for sx in (1, -1):
        for z in (-1.25, 1.25):
            c.ball((.74 * sx, .42, z), (.42, .42, .46), 'body', segs=16, rings=10, half=True)
            c.tube(ring_pts(.74 * sx, .42, z, .43, .47, 16, 'y'), .02, 'glow', closed=True, sides=5)
            c.tube([(.4 * sx, .68, z * .92), (.7 * sx, .8, z)], .07, 'trim', sides=8)
    c.lights([(-.0, .7), (.3, .71), (.3, .66), (0, .65)], inset=0)
    c.lights([(-.0, .72), (.3, .73), (.3, .68), (0, .67)], True, inset=0)
    c.seat(.24, .74, .1, 'accent', .17, .34)
    c.exhaust([(0, .6, 1.8)], .05, m=False)


@car('monolith')
def monolith(c):
    """Lounge on wheels: glass slab, light-line faces, coach doors."""
    c.sharp = 30
    c.wheels(-1.55, 1.55, .82, .37, .22, 'cover', steer=.5)
    c.body(w=[(-2.2, .84), (-2.05, .93), (2.05, .93), (2.2, .84)], top=[(-2.2, .82), (-2.0, .88), (2.0, .88), (2.2, .82)], bot=[(-2.2, .3), (-2.0, .2), (2.0, .2), (2.2, .3)], belt=.55, nu=7, nl=7, n=16)
    c.arches(.05)
    c.cabin(roof=[(-2.12, .84), (-1.7, 1.52), (-1.35, 1.66), (1.35, 1.66), (1.7, 1.52), (2.12, .84)], base=0, y0=.87, half=[(-2.12, .74), (-1.2, .88), (1.2, .88), (2.12, .74)], tumble=.09, n=6, mat='glass')
    c.region('cabin', [(-.68, -1.3), (.68, -1.3), (.68, 1.3), (-.68, 1.3)], 'top', 'body', False, .02, rim='chrome', face=.7)
    for z in (-1.0, 0, 1.0):
        c.region('cabin', [(z - .03, .88), (z + .03, .88), (z + .03, 1.58), (z - .03, 1.58)], 'side', 'body', True)
    for rear, mat in ((False, 'light'), (True, 'lamp')):
        c.lights([(0, .6), (.86, .6), (.86, .575), (0, .575)], rear, mat, inset=0)
        c.lights([(.84, .74), (.87, .74), (.87, .42), (.84, .42)], rear, mat, inset=0)
        if not c.lod:
            for i in range(6):
                c.lights([(.06 + i * .1, .46), (.12 + i * .1, .46), (.12 + i * .1, .5), (.06 + i * .1, .5)], rear, mat, inset=0)
    c.band([(-1.05, .3), (1.05, .3), (1.05, .33), (-1.05, .33)], 'glow')
    c.box((.95, .6, 0), (.004, .012, 1.0), 'chrome', True, 0)
    c.seam('body', [(-.02, .88), (-.02, .26)])
    c.seam('body', [(1.02, .88), (1.02, .26), (-1.02, .26), (-1.02, .88)])
    c.cyl((0, 1.7, -.9), .08, .035, 'trim', 'y', 14)
    c.exhaust([(.4, .3, 2.18)], .02)


@car('manta-ray')
def manta_ray(c):
    """Flat flying-wing coupe with a rippling fin edge."""
    c.wheels(-1.2, 1.1, .9, .3, .22, 'aero', rr=.33, rw=.28)
    c.body(w=[(-2.2, .34), (-1.9, .72), (-1.2, 1.06), (-.2, 1.12), (1.1, 1.1), (1.7, .78), (2.3, .22), (2.7, .08)], top=[(-2.2, .4), (-1.8, .52), (-1.2, .66), (-.4, .78), (.6, .82), (1.4, .74), (2.2, .54), (2.7, .46)],
           bot=[(-2.2, .28), (-1.8, .16), (1.4, .16), (2.2, .34), (2.7, .38)], belt=[(-2.2, .34), (0, .42), (2.7, .42)], nu=1.75, nl=2.2, n=24, haunch=[(-1.2, .5, 0, .08), (1.1, .5, 0, .08)])
    c.arches(.035)
    c.cabin(roof=[(-1.2, .62), (-.6, .94), (-.1, 1.05), (.5, 1.0), (1.6, .74), (2.1, .56)], base=0, y0=.8, half=[(-1.2, .3), (-.2, .5), (.5, .44), (2.1, .08)], tumble=.2, n=2.2, mat='glass')
    c.seam('cabin', [(.0, -.9), (.0, 1.9)], 'top', .03, 'accent', m=False)
    for s in (1, -1):
        pts = [((1.0 + .16 * math.sin(i * 1.3)) * s, .42 + .05 * math.sin(i * 1.9), -1.0 + i * .2) for i in range(11)]
        c.tube(pts, .02, 'glow', sides=5)
    c.tube([(0, .46, 2.6), (0, .6, 3.0), (0, .86, 3.3)], .025, 'accent', sides=6)
    c.box((0, .92, 3.34), (.05, .05, .05), 'lamp', bevel=.02)
    c.lights([(.2, .44), (.58, .54), (.56, .49), (.22, .4)], inset=0)
    c.region('body', [(-.5, .4), (-.36, .4), (-.3, .56), (-.44, .56)], 'rear', 'lamp', False)
    c.region('body', [(.36, .4), (.5, .4), (.44, .56), (.3, .56)], 'rear', 'lamp', False)
    for i in range(3):
        c.region('body', [(.62 + i * .1, .0 + i * .1), (.66 + i * .1, 0 + i * .1), (.62 + i * .1, .5), (.58 + i * .1, .5)], 'top', 'dark', True)
    c.exhaust([(.2, .44, 2.3)], .03)


@car('gyro-gt')
def gyro_gt(c):
    """Two-wheeled gyro coupe: balances itself, leans into corners."""
    c.w = []
    c.wheel(0, -1.25, .4, .2, 'ring', True)
    c.wheel(0, 1.2, .42, .26, 'ring')
    c.info['bike'] = True
    c.info['maxSteer'] = .4
    c.body(w=[(-2.0, .14), (-1.7, .26), (-.8, .42), (.2, .46), (1.2, .36), (1.9, .16)], top=[(-2.0, .68), (-1.6, .9), (-.8, 1.0), (.2, 1.06), (1.2, 1.06), (1.9, .9)],
           bot=[(-2.0, .56), (-1.6, .44), (-.6, .26), (.5, .26), (1.5, .46), (1.9, .74)], belt=.7, nu=2.4, nl=2.8, fender=None)
    c.cut('body', [c.solid([(q['z'] + math.cos(i / 9 * math.pi) * (q['r'] + .06), q['r'] + math.sin(i / 9 * math.pi) * (q['r'] + .06)) for i in range(10)] + [(q['z'] - q['r'] - .06, -.2), (q['z'] + q['r'] + .06, -.2)], -.19, .19) for q in c.w])
    c.cabin(roof=[(-1.0, .96), (-.4, 1.36), (.1, 1.5), (.7, 1.42), (1.5, 1.06)], base=0, y0=1.04, half=[(-1.0, .26), (0, .38), (.8, .34), (1.5, .14)], tumble=.12, n=2.4, mat='glass')
    c.seam('cabin', [(.0, -.9), (.0, 1.4)], 'top', .03, 'body', m=False)
    c.lathe([(.12, -.06), (.3, -.06), (.32, 0), (.3, .06), (.12, .06)], (.4, .56, 0), ['trim', 'accent', 'accent', 'trim'], 'x', 20, True)
    c.tube(ring_pts(.44, .56, 0, .22, .22, 16, 'x'), .012, 'glow', True, 5, True)
    c.lights([(.0, .72), (.16, .74), (.18, .69), (0, .67)], inset=0)
    c.lights([(-.0, .9), (.14, .9), (.14, .86), (0, .86)], True, inset=0)
    c.fin(1.0, 1.95, 0, .3, 'accent', .016, .08, m=False)
    c.band([(-1.4, .6), (1.6, .74), (1.6, .78), (-1.4, .64)], 'accent')
    c.exhaust([(.12, .7, 1.8)], .04)
    c.box((.3, .3, .1), (.1, .02, .16), 'trim', True, .01)


@car('sextant')
def sextant(c):
    """Six-wheeled executive shuttle with a prow and a panoramic dome."""
    c.wheels(-1.95, 1.75, .84, .36, .22, 'turbine', mid=[-1.05], steer=.4)
    for q in c.w:
        if q['z'] == -1.05:
            q['steer'] = True
    c.body(w=[(-2.8, .2), (-2.5, .56), (-1.9, .9), (-1.0, .97), (1.75, .98), (2.4, .84), (2.6, .7)], top=[(-2.8, .66), (-2.4, .8), (-1.9, .9), (-1.0, .96), (1.8, 1.0), (2.4, .94), (2.6, .82)],
           bot=[(-2.8, .5), (-2.4, .22), (2.3, .2), (2.6, .4)], belt=.6, nu=3, nl=4)
    c.arches(.045)
    c.cabin(roof=[(-1.5, .92), (-.9, 1.32), (-.2, 1.5), (1.0, 1.5), (1.9, 1.3), (2.4, .94)], base=0, y0=.98, half=[(-1.5, .56), (-.4, .78), (1.2, .78), (2.4, .5)], tumble=.14, n=3, mat='glass')
    c.seam('cabin', [(.4, -.7), (.4, 1.9)], 'top', .03, 'body')
    for z in (-.1, 1.0):
        c.seam('cabin', [(.0, z), (.6, z)], 'top', .03, 'body')
    c.lights([(.12, .7), (.5, .78), (.52, .74), (.12, .66)], inset=0)
    c.lights([(0, .84), (.76, .82), (.76, .785), (0, .8)], True, inset=0)
    c.band([(-1.6, .36), (1.4, .36), (1.4, .39), (-1.6, .39)], 'glow')
    c.region('body', [(-.6, .38), (.6, .38), (.5, .6), (-.5, .6)], 'rear', 'trim')
    c.lathe([(.0, 0), (.02, .0), (.012, .22), (0, .24)], (0, .8, -2.5), 'chrome', 'y', 8)
    c.seam('body', [(-.62, .96), (-.6, .28), (.5, .28), (.52, .98)])
    c.seam('body', [(.54, .98), (.54, .28), (1.24, .28), (1.24, .98)])
    c.exhaust([(.4, .46, 2.58)], .04)


@car('prism-pod')
def prism_pod(c):
    """Crystal-cut city pod with a hexagon hatch and hubless wheels."""
    c.sharp = 6
    c.wheels(-.95, .95, .78, .34, .16, 'ring', steer=.6)
    c.body(w=[(-1.45, .4), (-1.0, .7), (0, .78), (1.0, .7), (1.4, .44)], top=[(-1.45, .74), (-.95, .9), (0, .96), (1.0, .96), (1.4, .8)], bot=[(-1.45, .5), (-.9, .24), (.9, .24), (1.4, .5)], belt=.6, nu=1.5, nl=1.6, n=7, k=3, fender=None)
    c.arches(.04)
    c.cabin(roof=[(-1.2, .82), (-.4, 1.56), (.4, 1.6), (1.2, .86)], base=0, y0=.94, half=[(-1.2, .3), (-.3, .66), (.4, .66), (1.2, .32)], tumble=.3, n=1.7, ns=4, k=3, mat='glass')
    c.tube([(.0, .84, -1.2), (0, 1.57, -.4), (0, 1.61, .4), (0, .88, 1.2)], .028, 'accent', sides=5)
    for z in (-.4, .4):
        c.tube([(.68, .9, z), (.36, 1.4, z), (0, 1.6, z)], .024, 'accent', True, 5)
    c.lights([(.1, .74), (.36, .76), (.3, .64), (.14, .62)], inset=.008, rim='glow')
    c.lights([(.1, .8), (.36, .78), (.3, .66), (.14, .66)], True, inset=.008)
    c.band([(-.6, .5), (.6, .5), (.5, .56), (-.5, .56)], 'glow')
    for i in (1, 3):
        c.fender(i, .09, .1, .9, .03, .02, 'accent', crown=0)
    c.exhaust([(0, .5, 1.38)], .04, m=False)
