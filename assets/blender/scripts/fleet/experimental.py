"""Experimental machines: record breakers and rolling laboratories."""

import math

from fleet import registry
from fleet.vintage import cigar, suspension

VEHICLES, car = registry()


def turbine(c, x, y, z, r, l, mat='body', glow=True):
    """Jet nacelle: intake lip, spinner, fan blades and a hot nozzle."""
    c.lathe([(r * .86, 0), (r, .03 * l), (r * 1.06, .25 * l), (r, .7 * l), (r * .74, l), (r * .66, l), (r * .6, .8 * l), (0, .8 * l)], (x, y, z), ['chrome', mat, mat, mat, 'metal', 'dark', 'glow' if glow else 'dark'], 'z', 22)
    c.lathe([(r * .86, 0), (r * .84, .12 * l), (0, .12 * l)], (x, y, z), 'dark', 'z', 22)
    c.lathe([(0, .02 * l), (r * .2, .06 * l), (r * .26, .12 * l)], (x, y, z), 'chrome', 'z', 12)
    if not c.lod:
        for k in range(9):
            a = k * math.tau / 9
            c.box((x + math.cos(a) * r * .54, y + math.sin(a) * r * .54, z + .1 * l), (r * .3, r * .07, .006), 'metal', bevel=0, rot=(0, 24, math.degrees(a)))


@car('mach-needle')
def mach_needle(c):
    """Twin-engined land-speed record car, nine metres of needle."""
    c.wheels(-1.9, 2.1, .3, .42, .16, 'cover', rtrack=1.02, rr=.46, rw=.18, steer=.14)
    cigar(c, [(-4.0, .5, .02, .02), (-3.4, .52, .14, .13), (-2.4, .56, .3, .28), (-1.0, .64, .42, .4), (.4, .7, .44, .44), (1.6, .72, .4, .42), (2.8, .74, .3, .34), (3.3, .76, .2, .24)], n=2.3, k=20)
    c.pod((0, 1.02, 0), (.24, .24), -1.3, .6, 'glass', False, 2.2, tail=.6, nose=.4)
    for s in (1, -1):
        turbine(c, .72 * s, .84, -.7, .33, 2.9, 'accent')
        c.pod((1.02 * s, .5, 0), (.17, .22), 1.5, 2.85, 'body', False, 3, tail=.4, nose=.3)
    c.fin(1.6, 3.2, 0, 1.0, 'body', .035, .25, m=False)
    c.prism([(2.9, 1.98), (3.55, 1.98), (3.6, 2.02), (2.95, 2.02)], -.5, .5, 'accent', bevel=.01)
    c.band([(-3.2, .5), (1.2, .62), (1.2, .7), (-3.2, .54)], 'stripe')
    c.roundel(-1.4, .66, .2, 'stripe')
    for s in (1, -1):
        c.prism([(-3.3, .56), (-3.0, .56), (-2.85, .55), (-3.2, .55)], .12 * s, .5 * s, 'trim')
    c.lathe([(.12, 0), (.18, .05), (.15, .22), (.12, .22), (.1, .05), (0, .04)], (0, .76, 3.26), ['metal', 'metal', 'dark', 'dark', 'glow'], 'z', 16)
    c.flame_at((.72, .84, 2.2), (-.72, .84, 2.2), (0, .76, 3.5))
    c.box((0, 1.98, 3.56), (.05, .03, .03), 'lamp', bevel=.008)


