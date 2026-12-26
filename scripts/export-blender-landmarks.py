"""Export village landmarks while retaining the game's interactive mortuary."""
import bpy, os
bpy.ops.object.select_all(action='DESELECT')
objects = []
for name in ['02_Cami','03_Kahvehane','04_Firin','05_Degirmen','07_Mezarlik']:
    objects.extend(o for o in bpy.data.collections[name].objects if o.type == 'MESH')
for o in objects: o.select_set(True)
bpy.context.view_layer.objects.active = objects[0]
bpy.ops.export_scene.gltf(filepath=os.path.abspath('public/assets/blender-village/landmarks.glb'),
    export_format='GLB', use_selection=True, export_apply=False, export_animations=False,
    export_cameras=False, export_lights=False, export_gpu_instances=True, export_yup=True)
