"""Build the web entry from the tested v0.5 source or an embedded standalone file."""
from pathlib import Path
import base64,json,mimetypes,re,sys
p=Path(__file__).parent
root=p.parents[2]
folder=root/'assets/world'
files={f.name:f for d in ('models','materials','environment') for f in (folder/d).iterdir() if f.is_file()}
html=(p/'index.template.html').read_text()
app=(p/'app.bundle.js').read_text()
app=re.sub(r'</script',r'<\\/script',app,flags=re.I)
standalone='--standalone' in sys.argv
if standalone:
 data={n:[mimetypes.guess_type(n)[0] or 'application/octet-stream',base64.b64encode(f.read_bytes()).decode()] for n,f in files.items()}
 policy="default-src 'none'; script-src 'unsafe-inline' blob: data:; style-src 'unsafe-inline'; img-src blob: data:; media-src blob: data:; font-src data:; connect-src blob: data:; worker-src blob: data:; object-src 'none'; base-uri 'none'"
 html=html.replace('<meta charset="utf-8">','<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="'+policy+'">',1)
 html=html.replace('<!-- ASSETS -->','<script type="application/json" id="pilar-assets">'+json.dumps(data,separators=(',',':'))+'</script>').replace('/* APP */',app)
 target=p/'PILAR-Ciremai-Drive-Lab.html'
else:
 target=root/'apps/ciremai-drive-lab/index.html'
 # Local offline runtime, so Hub native shim and cache work without extra CDN.
 html=html.replace('<!-- ASSETS --><script type="module">/* APP */</script>','<script type="module" src="./app.bundle.js?v=0.6.4"></script>')
 (target.parent/'app.bundle.js').write_text(app)
target.write_text(html)
print(target, target.stat().st_size)
