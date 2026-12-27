"""Optimize user supplied myasset.zip (already extracted).
Run: blender -b -t 3 --python prepare-rijal-pack.py -- INPUT_DIR OUTPUT_DIR
Preserve source topology for smaller models; decimate only dense car 3/5.
Original authorship is retained; no new third-party license is assigned.
"""
import bpy,sys,json,struct,shutil
from pathlib import Path
src,dst=map(Path,sys.argv[sys.argv.index('--')+1:])
dst.mkdir(parents=True,exist_ok=True)
for f in sorted(src.glob('*.glb')):
    target=dst/f.name
    if f.stem in ('car-lite3','car-lite5'):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=str(f))
        cache={}
        for ob in list(bpy.context.scene.objects):
            if ob.type!='MESH': continue
            key=ob.data.name
            if key in cache:
                ob.data=cache[key];continue
            if ob.data.users>1: ob.data=ob.data.copy()
            bpy.context.view_layer.objects.active=ob
            bpy.ops.object.select_all(action='DESELECT')
            ob.select_set(True)
            total=len(ob.data.polygons);limit=18000 if ob.name.startswith('body') else 1200
            if total>limit:
                dec=ob.modifiers.new('PILAR traffic LOD','DECIMATE')
                dec.ratio=limit/total
                bpy.ops.object.modifier_apply(modifier=dec.name)
            cache[key]=ob.data;ob.select_set(False)
        bpy.ops.export_scene.gltf(filepath=str(target),export_format='GLB',export_apply=True,export_materials='EXPORT',export_yup=True)
    else: shutil.copyfile(f,target)
    b=target.read_bytes();n=struct.unpack_from('<I',b,12)[0];j=json.loads(b[20:20+n]);p=j['asset'].setdefault('extras',{})
    p.update(author='Rizal Abdurrahman',source='myasset.zip (developer-supplied)',modifications='Dense car mesh decimated for real-time traffic' if f.stem in ('car-lite3','car-lite5') else 'Original geometry; runtime materials and placement')
    raw=json.dumps(j,separators=(',',':')).encode();raw+=b' '*(-len(raw)%4);tail=b[20+n:]
    target.write_bytes(struct.pack('<4sII',b'glTF',2,20+len(raw)+len(tail))+struct.pack('<I4s',len(raw),b'JSON')+raw+tail)
    a=j['accessors'];tris=sum(a[p['indices']]['count']//3 if 'indices' in p else a[p['attributes']['POSITION']]['count']//3 for m in j['meshes'] for p in m['primitives'])
    print(f.name, f.stat().st_size, '->',target.stat().st_size,'triangles',tris,flush=True)
