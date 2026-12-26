"""Baked-AO and compact GLB export (KHR_mesh_quantization)."""

import json
import math
import struct

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

GOLDEN = math.pi * (3 - math.sqrt(5))


def hemisphere(n):
    out = []
    for i in range(n):
        y = 1 - (i + 0.5) / n
        r = math.sqrt(1 - y * y)
        out.append((math.cos(i * GOLDEN) * r, math.sin(i * GOLDEN) * r, y))
    return out


DIRS = [Vector(d) for d in hemisphere(28)]


def bake_ao(co, no, tree, ground=True, reach=0.9, floor=0.25):
    """Ray-traced ambient occlusion per vertex (cosine-weighted)."""
    ao = np.ones(len(co), np.float32)
    for i, (p, n) in enumerate(zip(co, no)):
        n = Vector(n)
        p = Vector(p) + n * 0.006
        t = n.orthogonal().normalized()
        b = n.cross(t)
        hit = tot = 0.0
        for d in DIRS:
            w = d.z
            v = t * d.x + b * d.y + n * d.z
            tot += w
            q = tree.ray_cast(p, v, reach)
            if q[0] is not None:
                hit += w * (1 - 0.55 * q[3] / reach)
            elif ground and v.z < -0.05:
                k = p.z / -v.z
                if k < reach * 1.4:
                    hit += w * (1 - 0.6 * k / (reach * 1.4)) * 0.75
        ao[i] = max(floor, 1 - hit / tot)
    return ao


def mesh_arrays(ob, ao=True, extra=None, reach=0.9, ground=True, floor=0.25):
    """Welded triangle soup in game space: positions, normals, ao, per-material indices."""
    dg = bpy.context.evaluated_depsgraph_get()
    dg.update()
    ev = ob.evaluated_get(dg)
    me = ev.to_mesh()
    me.calc_loop_triangles()
    nt = len(me.loop_triangles)
    loops = np.empty(nt * 3, np.int32)
    me.loop_triangles.foreach_get('loops', loops)
    mats = np.empty(nt, np.int32)
    me.loop_triangles.foreach_get('material_index', mats)
    co = np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get('co', co)
    co = co.reshape(-1, 3)
    vi = np.empty(len(me.loops), np.int32)
    me.loops.foreach_get('vertex_index', vi)
    nn = np.empty(len(me.loops) * 3, np.float32)
    me.corner_normals.foreach_get('vector', nn)
    nn = nn.reshape(-1, 3)
    names = [m.name if m else 'body' for m in me.materials]
    ev.to_mesh_clear()
    P = co[vi[loops]]
    N = nn[loops]
    M = np.repeat(mats, 3)
    # Weld in quantised space (material is part of the key).
    lo, hi = P.min(0), P.max(0)
    centre = (lo + hi) / 2
    scale = float(max((hi - lo) / 2)) or 1.0
    q = np.round((P - centre) / scale * 32767).astype(np.int32)
    k = np.round(N * 127).astype(np.int32)
    key = np.concatenate([q, k, M[:, None]], 1)
    uniq, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    inv = inv.reshape(-1)
    pos, nor, mat = P[first], N[first], M[first]
    if ao:
        verts = [tuple(v) for v in P]
        tree = BVHTree.FromPolygons(verts, [(i, i + 1, i + 2) for i in range(0, len(verts), 3)])
        a = bake_ao(pos, nor, tree, ground, reach, floor)
        # AO is shared by all copies of a corner so seams don't show.
        pk = np.round(pos * 500).astype(np.int64)
        _, pi = np.unique(pk, axis=0, return_inverse=True)
        pi = pi.reshape(-1)
        s = np.zeros(pi.max() + 1)
        c = np.zeros(pi.max() + 1)
        np.add.at(s, pi, a)
        np.add.at(c, pi, 1)
        a = 0.5 * a + 0.5 * (s / c)[pi]
    else:
        a = np.ones(len(pos), np.float32)
    # Blender -> game/glTF space: (x, z, -y)
    g = lambda v: np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1)
    tri = inv.reshape(-1, 3)
    by = {}
    for i, name in enumerate(names):
        t = tri[mats == i]
        t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]
        if len(t):
            by[name] = np.concatenate([by[name], t]) if name in by else t
    # Vertices in first-use order: better vertex-cache locality.
    order = np.concatenate([t.reshape(-1) for t in by.values()])
    _, fi = np.unique(order, return_index=True)
    seq = order[np.sort(fi)]
    remap = np.full(len(pos), -1, np.int64)
    remap[seq] = np.arange(len(seq))
    return dict(pos=g(pos)[seq], nor=g(nor)[seq], ao=a[seq], prims={n: remap[t] for n, t in by.items()})


