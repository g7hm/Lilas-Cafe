# Builds the hero macaron's shell and foot at high detail, bakes ambient occlusion in context
# (shell over foot over filling) into vertex colour, decimates and exports public/models/macaron.glb.
# Run: D:\Blender\blender.exe -b --factory-startup -P scripts/blender/macaron.py
import bpy, bmesh, math, os, random
from mathutils import Vector, noise

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'models', 'macaron.glb')
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)

PROFILE = [(0.0, 0.0), (0.5, 0.0), (0.8, 0.006), (0.93, 0.026), (0.99, 0.072), (1.0, 0.13), (0.992, 0.19),
           (0.972, 0.252), (0.935, 0.312), (0.875, 0.362), (0.79, 0.406), (0.67, 0.44), (0.52, 0.462),
           (0.34, 0.475), (0.16, 0.482), (0.0, 0.484)]

def resample(profile, n):
    # Catmull-Rom through the profile, n points
    pts = [Vector((r, 0, h)) for r, h in profile]
    out = []
    for i in range(n):
        t = i / (n - 1) * (len(pts) - 1)
        k = min(int(t), len(pts) - 2); u = t - k
        p0 = pts[max(k - 1, 0)]; p1 = pts[k]; p2 = pts[k + 1]; p3 = pts[min(k + 2, len(pts) - 1)]
        out.append(0.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u ** 3))
    return out

def grid_mesh(name, rows, cols, fn, closed_top=False):
    """rows x cols grid wrapped around z; fn(i_row, angle) -> Vector."""
    bm = bmesh.new()
    verts = [[bm.verts.new(fn(j, (i / cols) * 2 * math.pi)) for i in range(cols)] for j in range(rows)]
    for j in range(rows - 1):
        for i in range(cols):
            a, b = verts[j][i], verts[j][(i + 1) % cols]
            c, d = verts[j + 1][(i + 1) % cols], verts[j + 1][i]
            bm.faces.new((a, b, c, d))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    return ob

# ---------------- shell: hand-piped dome, slightly lopsided, faint surface undulation ----------------
prof = resample(PROFILE, 72)
def shell_pt(j, a):
    p = prof[j]
    r, h = p.x, p.z
    lop = 1 + 0.014 * math.sin(3 * a + 0.7) + 0.008 * math.sin(5 * a + 2.1)
    q = Vector((math.cos(a) * r * lop, math.sin(a) * r * lop, h))
    crown = min(1.0, r / 0.5)
    q.z *= 1 + 0.045 * math.sin(2 * a + 1.3) * min(1, h / 0.3) * crown
    # gentle surface undulation (almond meringue never sets glass-smooth)
    q.z += 0.006 * noise.noise(q * 3.0) * min(1, h / 0.2)
    return q
shell = grid_mesh('Shell', len(prof), 256, shell_pt)

# ---------------- foot: bubbly frill from Voronoi cells (each cell a bubble of batter) ----------------
FOOT_H = 0.155
ROWS, COLS = 40, 520
def foot_pt(j, a):
    t = j / (ROWS - 1)
    flare = math.sin(math.pi * t)
    base = 0.93 + 0.07 * flare
    p = Vector((math.cos(a), math.sin(a), t * FOOT_H * 4.2))
    # Voronoi F1 distance on a cylinder: small distance = bubble centre bulging out
    d = noise.voronoi(p * 9.0, distance_metric='DISTANCE')[0][0]
    bubble = max(0.0, 1 - (d / 0.42) ** 2) ** 0.5
    fine = noise.noise(p * 38.0)
    r = base + flare * (0.045 * bubble + 0.008 * fine - 0.012)
    z = t * FOOT_H + flare * 0.01 * noise.noise(p * 6.0)
    return Vector((math.cos(a) * r, math.sin(a) * r, z))
foot = grid_mesh('Foot', ROWS, COLS, foot_pt)

for ob in (shell, foot):
    for poly in ob.data.polygons:
        poly.use_smooth = True
    uv = ob.data.uv_layers.new(name='UVMap')
    for loop in ob.data.loops:
        v = ob.data.vertices[loop.vertex_index].co
        uv.data[loop.index].uv = (v.x * 0.5 + 0.5, v.y * 0.5 + 0.5)

# ---------------- bake context: top half of a macaron ----------------
shell.location.z = 0.012                       # shell sits on its foot
bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=0.9, depth=0.12, location=(0, 0, -0.06))
filling = bpy.context.active_object

scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 96
scene.world = bpy.data.worlds.new('w')

def bake_ao(ob):
    me = ob.data
    attr = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    me.color_attributes.active_color = attr
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    if not me.materials:
        me.materials.append(bpy.data.materials.new(ob.name + 'Mat'))
    scene.world.light_settings.distance = 0.35
    bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')

bake_ao(shell)
bake_ao(foot)
bpy.data.objects.remove(filling)
shell.location.z = 0

# lift dark AO toward a soft floor: the browser multiplies this into lit colour
for ob in (shell, foot):
    attr = ob.data.color_attributes['Col']
    for c in attr.data:
        v = c.color[0]
        v = 0.64 + 0.36 * v
        c.color = (v, v, v, 1)

# ---------------- light enough for the web ----------------
for ob, ratio in ((shell, 0.16), (foot, 0.22)):
    m = ob.modifiers.new('dec', 'DECIMATE'); m.ratio = ratio
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.modifier_apply(modifier='dec')
    print(ob.name, 'tris', sum(len(p.vertices) - 2 for p in ob.data.polygons))

os.makedirs(os.path.dirname(OUT), exist_ok=True)
for o in bpy.context.view_layer.objects:
    o.select_set(o in (shell, foot))
bpy.ops.export_scene.gltf(filepath=OUT, use_selection=True, export_format='GLB',
                          export_vertex_color='ACTIVE', export_materials='NONE',
                          export_yup=True, export_apply=True)
print('wrote', OUT, os.path.getsize(OUT))
