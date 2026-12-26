"""Build game assets with Blender (bpy as a Python module, or
`blender -b -P build.py -- ...`).

  python build.py vehicles [ids...] [--glb] [--blend] [--preview DIR]
  python build.py wheels   [--glb] [--blend] [--preview DIR]
  python build.py worlds   [ids...] [--glb] [--blend] [--preview DIR]
"""

import importlib
import json
import math
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy  # noqa: E402  (first: it makes bmesh and mathutils importable)
import bmesh  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

import glb  # noqa: E402
import kit  # noqa: E402
import wheels as wheel_lib  # noqa: E402
from car import Car  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..'))
SRC = os.path.join(ROOT, 'assets', 'blender', 'source')
OUT = os.path.join(ROOT, 'assets', 'models')
CLASSES = ['classic', 'supercar', 'hypercar', 'musclecar', 'rally', 'drift', 'offroad', 'city', 'vintage', 'concept', 'experimental', 'oddball']


def fleet():
    """{id: (class, function)} for every vehicle script present."""
    out = {}
    for c in CLASSES:
        if not os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fleet', f'{c}.py')):
            continue
        mod = importlib.import_module(f'fleet.{c}')
        for vid, fn in mod.VEHICLES.items():
            out[vid] = (c, fn)
    return out


def model_car(fn, lod):
    c = Car(lod)
    fn(c)
    return c


def bounds(ob):
    co = [ob.matrix_world @ Vector(v) for v in ob.bound_box]
    return [min(c[i] for c in co) for i in range(3)], [max(c[i] for c in co) for i in range(3)]


def clear_tyres(ob, car, gap=0.016):
    """Push bodywork out of the space the tyres need, steering included."""
    lock = car.info.get('maxSteer', 0.3)
    zones = []
    for q in car.w:
        c = Vector((q['x'], -q['z'], q.get('y') or q['r']))
        turns = [k * lock for k in (0, -0.5, 0.5, -1, 1)] if q['steer'] else [0]
        zones.append((c, q['r'] + gap * 0.25, q['w'] / 2 + gap * 0.25, turns))

    def push(co):
        """Where a point has to go, or None if it is clear of every tyre."""
        moved = None
        for c, r, hw, turns in zones:
            for a in turns:
                m = Matrix.Rotation(a, 3, 'Z')
                d = m @ ((moved or co) - c)
                rad = math.hypot(d.y, d.z)
                if abs(d.x) >= hw or rad >= r:
                    continue
                side, out = hw - abs(d.x), r - rad
                if side <= out or rad < 0.02:
                    d.x = math.copysign(hw + gap * 0.5, d.x if abs(d.x) > 1e-4 else c.x)
                else:
                    k = (r + gap * 0.5) / rad
                    d.y *= k
                    d.z *= k
                moved = c + m.transposed() @ d
        return moved

    bm = bmesh.new()
    bm.from_mesh(ob.data)
    n = 0
    for _ in range(3):
        cut = set()
        for f in bm.faces:
            if f.calc_area() < 2e-4:
                continue
            cen = f.calc_center_median()
            pts = [cen] + [(cen + v.co) / 2 for v in f.verts] + [(e.verts[0].co + e.verts[1].co) / 2 for e in f.edges]
            if any(push(p) for p in pts) and any(not push(v.co) for v in f.verts):
                cut.update(e for e in f.edges if e.calc_length() > 0.05)
        if cut and _ < 2:
            bmesh.ops.subdivide_edges(bm, edges=list(cut), cuts=1, use_grid_fill=True)
        for v in bm.verts:
            to = push(v.co)
            if to:
                v.co = to
                n += 1
        if not cut:
            break
    if n:
        bm.to_mesh(ob.data)
        ob.data.update()
    bm.free()
    return n


