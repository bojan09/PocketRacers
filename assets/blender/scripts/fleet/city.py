"""Compact city cars."""

from fleet import registry

VEHICLES, car = registry()


@car('pippin')
def pippin(c):
    """Egg-shaped microcar with wrap-round glass and a two-tone roof."""
    c.wheels(-0.92, 0.92, 0.64, 0.27, 0.17, 'steelie')
    c.body(w=[(-1.42, .4), (-1.32, .6), (-1.0, .73), (0, .76), (1.0, .74), (1.3, .62), (1.4, .44)],
           top=[(-1.42, .5), (-1.3, .68), (-1.0, .82), (-0.6, .9), (1.0, .9), (1.3, .78), (1.4, .6)],
           bot=[(-1.42, .36), (-1.25, .22), (1.25, .22), (1.4, .36)], belt=.5, nu=2.8, nl=3.2,
           haunch=[(-.92, .32, .05, .03), (.92, .32, .05, .03)])
    c.arches(.045)
    c.flares(.04, .02, 'trim')
    c.cabin(roof=[(-1.0, .84), (-0.62, 1.22), (-0.2, 1.46), (0.3, 1.5), (0.8, 1.42), (1.15, 1.12), (1.3, .8)], base=0, y0=.86, half=[(-1.0, .56), (-0.4, .68), (0.8, .68), (1.3, .5)], tumble=.12, n=3.6, mat='accent')
    c.side_glass(-0.72, 1.02, [0.3], mt=.09, pw=.06)
    c.screen(.93, 1.36, .05, .07)
    c.screen(.95, 1.36, .07, .1, rear=True)
    c.round_lamp(.48, .66, .105)
    c.round_lamp(.5, .66, .07, rear=True)
    c.opening([(-.26, .42), (.26, .42), (.22, .5), (-.22, .5)], depth=.03, rim='chrome')
    c.bumper(-1.44, .34, .6, .03, 'trim', wrap=.2)
    c.bumper(1.42, .34, .6, .03, 'trim', rear=True, wrap=.2)
    c.seam('body', [(-0.5, .86), (-0.46, .32), (0.4, .32), (0.44, .86)])
    c.mirrors(-0.62, 1.0, (.06, .05, .05), 'accent', .07)
    c.handles([.3], .76, 'chrome')
    c.exhaust([(.3, .22, 1.34)], .025, m=False)
    c.plate(.5)


@car('breadbox')
def breadbox(c):
    """Kei van: flat face, sliding door, two-tone sandwich."""
    c.sharp = 32
    c.wheels(-1.12, 1.0, .64, .265, .17, 'cover')
    c.body(w=[(-1.62, .66), (-1.55, .71), (1.55, .71), (1.62, .67)], top=[(-1.62, .88), (-1.5, .95), (1.62, .95)], bot=[(-1.62, .3), (-1.5, .2), (1.5, .2), (1.62, .32)], belt=.6, nu=9, nl=7, n=14)
    c.arches(.045)
    c.cabin(roof=[(-1.6, .92), (-1.36, 1.6), (-1.2, 1.74), (1.45, 1.76), (1.55, 1.66), (1.62, .94)], base=0, y0=.94, half=[(-1.6, .66), (0, .70), (1.62, .67)], tumble=.06, n=8, mat='stripe')
    c.side_glass(-1.36, 1.42, [-.44, .48], y0=1.02, mt=.12, pw=.07)
    c.screen(1.0, 1.62, .06, .07)
    c.screen(1.04, 1.58, .09, .1, rear=True)
    c.round_lamp(.46, .68, .1)
    c.box((0, .68, -1.63), (.24, .06, .01), 'stripe', bevel=.01)
    c.slats(.2, [.65, .69, .72], r=.006, z=-1.645)
    c.bumper(-1.68, .34, .66, .035, 'stripe', wrap=.12)
    c.bumper(1.68, .34, .66, .035, 'stripe', wrap=.12, rear=True)
    c.lights([(.56, .56), (.64, .56), (.64, .84), (.56, .84)], True, rim='chrome')
    c.seam('body', [(-1.22, .95), (-1.2, .56), (-.8, .28), (-.5, .28), (-.46, .95)])
    c.seam('body', [(-.42, .95), (-.42, .28), (.46, .28), (.5, .95)])
    c.box((.715, .82, .95), (.008, .012, .5), 'trim', True, 0)
    c.box((0, 1.83, .3), (.4, .06, .5), 'accent', bevel=.03)
    c.handles([-.58, -.34], .84, 'chrome')
    c.mirrors(-1.32, 1.16, (.05, .08, .04), 'trim', .08, 'pod', 'cabin')
    c.exhaust([(.4, .22, 1.6)], .022, m=False)
    c.plate(.44)


