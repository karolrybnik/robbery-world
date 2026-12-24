"""Źródłowy NMT GUGiK w PL-1992. Uruchom z katalogu gry."""
from pathlib import Path
import concurrent.futures
import json, math, sys
import subprocess
from PIL import Image

CACHE = Path("node_modules/.rybnik/nmt")
URL = "https://mapy.geoportal.gov.pl/wss/service/PZGIK/NMT/GRID1/WCS/DigitalTerrainModelFormatTIFF?SERVICE=WCS&VERSION=1.0.0&REQUEST=GetCoverage&COVERAGE=DTM_PL-KRON86-NH_TIFF&CRS=EPSG:2180&FORMAT=image/tiff"
SIZE = 4000
STEP = 2

def path(x,y):
    return CACHE / f"{x}-{y}.tif"

def fetch(pair):
    x,y=pair
    dest=path(x,y)
    url=f"{URL}&BBOX={x},{y},{x+SIZE},{y+SIZE}&WIDTH={SIZE//STEP}&HEIGHT={SIZE//STEP}"
    if not dest.exists():
        subprocess.run(["curl.exe","-fsSL","--max-time","150","--retry","3","--retry-delay","3",
                        "-o",str(dest)+".part",url],check=True)
        with Image.open(str(dest)+".part") as im:
            if im.mode!="F" or im.size!=(SIZE//STEP,SIZE//STEP) or tuple(im.tag_v2[33922][3:5])!=(x,y+SIZE):
                raise ValueError(f"Błędny format lub pozycja {dest}")
            im.load()
        Path(str(dest)+".part").replace(dest)
    print(dest.name,flush=True)

def sheets():
    sys.path.insert(0,str(CACHE.parent/"gis"))
    from shapely import Polygon, box
    from pyproj import Transformer
    wall=json.loads(Path('assets/maps/rybnik.json').read_bytes())['wall']
    proj=Transformer.from_crs(4326,2180,always_xy=True)
    city=Polygon([proj.transform(18.5215+x/(111320*math.cos(math.radians(50.0995))),50.0995-z/111195)
                  for x,z in zip(wall[::2],wall[1::2])]).buffer(160)
    a,b,c,d=city.bounds
    jobs=[(x,y) for x in range(int(a//SIZE)*SIZE,int(c)+1,SIZE) for y in range(int(b//SIZE)*SIZE,int(d)+1,SIZE)
          if city.intersects(box(x,y,x+SIZE,y+SIZE))]
    jobs.sort(key=lambda t:(t[0]-464000)**2+(t[1]-248000)**2)
    return jobs

if __name__=="__main__":
    CACHE.mkdir(parents=True,exist_ok=True)
    jobs=sheets()
    print(len(jobs),'arkuszy')
    with concurrent.futures.ThreadPoolExecutor(3) as pool:
        list(pool.map(fetch,jobs))
