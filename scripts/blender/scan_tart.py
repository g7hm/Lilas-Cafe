"""Centre Emm edemaistre's scanned "Raspberry cake" (Sketchfab, CC BY 4.0, via the Objaverse mirror) on
its base, scale it to a diameter of 1 and export it Y up with its photographed colour as a JPEG.

blender -b --factory-startup -P scripts/blender/scan_tart.py -- <cfcd4baf21944296bb93fc3c02d51dfe.glb>
"""
import bpy, os, sys
import numpy as np
from mathutils import Matrix, Vector

src = sys.argv[sys.argv.index('--') + 1]
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'models', 'tart_scan.glb')

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
for o in meshes:
    o.data.transform(o.matrix_world)
    o.matrix_world.identity()
for o in bpy.context.scene.objects:
    o.select_set(o.type == 'MESH')
bpy.context.view_layer.objects.active = meshes[0]
bpy.ops.object.join()
ob = bpy.context.view_layer.objects.active
ob.parent = None
ob.matrix_world = Matrix()  # the vertices already carry the world transform

pts = [v.co for v in ob.data.vertices]
lo = Vector([min(p[i] for p in pts) for i in range(3)])
hi = Vector([max(p[i] for p in pts) for i in range(3)])
s = 1 / max(hi.x - lo.x, hi.y - lo.y)
ob.data.transform(Matrix.Scale(s, 4) @ Matrix.Translation(Vector((-(lo.x + hi.x) / 2, -(lo.y + hi.y) / 2, -lo.z))))
print('height', (hi.z - lo.z) * s, 'verts', len(pts))

# The scan was shot in dim light: lift it, open the mids, warm the crust a touch and let the
# raspberries' red come through.
for im in bpy.data.images:
    a = np.empty(im.size[0] * im.size[1] * 4, np.float32)
    im.pixels.foreach_get(a)
    px = a.reshape(-1, 4)
    rgb = np.clip(px[:, :3] * 1.32, 0, 1) ** 0.86
    lum = rgb @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    rgb = np.clip(lum[:, None] + (rgb - lum[:, None]) * 1.18, 0, 1) * np.array([1.03, 1.0, 0.95], np.float32)
    px[:, :3] = np.clip(rgb, 0, 1)
    im.pixels.foreach_set(a)
    im.update()
    im.file_format = 'JPEG'
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, export_image_format='JPEG',
                          export_jpeg_quality=88, export_normals=True, export_texcoords=True,
                          export_draco_mesh_compression_enable=False)
print('wrote', out, os.path.getsize(out))