def write_glb(path, meshes, extras=None):
    """meshes: {node name: arrays}. Positions int16, normals int8, AO in COLOR_0."""
    buf = bytearray()
    views, accs, gm, nodes, mats, mat_ix = [], [], [], [], [], {}

    def view(data, target, stride=None):
        while len(buf) % 4:
            buf.append(0)
        v = {'buffer': 0, 'byteOffset': len(buf), 'byteLength': len(data), 'target': target}
        if stride:
            v['byteStride'] = stride
        buf.extend(data)
        views.append(v)
        return len(views) - 1

    def mat(name):
        if name not in mat_ix:
            mt = bpy.data.materials.get(name)
            b = mt.node_tree.nodes.get('Principled BSDF')
            col = list(b.inputs['Base Color'].default_value)
            d = {'name': name, 'pbrMetallicRoughness': {'baseColorFactor': [round(c, 4) for c in col],
                 'metallicFactor': round(b.inputs['Metallic'].default_value, 3), 'roughnessFactor': round(b.inputs['Roughness'].default_value, 3)}}
            e = b.inputs['Emission Strength'].default_value
            if e:
                d['emissiveFactor'] = [round(min(1, c * min(1, e)), 4) for c in col[:3]]
            mat_ix[name] = len(mats)
            mats.append(d)
        return mat_ix[name]

    for name, a in meshes.items():
        P, N = a['pos'], a['nor']
        if len(P) > 65535:
            raise ValueError(f'{path}: {name} has {len(P)} vertices')
        lo, hi = P.min(0), P.max(0)
        c = (lo + hi) / 2
        s = float(max((hi - lo) / 2)) or 1.0
        rec = np.zeros(len(P), dtype=[('p', '<i2', 4), ('n', 'i1', 4), ('c', 'u1', 4)])
        q = np.clip(np.round((P - c) / s * 32767), -32767, 32767).astype(np.int16)
        rec['p'][:, :3] = q
        l = np.linalg.norm(N, axis=1, keepdims=True)
        rec['n'][:, :3] = np.round(N / np.where(l == 0, 1, l) * 127)
        ao = np.round(np.clip(a['ao'], 0, 1) * 255).astype(np.uint8)
        rec['c'][:, 0] = rec['c'][:, 1] = rec['c'][:, 2] = ao
        rec['c'][:, 3] = 255
        v = view(rec.tobytes(), 34962, 16)
        n = len(P)
        pa = len(accs)
        accs.append({'bufferView': v, 'byteOffset': 0, 'componentType': 5122, 'normalized': True, 'count': n, 'type': 'VEC3',
                     'min': [float(max(x / 32767, -1)) for x in q.min(0)], 'max': [float(max(x / 32767, -1)) for x in q.max(0)]})
        accs.append({'bufferView': v, 'byteOffset': 8, 'componentType': 5120, 'normalized': True, 'count': n, 'type': 'VEC3'})
        accs.append({'bufferView': v, 'byteOffset': 12, 'componentType': 5121, 'normalized': True, 'count': n, 'type': 'VEC4'})
        idx = np.concatenate([t.reshape(-1) for t in a['prims'].values()]).astype(np.uint16)
        iv = view(idx.tobytes(), 34963)
        prims, off = [], 0
        for mn, t in a['prims'].items():
            accs.append({'bufferView': iv, 'byteOffset': off * 2, 'componentType': 5123, 'count': t.size, 'type': 'SCALAR'})
            prims.append({'attributes': {'POSITION': pa, 'NORMAL': pa + 1, 'COLOR_0': pa + 2}, 'indices': len(accs) - 1, 'material': mat(mn)})
            off += t.size
        gm.append({'name': name, 'primitives': prims})
        nodes.append({'name': name, 'mesh': len(gm) - 1, 'translation': [round(float(x), 6) for x in c], 'scale': [round(s, 6)] * 3})
    while len(buf) % 4:
        buf.append(0)
    doc = {'asset': {'version': '2.0', 'generator': 'Pocket Racers kit (Blender)'}, 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'],
           'scene': 0, 'scenes': [{'nodes': list(range(len(nodes)))}], 'nodes': nodes, 'meshes': gm, 'materials': mats, 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(buf)}]}
    if extras:
        doc['asset']['extras'] = extras
    js = json.dumps(doc, separators=(',', ':')).encode()
    js += b' ' * (-len(js) % 4)
    with open(path, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(buf)))
        f.write(struct.pack('<II', len(js), 0x4E4F534A) + js)
        f.write(struct.pack('<II', len(buf), 0x004E4942) + bytes(buf))
    slots = {k: {n: len(t) for n, t in a['prims'].items()} for k, a in meshes.items()}
    return dict(slots=slots, bytes=12 + 16 + len(js) + len(buf), tris={k: int(sum(len(t) for t in a['prims'].values())) for k, a in meshes.items()}, verts={k: len(a['pos']) for k, a in meshes.items()})