@car('sundial')
def sundial(c):
    """Solar racer: a flying panel with one tiny canopy."""
    c.wheels(-1.1, 1.0, .72, .27, .08, 'cover', steer=.3)
    c.prism([(-2.1, .62), (-1.9, .67), (-.6, .74), (1.2, .74), (2.2, .64), (2.2, .625), (1.2, .68), (-.6, .66), (-1.9, .6)], -.92, .92, 'body', bevel=.015)
    if not c.lod:
        for i in range(9):
            for j in range(6):
                z, x = -1.55 + i * .4, -.75 + j * .3
                if abs(x) < .3 and z < .5:
                    continue
                y = .745 if z > -.6 else .745 - (-.6 - z) * .055
                y = y if z < 1.2 else .745 - (z - 1.2) * .1
                c.box((x, y, z), (.135, .004, .185), 'dark', bevel=0)
                c.box((x, y + .004, z), (.125, .002, .004), 'metal', bevel=0)
    else:
        c.box((.55, .746, .3), (.33, .004, .9), 'dark', True, 0)
    c.pod((-.0, .72, 0), (.24, .34), -1.0, .7, 'glass', False, 2.1, tail=.6, nose=.4, k=12)
    for i, q in enumerate(c.w):
        c.pod((q['x'], .42, 0), (.09, .3), q['z'] - .52, q['z'] + .62, 'accent', False, 2.2, tail=.6, nose=.35)
        c.cyl((q['x'] + math.copysign(.1, q['x']), .3, q['z']), .16, .012, 'dark', 'x', 14)
    c.box((.6, .66, -2.06), (.1, .012, .02), 'light', True, .004)
    c.box((.6, .64, 2.2), (.1, .012, .01), 'lamp', True, .003)
    c.box((0, .64, 2.2), (.3, .01, .01), 'glow', bevel=.003)
    c.tube([(.3, .74, 1.4), (.32, 1.3, 1.5)], .006, 'trim', sides=4)
    c.exhaust([(.5, .6, 2.2)], .015, tip=False)


@car('propwash')
def propwash(c):
    """Airscrew car: caged propeller up front, wicker seat behind."""
    c.wheels(-1.0, 1.05, .56, .36, .1, 'wire', rtrack=.4, steer=.4)
    cigar(c, [(-1.15, .74, .26, .26), (-.9, .74, .36, .36), (-.2, .76, .42, .4), (.6, .74, .38, .36), (1.2, .7, .22, .24), (1.75, .66, .04, .06)], n=2.6)
    c.cockpit(.16, .28, .46, .56, .14, rim='leather')
    c.driver(0, .5, .2, 'leather', 'leather')
    c.windshield(-.36, .24, .24, .1, frame='chrome', curve=.1)
    # Propeller and its cage.
    c.lathe([(0, -.2), (.07, -.14), (.1, 0), (.1, .08)], (0, .82, -1.42), 'chrome', 'z', 14)
    for a in range(0, 360, 90):
        r = math.radians(a + 20)
        c.box((math.cos(r) * .32, .82 + math.sin(r) * .32, -1.4), (.24, .055, .014), 'gold', bevel=.01, rot=(18, 0, a + 20))
    n = 24
    for rr, z in ((.62, -1.5), (.62, -1.28), (.4, -1.56)):
        c.tube([(math.cos(i / n * math.tau) * rr, .82 + math.sin(i / n * math.tau) * rr, z) for i in range(n)], .014, 'chrome', closed=True, sides=5)
    for k in range(8):
        a = k * math.tau / 8
        c.tube([(0, .82, -1.62), (math.cos(a) * .4, .82 + math.sin(a) * .4, -1.56), (math.cos(a) * .62, .82 + math.sin(a) * .62, -1.5), (math.cos(a) * .62, .82 + math.sin(a) * .62, -1.28)], .009, 'chrome', sides=4)
    for k in (-1, 1):
        c.tube([(k * .44, .4, -1.3), (k * .3, .6, -.9)], .018, 'metal', sides=5)
        c.cyl((k * .22, .82, -1.2), .1, .12, 'metal', 'x', 12)
    suspension(c, .26, .5, .2)
    c.fin(1.0, 1.72, 0, .42, 'accent', .015, .1, m=False)
    for i in (1, 3):
        c.fender(i, .07, .15, .85, .04, .015, 'accent', crown=.015)
    c.roundel(.9, .78, .14)
    for s in (1, -1):
        c.cyl((.42 * s, .72, -.98), .08, .06, 'chrome', 'z', 12)
        c.ball((.42 * s, .72, -1.04), (.07, .07, .025), 'light', False, 10, 4)
    c.box((0, .68, 1.74), (.03, .03, .03), 'lamp', bevel=.006)
    c.exhaust([(.3, .52, -.7)], .02, tip=False)


