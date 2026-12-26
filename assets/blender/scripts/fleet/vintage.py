"""Vintage racing: goggles, leather straps and brave drivers."""

import math

from fleet import registry

VEHICLES, car = registry()


def cigar(c, sections, mat='body', n=2.2, k=16, name='body'):
    """Round-bodied single seater from (z, y centre, half width, half height)."""
    k = 10 if c.lod else k
    secs = []
    for z, y, w, h in sections:
        loop = []
        for i in range(k):
            a = i / k * math.tau
            ca, sa = math.cos(a), math.sin(a)
            loop.append((math.copysign(abs(ca) ** (2 / n), ca) * w, y + math.copysign(abs(sa) ** (2 / n), sa) * h, z))
        secs.append(loop)
    c.loft(name, secs, mat)


def suspension(c, x0, y0, spread=.22, i=None):
    """Exposed wishbones to every wheel."""
    for q in c.w:
        if q['x'] <= 0:
            continue
        x, z, r = q['x'] - q['w'] / 2, q['z'], q['r']
        c.tube([(x0, y0 + .08, z - spread), (x, r + .06, z)], .014, 'metal', True, 5)
        c.tube([(x0, y0 + .08, z + spread), (x, r + .06, z)], .014, 'metal', True, 5)
        c.tube([(x0, y0 - .08, z), (x, r - .06, z)], .016, 'metal', True, 5)


@car('quicksilver')
def quicksilver(c):
    """Thirties grand-prix streamliner: long polished cigar, side louvres."""
    c.wheels(-1.45, 1.3, .74, .37, .16, 'wire', rr=.39, rw=.2)
    cigar(c, [(-2.15, .56, .16, .14), (-2.0, .57, .28, .24), (-1.5, .6, .34, .3), (-.6, .64, .36, .33), (.3, .66, .37, .34), (.9, .66, .32, .32), (1.6, .62, .2, .24), (2.25, .58, .05, .08)], n=2.5)
    c.cockpit(.36, .24, .34, .72, .12, rim='leather')
    c.driver(0, .5, .46, 'stripe', 'leather')
    c.windshield(-.04, .22, .16, .06, frame='chrome', curve=.1)
    c.opening([(-.2, .44), (.2, .44), (.24, .6), (.1, .74), (-.1, .74), (-.24, .6)], depth=.08, rim='chrome', inset=.02)
    c.vbars([.0, .05, .1, .15], .45, .72, r=.004)
    for i in range(9):
        c.region('body', [(-1.5 + i * .13, .62), (-1.47 + i * .13, .62), (-1.44 + i * .13, .8), (-1.47 + i * .13, .8)], 'side', 'dark', True)
    c.pod((0, .98, 0), (.12, .16), .7, 2.0, 'body', False, 2.2, tail=.75, nose=.15)
    suspension(c, .28, .5)
    c.side_pipes(.4, .56, -1.0, 2.0, .035, heads=5, end=False)
    c.exhaust([(.4, .56, 2.05)], .035)
    c.roundel(-.4, .74, .13, 'accent')
    c.tube([(.24, .96, -.3), (.36, 1.0, -.32)], .008, 'chrome', True, 5)
    c.cyl((.38, 1.0, -.32), .045, .015, 'chrome', 'z', 12, True)
    c.box((0, .6, 2.22), (.035, .035, .03), 'lamp', bevel=.008)


