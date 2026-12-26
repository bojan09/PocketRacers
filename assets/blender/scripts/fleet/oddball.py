"""Oddballs: household objects with ideas above their station."""

import math

from fleet import registry

VEHICLES, car = registry()


@car('rub-a-dub')
def rub_a_dub(c):
    """Claw-foot bathtub with a shower head and a very brave duck."""
    c.wheels(-.95, .95, .74, .3, .18, 'dish', steer=.5)
    c.body(w=[(-1.35, .3), (-1.2, .52), (-.8, .64), (.7, .66), (1.2, .52), (1.35, .3)], top=[(-1.35, 1.0), (-1.0, .98), (.6, .98), (1.1, 1.12), (1.35, 1.2)], bot=[(-1.35, .7), (-1.0, .46), (.9, .46), (1.35, .8)], belt=.8, nu=5, nl=2.4, fender=None, n=20)
    c.cut('body', [c.solid([(math.copysign(abs(math.cos(a)) ** .7, math.cos(a)) * .54, math.copysign(abs(math.sin(a)) ** .7, math.sin(a)) * 1.16) for a in [i / 24 * math.tau for i in range(24)]], .6, 2, 'y')], 'stripe')
    rim = [(math.copysign(abs(math.cos(a)) ** .7, math.cos(a)) * .62, .99 + max(0, math.sin(a)) ** 3 * .22, math.copysign(abs(math.sin(a)) ** .7, math.sin(a)) * 1.28) for a in [i / 28 * math.tau for i in range(28)]]
    c.tube(rim, .06, 'stripe', closed=True, sides=8)
    # Foam.
    foam = [(-.3, -.7, .22), (.1, -.8, .26), (.34, -.4, .2), (-.32, -.2, .24), (.0, -.35, .28), (.3, .1, .22), (-.24, .3, .24), (.12, .45, .26), (-.1, .8, .2), (.3, .75, .18)]
    for x, z, r in foam:
        c.ball((x, .86, z), (r, r * .8, r), 'stripe', segs=10, rings=7)
    c.ball((0, 1.06, -.62), (.15, .13, .19), 'gold', segs=12, rings=8)
    c.ball((0, 1.24, -.72), .1, 'gold', segs=12, rings=8)
    c.box((0, 1.23, -.83), (.035, .014, .04), 'amber', bevel=.006)
    c.driver(0, .72, .3, 'accent', 'accent')
    c.tube([(0, .8, 1.3), (0, 1.9, 1.34), (0, 2.02, 1.2), (0, 2.0, .9)], .035, 'chrome', sides=8)
    c.lathe([(.03, 0), (.16, -.08), (.16, -.1), (0, -.1)], (0, 2.0, .88), 'chrome', 'y', 16)
    for s in (1, -1):
        c.tube([(.16 * s, .9, -1.32), (.16 * s, 1.16, -1.32), (.16 * s, 1.18, -1.16)], .028, 'chrome', sides=7)
        for k in range(4):
            a = k * math.pi / 2
            c.box((.16 * s + math.cos(a) * .05, 1.22, -1.32 + math.sin(a) * .05), (.03, .012, .012), 'chrome', bevel=.004, rot=(0, -math.degrees(a), 0))
        for z in (-.95, .95):
            c.tube([(.5 * s, .56, z * .85), (.66 * s, .44, z * .95), (.62 * s, .3, z)], .045, 'gold', sides=7)
    c.box((.42, .82, -1.22), (.09, .06, .03), 'light', True, .015, rot=(0, 24, 0))
    c.box((.36, .96, 1.33), (.07, .05, .03), 'lamp', True, .01)
    c.exhaust([(.2, .62, 1.24)], .045)


