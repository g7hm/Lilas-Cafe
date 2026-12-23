"""Heart cake (neosnelia, Sketchfab "cake", CC BY 4.0): drop the plate and the cherries lying on it,
decimate the piping, join by material and export Y up, base at 0, widest side 1. One fallen cherry
with its stem is exported on its own as cherry.glb.

blender -b --factory-startup -P scripts/blender/prep_cake.py -- <0fda1c7d832a4a8f8361ff40829ba239.glb> <out dir>
"""
import bpy, sys, os, bmesh
from mathutils import Vector, Matrix
src, outdir = sys.argv[sys.argv.index('--') + 1:][:2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
sc = bpy.context.scene
for o in list(sc.objects):
    if o.type == 'MESH':
        o.data = o.data.copy()
        o.data.transform(o.matrix_world)
for o in list(sc.objects):
    o.parent = None
for o in list(sc.objects):
    if o.type == 'MESH':
        o.matrix_world = Matrix()
    else:
        bpy.data.objects.remove(o)
meshes = [o for o in sc.objects]
mat = lambda o: o.data.materials[0].name
top = lambda o: max((v.co.z for v in o.data.vertices))
def select(objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]

# the plate goes, and so do the cherries fallen on it; one of them becomes the floating cherry
for o in [o for o in meshes if mat(o) == 'Material.006']:
    bpy.data.objects.remove(o)
low = [o for o in sc.objects if mat(o) in ('Material.008', 'Material.009') and top(o) < 35]
pair = [bpy.data.objects['Cube.020_Material.008_0'], bpy.data.objects['Cube.019_Material.009_0']]
for o in low:
    if o not in pair: bpy.data.objects.remove(o)

names = {'Material.013': 'body', 'Material.010': 'shell', 'Material.001': 'shell', 'Material.005': 'piping', 'Material.008': 'cherry', 'Material.009': 'stem'}
shell = bpy.data.materials['Material.010']
for o in sc.objects:
    m = mat(o)
    if m == 'Material.001': o.data.materials[0] = shell
    tris = sum(len(p.vertices) - 2 for p in o.data.polygons)
    ratio = {'Material.005': 0.09, 'Material.010': 0.3, 'Material.001': 0.3}.get(m, 1)
    if ratio < 1 and tris > 20000:
        d = o.modifiers.new('dec', 'DECIMATE'); d.ratio = ratio
        select([o]); bpy.ops.object.modifier_apply(modifier='dec')
for k, v in names.items():
    if k in bpy.data.materials: bpy.data.materials[k].name = v
for m in bpy.data.materials:
    m.use_nodes = False  # plain factors only; the site supplies the real shading

def export(objs, path, joined_name):
    select(objs)
    bpy.ops.object.join() if len(objs) > 1 else None
    ob = bpy.context.view_layer.objects.active
    ob.name = joined_name
    return ob

# cherry: its own file, stem attached, base at 0, height 1
cherry = pair
select(cherry); bpy.ops.object.join(); ch = bpy.context.view_layer.objects.active; ch.name = 'cherry'
pts = [v.co for v in ch.data.vertices]
lo = Vector([min(p[i] for p in pts) for i in range(3)]); hi = Vector([max(p[i] for p in pts) for i in range(3)])
k = 1 / (hi.z - lo.z)
ch.data.transform(Matrix.Scale(k, 4) @ Matrix.Translation(Vector((-(lo.x + hi.x) / 2, -(lo.y + hi.y) / 2, -lo.z))))
select([ch])
bpy.ops.export_scene.gltf(filepath=os.path.join(outdir, 'cherry.glb'), use_selection=True, export_format='GLB', export_yup=True, export_normals=True, export_texcoords=False, export_materials='EXPORT')
bpy.data.objects.remove(ch)

# cake: one mesh per material
rest = list(sc.objects)
by = {}
for o in rest: by.setdefault(mat(o), []).append(o)
parts = []
for m, objs in by.items():
    select(objs)
    if len(objs) > 1: bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active; ob.name = m; parts.append(ob)
pts = [v.co for o in parts for v in o.data.vertices]
lo = Vector([min(p[i] for p in pts) for i in range(3)]); hi = Vector([max(p[i] for p in pts) for i in range(3)])
k = 1 / max(hi.x - lo.x, hi.y - lo.y)
T = Matrix.Scale(k, 4) @ Matrix.Translation(Vector((-(lo.x + hi.x) / 2, -(lo.y + hi.y) / 2, -lo.z)))
for o in parts:
    o.data.transform(T)
    print('part', o.name, sum(len(p.vertices) - 2 for p in o.data.polygons))
print('cake height', (hi.z - lo.z) * k)
select(parts)
bpy.ops.export_scene.gltf(filepath=os.path.join(outdir, 'cake.glb'), use_selection=True, export_format='GLB', export_yup=True, export_normals=True, export_texcoords=False, export_materials='EXPORT')