@car('brass-comet')
def brass_comet(c):
    """1908 giant: chain drive, barrel tank, brass lamps, no doors."""
    c.wheels(-1.35, 1.2, .68, .46, .12, 'wood', steer=.4)
    for s in (1, -1):
        c.box((.3 * s, .56, 0), (.03, .05, 1.7), 'accent', bevel=.01)
        for z in (-1.35, 1.2):
            c.tube([(.34 * s, .56, z - .42), (.4 * s, .47, z), (.34 * s, .56, z + .42)], .022, 'trim', sides=5)
        c.tube([(.4 * s, .52, .35), (.52 * s, .5, 1.2)], .022, 'trim', sides=5)
    c.cyl((0, .46, -1.35), .03, .6, 'trim', 'x', 8)
    c.cyl((0, .46, 1.2), .035, .6, 'trim', 'x', 8)
    c.prism([(-1.45, .6), (-.3, .6), (-.3, 1.08), (-1.45, 1.0)], -.3, .3, 'body', bevel=.05)
    for x in (.12,):
        c.tube([(x, 1.03, -1.42), (x, 1.1, -.32)], .012, 'gold', True, 5)
    c.lathe([(.0, -.05), (.3, -.05), (.32, 0), (.3, .05), (0, .05)], (0, .84, -1.52), 'gold', 'z', 18)
    c.cyl((0, .84, -1.575), .24, .01, 'dark', 'z', 18)
    c.lathe([(.05, 0), (.03, .05), (.05, .08), (0, .1)], (0, 1.15, -1.52), 'gold', 'y', 8)
    c.box((0, .6, .45), (.42, .02, .7), 'leather', bevel=.01)
    for x in (.21, -.21):
        c.box((x, .76, .32), (.19, .1, .2), 'leather', bevel=.05)
        c.box((x, 1.0, .54), (.19, .22, .05), 'leather', bevel=.05, rot=(-14, 0, 0))
    c.driver(-.21, .78, .36, 'trim', 'leather')
    c.steering(-.21, 1.12, -.02, .19, 'leather', 48)
    c.cyl((0, .96, 1.1), .26, .46, 'body', 'x', 18)
    for x in (.3, -.3):
        c.cyl((x, .96, 1.1), .27, .02, 'gold', 'x', 18)
    c.spare((0, 1.0, 1.6), .44, .12, 'z')
    for s in (1, -1):
        c.cyl((.46 * s, .92, -1.4), .11, .1, 'gold', 'z', 14)
        c.ball((.46 * s, .92, -1.49), (.1, .1, .04), 'light', False, 12, 5)
    c.tube([(-.46, .8, -1.4), (.46, .8, -1.4)], .016, 'gold', sides=6)
    for i, a in ((1, .9), (3, .84)):
        c.fender(i, .1, .1, a, .08, .02, 'accent', crown=.02)
    c.tube([(.3, .72, -1.1), (.44, .7, -1.0), (.44, .5, -.6), (.42, .48, 1.5)], .04, 'metal', sides=8)
    c.exhaust([(.42, .48, 1.55)], .04, m=False)
    c.lathe([(.02, 0), (.04, .08), (.1, .2), (.09, .2), (0, .1)], (-.5, 1.06, .1), 'gold', 'z', 12, rot=(0, 180, 0))
    c.box((.2, .74, 1.62), (.05, .05, .03), 'lamp', bevel=.01)
    c.box((0, 1.0, -.86), (.302, .008, .05), 'leather', bevel=0)


@car('trident-three')
def trident_three(c):
    """Three-wheeled V-twin cyclecar with a barrel tail."""
    c.wheels(-1.05, 1.0, .72, .33, .12, 'wire', steer=.4)
    c.w = c.w[:2]
    c.wheel(0, 1.05, .33, .15, 'wire')
    c.fender(1, .1, .1, .8, .06, .02, 'accent', crown=.02)
    cigar(c, [(-.95, .6, .2, .2), (-.8, .62, .3, .26), (-.2, .66, .4, .3), (.5, .66, .42, .3), (.95, .62, .3, .26), (1.35, .56, .14, .16), (1.5, .54, .05, .06)], n=2.6)
    c.cut('body', [c.solid([(.7, .1), (.7, .62), (1.42, .62), (1.42, .1)], -.1, .1)])
    c.cockpit(.22, .32, .38, .52, .14, rim='leather')
    c.driver(-.14, .52, .32, 'leather', 'accent', s=.92)
    c.windshield(-.16, .2, .18, .08, x=-.12, frame='chrome', curve=.06)
    # Exposed V-twin.
    for a in (28, -28):
        r = math.radians(a)
        for j in range(5):
            h = .1 + j * .045
            c.cyl((math.sin(r) * h, .52 + math.cos(r) * h, -1.12), .085, .008, 'metal', 'y', 12, rot=(0, 0, -a))
        c.cyl((math.sin(r) * .33, .52 + math.cos(r) * .33, -1.12), .06, .04, 'chrome', 'y', 10, rot=(0, 0, -a))
        s = 1 if a > 0 else -1
        c.tube([(.17 * s, .76, -1.14), (.3 * s, .74, -1.08), (.42 * s, .5, -.8), (.46 * s, .48, 1.0)], .028, 'chrome', sides=7)
    c.cyl((0, .48, -1.1), .13, .09, 'metal', 'x', 14)
    for y in (.5, .32):
        c.tube([(-.68, .33 + (y - .4) * .5, -1.05), (0, y, -1.0), (.68, .33 + (y - .4) * .5, -1.05)], .016, 'metal', sides=5)
    for s in (1, -1):
        c.cyl((.3 * s, .82, -.92), .085, .07, 'chrome', 'z', 12)
        c.ball((.3 * s, .82, -.985), (.075, .075, .03), 'light', False, 12, 5)
    c.box((0, .68, 1.42), (.05, .03, .02), 'lamp', bevel=.008)
    c.stripe(-.05, .05, -.8, -.2, 'stripe', m=False)
    c.exhaust([(.46, .48, 1.05)], .03)


