"""Export the remaining authored village structures and embedded materials."""
import bpy, os
bpy.ops.object.select_all(action='DESELECT')
objects = list(bpy.data.collections['06_Gasilhane'].objects)
for o in bpy.data.collections['09_Meydan_ve_Koy_Hayati'].objects:
    if o.name.split('.')[0] in {'kuyu','cesme','cinar','cinar_sekisi'}:
        objects.append(o)
objects = [o for o in objects if o.type == 'MESH']
for o in objects: o.select_set(True)
bpy.context.view_layer.objects.active = objects[0]
bpy.ops.export_scene.gltf(filepath=os.path.abspath('public/assets/blender-village/village-structures.glb'),
    export_format='GLB', use_selection=True, export_apply=False, export_animations=False,
    export_cameras=False, export_lights=False, export_gpu_instances=True, export_yup=True)