@car('gemini-twin')
def gemini_twin(c):
    """Two fuselages, one wing between them."""
    c.wheels(-1.35, 1.3, .74, .33, .22, 'aero', rr=.35, rw=.28, steer=.3)
    for s in (1, -1):
        c.body(w=[(-2.1, .14), (-1.9, .22), (-1.35, .3), (0, .28), (1.3, .33), (2.0, .24), (2.3, .1)], top=[(-2.1, .44), (-1.85, .56), (-1.35, .76), (-.5, .72), (.6, .78), (1.3, .82), (2.0, .74), (2.3, .62)],
               bot=[(-2.1, .24), (-1.8, .14), (1.8, .14), (2.3, .4)], belt=.44, nu=2.4, nl=3.4, n=20, k=5, name=f'b{s}', xoff=.72 * s, fender=None)
        c.arches(.04, name=f'b{s}', only=[1, 3] if s > 0 else [0, 2])
        c.pod((.72 * s, .78, 0), (.21, .28), -.85, .9, 'glass', False, 2.2, tail=.6, nose=.4, k=12)
        c.fin(1.4, 2.36, .72 * s, .56, 'accent', .015, .14, name=f'b{s}', m=False)
        c.box((.72 * s, .5, -2.04), (.09, .025, .03), 'light', bevel=.008)
        c.box((.72 * s, .56, 2.3), (.06, .06, .03), 'lamp', bevel=.01)
    c.prism([(-1.7, .3), (-1.55, .36), (-1.2, .34), (-1.2, .3)], -.5, .5, 'accent', bevel=.01)
    c.prism([(-.3, .42), (.0, .5), (.7, .48), (1.0, .4), (.7, .4)], -.5, .5, 'body', bevel=.01)
    c.prism([(1.9, 1.24), (2.4, 1.28), (2.4, 1.24), (1.95, 1.2)], -.72, .72, 'accent', bevel=.01)
    turbine(c, 0, .58, .1, .17, 1.3, 'trim')
    c.flame_at((0, .58, 1.4))
    c.stripe(.66, .78, -2.0, -.9, 'stripe', name='b1', m=False)
    c.stripe(-.78, -.66, -2.0, -.9, 'stripe', name='b-1', m=False)
    c.exhaust([(0, .58, 1.42)], .08, m=False)


@car('downdraft')
def downdraft(c):
    """Fan car: sucks itself to the road with two enormous fans."""
    c.sharp = 24
    c.wheels(-1.45, 1.35, .84, .32, .3, 'slick', rr=.36, rw=.42, steer=.32)
    c.body(w=[(-2.2, .24), (-1.9, .34), (-1.0, .42), (-.2, .8), (1.0, .84), (1.6, .6)], top=[(-2.2, .32), (-1.8, .46), (-.9, .62), (0, .72), (1.0, .78), (1.6, .8)], bot=[(-2.2, .2), (-1.0, .1), (1.4, .1), (1.6, .18)], belt=.4, nu=3.6, nl=6, fender=None, n=18)
    c.arches(.04, only=[2, 3])
    c.cockpit(-.1, .24, .36, .22, .14)
    c.driver(0, .26, 0, 'accent', 'stripe')
    c.windshield(-.42, .2, .14, .1, frame=None, curve=.16)
    c.pod((0, .84, 0), (.17, .24), .26, 1.4, 'body', False, 2.6, tail=.6, nose=.1)
    c.box((0, .98, .27), (.1, .07, .01), 'dark', bevel=.01)
    for s in (1, -1):
        c.lathe([(.36, 0), (.4, .02), (.4, .22), (.36, .24), (.34, .02), (.36, 0)], ((.38 * s), .6, 1.66), ['accent', 'accent', 'accent', 'dark', 'dark'], 'z', 24)
        c.lathe([(0, .02), (.34, .02)], (.38 * s, .6, 1.7), 'dark', 'z', 20)
        for k in range(8):
            a = k * math.tau / 8
            c.box((.38 * s + math.cos(a) * .2, .6 + math.sin(a) * .2, 1.82), (.14, .045, .008), 'metal', bevel=0, rot=(0, 28, math.degrees(a)))
        c.lathe([(.08, 0), (.06, .06), (0, .08)], (.38 * s, .6, 1.82), 'chrome', 'z', 12)
        c.tube([(.3 * s, .4, -1.6), (.66 * s, .34, -1.45)], .02, 'trim', sides=6)
        c.tube([(.36 * s, .42, -1.2), (.66 * s, .34, -1.45)], .02, 'trim', sides=6)
        c.tube([(.34 * s, .22, -1.5), (.66 * s, .28, -1.45)], .02, 'trim', sides=6)
        c.box((.86 * s, .22, .2), (.02, .14, .85), 'accent', bevel=.008)
    c.wing(-2.1, .24, .9, .34, 'accent', (), end=(.04, .12), angle=6)
    c.stripe(-.1, .1, -2.1, -.5, 'stripe', m=False)
    c.roundel(.45, .5, .16)
    c.opening([(-.16, .3), (.12, .34), (.12, .58), (-.1, .58)], 'side', depth=.1, m=True)
    c.box((0, .98, 1.42), (.05, .03, .02), 'lamp', bevel=.006)
    c.mirrors(-.36, .74, (.05, .035, .04), 'accent', .16)
    c.exhaust([(0, .74, 1.62)], .05, m=False)


