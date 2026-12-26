"""Repair inward CAD mesh surfaces without reconstructing or replacing the user asset."""
import json,struct,pathlib,array,sys
src=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else 'assets/teslaroy-pbr.glb')
dst=pathlib.Path(sys.argv[2] if len(sys.argv)>2 else 'assets/teslaroy-roadworthy.glb')
blob=bytearray(src.read_bytes());ln,typ=struct.unpack_from('<II',blob,12);doc=json.loads(blob[20:20+ln]);binstart=20+ln+8
def bounds(a):
 av=doc['accessors'][a];bv=doc['bufferViews'][av['bufferView']]
 return binstart+bv.get('byteOffset',0)+av.get('byteOffset',0),av['count'],av['componentType']
# Shared normals of original body/tire surfaces are inward; independent rim accessor is correct.
base,count,kind=bounds(1);assert kind==5126
norm=array.array('f');norm.frombytes(blob[base:base+count*12])
for k in range(len(norm)):norm[k]=-norm[k]
blob[base:base+count*12]=norm.tobytes()
tri=0
for mesh in doc['meshes']:
 for p in mesh['primitives']:
  if p['attributes'].get('NORMAL')!=1:continue
  base,n,kind=bounds(p['indices']);assert n%3==0 and kind in (5123,5125)
  ids=array.array('I' if kind==5125 else 'H');size=ids.itemsize;ids.frombytes(blob[base:base+n*size])
  for k in range(0,n,3):ids[k+1],ids[k+2]=ids[k+2],ids[k+1]
  blob[base:base+n*size]=ids.tobytes()
  tri+=n//3
dst.write_bytes(blob)
print('Corrected',tri,'triangles; original wheel rim normals preserved;',dst)