@car('tricolo')
def tricolo(c):
    """Three-wheeled taxi with a fringed canopy."""
    c.wheels(1.0, .8, .58, .25, .14, 'cover')
    c.w = [q for q in c.w if q['z'] == .8]
    c.wheel(0, -1.05, .25, .13, 'cover', True)
    c.info['maxSteer'] = .5
    c.body(w=[(-1.0, .22), (-.9, .4), (-.5, .56), (.2, .62), (1.1, .62), (1.2, .56)], top=[(-1.0, .78), (-.85, .9), (-.5, .94), (-.3, .62), (.2, .58), (.35, .8), (1.2, .82)],
           bot=[(-1.0, .5), (-.8, .34), (1.1, .3), (1.2, .4)], belt=.5, nu=4, nl=4, n=18)
    c.arches(.045)
    c.fender(2, .1, .05, .95, .05, .025, 'accent', crown=.03, x=0)
    c.box((0, .74, .62), (.5, .06, .2), 'leather', bevel=.04)
    c.box((0, 1.0, .84), (.5, .22, .06), 'leather', bevel=.04, rot=(-10, 0, 0))
    c.box((0, .7, -.2), (.2, .05, .14), 'leather', bevel=.03)
    c.windshield(-.72, .44, .56, .12, frame='chrome', curve=.1, y=.9)
    c.tube([(-.24, 1.0, -.46), (0, 1.02, -.52), (.24, 1.0, -.46)], .018, 'rubber', sides=6)
    for z in (-.6, .28, 1.12):
        c.tube([(.54, .82 if z > 0 else .94, z), (.54, 1.62, z)], .018, 'chrome', True, 6)
    c.prism([(-.78, 1.56), (-.6, 1.66), (.3, 1.72), (1.1, 1.68), (1.28, 1.56), (1.1, 1.6), (.3, 1.64), (-.6, 1.6)], -.6, .6, 'accent', bevel=.015)
    if not c.lod:
        for i in range(14):
            z = -.62 + i * .13
            c.quad([(.605, 1.62, z), (.605, 1.62, z + .1), (.605, 1.52, z + .05)], 'stripe', True, .004)
    c.cyl((0, .74, -1.02), .1, .08, 'chrome', 'z', 16)
    c.ball((0, .74, -1.06), (.085, .085, .03), 'light', False, 12, 5)
    c.lights([(.4, .56), (.54, .56), (.54, .68), (.4, .68)], True)
    c.band([(-.5, .42), (1.1, .42), (1.1, .5), (-.5, .5)], 'stripe')
    c.tube([(0, .3, -1.05), (0, .7, -.9)], .035, 'trim', sides=7)
    c.bumper(1.26, .36, .54, .02, rear=True, wrap=.1)
    c.exhaust([(.3, .3, 1.24)], .022, m=False)
    c.mirrors(-.6, 1.2, (.05, .045, .04), 'chrome', .12, 'round', 'body')