@car('emerald-ghost')
def emerald_ghost(c):
    """Fifties front-engined grand prix car with a tall teardrop tail."""
    c.wheels(-1.35, 1.2, .76, .35, .18, 'wire', rr=.38, rw=.23)
    cigar(c, [(-2.1, .44, .14, .1), (-1.95, .46, .26, .2), (-1.4, .52, .36, .3), (-.5, .56, .4, .34), (.4, .6, .42, .36), (1.0, .64, .36, .4), (1.6, .66, .22, .32), (2.05, .64, .06, .12)], n=2.4)
    c.cockpit(.28, .27, .36, .56, .14, rim='leather')
    c.pod((0, .98, 0), (.18, .2), .62, 1.9, 'body', False, 2.2, tail=.7, nose=.2)
    c.driver(0, .5, .36, 'accent', 'stripe')
    c.windshield(-.16, .28, .24, .16, frame=None, curve=.3)
    c.opening([(-.17, .4), (.17, .4), (.2, .47), (.12, .55), (-.12, .55), (-.2, .47)], depth=.08, rim='accent', inset=.02)
    c.scoop(-.9, .2, .08, .07, .4)
    suspension(c, .3, .44)
    c.side_pipes(.44, .62, -1.0, 1.75, .045, heads=4, end=False)
    c.exhaust([(.44, .62, 1.8)], .045)
    c.roundel(.0, .74, .16)
    c.region('body', [(-.26, -2.1), (.26, -2.1), (.34, -1.55), (-.34, -1.55)], 'top', 'accent', False)
    c.lathe([(.0, 0), (.05, 0), (.05, .02), (0, .02)], (0, 1.02, .52), 'chrome', 'y', 10)
    for x in (.4,):
        c.tube([(x, .9, -.1), (x + .1, .98, -.12)], .008, 'chrome', True, 5)
        c.cyl((x + .12, .99, -.12), .05, .015, 'chrome', 'z', 12, True)
    for x in (-.05, .05):
        c.box((x, .66, 1.98), (.03, .04, .06), 'lamp', bevel=.008)


@car('belly-tanker')
def belly_tanker(c):
    """Salt-lake special built from a drop tank."""
    c.wheels(-1.35, 1.1, .56, .33, .13, 'dish', rtrack=.6, rr=.36, rw=.18, steer=.2)
    cigar(c, [(-2.35, .52, .03, .03), (-2.2, .52, .16, .16), (-1.7, .52, .34, .34), (-1.0, .52, .44, .44), (0, .54, .48, .47), (.8, .54, .44, .43), (1.6, .54, .28, .28), (2.3, .54, .06, .06)], n=2.0, k=20)
    c.cockpit(.1, .24, .3, .62, .14, rim='trim')
    c.driver(0, .52, .14, 'leather', 'accent')
    c.ball((0, .92, -.02), (.23, .26, .34), 'glass', half=True)
    c.pod((0, .94, 0), (.16, .22), .42, 1.3, 'body', False, 2.0, tail=.7, nose=.2)
    for z in (-1.35, 1.1):
        c.cyl((0, .34, z), .035, .52, 'chrome', 'x', 8)
        c.pod((.38, .34, 0), (.1, .04), z - .16, z + .2, 'body', True, 2.0)
    for i in range(4):
        z = .55 + i * .14
        c.tube([(.34, .72, z), (.52, .84, z + .06), (.58, .92, z + .2)], .032, 'chrome', True, 7)
    c.region('body', [(-2.4, .2), (-1.5, .1), (-1.2, .5), (-1.9, .62), (-2.4, .7)], 'side', 'accent', True)
    c.band([(-1.0, .5), (1.9, .5), (1.4, .58), (-.8, .6)], 'stripe')
    c.roundel(-.55, .58, .16)
    c.fin(1.3, 2.32, 0, .34, 'accent', .015, .04, m=False)
    c.exhaust([(.58, .92, .75)], .03, tip=False)
    c.box((0, .56, 2.3), (.03, .03, .03), 'lamp', bevel=.006)


