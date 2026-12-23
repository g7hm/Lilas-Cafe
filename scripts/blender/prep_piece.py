"""Join a model's meshes, optionally decimate, centre it, scale its longest side to 1 and export Y up.

blender -b --factory-startup -P scripts/blender/prep_piece.py -- <in.glb> <out.glb> <max triangles, 0 = keep> [material name]
"""
import bpy, sys
from mathutils import Vector, Matrix
args = sys.argv[sys.argv.index('--') + 1:]
src, out, target = args[:3]
target = int(target)
rename = args[3] if len(args) > 3 else None
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
sc = bpy.context.scene
ms = [o for o in sc.objects if o.type == 'MESH']
for o in ms:
    o.data = o.data.copy(); o.data.transform(o.matrix_world)
for o in list(sc.objects):
    o.parent = None
for o in list(sc.objects):
    if o.type == 'MESH': o.matrix_world = Matrix()
    else: bpy.data.objects.remove(o)
bpy.ops.object.select_all(action='SELECT'); bpy.context.view_layer.objects.active = ms[0]
if len(ms) > 1: bpy.ops.object.join()
ob = bpy.context.view_layer.objects.active
tris = sum(len(p.vertices) - 2 for p in ob.data.polygons)
if target and tris > target:
    d = ob.modifiers.new('dec', 'DECIMATE'); d.ratio = target / tris
    bpy.ops.object.modifier_apply(modifier='dec')
pts = [v.co for v in ob.data.vertices]
lo = Vector([min(p[i] for p in pts) for i in range(3)]); hi = Vector([max(p[i] for p in pts) for i in range(3)])
k = 1 / max(hi - lo)
ob.data.transform(Matrix.Scale(k, 4) @ Matrix.Translation(-(lo + hi) / 2))
print('tris', sum(len(p.vertices) - 2 for p in ob.data.polygons), 'size', [round(x * k, 3) for x in (hi - lo)])
if rename:
    for m in ob.data.materials: m.name = rename
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, export_normals=True, export_tangents=False, export_image_format='AUTO')
