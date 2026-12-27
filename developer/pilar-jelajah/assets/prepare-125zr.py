"""Prepare the user-supplied CC BY 4.0 '125ZR' by Shazwan Jafri.
Run Python with numpy: python prepare-125zr.py 125zr.glb /tmp/125zr-merged.glb
Then run simplify-125zr.py in Blender. Source scene has thousands of tiny meshes.
Merge by articulated group and material, keep textures and explicit attribution.
"""
import json, struct, sys, collections, math
from pathlib import Path
import numpy as np
src,dst=map(Path,sys.argv[1:3]); data=src.read_bytes()
assert data[:4]==b'glTF'
size=struct.unpack_from('<I',data,12)[0]
g=json.loads(data[20:20+size]); raw=data[28+size:]
assert g['asset']['extras']['title']=='125ZR'
nodes=g['nodes']; parents={child:i for i,n in enumerate(nodes) for child in n.get('children',[])}
def read(index):
    a=g['accessors'][index]; b=g['bufferViews'][a['bufferView']]; n={'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']]
    dt={5126:np.dtype('<f4'),5125:np.dtype('<u4')}[a['componentType']]
    return np.ndarray((a['count'],n),dtype=dt,buffer=raw,offset=b.get('byteOffset',0)+a.get('byteOffset',0),strides=(b.get('byteStride',n*dt.itemsize),dt.itemsize)).copy()
# Source local meshes share a presentation transform (yaw and 2.715 scale).
# Use their true model space instead: front -Z source -> +Z PILAR, 1.20m wheelbase,
# pitch correction to rest both original tire contacts on ground.
front=np.array([0,-.2565,-.7605]); rear=np.array([0,-.2155,.5985])
scale=1.2/(rear[2]-front[2]); mid=(front[2]+rear[2])/2
theta=-math.atan2(.558-.535,rear[2]-front[2]); c,s=math.cos(theta),math.sin(theta)
r=np.array([[-1,0,0],[0,c,s],[0,s,-c]]) # rotate Y pi, then X theta
def transform(x): return ((x-np.array([0,0,mid]))@r.T)*scale
# determine exact ground height from both tire meshes (whole source travel geometry)
ty=[]
for idx,n in enumerate(nodes):
    if 'mesh' not in n:continue
    name=nodes[parents[idx]]['name']
    if name.startswith(('wheel_lf_','wheel_lr_')):
        for p in g['meshes'][n['mesh']]['primitives']:ty.append(transform(read(p['attributes']['POSITION']))[:,1].min())
floor=min(ty)
def pos(x):
    y=transform(x);y[...,1]-=floor;return y
groups=collections.defaultdict(list)
steer_names=('forks_u','hand_','handlebars','head2','headlight_l','indicator_l','indicator_r','mudguard','125zr.047')
for idx,n in enumerate(nodes):
    if 'mesh' not in n:continue
    name=nodes[parents[idx]]['name']
    part='frontWheel' if name.startswith('wheel_lf') else 'rearWheel' if name.startswith('wheel_lr') else 'steering' if name.startswith(steer_names) else 'body'
    for p in g['meshes'][n['mesh']]['primitives']:
        a=p['attributes'];v=pos(read(a['POSITION'])); normal=read(a['NORMAL'])@r.T
        uv=read(a['TEXCOORD_0']); ix=read(p['indices']).reshape(-1)
        groups[part,p['material']].append((v,normal,uv,ix))
out=bytearray();views=[];accessors=[];meshes=[];onodes=[]
def view(d,target=None):
    while len(out)%4:out.append(0)
    item={'buffer':0,'byteOffset':len(out),'byteLength':len(d)}
    if target:item['target']=target
    views.append(item);out.extend(d);return len(views)-1
def access(a,kind,target):
    a=np.ascontiguousarray(a)
    i=view(a.tobytes(),target); dt={'float32':5126,'uint16':5123,'uint32':5125}[a.dtype.name]
    spec={'bufferView':i,'componentType':dt,'count':len(a),'type':kind}
    if kind=='VEC3' and target==34962:spec.update(min=a.min(axis=0).tolist(),max=a.max(axis=0).tolist())
    accessors.append(spec);return len(accessors)-1
for (part,mat),items in sorted(groups.items()):
    v=[];n=[];u=[];ix=[];off=0
    for a,b,c,d in items:v.append(a);n.append(b);u.append(c);ix.append(d+off);off+=len(a)
    v=np.concatenate(v).astype('<f4');n=np.concatenate(n).astype('<f4');u=np.concatenate(u).astype('<f4');ix=np.concatenate(ix)
    # Keep separate normals/UV seams. Exact-ish vertex dedup for CAD fragments.
    key=np.round(np.column_stack((v,n,u)),6)
    _,keep,inv=np.unique(key,axis=0,return_index=True,return_inverse=True)
    v,n,u=v[keep],n[keep],u[keep];ix=inv[ix].astype('<u2' if len(v)<65536 else '<u4')
    attrs={'POSITION':access(v,'VEC3',34962),'NORMAL':access(n,'VEC3',34962),'TEXCOORD_0':access(u,'VEC2',34962)}
    mi=len(meshes);label=f'{part}__{mat:02d}';meshes.append({'name':label,'primitives':[{'attributes':attrs,'indices':access(ix,'SCALAR',34963),'material':mat}]})
    onodes.append({'name':label,'mesh':mi})
images=[]
for image in g['images']:
    original=g['bufferViews'][image['bufferView']];start=original.get('byteOffset',0);images.append({'bufferView':view(raw[start:start+original['byteLength']]),'mimeType':image['mimeType']})
mats=g['materials']
# Make source extreme zero-roughness materials readable under outdoor HDRI.
for i in [2,3,5,7,8,32,42,43]:
    p=mats[i].setdefault('pbrMetallicRoughness',{});p['roughnessFactor']=.34 if i!=5 else .56
g2={'asset':{'version':'2.0','generator':'PILAR 125ZR preparation','extras':{**g['asset']['extras'],'modifications':'Materials grouped, scale/axis corrected, roughness adjusted, geometry optimized'}},
    'scene':0,'scenes':[{'nodes':list(range(len(onodes)))}],'nodes':onodes,'meshes':meshes,'materials':mats,'textures':g['textures'],'samplers':g['samplers'],'images':images,'accessors':accessors,'bufferViews':views,'buffers':[{'byteLength':len(out)}]}
j=json.dumps(g2,separators=(',',':')).encode();j+=b' '*(-len(j)%4);out+=b'\0'*(-len(out)%4)
dst.write_bytes(struct.pack('<4sII',b'glTF',2,12+8+len(j)+8+len(out))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(out),b'BIN\0')+out)
print('groups',len(meshes),'bytes',dst.stat().st_size)
print('AXLES',pos(front),pos(rear),'grips',pos(np.array([-.27,.437,-.45])),pos(np.array([.27,.437,-.45])))