@car('peel-out')
def peel_out(c):
    """A banana. It drives."""
    c.wheels(-.95, .85, .56, .28, .16, 'candy', steer=.45)
    pts = []
    for i in range(13):
        t = i / 12
        a = math.radians(-62 + 124 * t)
        z, y = math.sin(a) * 1.75, 2.0 - math.cos(a) * 1.45
        r = [.05, .1, .24, .33, .38, .41, .42, .41, .38, .33, .25, .12, .06][i]
        pts.append((z, y, r, a))
    secs = []
    k = 10
    for z, y, r, a in pts:
        loop = []
        for j in range(k):
            b = j / k * math.tau
            f = 1.0 if j % 2 else .9
            x, h = math.cos(b) * r * f, math.sin(b) * r * f
            loop.append((x, y + h * math.cos(a), z - h * math.sin(a) * 1))
        secs.append(loop)
    c.loft('body', secs, 'body')
    c.cut('body', [c.solid([(-.28, -.3), (.28, -.3), (.28, .46), (-.28, .46)], .62, 2.2, 'y')], 'stripe')
    c.driver(0, .5, .14, 'accent', 'stripe')
    c.steering(0, .98, -.24, .14)
    c.lathe([(.07, 0), (.06, .22), (.08, .26), (0, .27)], (0, 1.24, -1.54), 'leather', 'y', 8, rot=(-58, 0, 0))
    c.ball((0, 1.2, 1.6), (.07, .07, .07), 'dark', segs=8, rings=6)
    for z in (-.95, .85):
        c.cyl((0, .28, z), .04, .5, 'chrome', 'x', 8)
        c.tube([(.0, .28, z), (0, .6, z * .92)], .05, 'chrome', sides=7)
    for s in (1, -1):  # peel flaps
        c.quad([(.3 * s, .98, -.35), (.36 * s, .98, .5), (.82 * s, .72, .34), (.8 * s, .7, -.1)], 'body', thick=.03)
        c.ball((.24 * s, .98, -.98), (.1, .1, .06), 'light', False, 12, 7)
        c.ball((.24 * s, .98, -1.03), (.045, .045, .03), 'dark', False, 8, 5)
        c.ball((.16 * s, .9, 1.16), (.06, .06, .04), 'lamp', False, 8, 5)
    c.wing(1.3, 1.52, .5, .22, 'accent', (.24,), post_y=1.0, end=(.04, .06))
    c.exhaust([(.14, .62, 1.0)], .035)


@car('sole-mate')
def sole_mate(c):
    """High-top sneaker with laces, toe cap and go-faster stripes."""
    c.wheels(-.95, .95, .6, .27, .2, 'roller', steer=.5)
    c.body(w=[(-1.55, .3), (-1.4, .48), (-.9, .6), (-.1, .5), (.8, .54), (1.3, .46), (1.42, .3)], top=[(-1.55, .72), (-1.35, .86), (-.9, .94), (-.4, 1.14), (.2, 1.5), (.5, 1.62), (1.3, 1.66), (1.42, 1.56)],
           bot=[(-1.55, .5), (-1.2, .46), (1.2, .46), (1.42, .54)], belt=.7, nu=2.6, nl=6, fender=None, n=22)
    c.body(w=[(-1.68, .34), (-1.5, .56), (-.9, .69), (-.1, .6), (.8, .62), (1.35, .54), (1.52, .34)], top=[(-1.68, .62), (-1.5, .66), (1.4, .62), (1.52, .6)], bot=[(-1.68, .5), (-1.4, .36), (1.3, .34), (1.52, .42)], belt=.5, nu=8, nl=8, n=16, mat='stripe', name='sole', fender=None)
    c.cut('body', [c.solid([(-.3, .3), (.3, .3), (.34, 1.24), (-.34, 1.24)], .85, 3, 'y')], 'accent')
    c.region('body', [(-.6, -1.6), (.6, -1.6), (.56, -1.02), (-.56, -1.02)], 'top', 'stripe', False, face=-.1)
    c.band([(-.2, .7), (.1, .7), (.62, 1.3), (.4, 1.36)], 'accent')
    c.band([(.2, .7), (.5, .7), (.94, 1.2), (.76, 1.28)], 'accent')
    for i in range(5):
        z = -.86 + i * .2
        y = c.topy('body', 0, z) + .02
        c.tube([(-.26, y - .03, z), (0, y + .03, z + .06), (.26, y - .03, z)], .03, 'stripe', sides=6)
        c.ball((.27, y - .03, z), .04, 'chrome', True, 8, 5)
    for s in (1, -1):
        c.tube([(0, 1.36, .02), (.2 * s, 1.56, -.06), (.36 * s, 1.44, -.12), (.14 * s, 1.36, -.04)], .028, 'stripe', sides=6)
    c.prism([(.26, 1.3), (.34, 2.0), (.24, 2.05), (.08, 1.4)], -.24, .24, 'accent', bevel=.04)
    c.driver(0, 1.0, .72, 'accent', 'body')
    c.lights([(.2, .72), (.4, .76), (.4, .84), (.2, .82)], inset=.01, rim='chrome')
    c.box((.3, .8, 1.42), (.07, .06, .03), 'lamp', True, .015)
    c.quad([(-.1, 1.62, 1.36), (.1, 1.62, 1.36), (.1, 1.95, 1.5), (-.1, 1.95, 1.5)], 'accent', thick=.03)
    c.exhaust([(.2, .6, 1.5)], .04)