@car('midnight-longtail')
def midnight_longtail(c):
    """Sixties endurance coupe: low bubble roof, long kicked tail."""
    c.wheels(-1.25, 1.25, .76, .33, .22, 'star', rr=.345, rw=.29)
    c.body(w=[(-2.05, .56), (-1.9, .8), (-1.25, .92), (-.2, .84), (1.25, .94), (2.0, .86), (2.2, .8)], top=[(-2.05, .44), (-1.85, .58), (-1.25, .76), (-.6, .72), (.5, .74), (1.25, .84), (2.0, .82), (2.2, .84)],
           bot=[(-2.05, .26), (-1.9, .15), (1.9, .15), (2.2, .34)], belt=.46, nu=2.5, nl=4, haunch=[(-1.25, .42, .03, .13), (1.25, .46, .04, .11)], waist=(.36, .12, .05))
    c.arches(.04)
    c.cabin(roof=[(-.82, .72), (-.3, 1.0), (.0, 1.06), (.35, 1.04), (1.2, .86), (1.8, .78)], base=0, y0=.76, half=[(-.82, .54), (-.1, .64), (.5, .56), (1.8, .3)], tumble=.2, n=2.7)
    c.side_glass(-.6, .5, [], y0=.76, mt=.045)
    c.screen(.76, 1.0, .03, .05)
    c.region('body', [(.44, .46), (.76, .56), (.8, .7), (.6, .72), (.44, .6)], 'front', 'glass', True, .012, rim='chrome')
    for x, y in ((.54, .58), (.68, .63)):
        c.round_lamp(x, y, .055, ring='chrome', bulge=.2)
    c.opening([(-.36, .24), (.36, .24), (.3, .36), (-.3, .36)], depth=.06, rim='trim')
    for s in (1, -1):
        c.region('body', [(.14 * s - .1, -1.7), (.14 * s + .1, -1.7), (.17 * s + .08, -1.3), (.17 * s - .08, -1.3)], 'top', 'dark', False)
    c.stripe(-.14, .14, -2.0, 2.18, 'stripe', m=False, face=.3)
    c.region('cabin', [(-.14, -.3), (.14, -.3), (.14, 1.75), (-.14, 1.75)], 'top', 'stripe', False, face=.4)
    c.roundel(.0, .5, .17)
    c.region('body', [(-.7, .38), (.7, .38), (.74, .66), (-.74, .66)], 'rear', 'dark', False, .012, rim='trim')
    for x in (.5, .66):
        c.round_lamp(x, .62, .05, rear=True)
    c.exhaust([(.1, .5, 2.18), (.24, .5, 2.18)], .04)
    c.opening([(.5, .5), (.8, .54), (.84, .72), (.62, .72)], 'side', depth=.06, m=True)
    c.prism([(1.9, .82), (2.32, .94), (2.32, .91), (1.95, .78)], -.8, .8, 'body', bevel=.01)
    c.seam('body', [(-.55, .72), (-.5, .24), (.36, .24), (.4, .74)])
    c.mirrors(-1.0, .84, (.04, .04, .045), 'chrome', .04, 'round')


