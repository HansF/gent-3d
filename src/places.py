"""Reproject voxelgent's OSM place index to the local scene in metres."""
import json
from pathlib import Path
src=Path.home()/'Projects/voxelgent/web/public/ghent'
ref=json.loads((src/'georeference.json').read_text())
assert ref['crs']=='EPSG:31370'
east,north=ref['origin']
result=[]
for name,kind,x,y,_,alias in json.loads((src/'places.json').read_text())['places']:
    if kind in {'proposed','construction'}:continue
    result.append([name,round(x+east-104960),round(y+192800-north),kind,alias])
Path('places.json').write_text(json.dumps(result,ensure_ascii=False,separators=(',',':')))
print(len(result))