@car('trolley-dash')
def trolley_dash(c):
    """Runaway shopping cart, groceries included."""
    c.wheels(-.9, .75, .46, .2, .1, 'roller', rtrack=.54, steer=.7)
    r = .016
    def ring(y, w0, w1, z0, z1, t=r, mat='chrome'):
        c.tube([(-w0, y, z0), (w0, y, z0), (w1, y, z1), (-w1, y, z1)], t, mat, closed=True, sides=5)
    ring(.72, .3, .42, -1.0, .8, .024)
    ring(1.42, .4, .56, -1.25, .95, .03)
    for t in (.25, .5, .75):
        ring(.72 + .7 * t, .3 + .1 * t, .42 + .14 * t, -1.0 - .25 * t, .8 + .15 * t)
    n = 5 if c.lod else 11
    for i in range(n):
        u = i / (n - 1)
        for s in (1, -1):
            c.tube([(s * (.3 + .12 * u), .72, -1.0 + 1.8 * u), (s * (.4 + .16 * u), 1.42, -1.25 + 2.2 * u)], .009, 'chrome', sides=4)
    for i in range(4 if c.lod else 7):
        u = -1 + 2 * i / (3 if c.lod else 6)
        c.tube([(u * .3, .72, -1.0), (u * .4, 1.42, -1.25)], .009, 'chrome', sides=4)
        c.tube([(u * .42, .72, .8), (u * .56, 1.42, .95)], .009, 'chrome', sides=4)
        c.tube([(u * .3, .72, -1.0), (u * .42, .72, .8)], .009, 'chrome', sides=4)
    for s in (1, -1):
        c.tube([(.5 * s, .3, .75), (.5 * s, .34, -.85), (.42 * s, .72, -.9)], .028, 'body', sides=7)
        c.tube([(.5 * s, .34, .7), (.46 * s, .72, .78), (.56 * s, 1.42, .95), (.52 * s, 1.6, 1.12)], .028, 'body', sides=7)
        for z in (-.9, .75):
            c.box((.5 * s, .28, z), (.035, .08, .06), 'metal', bevel=.012)
    c.tube([(-.56, 1.6, 1.12), (.56, 1.6, 1.12)], .042, 'body', sides=9)
    c.box((0, .74, -.1), (.36, .012, .86), 'metal', bevel=0)
    # Groceries.
    c.box((-.16, 1.06, -.72), (.14, .3, .09), 'accent', bevel=.01)
    c.box((-.16, 1.12, -.812), (.1, .12, .004), 'stripe', bevel=0)
    c.lathe([(.1, 0), (.1, .34), (.04, .46), (.045, .54), (0, .54)], (.16, .76, -.66), ['body', 'body', 'stripe', 'stripe'], 'y', 12)
    c.ball((.14, .9, -.34), (.17, .15, .17), 'gold', segs=12, rings=8)
    c.tube([(-.2, .82, -.34), (-.24, 1.3, -.42), (-.2, 1.66, -.5)], .055, 'leather', sides=8)
    c.driver(0, .82, .28, 'accent', 'stripe')
    c.box((.3, .66, -1.03), (.07, .06, .04), 'light', True, .015)
    c.box((.4, .66, .84), (.06, .05, .03), 'lamp', True, .01)
    c.cyl((.26, .5, .5), .12, .34, 'metal', 'z', 14, True)
    c.exhaust([(.26, .5, .9)], .08)
    c.box((0, 1.5, 1.14), (.16, .05, .02), 'accent', bevel=.008)


