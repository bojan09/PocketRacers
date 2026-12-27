"""World prop packs. Every module in PACKS defines PROPS = {name: function}
taking a kit Model; each is exported near and far into one GLB per world.

Naming: 'tile'-less, single props. '+' colours glow, '~' sway in the wind.
"""

import importlib
import json
import math
import os
import time

import bpy

import glb
import kit

# 'accessories' is the garage's bolt-on parts; it shares this pipeline.
PACKS = ['accessories', 'neon_tokyo', 'desert_outlaws', 'arctic_rush', 'tropical_paradise', 'industrial_mayhem', 'cyber_metropolis', 'alpine_legends', 'volcanic_inferno', 'retro_arcade', 'lunar_speedway']


def model(fn, lod):
    m = kit.Model(lod)
    m.sharp = 34
    fn(m)
    return m


def build_pack(name, only, opts, b):
    t = time.time()
    kit.reset()
    mod = importlib.import_module(f'worlds.{name}')
    wid = name.replace('_', '-')
    meshes, sizes, obs = {}, {}, []
    for pn, fn in mod.PROPS.items():
        if only and pn not in only:
            continue
        near = model(fn, 0)
        ob = near.object(pn, near.sharp)
        lo, hi = b.bounds(ob)
        dim = [hi[i] - lo[i] for i in range(3)]
        big = max(dim)
        if opts.get('glb'):
            reach = min(6.0, max(0.7, big * 0.14))
            ground = pn not in ('token', 'hook') and wid != 'accessories'
            meshes[pn] = glb.mesh_arrays(ob, reach=reach, ground=ground, floor=0.3)
            if wid == 'accessories':
                obs.append((ob, dim, lo, hi))
                sizes[pn] = [round(max(abs(lo[0]), abs(hi[0]), abs(lo[1]), abs(hi[1])), 2), round(hi[2], 2)]
                continue
            far = model(fn, 1)
            o1 = far.object(pn + '_far', far.sharp + 10)
            meshes[pn + '_far'] = glb.mesh_arrays(o1, reach=reach, ground=ground, floor=0.3)
            bpy.data.objects.remove(o1)
        # Half-width of the footprint (for spacing) and height, in metres.
        sizes[pn] = [round(max(abs(lo[0]), abs(hi[0]), abs(lo[1]), abs(hi[1])), 2), round(hi[2], 2)]
        obs.append((ob, dim, lo, hi))
    # Lay the props out in rows for the source file and the preview sheet.
    x = y = row = 0.0
    width = 170
    for ob, dim, lo, hi in obs:
        w = max(dim[0], 1) + 3
        if x + w > width:
            x, y, row = 0, y - row - 5, 0
        ob.location = (x + w / 2 - (lo[0] + hi[0]) / 2, y, 0)
        x += w
        row = max(row, dim[1])
    if opts.get('glb'):
        os.makedirs(os.path.join(b.OUT, 'worlds'), exist_ok=True)
        info = glb.write_glb(os.path.join(b.OUT, '' if wid == 'accessories' else 'worlds', f'{wid}.glb'), meshes)
        with open(os.path.join(b.SRC, '..', 'build', f'world-{wid}.json'), 'w') as f:
            json.dump(dict(sizes=sizes, tris=info['tris'], bytes=info['bytes']), f)
        near = {k: v for k, v in info['tris'].items() if not k.endswith('_far')}
        far = {k[:-4]: v for k, v in info['tris'].items() if k.endswith('_far')}
        print(f'{wid}: {len(near)} props {info["bytes"] / 1024:.0f} KB  {time.time() - t:.0f}s')
        print('  ', ' '.join(f'{k}:{v}/{far.get(k, 0)}' for k, v in near.items()), flush=True)
    if opts.get('blend'):
        d = os.path.join(b.SRC, 'worlds')
        os.makedirs(d, exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(d, f'{wid}.blend'), compress=True, relative_remap=True)
    if opts.get('preview'):
        sheet(wid, obs, opts, b)


def sheet(wid, obs, opts, b):
    """One picture per prop, framed to its own size."""
    d = os.path.join(opts['preview'], wid)
    os.makedirs(d, exist_ok=True)
    cam = b.studio(res=(260, 220), samples=5)
    if getattr(importlib.import_module('worlds.' + wid.replace('-', '_')), 'NIGHT', False):
        w = bpy.context.scene.world.node_tree.nodes['Background']
        w.inputs[0].default_value = (0.16, 0.18, 0.35, 1)
        bpy.data.lights['sun'].energy = 1.1
    for ob, *_ in obs:
        ob.hide_render = True
    for ob, dim, lo, hi in obs:
        ob.hide_render = False
        ob.location = (0, 0, 0)
        c = [(lo[i] + hi[i]) / 2 for i in range(3)]
        s = max(dim[2] * 1.4, max(dim[0], dim[1]) * 1.05)
        # +z (road side) is Blender -y: view from there. Car parts face -z.
        az = 28 if wid == 'accessories' and not ob.name.startswith(('wing', 'pipe')) else 180 - 28
        b.shoot(cam, c, s, az, 11, os.path.join(d, f'{ob.name}.png'))
        ob.hide_render = True


def build(args, opts, b):
    names = [a.replace('-', '_') for a in args if a.replace('-', '_') in PACKS] or ([] if args else PACKS)
    only = [a for a in args if a.replace('-', '_') not in PACKS]
    for n in names:
        try:
            build_pack(n, only, opts, b)
        except Exception:
            import traceback
            print('FAILED', n, flush=True)
            traceback.print_exc()