@car('tether')
def tether(c):
    """Tandem needle: outrigger wheels on carbon arms."""
    c.wheels(-1.5, 1.4, .98, .33, .14, 'blade', rtrack=.86, steer=.4)
    cigar(c, [(-2.4, .42, .05, .05), (-2.0, .44, .16, .14), (-1.2, .5, .26, .24), (0, .56, .3, .3), (1.2, .58, .28, .28), (2.0, .6, .14, .18), (2.4, .62, .05, .08)], n=2.2, k=18)
    c.pod((0, .72, 0), (.24, .38), -1.1, 1.3, 'glass', False, 2.1, tail=.55, nose=.42, k=14)
    c.seam('body', [(.0, -2.2), (.0, -1.1)], 'top', .04, 'accent', m=False)
    for q in c.w:
        s = math.copysign(1, q['x'])
        x = abs(q['x']) - q['w'] / 2 - .02
        z = q['z']
        c.prism([(z - .32, .5), (z - .2, .53), (z - .1, .5), (z - .2, .48)], .2 * s, x * s, 'trim')
        c.tube([(.24 * s, .5, z + .3), (x * s, .36, z)], .022, 'trim', sides=6)
        c.tube([(.24 * s, .34, z), (x * s, .28, z)], .022, 'trim', sides=6)
    for i in (1, 3):
        c.fender(i, .085, .2, .8, .03, .014, 'accent', crown=.01)
    c.lights([(.0, .46), (.1, .48), (.1, .44), (0, .43)], inset=0)
    c.fin(1.4, 2.4, 0, .5, 'accent', .014, .1, m=False)
    c.box((0, 1.06, 2.42), (.02, .06, .02), 'lamp', bevel=.004)
    c.band([(-1.6, .5), (1.8, .58), (1.8, .61), (-1.6, .53)], 'glow')
    c.exhaust([(.08, .54, 2.2)], .03)