@car('couch-potato')
def couch_potato(c):
    """Three-seat sofa with scatter cushions and a standard lamp."""
    c.wheels(-.72, .72, .98, .3, .2, 'dish', steer=.5)
    c.box((0, .56, 0), (1.0, .14, .62), 'body', bevel=.06)
    for s in (1, -1):
        c.box((.98 * s, .8, .02), (.14, .32, .66), 'body', bevel=.08)
        c.cyl((.98 * s, 1.1, .02), .16, .67, 'body', 'z', 14)
        c.cyl((.98 * s, 1.1, -.655), .1, .01, 'accent', 'z', 12)
    for x in (-.55, 0, .55):
        c.box((x, .8, -.08), (.265, .11, .5), 'body', bevel=.06)
        c.box((x, 1.18, .5), (.265, .34, .13), 'body', bevel=.08, rot=(-12, 0, 0))
        for k in ((-.12, 1.3), (.12, 1.3), (0, 1.1)):
            c.ball((x + k[0], k[1], .37 + (k[1] - 1.1) * .2), .022, 'gold', segs=6, rings=4)
    c.box((0, 1.1, .68), (.96, .4, .08), 'body', bevel=.05, rot=(-12, 0, 0))
    c.box((-.62, 1.0, .1), (.2, .18, .07), 'accent', bevel=.06, rot=(-24, 20, 12))
    c.box((.64, 1.0, .14), (.2, .18, .07), 'stripe', bevel=.06, rot=(-24, -20, -10))
    c.driver(0, .88, .16, 'accent', 'stripe')
    c.steering(0, 1.22, -.3, .15)
    c.tube([(0, .56, -.62), (0, 1.1, -.38)], .025, 'chrome', sides=6)
    c.tube([(.8, .6, .74), (.8, 2.0, .74)], .022, 'gold', sides=6)
    c.lathe([(.12, .34), (.26, 0), (.25, 0), (.11, .34)], (.8, 1.78, .74), 'stripe', 'y', 16)
    c.ball((.8, 1.88, .74), .08, 'glow', segs=10, rings=6)
    for z in (-.72, .72):
        c.cyl((0, .3, z), .045, .9, 'chrome', 'x', 8)
    c.box((.7, .56, -.64), (.1, .06, .03), 'light', True, .02)
    c.box((.7, .56, .72), (.1, .05, .03), 'lamp', True, .015)
    c.exhaust([(.3, .4, .74), (.42, .4, .74)], .04)
    c.box((0, .34, 0), (.6, .06, .5), 'trim', bevel=.02)


@car('quackmobile')
def quackmobile(c):
    """Giant bath duck, aerodynamically questionable."""
    c.wheels(-.85, .8, .72, .3, .2, 'candy', steer=.5)
    c.ball((0, .86, .05), (.74, .52, 1.05), 'body', segs=20, rings=14)
    c.ball((0, 1.6, -.62), (.46, .44, .46), 'body', segs=18, rings=12)
    c.ball((0, 1.22, -.5), (.4, .34, .42), 'body', segs=16, rings=10)
    c.ball((0, 1.16, 1.02), (.3, .16, .34), 'body', segs=12, rings=8, rot=(38, 0, 0))
    c.ball((0, 1.5, -1.08), (.26, .06, .24), 'amber', segs=14, rings=8)
    c.ball((0, 1.42, -1.04), (.22, .05, .2), 'accent', segs=14, rings=8)
    for s in (1, -1):
        c.ball((.27 * s, 1.72, -.96), (.09, .11, .06), 'stripe', segs=12, rings=8)
        c.ball((.28 * s, 1.72, -1.01), (.05, .065, .03), 'dark', segs=10, rings=6)
        c.ball((.7 * s, .98, .2), (.14, .28, .52), 'body', segs=14, rings=9, rot=(-14, 6 * s, 10 * s))
        c.tube([(.34 * s, 1.68, -.48), (.42 * s, 1.72, -.6), (.4 * s, 1.74, -.86)], .02, 'dark', sides=5)
    c.lathe([(.36, -.06), (.44, 0), (.36, .06), (.3, 0), (.36, -.06)], (0, 1.28, .28), 'accent', 'y', 20)
    c.lathe([(0, .02), (.34, .02)], (0, 1.24, .28), 'dark', 'y', 16)
    c.driver(0, .92, .3, 'accent', 'stripe')
    c.box((0, .4, 0), (.56, .07, .95), 'trim', bevel=.03)
    for z in (-.85, .8):
        c.cyl((0, .3, z), .04, .66, 'chrome', 'x', 8)
    c.ball((.36, .78, -.86), (.09, .09, .05), 'light', True, 10, 6)
    c.ball((.36, .72, .98), (.07, .07, .05), 'lamp', True, 10, 6)
    c.exhaust([(.2, .5, 1.02)], .05)


