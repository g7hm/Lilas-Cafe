"""Cut the raspberry off Pawel Walasiewicz's "Cupcake with a raspberry" (BlenderKit, Royalty Free),
bake its photographed colour and normal detail into 1K maps of its own, and export it centred at the
origin, about 0.27 long (the coded berry's size), Y up, its hidden underside facing -Y.

blender -b <cupcake.blend> -P scripts/blender/scan_raspberry.py
"""
import bpy, bmesh, os
import numpy as np

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public')
ob = bpy.data.objects['cupcake-low']
ob.data.transform(ob.matrix_world)
ob.matrix_world.identity()
def pixels(name):
    im = bpy.data.images[name]
    a = np.empty(im.size[0] * im.size[1] * 4, np.float32)
    im.pixels.foreach_get(a)
    return a.reshape(im.size[1], im.size[0], 4)
col = pixels('cupcake_C')
H, W = col.shape[:2]

bm = bmesh.new()
bm.from_mesh(ob.data)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
uvl = bm.loops.layers.uv.active
def colour(f):
    u = sum(l[uvl].uv[0] for l in f.loops) / len(f.loops)
    v = sum(l[uvl].uv[1] for l in f.loops) / len(f.loops)
    return col[int(v % 1 * (H - 1)), int(u % 1 * (W - 1)), :3]
C = {f: colour(f) for f in bm.faces}
def components(sel):
    seen, out = set(), []
    for f0 in sel:
        if f0 in seen:
            continue
        comp, stack = [], [f0]
        seen.add(f0)
        while stack:
            f = stack.pop(); comp.append(f)
            for e in f.edges:
                for g in e.link_faces:
                    if g in sel and g not in seen:
                        seen.add(g); stack.append(g)
        out.append(comp)
    return sorted(out, key=len, reverse=True)

# the berry: the largest patch of red, then every red or shadow-dark face within its sphere
red = set(f for f, c in C.items() if c[0] > 0.35 and c[0] > 1.5 * c[1] and c[0] > 1.2 * c[2])
P = np.array([f.calc_center_median()[:] for f in components(red)[0]])
bc = P.mean(0)
br = np.percentile(np.linalg.norm(P - bc, axis=1), 97)
sel = set(f for f in bm.faces
          if np.linalg.norm(np.array(f.calc_center_median()[:]) - bc) < br * 1.12
          and (C[f][0] > 1.45 * C[f][1] or C[f].mean() < 0.2))
keep = set(components(sel)[0])
bmesh.ops.delete(bm, geom=[f for f in bm.faces if f not in keep], context='FACES')
bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')

# its islands are scattered over the cupcake's 4K sheet: give it a UV layout of its own and bake
# its photographed colour and normal detail into 1K maps
bm.to_mesh(ob.data)
bm.free()
me = ob.data
src_uv = me.uv_layers.active.name
dst = me.uv_layers.new(name='berry')
me.uv_layers.active = dst
bpy.context.view_layer.objects.active = ob
ob.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.004)
bpy.ops.object.mode_set(mode='OBJECT')
m = ob.data.materials[0]
nt = m.node_tree
uvn = nt.nodes.new('ShaderNodeUVMap'); uvn.uv_map = src_uv
for n in nt.nodes:
    if n.type == 'TEX_IMAGE':
        nt.links.new(uvn.outputs['UV'], n.inputs['Vector'])
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.samples = 4
sc.render.bake.margin = 8
def bake(kind, name, srgb):
    im = bpy.data.images.new(name, 1024, 1024)
    if not srgb:
        im.colorspace_settings.name = 'Non-Color'
    tgt = nt.nodes.new('ShaderNodeTexImage'); tgt.image = im
    nt.nodes.active = tgt
    if kind == 'DIFFUSE':
        sc.render.bake.use_pass_direct = sc.render.bake.use_pass_indirect = False
        sc.render.bake.use_pass_color = True
    bpy.ops.object.bake(type=kind, uv_layer='berry')
    nt.nodes.remove(tgt)
    im.filepath_raw = os.path.join(root, 'textures', name)
    im.file_format = 'JPEG'
    sc.render.image_settings.quality = 88
    im.save()
    return im
cim = bake('DIFFUSE', 'raspberry_scan_col.jpg', True)
nim = bake('NORMAL', 'raspberry_scan_nor.jpg', False)
me.uv_layers.remove(me.uv_layers[src_uv])
bm = bmesh.new()
bm.from_mesh(me)

# centre it, scale its length to the coded berry's, then hand the GLB its maps
V = np.array([v.co[:] for v in bm.verts])
mid = (V.min(0) + V.max(0)) / 2
k = 0.27 / (V.max(0) - V.min(0)).max()
for v in bm.verts:
    v.co = (v.co - __import__('mathutils').Vector(mid)) * k
bm.to_mesh(ob.data)
bm.free()
for o in list(bpy.data.objects):
    if o is not ob:
        bpy.data.objects.remove(o)
ob.data.materials.clear()
ob.name = 'raspberry'
print('tris', sum(len(p.vertices) - 2 for p in ob.data.polygons))
bpy.ops.export_scene.gltf(filepath=os.path.join(root, 'models', 'raspberry_scan.glb'), export_format='GLB',
                          export_image_format='NONE', export_yup=True)