def add_wheels(car, coll=None):
    """Place wheel objects for previews and the .blend source."""
    cache, obs = {}, []
    for q in car.w:
        st = q['style']
        if st not in cache:
            cache[st] = wheel_lib.build(st, 0).object(f'wheel_{st}').data
        ob = bpy.data.objects.new('wheel', cache[st])
        bpy.context.scene.collection.objects.link(ob)
        y = q.get('y') or q['r']
        flip = Matrix.Rotation(math.pi, 4, 'Z') if q['x'] < 0 else Matrix.Identity(4)
        ob.matrix_world = Matrix.Translation((q['x'], -q['z'], y)) @ flip @ Matrix.Diagonal((q['w'], q['r'], q['r'], 1))
        obs.append(ob)
    for o in list(bpy.data.objects):
        if o.name.startswith('wheel_'):
            bpy.data.objects.remove(o)
    return obs


def studio(paint=None, res=(420, 260), samples=9):
    s = bpy.context.scene
    s.render.resolution_x, s.render.resolution_y = res
    s.cycles.samples = samples
    s.cycles.use_denoising = False
    s.cycles.max_bounces = 3
    s.render.threads_mode = 'FIXED'
    s.render.threads = int(os.environ.get('THREADS', '4'))
    w = s.world
    w.use_nodes = True
    bg = w.node_tree.nodes['Background']
    bg.inputs[0].default_value = (0.55, 0.65, 0.85, 1)
    bg.inputs[1].default_value = 0.7
    sun = bpy.data.lights.new('sun', 'SUN')
    sun.energy = 3.2
    sun.angle = 0.1
    so = bpy.data.objects.new('sun', sun)
    so.rotation_euler = (0.7, 0.25, 0.9)
    s.collection.objects.link(so)
    me = bpy.data.meshes.new('floor')
    me.from_pydata([(-60, -60, 0), (60, -60, 0), (60, 60, 0), (-60, 60, 0)], [], [(0, 1, 2, 3)])
    fm = bpy.data.materials.new('floor')
    fm.use_nodes = True
    fm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.22, 0.24, 0.28, 1)
    me.materials.append(fm)
    s.collection.objects.link(bpy.data.objects.new('floor', me))
    cam = bpy.data.cameras.new('cam')
    cam.lens = 60
    co = bpy.data.objects.new('cam', cam)
    s.collection.objects.link(co)
    s.camera = co
    return co


def shoot(cam, centre, size, az, el, path):
    a, e = math.radians(az), math.radians(el)
    d = size * 1.62 + 0.6
    # az 0 looks at the front of the car
    p = Vector((math.sin(a) * math.cos(e) * d, math.cos(a) * math.cos(e) * d, math.sin(e) * d)) + Vector(centre)
    cam.location = p
    cam.rotation_euler = (Vector(centre) - p).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


def r3(v):
    return round(float(v), 3)