@car('thunderwedge')
def thunderwedge(c):
    """Seventies unlimited sports racer: slab nose, towering intakes, wing."""
    c.sharp = 26
    c.wheels(-1.25, 1.25, .84, .33, .28, 'mesh', rr=.37, rw=.4)
    c.body(w=[(-2.1, .92), (-1.95, 1.0), (1.6, 1.02), (1.8, 1.0)], top=[(-2.1, .3), (-1.6, .5), (-1.25, .68), (-.7, .56), (.3, .56), (1.0, .72), (1.6, .74), (1.8, .7)],
           bot=[(-2.1, .16), (1.6, .13), (1.8, .3)], belt=.3, nu=6, nl=6, haunch=[(-1.25, .4, 0, .1), (1.25, .45, 0, .1)])
    c.arches(.05)
    c.cockpit(-.02, .5, .36, .26, .16)
    c.driver(-.22, .3, .1, 'accent', 'stripe')
    c.windshield(-.46, .5, .2, .14, frame=None, curve=.26)
    c.tube([(-.42, .56, .42), (-.4, 1.12, .44), (-.04, 1.12, .44), (-.02, .56, .42)], .03, 'chrome', sides=7)
    c.cockpit(1.0, .32, .42, .4, .08)
    c.engine_block((0, .58, 1.0), 1.0, 4, True)
    c.wing(1.95, 1.16, .92, .42, 'accent', (.5,), post_y=.72, end=(.12, .14), thick=.04, angle=10)
    c.region('body', [(-.4, .18), (.4, .18), (.4, .28), (-.4, .28)], 'front', 'dark')
    c.opening([(.5, -1.72), (.8, -1.72), (.8, -1.55), (.5, -1.55)], 'top', depth=.04, m=True)
    c.stripe(.16, .3, -2.0, -.45, 'stripe')
    c.region('body', [(-.24, -1.95), (.24, -1.95), (.24, -1.35), (-.24, -1.35)], 'top', 'stripe', False)
    c.roundel(.5, .36, .15)
    c.exhaust([(.36, .5, 1.78)], .05)
    c.box((.84, .5, 1.8), (.07, .04, .03), 'lamp', True, .008)
    c.box((.74, .43, -1.86), (.1, .05, .02), 'light', True, .006, rot=(-40, 0, 0))
    c.scoop(.55, .66, .16, .16, .5, 'body', m=True)
    c.splitter(.16, .92, .05)
    c.mirrors(-.5, .7, (.05, .04, .04), 'accent', .08)


@car('board-tracker')
def board_tracker(c):
    """Twenties oval racer: boat tail, bare chassis, drum of a radiator."""
    c.wheels(-1.25, 1.2, .64, .4, .12, 'wire', steer=.28)
    c.body(w=[(-1.45, .24), (-1.38, .27), (-.6, .3), (.2, .34), (.8, .3), (1.5, .14), (1.95, .03)], top=[(-1.45, .9), (-1.36, .93), (-.4, .98), (.3, .96), (.9, .88), (1.5, .74), (1.95, .6)],
           bot=[(-1.45, .5), (.8, .42), (1.95, .54)], belt=.72, nu=3.4, nl=4, fender=None, n=18)
    c.cockpit(.3, .24, .34, .64, .12, rim='leather')
    c.driver(0, .56, .38, 'leather', 'leather')
    c.steering(0, .96, .04, .15, 'leather')
    c.windshield(-.1, .16, .14, .05, frame='chrome', curve=.02)
    c.region('body', [(-.2, .54), (.2, .54), (.2, .88), (-.2, .88)], 'front', 'dark', False, .016, rim='chrome')
    c.vbars([.0, .05, .1, .15], .55, .87, r=.004)
    for z in (-1.0, -.86, -.72, -.58, -.44):
        c.region('body', [(z, .68), (z + .03, .68), (z + .05, .88), (z + .02, .88)], 'side', 'dark', True)
    for s in (1, -1):
        c.box((.22 * s, .44, -.1), (.025, .04, 1.5), 'accent', bevel=.008)
        for z in (-1.25, 1.2):
            c.tube([(.26 * s, .46, z - .36), (.3 * s, .4, z), (.26 * s, .46, z + .36)], .018, 'trim', sides=5)
    for z in (-1.25, 1.2):
        c.cyl((0, .4, z), .026, .58, 'chrome', 'x', 8)
    c.tube([(.3, .8, -1.1), (.42, .74, -1.0), (.42, .56, -.7), (.42, .52, 1.75)], .036, 'chrome', sides=8)
    for i in range(3):
        c.tube([(.29, .8, -.9 + i * .18), (.42, .62, -.84 + i * .18)], .024, 'chrome', sides=6)
    c.exhaust([(.42, .52, 1.8)], .036, m=False)
    c.roundel(1.05, .72, .13)
    c.box((0, .9, -.7), (.302, .006, .03), 'leather', bevel=0)
    c.tube([(-.3, .8, .15), (-.42, .74, .3), (-.42, .74, .6)], .012, 'chrome', sides=5)
    c.lathe([(.03, 0), (.02, .04), (.035, .07), (0, .1)], (0, .92, -1.4), 'chrome', 'y', 8)
    c.box((0, .6, 1.96), (.02, .02, .02), 'lamp', bevel=.004)