@car('slimline')
def slimline(c):
    """Tandem two-seat commuter, half a car wide, covered wheels."""
    c.wheels(-1.0, .95, .52, .29, .13, 'aero', steer=.42)
    c.body(w=[(-1.3, .16), (-1.15, .28), (-.6, .36), (.6, .36), (1.2, .28), (1.35, .18)], top=[(-1.3, .62), (-1.1, .76), (-.6, .88), (.8, .92), (1.2, .84), (1.35, .7)],
           bot=[(-1.3, .42), (-1.0, .26), (1.1, .26), (1.35, .42)], belt=.56, nu=2.6, nl=3.2, fender=None)
    c.cabin(roof=[(-.98, .8), (-.45, 1.34), (-.1, 1.5), (.5, 1.52), (1.0, 1.3), (1.3, .82)], base=0, y0=.9, half=[(-.98, .22), (0, .34), (.8, .32), (1.3, .2)], tumble=.1, n=3.2, mat='trim')
    c.side_glass(-.7, 1.0, [.2], y0=.96, mt=.07, pw=.045)
    c.screen(.94, 1.4, .02, .03)
    c.screen(1.0, 1.38, .05, .05, rear=True)
    for i in (1, 3):
        c.fender(i, .095, .02, .98, .035, .025, 'body', crown=.02)
        q = c.w[i]
        c.box((.4, .34, q['z']), (.12, .025, .05), 'trim', True, .01)
    c.round_lamp(.0, .64, .09, m=False)
    c.ball((.52, .6, -1.24), (.04, .035, .03), 'light', True, 10, 5)
    c.box((.0, .76, 1.33), (.14, .025, .02), 'lamp', bevel=.008)
    c.box((.52, .5, 1.27), (.05, .03, .02), 'lamp', True, .008)
    c.band([(-1.1, .5), (1.2, .5), (1.2, .54), (-1.1, .54)], 'accent')
    c.seam('body', [(-.5, .88), (-.48, .34), (.24, .34), (.26, .92)])
    c.mirrors(-.7, 1.0, (.045, .035, .04), 'accent', .14)
    c.exhaust([(0, .34, 1.32)], .02, m=False)


@car('cabbie')
def cabbie(c):
    """High-roofed cab with running boards, roof sign and jump seats."""
    c.wheels(-1.38, 1.3, .72, .33, .18, 'cover', steer=.5)
    c.body(w=[(-2.1, .46), (-1.95, .62), (-1.3, .76), (-.5, .82), (1.4, .82), (1.95, .7), (2.1, .52)], top=[(-2.1, .84), (-1.9, .94), (-1.3, 1.02), (-.6, 1.08), (1.3, 1.08), (1.9, .92), (2.1, .74)],
           bot=[(-2.1, .36), (-1.9, .24), (1.9, .24), (2.1, .38)], belt=.7, nu=3.2, nl=4.4)
    c.arches(.05)
    c.cabin(roof=[(-.75, 1.05), (-.45, 1.52), (-.1, 1.72), (.7, 1.74), (1.25, 1.58), (1.7, 1.05)], base=0, y0=1.08, half=[(-.75, .66), (0, .74), (1.2, .72), (1.7, .6)], tumble=.09, n=4.6)
    c.side_glass(-.55, 1.42, [.2, 1.02], y0=1.12, mt=.12, pw=.07)
    c.screen(1.1, 1.6, .06, .08)
    c.screen(1.16, 1.52, .16, .18, rear=True)
    c.box((0, 1.8, .1), (.24, .07, .08), 'amber', bevel=.03)
    c.box((0, 1.8, .012), (.17, .035, .006), 'stripe', bevel=0)
    c.opening([(-.26, .46), (.26, .46), (.3, .72), (.2, .88), (-.2, .88), (-.3, .72)], depth=.06, rim='chrome', inset=.022)
    c.vbars([.0, .06, .12, .18], .48, .86, r=.006)
    c.round_lamp(.48, .76, .1)
    c.round_lamp(.42, .5, .05, z=-2.08, mat='amber')
    c.bumper(-2.18, .36, .74, .035, over=(.3,), wrap=.24)
    c.bumper(2.18, .36, .72, .035, over=(.3,), wrap=.24, rear=True)
    c.band([(-1.7, .84), (1.8, .84), (1.8, .9), (-1.7, .9)], 'accent')
    if not c.lod:  # chequers
        for i in range(12):
            c.band([(-.7 + i * .17, .84), (-.615 + i * .17, .84), (-.615 + i * .17, .9), (-.7 + i * .17, .9)], 'trim')
    c.box((.86, .28, -.05), (.07, .02, .78), 'trim', True, .01)
    c.lights([(.5, .56), (.62, .56), (.62, .76), (.5, .76)], True, rim='chrome')
    c.seam('body', [(-.6, 1.08), (-.56, .34), (.18, .34), (.2, 1.08)])
    c.seam('body', [(.22, 1.08), (.24, .34), (.86, .34), (1.02, .7), (1.04, 1.08)])
    c.handles([.06, .34], .98, 'chrome')
    c.mirrors(-.58, 1.2, (.05, .05, .05), 'chrome', .08, 'round')
    c.exhaust([(.4, .28, 2.08)], .026, m=False)


