"""Cut the top (pink) macaron out of angela135's photogrammetry stack "macarons" (Sketchfab,
CC BY 4.0, via the Objaverse mirror), close its cut underside, decimate it and export it at the
size of the coded macaron (radius ~1.03, from y -0.494 to 0.75, Y up), with its photographed
texture turned to a luminance map the site tints per flavour.

blender -b --factory-startup -P scripts/blender/scan_macaron.py -- <stack.glb>
"""
import bpy, bmesh, sys, os
import numpy as np
from mathutils import Vector, Matrix

src = sys.argv[sys.argv.index('--') + 1]
root = os.path.join(os.path.dirname(__file__), '..', '..', 'public')
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
meshes = [o for o in bpy.data.objects if o.type == 'MESH']
for o in meshes:
    o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
bpy.ops.object.join()
ob = bpy.context.view_layer.objects.active
ob.data.transform(ob.matrix_world)
ob.matrix_world = Matrix.Identity(4)
ob.parent = None

# the pink macaron, picked by its photographed colour (the two below are brown and plum)
im = bpy.data.images['Image_0']
W, H = im.size
px = np.array(im.pixels[:]).reshape(H, W, 4)
bm = bmesh.new()
bm.from_mesh(ob.data)
# the scan comes as unwelded pieces: weld them so the shell is one surface
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
uvl = bm.loops.layers.uv.active
def pink(f):
    u, v = f.loops[0][uvl].uv
    r, g, b_ = px[int(v % 1 * (H - 1)), int(u % 1 * (W - 1)), :3]
    return r > 0.5 and g < r * 0.78 and b_ < r * 0.78
# locate it from its pink faces (axis, centre, radius, depth), then keep every face inside that
# cylinder: the filling and the shaded feet are not pink but belong to it
pf = set(f for f in bm.faces if pink(f))
# the largest edge-connected patch of pink: the macaron itself, not specks on the others
best, seen = [], set()
for f0 in pf:
    if f0 in seen:
        continue
    comp, stack = [], [f0]
    seen.add(f0)
    while stack:
        f = stack.pop(); comp.append(f)
        for e in f.edges:
            for g2 in e.link_faces:
                if g2 in pf and g2 not in seen:
                    seen.add(g2); stack.append(g2)
    if len(comp) > len(best):
        best = comp
pf = best
print('pink patch', len(pf))
PC = np.array([f.calc_center_median()[:] for f in pf])
pc = np.median(PC, 0)
w, V = np.linalg.eigh(np.cov((PC - pc).T))
n = V[:, np.argmin(w)]
t = (PC - pc) @ n
rad = np.percentile(np.linalg.norm((PC - pc) - np.outer(t, n), axis=1), 98)
lo, hi = np.percentile(t, 1), np.percentile(t, 99)
# the patch is the top dome; its rim lies on the down side. a macaron here stands ~0.49 of its width
pfs = set(pf)
rim = np.array([v.co[:] for f in pf for e in f.edges if not all(g2 in pfs for g2 in e.link_faces) for v in e.verts])
if (rim.mean(0) - pc) @ n > 0:
    n = -n; t = -t; lo, hi = -hi, -lo
lo = hi - 0.97 * rad  # ~0.083: the stack is ~0.25 long for three
print('cylinder r', round(float(rad), 4), 'height', round(float(hi - lo), 4))
def inside(f):
    q = np.array(f.calc_center_median()[:]) - pc
    tt = q @ n
    return lo - 0.004 <= tt <= hi + 0.004 and np.linalg.norm(q - tt * n) <= rad * 1.02
bmesh.ops.delete(bm, geom=[f for f in bm.faces if not inside(f)], context='FACES')
# the brown macaron beneath shows through at the bottom: drop dark faces in the lower half
def brown_below(f):
    tt = (np.array(f.calc_center_median()[:]) - pc) @ n
    if tt > lo + (hi - lo) * 0.45:
        return False
    u, v = f.loops[0][uvl].uv
    r, g, b_ = px[int(v % 1 * (H - 1)), int(u % 1 * (W - 1)), :3]
    return r < 0.4
bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.is_valid and brown_below(f)], context='FACES')
bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
# keep the large connected pieces, drop pink specks elsewhere on the stack
seen, comps = set(), []
for v in bm.verts:
    if v in seen:
        continue
    comp, stack = [], [v]
    seen.add(v)
    while stack:
        x = stack.pop(); comp.append(x)
        for e in x.link_edges:
            y = e.other_vert(x)
            if y not in seen:
                seen.add(y); stack.append(y)
    comps.append(comp)
