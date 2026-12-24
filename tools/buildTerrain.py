"""Przeliczenie NMT z PL-1992 do metrycznej siatki gry. Wymaga tools/fetchTerrain.py."""
import sys, json, math, gzip, struct
from pathlib import Path
from fetchTerrain import CACHE, STEP, SIZE, sheets, path
sys.path.insert(0,str(CACHE.parent/"gis"))
import numpy as np
from pyproj import Transformer
from PIL import Image, ImageDraw

# Margines poza granicą miasta. Wysokości w grze są względem startu przy Orzepowickiej.
X,Z=-5888,-9728
W,H=7937,8577
SX=111320*math.cos(math.radians(50.0995))
proj=Transformer.from_crs(4326,2180,always_xy=True)

def project():
    grid=np.zeros((10000,10000),dtype='f')
    for x,y in sheets():
        col,row=(x-456000)//STEP,(260000-y-SIZE)//STEP
        with Image.open(path(x,y)) as im:
            grid[row:row+2000,col:col+2000]=np.asarray(im)
    # Powolną transformację liczymy co 32 m i interpolujemy współrzędne, nie wysokości.
    axis=np.arange(0,W,16)
    field=np.zeros((H,W),dtype='f')
    for j in range(0,H-1,16):
        lon,lat=np.meshgrid(18.5215+(X+axis*STEP)/SX,50.0995-(Z+np.array([j,j+16])*STEP)/111195)
        east,north=proj.transform(lon,lat)
        def interp(ends):
            a,b=[np.interp(np.arange(W),axis,side) for side in ends]
            return a+(b-a)*np.arange(17 if j+17==H else 16)[:,None]/16
        cx=interp((east-456000)/STEP-.5)
        cy=interp((260000-north)/STEP-.5)
        i,k=cx.astype('i'),cy.astype('i')
        u,v=cx-i,cy-k
        field[j:j+len(cx)]=(grid[k,i]*(1-u)+grid[k,i+1]*u)*(1-v)+(grid[k+1,i]*(1-u)+grid[k+1,i+1]*u)*v
    return field

def smooth(a,times):
    for _ in range(times):
        a[:,1:-1]=(a[:,:-2]+2*a[:,1:-1]+a[:,2:])*.25
        a[1:-1]=(a[:-2]+2*a[1:-1]+a[2:])*.25
    return a

def points(p):
    return [((x-X)/STEP,(z-Z)/STEP) for x,z in zip(p[::2],p[1::2])]

def pad(a,x,z,rx,rz,margin,angle=0,level=None):
    reach=int((rx+rz+margin)/STEP)+2
    i,j=round((x-X)/STEP),round((z-Z)/STEP)
    patch=a[j-reach:j+reach+1,i-reach:i+reach+1]
    dx=np.arange(i-reach,i+reach+1)*STEP+X-x
    dz=np.arange(j-reach,j+reach+1)[:,None]*STEP+Z-z
    c,s=math.cos(angle),math.sin(angle)
    blend=np.clip(np.maximum(np.abs(dx*c+dz*s)-rx,np.abs(dz*c-dx*s)-rz)/margin,0,1)
    blend=blend**2*(3-2*blend)
    if level is None:level=float(np.median(patch[blend==0]))
    patch[:]=patch*blend+level*(1-blend)
    return level

