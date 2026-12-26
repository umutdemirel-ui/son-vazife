"""Export the supplied village landscape for the game. Run inside Blender."""
import bpy, json, os
from mathutils import Vector
from mathutils.bvhtree import BVHTree

out = os.path.abspath('public/assets/blender-village')
os.makedirs(out, exist_ok=True)
scene = bpy.context.scene
terrain = scene.objects['arazi']
deps = bpy.context.evaluated_depsgraph_get()
evaluated = terrain.evaluated_get(deps)
mesh = evaluated.to_mesh()
verts = [evaluated.matrix_world @ v.co for v in mesh.vertices]
faces = [list(p.vertices) for p in mesh.polygons]
bvh = BVHTree.FromPolygons(verts, faces)
# Game coordinates are x = Blender x + 17.5, z = Blender y - 28.5.
step, size, origin = 2, 151, -150
heights = []
for iz in range(size):
    for ix in range(size):
        hit = bvh.ray_cast(Vector((origin + ix*step, origin + iz*step, 100)), Vector((0,0,-1)), 200)[0]
        heights.append(round(hit.z, 3) if hit else 0)
evaluated.to_mesh_clear()
with open(os.path.join(out, 'height.json'), 'w', encoding='utf8') as f:
    json.dump({'size':size,'step':step,'origin':origin,'heights':heights}, f, separators=(',',':'))

# Keep authored scenery and paths. Interactive buildings are supplied by the
# game at their surveyed positions so their rooms and doors remain usable.
selected = []
house_bounds = []
for obj in bpy.data.collections['08_Evler'].objects:
    if obj.type != 'MESH': continue
    corners = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    house_bounds.append({'name':obj.name, 'x1':round(min(c.x for c in corners)+17.5,3),
      'x2':round(max(c.x for c in corners)+17.5,3), 'z1':round(min(c.y for c in corners)-28.5,3),
      'z2':round(max(c.y for c in corners)-28.5,3)})
    selected.append(obj)
with open(os.path.join(out, 'houses.json'), 'w', encoding='utf8') as f:
    json.dump(house_bounds, f, separators=(',',':'))
for cname in ['01_Arazi','09_Meydan_ve_Koy_Hayati','10_Kopru_ve_Bahceler']:
    for obj in bpy.data.collections[cname].objects:
        if obj.type != 'MESH' or obj == terrain: continue
        name = obj.name.split('.')[0]
        if cname == '07_Mezarlik': continue
        if cname == '08_Evler': continue
        if name in {'kuyu','cesme','cinar','cinar_sekisi','arnavut_kaldirimi'} and name != 'arnavut_kaldirimi': continue
        suffix = obj.name.rsplit('.', 1)[-1]
        index = int(suffix) if suffix.isdigit() else 0
        if name == 'ot' and index % 12 != 0: continue
        if name == 'bugday' and index % 5 != 0: continue
        selected.append(obj)
bpy.ops.object.select_all(action='DESELECT')
terrain.select_set(True)
bpy.context.view_layer.objects.active = terrain
bpy.ops.export_scene.gltf(filepath=os.path.join(out,'terrain.glb'), export_format='GLB', use_selection=True,
    export_apply=True, export_animations=False, export_cameras=False, export_lights=False, export_yup=True)
bpy.ops.object.select_all(action='DESELECT')
for obj in selected: obj.select_set(True)
# Spatial chunks allow the game to load and render nearby scenery first.
chunks = {}
for obj in selected:
    centre = sum((obj.matrix_world @ Vector(c) for c in obj.bound_box), Vector()) / 8
    key = f'{int((centre.x + 150) // 50)}_{int((centre.y + 150) // 50)}'
    chunks.setdefault(key, []).append(obj)
for key, objects in sorted(chunks.items()):
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects: obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.export_scene.gltf(filepath=os.path.join(out, 'scenery_'+key+'.glb'), export_format='GLB', use_selection=True,
        export_apply=False, export_animations=False, export_cameras=False, export_lights=False,
        export_gpu_instances=True, export_yup=True)
with open(os.path.join(out, 'chunks.json'), 'w', encoding='utf8') as f:
    json.dump(sorted(chunks), f)
print('EXPORTED',len(selected),out)
