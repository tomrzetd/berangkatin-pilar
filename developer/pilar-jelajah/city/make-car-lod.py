"""Generate a derived low-poly distant NPC mesh from the authorized PILAR Teslaroy GLB.
Run: blender -b --python developer/pilar-jelajah/city/make-car-lod.py
Original player mesh is untouched; node hierarchy, pivot transforms and materials retained.
"""
from pathlib import Path
import bpy
root=Path(__file__).resolve().parents[3]
src=root/'assets/world/models/teslaroy-roadworthy.glb'
dst=root/'assets/world/models/teslaroy-traffic-lod.glb'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(src))
cache={}
for ob in list(bpy.context.scene.objects):
    if ob.type!='MESH': continue
    key=ob.data.name
    if key in cache:
        ob.data=cache[key]
        continue
    if ob.data.users>1: ob.data=ob.data.copy()
    bpy.context.view_layer.objects.active=ob
    ob.select_set(True)
    total=len(ob.data.polygons)
    if total>250:
        dec=ob.modifiers.new('PILAR distance LOD','DECIMATE')
        dec.ratio=.19 if total>1500 else .45
        bpy.ops.object.modifier_apply(modifier=dec.name)
    cache[key]=ob.data
    ob.select_set(False)
bpy.ops.export_scene.gltf(filepath=str(dst),export_format='GLB',export_apply=True,export_materials='EXPORT',export_yup=True)
print('Wrote',dst,dst.stat().st_size)
