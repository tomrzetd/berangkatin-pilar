from pathlib import Path
import re,json,base64,struct,hashlib
p=Path(__file__).parent
html=(p/'PILAR-Ciremai-Drive-Lab.html').read_text()
m=re.search(r'<script type="application/json" id="pilar-assets">(.*?)</script>', html,re.S)
assets=json.loads(m.group(1))
src=(p/'app.js').read_text()
assert "default-src 'none'" in html and "connect-src blob: data:" in html
for n,v in assets.items():
 b=base64.b64decode(v[1]);assert b==next((p.parents[2]/'assets/world').glob('*/'+n)).read_bytes()
 if n.endswith('.glb'):
  assert b[:4]==b'glTF' and struct.unpack_from('<I',b,8)[0]==len(b)
  j=json.loads(b[20:20+struct.unpack_from('<I',b,12)[0]])
  assert all('uri' not in x or x['uri'].startswith('data:') for x in j.get('images',[]))
  tris=sum(j['accessors'][prim['indices']]['count']//3 for mesh in j['meshes'] for prim in mesh['primitives'] if 'indices' in prim)
  print(n, 'embedded, validated;', tris, 'indexed triangles')
for n in re.findall(r"(?:asset|tex)\('([^']+)'", src):
 assert n in assets,(n,'missing asset')
for model in ('jacaranda-tree','fern_02','shrub_02','grass_medium_02','rock_moss_set_01'):
 assert model+'.glb' in assets
print('Embedded assets:',len(assets),'bytes:',sum(len(base64.b64decode(x[1])) for x in assets.values()))
print('Asset validation and offline CSP: PASS')
