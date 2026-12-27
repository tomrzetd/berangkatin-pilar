"""Blender headless: blender -b -t 3 --python simplify-125zr.py -- input.glb output.glb.
Reduce tiny geometry for WebGL mobile; maintain named steering/axle groups.
"""
import bpy,sys,json,struct
from pathlib import Path
src,dst=map(Path,sys.argv[sys.argv.index('--')+1:]);bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(src))
total=0;new=0
for ob in list(bpy.context.scene.objects):
    if ob.type!='MESH':continue
    total+=len(ob.data.polygons)
    if len(ob.data.polygons)>900:
        bpy.context.view_layer.objects.active=ob;ob.select_set(True)
        dec=ob.modifiers.new('PILAR WebGL geometry LOD','DECIMATE')
        dec.ratio=.23 if len(ob.data.polygons)>10000 else .43
        bpy.ops.object.modifier_apply(modifier=dec.name);ob.select_set(False)
    new+=len(ob.data.polygons)
bpy.ops.export_scene.gltf(filepath=str(dst),export_format='GLB',export_apply=True,export_materials='EXPORT',export_yup=True,export_texcoords=True,export_normals=True)
# Restore original attribution stripped from top-level GLB by Blender.
b=dst.read_bytes();n=struct.unpack_from('<I',b,12)[0];j=json.loads(b[20:20+n]);a=src.read_bytes();k=struct.unpack_from('<I',a,12)[0];j['asset']['extras']=json.loads(a[20:20+k])['asset']['extras']
p=json.dumps(j,separators=(',',':')).encode();p+=b' '*(-len(p)%4);tail=b[20+n:];dst.write_bytes(struct.pack('<4sII',b'glTF',2,20+len(p)+len(tail))+struct.pack('<I4s',len(p),b'JSON')+p+tail)
print('triangles',total,'->',new,'bytes',dst.stat().st_size)