@car('rocket-sled')
def rocket_sled(c):
    """Garden-shed rocket: lattice frame, seat, one very large motor."""
    c.wheels(-1.7, 1.2, .34, .27, .1, 'wire', rtrack=.82, rr=.38, rw=.2, rstyle='dish', steer=.25)
    for s in (1, -1):
        c.tube([(.12 * s, .32, -2.2), (.26 * s, .34, -1.2), (.4 * s, .36, .2), (.4 * s, .4, 1.6)], .026, 'body', sides=7)
        c.tube([(.12 * s, .4, -2.2), (.26 * s, .66, -1.0), (.36 * s, .74, 0), (.4 * s, .74, 1.6)], .024, 'body', sides=7)
        for i in range(6):
            z = -1.6 + i * .5
            c.tube([(.27 * s, .34, z), (.33 * s, .68, z + .25)], .014, 'body', sides=5)
            c.tube([(.33 * s, .68, z + .25), (.32 * s, .35, z + .5)], .014, 'body', sides=5)
        c.tube([(.38 * s, .4, .9), (.72 * s, .38, 1.2)], .032, 'metal', sides=6)
        c.tube([(.38 * s, .7, 1.3), (.72 * s, .38, 1.2)], .026, 'metal', sides=6)
        c.tube([(.14 * s, .36, -1.9), (.3 * s, .27, -1.7)], .02, 'metal', sides=6)
    cigar(c, [(-2.6, .36, .03, .03), (-2.3, .37, .13, .1), (-1.9, .4, .2, .16), (-1.5, .46, .22, .16)], mat='accent', n=2.4, k=14, name='nose')
    c.seat(0, .46, -.3, 'leather', .2, .54, m=False)
    c.driver(0, .46, -.2, 'accent', 'stripe')
    c.steering(0, .82, -.66, .13)
    # The motor.
    c.lathe([(0, 0), (.16, .08), (.3, .3), (.32, .5), (.32, 1.7), (.24, 1.82), (.16, 1.9), (.3, 2.2), (.27, 2.2), (.1, 1.94), (0, 1.94)], (0, .84, .2), ['accent', 'accent', 'accent', 'stripe', 'metal', 'metal', 'metal', 'dark', 'dark', 'glow'], 'z', 22)
    for z in (.8, 1.5):
        c.lathe([(.33, -.03), (.345, -.03), (.345, .03), (.33, .03)], (0, .84, z), 'accent', 'z', 20)
    for k in range(4):
        a = math.radians(45 + k * 90)
        c.quad([(math.cos(a) * .3, .84 + math.sin(a) * .3, 1.3), (math.cos(a) * .3, .84 + math.sin(a) * .3, 1.95), (math.cos(a) * .66, .84 + math.sin(a) * .66, 2.2), (math.cos(a) * .62, .84 + math.sin(a) * .62, 1.85)], 'accent', thick=.02)
    c.cyl((.42, .62, .3), .1, .3, 'chrome', 'z', 12, True)
    c.flame_at((0, .84, 2.5))
    c.box((.2, .5, -2.02), (.05, .035, .03), 'light', True, .008)
    c.box((.36, .76, 1.62), (.05, .03, .02), 'lamp', True, .006)
    c.exhaust([(0, .84, 2.42)], .14, m=False, tip=False)


@car('hexapod')
def hexapod(c):
    """Six independently steered legs around a survey capsule."""
    c.wheels(-1.45, 1.45, 1.02, .4, .26, 'beadlock', mid=[0], steer=.5)
    for q in c.w:
        if q['z'] == 0:
            q['x'] = math.copysign(1.16, q['x'])
        q['steer'] = q['z'] < -.1
    c.lathe([(0, .5), (.42, .52), (.66, .68), (.74, .9), (.68, 1.06), (.6, 1.1)], (0, 0, 0), ['trim', 'body', 'body', 'accent', 'body'], 'y', 24)
    c.ball((0, 1.09, 0), (.61, .52, .61), 'glass', segs=20, rings=12, half=True)
    c.lathe([(.60, 1.08), (.64, 1.1), (.60, 1.13)], (0, 0, 0), 'chrome', 'y', 24)
    c.seat(0, .98, .04, 'accent', .18, .4, m=False)
    for q in c.w:
        s = math.copysign(1, q['x'])
        a = math.atan2(q['z'], q['x'])
        p0 = (math.cos(a) * .6, .84, math.sin(a) * .6)
        knee = (q['x'] * .84, 1.02, q['z'] * .84)
        hub = (q['x'] - s * .16, .44, q['z'])
        c.tube([p0, knee], .07, 'body', sides=8)
        c.ball(knee, .1, 'accent', segs=12, rings=8)
        c.tube([knee, hub], .055, 'metal', sides=8)
        c.tube([(p0[0], .66, p0[2]), hub], .024, 'chrome', sides=6)
        c.ball(hub, .09, 'trim', segs=10, rings=6)
    c.box((0, .8, -.74), (.3, .06, .03), 'light', bevel=.015)
    c.box((0, .8, .74), (.3, .05, .03), 'lamp', bevel=.015)
    c.tube([(0, 1.6, 0), (0, 1.86, 0)], .016, 'metal', sides=5)
    c.lathe([(0, 0), (.1, .03), (.2, .1), (.18, .1), (0, .02)], (0, 1.86, 0), 'chrome', 'y', 14, rot=(-30, 0, 0))
    for a in (40, 140, 220, 320):
        r = math.radians(a)
        c.cyl((math.cos(r) * .7, .8, math.sin(r) * .7), .05, .03, 'glow', 'z', 10)
    c.exhaust([(.2, .62, .6)], .035)
