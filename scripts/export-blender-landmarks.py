"""Export authored landmark sets separately for game placement."""
import bpy, os
for filename, names in [
 ('mosque',['02_Cami']), ('mill',['05_Degirmen']), ('cemetery',['07_Mezarlik']),
 ('market',['03_Kahvehane','04_Firin']), ('structures',['06_Gasilhane']), ('house-shell',['08_Evler'])
]:
 bpy.ops.object.select_all(action='DESELECT')
 objects=[o for name in names for o in bpy.data.collections[name].objects if o.type=='MESH']
 if filename == 'house-shell':
  objects=[bpy.data.objects['ev_00']]
 if filename == 'mosque':
  objects=[o for o in objects if o.name in {'cami_govde','minare'}]
 for o in objects: o.select_set(True)
 bpy.context.view_layer.objects.active=objects[0]
 bpy.ops.export_scene.gltf(filepath=os.path.abspath('public/assets/blender-village/'+filename+'.glb'),
    export_format='GLB',use_selection=True,export_apply=False,export_animations=False,
    export_cameras=False,export_lights=False,export_gpu_instances=True,export_yup=True)