def build():
    raw=CACHE/'projected.npy'
    if raw.exists() and raw.stat().st_mtime >= max(path(x,y).stat().st_mtime for x,y in sheets()):
        a=np.load(raw)
    else:
        a=project()
        np.save(raw,a)
    maps=[json.loads(Path('assets/maps/'+name+'.json').read_bytes()) for name in ['maroko-nowiny','rybnik']]
    mask=Image.new('L',(W,H))
    outline=points(maps[1]['wall'])
    d=ImageDraw.Draw(mask)
    d.polygon(outline,fill=1)
    d.line(outline+outline[:1],fill=1,width=78,joint='curve')
    inside=np.asarray(mask).astype(bool)
    print('Próbki',inside.sum(),'min/max',a[inside].min(),a[inside].max(),flush=True)
    if not np.isfinite(a[inside]).all() or a[inside].min()<100 or a[inside].max()>500:
        raise ValueError('Brak pokrycia miasta')
    # Na Zalewie Rybnickim w próbkach zdarzają się kilkudziesięciometrowe dołki.
    # Poziom dużego zbiornika wyznaczamy z mediany pomiarów lustra wody.
    for ring in maps[1]['water']:
        poly=points(ring)
        if max(x for x,y in poly)-min(x for x,y in poly)<1000:continue
        lake=Image.new('L',(W,H))
        ImageDraw.Draw(lake).polygon(poly,fill=1)
        wet=np.asarray(lake,dtype=bool)
        level=np.median(a[wet])
        a[wet]=level
        del lake,wet
    # Usuń pojedyncze piki i wyłagodź profil jazdy, pozostawiając skarpy poza jezdniami.
    for j in range(0,H,128):
        p=a[j:j+128]
        padded=np.pad(p,1,mode='edge')
        med=np.median(np.stack([padded[i:i+len(p),k:k+W] for i,k in [(0,1),(1,0),(1,1),(1,2),(2,1)]]),axis=0)
        np.clip(p,med-1,med+1,out=p)
    smooth(a,2)
    roads=Image.new('L',(W,H))
    draw=ImageDraw.Draw(roads)
    for m in maps:
        for road in m['roads']:
            draw.line(points(road['p']),fill=1,width=round(road['w']/STEP)+5,joint='curve')
        for p in m['parkings']+m['squares']:draw.polygon(points(p),fill=1)
    # Przy drogach wygładzamy dane na szerszym pasie; obliczenia pasami dla ograniczenia pamięci.
    src=a.copy()
    for j in range(0,H,256):
        start=max(0,j-36)
        blend=smooth(np.array(roads.crop((0,start,W,min(H,j+292))),dtype='f'),5)
        lower=smooth(src[start:j+292].copy(),22)
        section=slice(j-start,j-start+256)
        p=a[j:j+256]
        p+=(lower[section]-p)*blend[section]
    del src
    # Specjalne sceny i podjazdy mają wspólną podstawę. Wymiary z lokalnych modeli gry.
    origin=pad(a,-191,-88,60,55,48)
    pad(a,-210,123,57,30,30,.218)
    pad(a,2845,781,84,71,48,.195)
    pad(a,1575,15,54,24,28,math.radians(120))
    pad(a,1197,-94,56,100,38)
    pad(a,1105,-96,20,25,18,-.721)
    pad(a,1110,-48,42,27,14)
    pad(a,1076,-19,13,3,10,-.15)
    print('Punkt odniesienia',origin,'zakres',a[inside].min(),a[inside].max(),flush=True)
    # Za murem łagodnie sprowadzamy grunt do wysokości odniesienia.
    # Zapobiega to pionowemu uskokowi widocznemu z niewielkiego wzniesienia.
    fade=Image.new('L',(W,H))
    for k in range(10,0,-1):
        ImageDraw.Draw(fade).line(outline+outline[:1],fill=11-k,width=78+8*k,joint='curve')
    f=np.array(fade,dtype='f')/11
    f[inside]=1
    a[:]=origin+(a-origin)*smooth(f,6)
    del f
    out=Path('assets/maps/rybnik-terrain.bin')
    with out.open('wb') as f:
        with gzip.GzipFile(fileobj=f,mode='wb',mtime=0,compresslevel=5) as data:
            data.write(struct.pack('<4siiIIiff',b'NMT1',X,Z,W,H,STEP,origin,.02))
            for j in range(0,H,256):
                h=np.rint((a[j:j+256]-origin)*50).astype('<i2')
                h[:,1:]=np.diff(h,axis=1)
                data.write(h.tobytes())
    print(out,out.stat().st_size,flush=True)
if __name__=='__main__':build()