def build_vehicle(vid, cls, fn, opts):
    t = time.time()
    kit.reset()
    car = model_car(fn, 0)
    ob = car.object(vid)
    clear_tyres(ob, car)
    info = {}
    if opts.get('glb'):
        a0 = glb.mesh_arrays(ob)
        far = model_car(fn, 1)
        ob1 = far.object(vid + '_far', 50)
        clear_tyres(ob1, far)
        a1 = glb.mesh_arrays(ob1)
        bpy.data.objects.remove(ob1)
        os.makedirs(os.path.join(OUT, 'vehicles'), exist_ok=True)
        path = os.path.join(OUT, 'vehicles', f'{vid}.glb')
        info = glb.write_glb(path, {'near': a0, 'far': a1})
        p = a0['pos']
        lo, hi = p.min(0), p.max(0)
        rad = max([q['x'] + q['w'] / 2 for q in car.w] or [0])
        styles = list(dict.fromkeys(q['style'] for q in car.w))
        meta = dict(
            wheels=[[r3(q['x']), r3(q.get('y') or q['r']), r3(q['z']), r3(q['r']), r3(q['w']), 1 if q['steer'] else 0, styles.index(q['style'])] for q in car.w],
            styles=styles, exhausts=car.exh or [[0, 0.4, r3(hi[2])]],
            half=r3(max(hi[0], -lo[0], rad)), height=r3(hi[1]), front=r3(min([lo[2]] + [q['z'] - q['r'] for q in car.w])), rear=r3(max([hi[2]] + [q['z'] + q['r'] for q in car.w])))
        meta['maxSteer'] = car.info.get('maxSteer', 0.3)
        for k in ('bike', 'hover', 'topY'):
            if k in car.info:
                meta[k] = car.info[k]
        with open(os.path.join(SRC, '..', 'build', f'{vid}.json'), 'w') as f:
            json.dump(dict(cls=cls, meta=meta, tris=info['tris'], bytes=info['bytes']), f)
    if opts.get('blend') or opts.get('preview'):
        add_wheels(car)
    if opts.get('blend'):
        os.makedirs(os.path.join(SRC, 'vehicles', cls), exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(SRC, 'vehicles', cls, f'{vid}.blend'), compress=True, relative_remap=True)
    if opts.get('preview'):
        os.makedirs(opts['preview'], exist_ok=True)
        lo, hi = bounds(ob)
        cam = studio()
        c = [(a + b) / 2 for a, b in zip(lo, hi)]
        size = max(hi[1] - lo[1], (hi[0] - lo[0]) * 1.3, (hi[2] - lo[2]) * 1.6)
        for tag, az, el in (('f', 38, 14), ('r', 212, 16)):
            shoot(cam, c, size, az, el, os.path.join(opts['preview'], f'{vid}_{tag}.png'))
    print(f'{vid:22s} {cls:12s} tris {info.get("tris")} {info.get("bytes", 0) / 1024:.0f} KB  {time.time() - t:.1f}s', flush=True)
    if os.environ.get('SLOTS'):
        print('   tris', info.get('slots'))


def build_wheels(opts):
    kit.reset()
    meshes, x = {}, 0
    for name in wheel_lib.STYLES:
        o = wheel_lib.build(name, 0).object(f'{name}')
        if opts.get('glb'):
            meshes[name] = glb.mesh_arrays(o, ground=False, reach=0.7, floor=0.35)
            o1 = wheel_lib.build(name, 1).object(f'{name}_far', 50)
            meshes[name + '_far'] = glb.mesh_arrays(o1, ground=False, reach=0.7, floor=0.35)
            bpy.data.objects.remove(o1)
        o.location = (0, x * 2.4, 1)
        x += 1
    if opts.get('glb'):
        os.makedirs(OUT, exist_ok=True)
        print(glb.write_glb(os.path.join(OUT, 'wheels.glb'), meshes))
    if opts.get('blend'):
        os.makedirs(SRC, exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(SRC, 'wheels.blend'), compress=True)
    if opts.get('preview'):
        os.makedirs(opts['preview'], exist_ok=True)
        cam = studio(res=(1200, 400))
        n = len(wheel_lib.STYLES)
        for i, o in enumerate([bpy.data.objects[k] for k in wheel_lib.STYLES]):
            o.location = (0, -(i % 10) * 2.2, 1 + (1 - i // 10) * 2.3)
            o.scale = (0.7, 1, 1)
        shoot(cam, (0, -9.9, 2.2), 13, 78, 6, os.path.join(opts['preview'], 'wheels.png'))


def main(argv):
    opts = {}
    args = []
    it = iter(argv)
    for a in it:
        if a == '--preview':
            opts['preview'] = next(it)
        elif a.startswith('--'):
            opts[a[2:]] = True
        else:
            args.append(a)
    os.makedirs(os.path.join(SRC, '..', 'build'), exist_ok=True)
    what = args.pop(0)
    if what == 'vehicles':
        fl = fleet()
        ids = args or list(fl)
        ids = [i for a in ids for i in ([v for v, (c, _) in fl.items() if c == a] or [a])]
        for vid in ids:
            cls, fn = fl[vid]
            try:
                build_vehicle(vid, cls, fn, opts)
            except Exception:
                import traceback
                print('FAILED', vid, flush=True)
                traceback.print_exc()
    elif what == 'wheels':
        build_wheels(opts)
    elif what == 'worlds':
        import worlds
        worlds.build(args, opts, sys.modules[__name__])


if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    main(argv)