@car('voltino')
def voltino(c):
    """Boxy pixel-lamp electric runabout with a glazed lid."""
    c.sharp = 24
    c.wheels(-1.18, 1.18, .74, .32, .2, 'aero', steer=.4)
    c.body(w=[(-1.72, .72), (-1.62, .8), (1.6, .8), (1.7, .76)], top=[(-1.72, .8), (-1.6, .9), (-1.0, .94), (1.7, .94)], bot=[(-1.72, .32), (-1.6, .22), (1.6, .22), (1.7, .32)], belt=.6, nu=8, nl=8, n=14)
    c.arches(.05, 'square')
    c.flares(.05, .03, 'trim')
    c.cabin(roof=[(-1.02, .92), (-.72, 1.42), (-.5, 1.5), (1.35, 1.5), (1.5, 1.42), (1.66, .94)], base=0, y0=.94, half=[(-1.02, .72), (0, .76), (1.66, .72)], tumble=.09, n=9, mat='accent')
    c.side_glass(-.82, 1.44, [.1, .98], y0=.98, mt=.09, pw=.05)
    c.screen(.96, 1.42, .05, .06)
    c.screen(.98, 1.4, .07, .08, rear=True)
    c.region('cabin', [(-.52, -.4), (.52, -.4), (.52, 1.2), (-.52, 1.2)], 'top', 'glass', False, .014, rim='trim', face=.6)
    for rear, mat in ((False, 'light'), (True, 'lamp')):
        c.region('body', [(-.72, .6), (.72, .6), (.72, .78), (-.72, .78)], 'rear' if rear else 'front', 'trim', False)
        if not c.lod:
            for i in range(3):
                for j in range(2):
                    x, y = .46 + i * .085, .62 + j * .08
                    c.lights([(x, y), (x + .06, y), (x + .06, y + .058), (x, y + .058)], rear, mat, inset=0)
        else:
            c.lights([(.46, .62), (.69, .62), (.69, .76), (.46, .76)], rear, mat, inset=0)
    c.box((0, .36, -1.73), (.72, .08, .04), 'trim', bevel=.02)
    c.box((0, .36, 1.71), (.72, .08, .04), 'trim', bevel=.02)
    c.band([(-1.6, .26), (1.6, .26), (1.6, .36), (-1.6, .36)], 'trim')
    c.seam('body', [(-.72, .94), (-.7, .4), (.08, .4), (.08, .94)])
    c.seam('body', [(.1, .94), (.12, .4), (.68, .4), (.86, .66), (.92, .94)])
    c.prism([(1.36, 1.5), (1.78, 1.52), (1.78, 1.49), (1.42, 1.45)], -.68, .68, 'trim', bevel=.008)
    c.mirrors(-.74, 1.06, (.06, .055, .04), 'trim', .06)
    c.exhaust([(.4, .3, 1.7)], .02)