comps.sort(key=len, reverse=True)
keep = set(comps[0])
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v not in keep], context='VERTS')
# the disc's own axis: its thinnest direction; "down" is towards the open side where it sat
P = np.array([v.co[:] for v in bm.verts])
c = P.mean(0)
w, V = np.linalg.eigh(np.cov((P - c).T))
ax = V[:, np.argmin(w)]
open_c = np.array([e.verts[0].co[:] for e in bm.edges if e.is_boundary] or [c]).mean(0)
if (open_c - c) @ ax > 0:
    ax = -ax
ax_v = Vector(ax)
# close each open loop (the ragged cut edges) with a fan of triangles to its centre
bnd = set(e for e in bm.edges if e.is_boundary)
bm.verts.index_update()
n_scan = len(bm.verts)
while bnd:
    e0 = bnd.pop()
    loop, v = [e0.verts[0], e0.verts[1]], e0.verts[1]
    while True:
        nxt = [e for e in v.link_edges if e in bnd]
        if not nxt:
            break
        e = nxt[0]; bnd.discard(e)
        v = e.other_vert(v)
        if v is loop[0]:
            break
        loop.append(v)
    if len(loop) < 12:
        continue
    hub = bm.verts.new(Vector(np.mean([x.co[:] for x in loop], 0)))
    for a, b in zip(loop, loop[1:] + loop[:1]):
        try:
            bm.faces.new((a, b, hub))
        except ValueError:
            pass
bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
bm.to_mesh(ob.data)
bm.free()
cut = Vector(c) - ax_v * 10  # below everything: the fill-colour pass picks the largest faces

# the cap (faces on a hub vertex) takes the shell's colour and is shaded flat
me = ob.data
uv = me.uv_layers.active.data
ref = uv[me.polygons[len(me.polygons) // 2].loop_start].uv.copy()
cap = set()
for p in me.polygons:
    if any(vi >= n_scan for vi in p.vertices):
        cap.add(p.index)
        for li in p.loop_indices:
            uv[li].uv = ref
for p in me.polygons:
    p.use_smooth = p.index not in cap
print('cap faces', len(cap))

# decimate, then place: axis -> Z (Blender up = glTF +Y), scaled to the coded macaron
m = ob.modifiers.new('dec', 'DECIMATE'); m.ratio = 14000 / len(me.polygons)
bpy.ops.object.modifier_apply(modifier='dec')
rot = ax_v.rotation_difference(Vector((0, 0, 1))).to_matrix().to_4x4()
me.transform(Matrix.Translation(-Vector(c)))
me.transform(rot)
Q = np.array([v.co[:] for v in me.vertices])
mid = (Q.max(0) + Q.min(0)) / 2
r = np.hypot(Q[:, 0] - mid[0], Q[:, 1] - mid[1]).max()
s = 1.03 / r
me.transform(Matrix.Translation(Vector((-mid[0], -mid[1], -Q[:, 2].min()))))
me.transform(Matrix.Scale(s, 4))
me.transform(Matrix.Translation(Vector((0, 0, -0.494))))
me.update()

Q = np.array([v.co[:] for v in me.vertices])
print('scan tris', len(me.polygons), 'bbox', Q.min(0).round(3), Q.max(0).round(3))

# the photographed texture as luminance around 0.78, for the site to tint per flavour
lum = px[..., 0] * 0.2126 + px[..., 1] * 0.7152 + px[..., 2] * 0.0722
shell_lum = np.median(lum[lum > 0.15])
g = np.clip(lum / shell_lum * 0.78, 0, 1)
out = bpy.data.images.new('MacaronScanLum', W, H)
out.pixels = np.dstack([g, g, g, np.ones_like(g)]).ravel().tolist()
out.filepath_raw = os.path.join(root, 'textures', 'macaron_scan_lum_1k.jpg')
out.file_format = 'JPEG'
bpy.context.scene.render.image_settings.quality = 85
out.save()

ob.name = 'ScanMacaron'
for o in list(bpy.data.objects):
    if o is not ob:
        bpy.data.objects.remove(o)
path = os.path.join(root, 'models', 'macaron_scan.glb')
bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=False,
                          export_materials='NONE', export_yup=True, export_texcoords=True,
                          export_normals=True, export_draco_mesh_compression_enable=False)
print('wrote', path, os.path.getsize(path), 'tex', os.path.getsize(out.filepath_raw))