@car('frankfurter')
def frankfurter(c):
    """Hot dog in a bun with a mustard zigzag."""
    c.wheels(-1.05, 1.05, .66, .3, .2, 'steelie', steer=.45)
    for s in (1, -1):
        c.pod((.3 * s, .74, 0), (.34, .36), -1.35, 1.35, 'gold', False, 2.6, tail=.2, nose=.2, k=12, end=.35)
    c.pod((0, 1.0, 0), (.3, .3), -1.75, 1.75, 'body', False, 2.0, tail=.14, nose=.14, k=14, end=.3)
    front = [((.13 if i % 2 else -.13), 1.3, -1.45 + i * .17) for i in range(9)]
    back = [((.13 if i % 2 else -.13), 1.3, .82 + i * .16) for i in range(5)]
    for p in (front, back):
        c.tube(p, .042, 'amber', sides=7)
    c.lathe([(.26, -.05), (.32, 0), (.26, .05), (.22, 0), (.26, -.05)], (0, 1.28, .42), 'trim', 'y', 16)
    c.driver(0, .92, .44, 'stripe', 'accent')
    c.windshield(.06, .24, .2, .08, y=1.24, frame='chrome', curve=.08)
    for i in range(7):  # lettuce frill
        z = -1.05 + i * .35
        c.ball((.5, .98, z), (.16, .05, .2), 'accent', True, 8, 5, rot=(0, 0, 14 if i % 2 else -10))
    for z in (-1.05, 1.05):
        c.cyl((0, .3, z), .04, .58, 'chrome', 'x', 8)
    c.box((0, .4, 0), (.46, .06, 1.1), 'trim', bevel=.02)
    c.ball((.3, .76, -1.3), (.1, .1, .06), 'light', True, 12, 7)
    c.ball((.3, .76, 1.3), (.08, .08, .05), 'lamp', True, 10, 6)
    c.tube([(-.6, .44, -1.28), (-.3, .42, -1.5), (.3, .42, -1.5), (.6, .44, -1.28)], .035, 'chrome', sides=8)
    c.tube([(-.6, .44, 1.28), (-.3, .42, 1.5), (.3, .42, 1.5), (.6, .44, 1.28)], .035, 'chrome', sides=8)
    c.exhaust([(.2, .5, 1.44)], .045)


@car('teapot-tempest')
def teapot_tempest(c):
    """Steaming teapot on a saucer, with sugar-lump exhausts."""
    c.wheels(-.9, .9, .84, .31, .18, 'wire', steer=.5)
    c.lathe([(.0, 0), (.5, 0), (.95, .1), (1.02, .16), (.96, .16), (.5, .08), (0, .08)], (0, .42, 0), ['stripe', 'stripe', 'accent', 'accent', 'stripe', 'stripe'], 'y', 28)
    c.lathe([(.42, 0), (.44, .05), (.72, .3), (.8, .56), (.7, .84), (.48, 1.0), (.44, 1.02)], (0, .5, .06), ['gold', 'body', 'body', 'accent', 'body', 'gold'], 'y', 28)
    c.lathe([(.32, 0), (.34, -.04), (.44, 0), (.44, .02)], (0, 1.52, .06), 'gold', 'y', 24)
    # Spout forward, handle aft.
    c.tube([(0, .86, -.62), (0, .94, -.95), (0, 1.22, -1.14), (0, 1.5, -1.3)], .13, 'body', sides=12)
    c.lathe([(.13, 0), (.16, .04), (.12, .05), (.1, 0)], (0, 1.48, -1.29), ['gold', 'gold', 'dark'], 'y', 14, rot=(-30, 0, 0))
    c.tube([(0, 1.34, .72), (0, 1.5, 1.0), (0, 1.34, 1.3), (0, .98, 1.26), (0, .8, .84)], .065, 'gold', sides=9)
    c.driver(0, 1.12, .1, 'accent', 'gold')
    c.tube([(.44 * math.cos(math.radians(a)), 1.53 + .5 * math.sin(math.radians(a)), .5) for a in (0, 40, 90, 140, 180)], .03, 'gold', sides=7)
    c.lathe([(.36, 0), (.3, .08), (.12, .14), (.05, .16), (.08, .22), (0, .27)], (0, 1.98, .56), ['body', 'body', 'body', 'gold', 'gold'], 'y', 20, rot=(-24, 0, 0))
    for k in range(6 if not c.lod else 3):
        a = math.radians(k * 60 + 30) if not c.lod else math.radians(k * 120 + 30)
        x, z = math.cos(a) * .8, .06 + math.sin(a) * .8
        c.ball((x, 1.04, z), (.07, .07, .07), 'stripe', segs=8, rings=6)
        c.ball((x * 1.07, 1.04, .06 + (z - .06) * 1.07), (.03, .03, .03), 'gold', segs=6, rings=4)
    for z in (-.9, .9):
        c.cyl((0, .31, z), .04, .76, 'chrome', 'x', 8)
        c.tube([(.4, .46, z * .5), (.5, .34, z)], .035, 'chrome', True, 6)
    c.ball((.46, .8, -.62), (.09, .09, .05), 'light', True, 12, 7)
    c.ball((.46, .8, .74), (.07, .07, .05), 'lamp', True, 10, 6)
    c.box((.34, .62, 1.0), (.09, .08, .08), 'stripe', True, .015)
    c.box((0, .36, 0), (.42, .05, .8), 'trim', bevel=.015)
    c.exhaust([(.34, .62, 1.12)], .04)