@car('squirt')
def squirt(c):
    """Eighties hot hatch: red pinstripe, box arches, rear diffuser spoiler."""
    c.sharp = 26
    c.wheels(-1.16, 1.14, .74, .29, .21, 'star')
    c.body(w=[(-1.78, .68), (-1.68, .76), (0, .78), (1.62, .77), (1.72, .72)], top=[(-1.78, .68), (-1.66, .76), (-1.1, .83), (-.75, .86), (1.62, .89), (1.72, .82)],
           bot=[(-1.78, .27), (-1.65, .16), (1.6, .16), (1.72, .28)], belt=.55, nu=6.5, nl=6, n=16)
    c.arches(.04)
    c.flares(.06, .05, 'trim')
    c.cabin(roof=[(-.86, .84), (-.38, 1.28), (-.15, 1.34), (1.1, 1.32), (1.56, .9)], base=0, y0=.88, half=[(-.86, .64), (0, .68), (1.1, .66), (1.56, .62)], tumble=.1, n=7)
    c.side_glass(-.66, 1.24, [.3], y0=.92, mt=.07, pw=.08)
    c.screen(.9, 1.26, .04, .05)
    c.screen(.95, 1.26, .08, .1, rear=True)
    c.region('body', [(-.64, .52), (.64, .52), (.64, .68), (-.64, .68)], 'front', 'trim', False)
    for x in (.34, .53):
        c.round_lamp(x, .6, .072, ring='chrome')
    c.slats(.62, [.505, .695], r=.007, mat='accent')
    c.prism([(-1.88, .18), (-1.8, .4), (-1.7, .4), (-1.7, .16)], -.72, .72, 'trim', bevel=.02)
    c.box((0, .34, 1.74), (.74, .1, .05), 'trim', bevel=.025)
    c.band([(-1.7, .36), (1.68, .36), (1.68, .39), (-1.7, .39)], 'accent')
    c.band([(-1.7, .16), (1.68, .16), (1.68, .34), (-1.7, .34)], 'trim')
    c.lights([(.4, .56), (.68, .56), (.68, .74), (.4, .74)], True, rim='trim')
    c.prism([(1.05, 1.33), (1.42, 1.32), (1.44, 1.28), (1.1, 1.28)], -.62, .62, 'trim', bevel=.012)
    c.seam('body', [(-.62, .86), (-.58, .26), (.34, .26), (.36, .88)])
    c.mirrors(-.52, .96, (.06, .045, .045), 'trim', .05)
    c.handles([.22], .74)
    c.exhaust([(-.42, .22, 1.74), (-.34, .22, 1.74)], .025, m=False)


@car('milkround')
def milkround(c):
    """Electric milk float: open cab, crates, squeaky-clean stripes."""
    c.wheels(-1.15, 1.0, .62, .27, .16, 'steelie', steer=.5)
    c.box((0, .44, .2), (.72, .07, 1.62), 'trim', bevel=.02)
    c.box((0, .54, .62), (.76, .04, 1.2), 'body', bevel=.015)
    c.body(w=[(-1.72, .5), (-1.62, .66), (-1.3, .72), (-.62, .72), (-.58, .7)], top=[(-1.72, .82), (-1.55, .94), (-1.3, .98), (-.58, .98)], bot=[(-1.72, .36), (-1.5, .26), (-.58, .3)], belt=.6, nu=3.4, nl=4, n=12)
    c.arches(.045, only=[0, 1])
    c.cut('body', [c.solid([(-1.28, .5), (-.8, .5), (-.8, 2), (-1.28, 2)], -1.5, 1.5)], 'dark')
    c.windshield(-1.44, .6, .62, .12, y=.95, curve=.12, frame='body', top=.96)
    c.box((0, .62, -.92), (.5, .08, .16), 'leather', bevel=.03)
    c.prism([(-.62, .96), (-.56, .96), (-.56, 1.7), (-.62, 1.7)], -.7, .7, 'body', bevel=.01)
    c.prism([(-1.52, 1.6), (-1.3, 1.72), (1.86, 1.72), (1.9, 1.66), (-1.3, 1.64)], -.76, .76, 'accent', bevel=.02)
    for z in (.6, 1.78):
        c.tube([(.7, .56, z), (.7, 1.68, z)], .022, 'body', True, 6)
    c.steering(-.3, .96, -1.16, .15)
    for i in range(3):
        for j in range(2):
            z, x = -.24 + i * .66, .36
            y = .68 + j * .26
            if i == 2 and j == 1:
                continue
            c.box((x, y, z), (.32, .1, .28), 'accent' if (i + j) % 2 else 'stripe', True, .015)
            if not c.lod:
                for a in (-.16, 0, .16):
                    for b in (-.14, .04, .2):
                        c.lathe([(.045, 0), (.045, .07), (.022, .12), (.025, .15), (0, .15)], (x + a, y + .07, z + b), ['stripe', 'stripe', 'stripe', 'accent'], 'y', 6, True)
    c.round_lamp(.42, .66, .09)
    c.box((.5, .5, 1.84), (.1, .04, .02), 'lamp', True, .008)
    c.stripe(-.6, .6, -1.72, -1.45, 'stripe', m=False, face=.3)
    c.bumper(-1.78, .34, .62, .025, wrap=.14)
    c.exhaust([(.3, .4, 1.84)], .02)
