"""Bake ambient occlusion into a prepared model's vertex colours: the dark of piping grooves, stem
cavities and the gaps between drupelets, which the hero's lights cannot reach.

blender -b --factory-startup -P scripts/blender/bake_ao.py -- <in.glb> <out.glb> <reach> [table] [cover=<distance>] [trim=<distance>]
reach: how far away a surface still shades another, in model units (the longest side is 1).
table: also shade against a table at the model's foot, for a piece that stands on one.
cover: how far to push the sponge's wall outwards.
trim: cut the top border's thin torn tails, keeping this much of them below the sponge's top edge
(negative: cut that far above it).
"""
import bpy, sys, bmesh
src, out, reach, *flags = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
sc = bpy.context.scene
parts = [o for o in sc.objects if o.type == 'MESH']

def select(objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]

option = lambda name: next((float(f.split('=')[1]) for f in flags if f.startswith(name + '=')), None)
if option('trim') is not None:
    named = {o.data.materials[0].name: o for o in parts}
    top = max(v.co.z for v in named['body'].data.vertices)
    bm = bmesh.new(); bm.from_mesh(named['shell'].data)
    # the lower half is the border round the cake's foot, which is whole
    tails = [v for v in bm.verts if top * 0.5 < v.co.z < top - option('trim')]
    print('trim: sponge top %.3f, %d of %d vertices' % (top, len(tails), len(bm.verts)))
    bmesh.ops.delete(bm, geom=tails, context='VERTS')
    # the cut leaves crumbs: drop every loose piece too low to be a swirl. Vertices are split along
    # hard edges, so pieces are joined up by position
    link = {}
    def root(k):
        while link.setdefault(k, k) != k:
            link[k] = link[link[k]]; k = link[k]
        return k
    at = lambda v: tuple(round(c, 5) for c in v.co)
    for e in bm.edges: link[root(at(e.verts[0]))] = root(at(e.verts[1]))
    peak = {}
    for v in bm.verts:
        k = root(at(v)); peak[k] = max(peak.get(k, 0), v.co.z)
    crumbs = [v for v in bm.verts if v.co.z > top * 0.5 and peak[root(at(v))] < top - option('trim') + 0.02]
    print('trim: %d crumb vertices' % len(crumbs))
    bmesh.ops.delete(bm, geom=crumbs, context='VERTS')
    bm.to_mesh(named['shell'].data); bm.free()

for o in parts:
    # a vertex is a shading sample, and the sponge's long thin triangles smear shade into streaks:
    # rebuild it as an even mesh, a hair larger so stray slivers of piping sunk in its wall stay covered
    if o.data.materials[0].name == 'body':
        m = o.modifiers.new('even', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = 0.011; m.use_smooth_shade = True
        m = o.modifiers.new('soft', 'SMOOTH'); m.factor = 0.5; m.iterations = 6
        m = o.modifiers.new('cover', 'DISPLACE'); m.mid_level = 0; m.strength = option('cover') or 0
        select([o])
        for name in ('even', 'soft', 'cover'): bpy.ops.object.modifier_apply(modifier=name)
        print('body', len(o.data.vertices), 'vertices', [round(x, 3) for x in o.dimensions])
    ao = o.data.color_attributes.new('ao', 'FLOAT_COLOR', 'POINT')
    o.data.color_attributes.active_color = ao
    o.data.color_attributes.render_color_index = o.data.color_attributes.find('ao')
if 'table' in flags:
    bpy.ops.mesh.primitive_plane_add(size=6, location=(0, 0, 0))

sc.world = bpy.data.worlds.new('w')
sc.world.light_settings.distance = float(reach)
sc.render.engine = 'CYCLES'
sc.cycles.device = 'CPU'
sc.cycles.samples = 128
sc.render.bake.target = 'VERTEX_COLORS'
for o in parts:
    select([o])
    bpy.ops.object.bake(type='AO')
    v = [c.color[0] for c in o.data.color_attributes['ao'].data]
    print('AO', o.name, o.data.materials[0].name, len(v), 'min %.2f mean %.2f max %.2f' % (min(v), sum(v) / len(v), max(v)))
select(parts)
bpy.ops.export_scene.gltf(filepath=out, use_selection=True, export_format='GLB', export_yup=True, export_normals=True, export_materials='EXPORT', export_vertex_color='ACTIVE', export_image_format='AUTO')
