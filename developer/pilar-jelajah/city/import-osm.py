"""Import OSM XML (API export) to a small offline, ODbL-derived map database.
Usage: python import-osm.py INPUT.osm OUTPUT.json
Fetch the bbox 108.4718,-6.9865,108.4809,-6.9774 separately. No user metadata is copied.
"""
import sys,json,math,xml.etree.ElementTree as ET
from pathlib import Path
lat0,lon0=-6.981892,108.476337
root=ET.parse(sys.argv[1]).getroot()
def project(lat,lon):
 return [round((float(lon)-lon0)*111320*math.cos(math.radians(lat0)),2),round((lat0-float(lat))*110574,2)]
nodes={n.get('id'):project(n.get('lat'),n.get('lon')) for n in root.findall('node')}
def tags(e):return {t.get('k'):t.get('v') for t in e.findall('tag')}
def inside(p,edge=510):return abs(p[0])<=edge and abs(p[1])<=edge
def center(points):return [round(sum(p[i] for p in points)/len(points),2) for i in (0,1)]
roads,buildings,parks=[],[],[]
for w in root.findall('way'):
 t=tags(w);ids=[n.get('ref') for n in w.findall('nd')]
 if any(i not in nodes for i in ids):continue
 pts=[nodes[i] for i in ids]
 if len(pts)<2 or not any(inside(p,550) for p in pts):continue
 if 'highway' in t:
  roads.append({'id':w.get('id'),'type':t['highway'],'name':t.get('name',''),'oneway':t.get('oneway',''),'lanes':t.get('lanes',''),'points':pts})
 if 'building' in t and len(pts)>=4 and pts[0]==pts[-1] and inside(center(pts)):
  h=0
  try:h=float(t.get('height','').replace(' m',''))
  except ValueError:
   try:h=3.3*float(t.get('building:levels','0'))
   except ValueError:pass
  buildings.append({'id':w.get('id'),'type':t['building'],'name':t.get('name',''),'height':round(h,1),'points':pts[:-1]})
 if t.get('leisure')=='park' and len(pts)>=4 and pts[0]==pts[-1] and inside(center(pts)):
  parks.append({'id':w.get('id'),'name':t.get('name',''),'points':pts[:-1]})
landmarks=[]
for node in root.findall('node'):
 t=tags(node);p=nodes[node.get('id')]
 if t.get('name')=='Taman Kota':landmarks.append({'name':'Taman Kota','point':p,'id':node.get('id')})
for b in buildings:
 if 'syiarul islam' in b['name'].lower():landmarks.append({'name':b['name'],'point':center(b['points']),'id':b['id']})
meta={'title':'Kuningan Virtual City','source':'OpenStreetMap contributors','license':'ODbL-1.0','sourceUrl':'https://www.openstreetmap.org/copyright','api':'https://api.openstreetmap.org/api/0.6/map?bbox=108.4718,-6.9865,108.4809,-6.9774','bbox':[108.4718,-6.9865,108.4809,-6.9774],'origin':[lat0,lon0],'projection':'local equirectangular meters; +x east, +z south','timestamp':root.find('meta').get('osm_base') if root.find('meta') is not None else None,'notes':'Buildings: actual footprints; heights missing from OSM are estimated at render time. Map is not navigation-grade.'}
data=dict(meta=meta,roads=roads,buildings=buildings,parks=parks,landmarks=landmarks)
Path(sys.argv[2]).write_text(json.dumps(data,separators=(',',':'),ensure_ascii=False))
print('Roads:',len(roads),'buildings:',len(buildings),'parks:',len(parks),'landmarks:',landmarks)
