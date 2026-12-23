# Builds the hero cake's frosted body: turntable-smoothed buttercream with knife ridges on the
# side, the lip pulled up where the spatula met the top edge, a softly swept top. Ambient
# occlusion is baked in context (on its plate) into vertex colour; exports public/models/cake.glb.
# Run: D:\Blender\blender.exe -b --factory-startup -P scripts/blender/cake.py
import bpy, bmesh, math, os
from mathutils import Vector, noise

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'models', 'cake.glb')
bpy.ops.wm.read_factory_settings(use_empty=True)

PROFILE = [(0.0, 0.0), (1.0, 0.0), (1.235, 0.0), (1.285, 0.02), (1.3, 0.075), (1.305, 0.24), (1.302, 0.68),
           (1.292, 0.88), (1.266, 0.965), (1.205, 1.03), (1.085, 1.066), (0.9, 1.079), (0.5, 1.084), (0.0, 1.085)]

def resample(profile, n):
    # even spacing along the profile's length, so the side and the top get the detail they need
    pts = [Vector((r, h)) for r, h in profile]
    seg = [(pts[i + 1] - pts[i]).length for i in range(len(pts) - 1)]
    total = sum(seg)
    out = []
    for k in range(n):
        d = total * k / (n - 1)
        i = 0
        while i < len(seg) - 1 and d > seg[i]:
            d -= seg[i]; i += 1
        out.append(pts[i].lerp(pts[i + 1], min(1, d / seg[i]) if seg[i] else 0))
    return out

ROWS, COLS = 220, 320
prof = resample(PROFILE, ROWS)

def cake_pt(j, a):
    r, h = prof[j].x, prof[j].y
    p = Vector((math.cos(a), math.sin(a), h))
    side = 1.0 if (r > 1.2 and 0.05 < h < 0.98) else 0.0
    # knife ridges: soft horizontal bands, wandering a little around the cake
    band = math.sin(h * 46 + 1.6 * noise.noise(p * 1.4)) * 0.0035 + math.sin(h * 17 + 0.8) * 0.003
    wobble = 0.006 * noise.noise(Vector((math.cos(a) * 2, math.sin(a) * 2, h * 3)))
    dr = side * (band + wobble)
    # the lip: buttercream pulled up around the top edge, uneven where the spatula lifted
    edge = math.exp(-((r - 1.2) / 0.06) ** 2) if h > 0.98 else 0.0
    lift = edge * (0.028 + 0.02 * noise.noise(Vector((math.cos(a) * 3, math.sin(a) * 3, 0.5))))
    # the top: a gently swept surface, slightly hollow toward the middle
    top = 0.0
    if h > 1.06 and r < 1.15:
        top = -0.012 * (1 - r / 1.15) + 0.004 * noise.noise(Vector((math.cos(a) * r * 4, math.sin(a) * r * 4, 2.0)))
    rr = r + dr
    return Vector((math.cos(a) * rr, math.sin(a) * rr, h + lift + top))

bm = bmesh.new()
rows = [[bm.verts.new(cake_pt(j, (i / COLS) * 2 * math.pi)) for i in range(COLS)] for j in range(ROWS)]
for j in range(ROWS - 1):
    for i in range(COLS):
        bm.faces.new((rows[j][i], rows[j][(i + 1) % COLS], rows[j + 1][(i + 1) % COLS], rows[j + 1][i]))
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
me = bpy.data.meshes.new('CakeBody'); bm.to_mesh(me); bm.free()
cake = bpy.data.objects.new('CakeBody', me)
bpy.context.collection.objects.link(cake)
for poly in me.polygons:
    poly.use_smooth = True
me.materials.append(bpy.data.materials.new('CakeMat'))

# plate under it for the occlusion bake (the scene's plate top is ~0.02 below the cake)
bpy.ops.mesh.primitive_cylinder_add(vertices=128, radius=1.8, depth=0.05, location=(0, 0, -0.045))
plate = bpy.context.active_object

scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 64
scene.world = bpy.data.worlds.new('w')
scene.world.light_settings.distance = 0.5
attr = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
me.color_attributes.active_color = attr
for o in bpy.context.view_layer.objects:
    o.select_set(False)
cake.select_set(True)
bpy.context.view_layer.objects.active = cake
bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
bpy.data.objects.remove(plate)
for c in attr.data:
    v = 0.6 + 0.4 * c.color[0]
    c.color = (v, v, v, 1)

m = cake.modifiers.new('dec', 'DECIMATE'); m.ratio = 0.2
bpy.ops.object.modifier_apply(modifier='dec')
print('tris', sum(len(p.vertices) - 2 for p in me.polygons))
cake.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, use_selection=True, export_format='GLB', export_vertex_color='ACTIVE',
                          export_materials='NONE', export_yup=True, export_apply=True, export_texcoords=False)
print('wrote', OUT, os.path.getsize(OUT))
