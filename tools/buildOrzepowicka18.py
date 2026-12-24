"""Blender 5.2 --background --factory-startup --python-exit-code 1 --python tools/buildOrzepowicka18.py
Uruchom w katalogu gry. Potrzebny Node. +X w prawo od ulicy, +Y w głąb, +Z w górę, w metrach.
Tekstury przypisuje gra, dzięki czemu GLB współdzieli je z miastem.
"""
import json
import math
import random
import subprocess
from pathlib import Path
import bpy

cfg = json.loads(subprocess.check_output(['node', 'tools/orzepowicka18Layout.js']))
W, D, H = (cfg[k] for k in ('width', 'depth', 'height'))
hall, studio = cfg['hall'], cfg['studio']
rng = random.Random(18)
bpy.ops.wm.read_factory_settings(use_empty=True)
groups = {}
WHITE = 'ffffff'
STEEL = '697479'
DARK = '34373a'


def rgb(hexcode):
    return tuple(((v / 255 + .055) / 1.055) ** 2.4 for v in bytes.fromhex(hexcode.strip('#'))) + (1,)


def quad(mat, points, color, uv=None):
    verts, faces, colors, coords = groups.setdefault(mat, ([], [], [], []))
    faces.append(tuple(range(len(verts), len(verts) + 4)))
    verts.extend(points)
    colors.extend([rgb(color)] * 4)
    if uv is None:
        axes = [i for i in range(3) if len({p[i] for p in points}) > 1]
        uv = [(p[axes[0]] / 3, p[axes[1]] / 3) for p in points]
    coords.extend(uv)


def box(x, y, z, w, d, h, color, mat='Trim'):
    pts = [(x + a*w/2, y + b*d/2, z + c*h/2) for c in (-1, 1)
           for a, b in ((-1,-1), (1,-1), (1,1), (-1,1))]
    for ids in ((0,3,2,1), (4,5,6,7), (0,1,5,4), (1,2,6,5), (2,3,7,6), (3,0,4,7)):
        quad(mat, [pts[i] for i in ids], color)


def front(x, r, bottom, top, y, color, mat='Plaster', uv=None):
    quad(mat, [(x,y,bottom), (r,y,bottom), (r,y,top), (x,y,top)], color, uv)


def pane(x, r, bottom, top, y, style, tint):
    # Wyłącznie pola szyb z materiału blok_okna, rama jest przestrzenna.
    u = (.114 if style == 0 else .614) + rng.choice([0, .156])
    v = .636
    front(x, r, bottom, top, y, tint, 'Glass',
          [(u,v), (u+.111,v), (u+.111,v+.235), (u,v+.235)])


def opening(l, r, b, t, wall):
    x, w, z = (l+r)/2, r-l, (t+b)/2
    # Wnęka, zewnętrzna uszczelka i aluminiowy parapet.
    for a in [l,r]:
        box(a, .096, z, .023, .204, t-b, wall, 'Plaster')
    box(x, .097, t, w, .20, .026, 'a29788')
    box(x, .004, b, w+.12, .39, .061, 'b1b8ba')
    box(x, -.18, b-.038, w+.12, .035, .06, STEEL)
    front(l, r, b, t, .2, '23282c', 'Trim')
    frame = rng.choice(['eeeeea','dddcd6','e4e6e5','c3c4bf','f5f2e9'])
    for a in [l+.06, r-.06, x]:
        box(a, .148, z, .09, .069, t-b-.035, frame)
    for a in [b+.062, t-.065]:
        box(x, .144, a, w-.04, .075, .082, frame)
    style = rng.choice([0,1,1])
    tint = rng.choice(['c2c7ca','969a9f','f5ebe1','8f908c','d7dde4','837871'])
    for a, c in [(l+.107,x-.047), (x+.047,r-.107)]:
        pane(a,c,b+.107,t-.11,.166,style,tint)
        if rng.random() < .18:
            top = t-rng.uniform(.25,1.1)
            box((a+c)/2,.136,(top+t-.11)/2,c-a,.015,t-.11-top,'bfbdb4')
            box((a+c)/2,.129,top,c-a,.02,.025,STEEL)


def street():
    for cell in cfg['front']:
        a, c = [i*W for i in cell['t']]
        low, high = [i*H for i in cell['y']]
        color = cell.get('color',cfg['color'])
        if cell['window'] is None:
            front(a,c,low,high,0,color)
            continue
        x = (a+c)/2
        # Klatki mają okna na półpiętrach. Przesunięcie słupka nad wejściem.
        stairs = abs(x-W*.25)<.2 or abs(x-W*.75)<.2
        b = low + (.64 if stairs else .85)
        t = b + 1.51
        radius = min(.895, (c-a)*.31)
        l,r = x-radius,x+radius
        front(a,l,low,high,0,color)
        front(r,c,low,high,0,color)
        front(l,r,low,b,0,color)
        front(l,r,t,high,0,color)
        opening(l,r,b,t,color)
    for x in [0,W]:
        for part in cfg['sides']:
            a,c = [i*D for i in part['t']]
            b,t = [i*H for i in part['y']]
            pts = [(x,a,b),(x,c,b),(x,c,t),(x,a,t)]
            quad('Plaster',pts if x else pts[::-1],part.get('color',cfg['color']))
    box(W/2,D/2,H,W+.21,D+.21,.16,STEEL)
    for x in [W*.25,W*.75]:
        box(x,D*.44,H+1.04,4.2,4.5,2,'dad4bd','Plaster')
        box(x,D*.44,H+2.1,4.45,4.75,.16,DARK)
        for k in range(5):
            box(x-1+k*.5,D*.7,H+.48,.35,.56,.82,'a29b90')
    for l,r in [(0,studio-1.08),(studio+1.08,hall-1),(hall+1,W)]:
        box((l+r)/2,-.024,.22,r-l,.065,.44,'786f62','Plaster')
    for x in [.21,W/2,W-.21]:
        box(x,-.097,H/2,.132,.135,H,'a2a3a0')
        for k in range(11):
            box(x,-.1,k*3+.68,.155,.16,.054,STEEL)


def entrance():
    x = hall
    bronze = '554438'
    box(x,-.052,1.22,1.97,.085,2.44,'212327')
    for s in [-1,1]:
        a = x+s*.455
        pane(a-.38,a+.38,.43,2.19,-.107,0,'848b8e')
        for k in [-1,1]:
            box(a+k*.422,-.139,1.21,.08,.102,2.35,bronze)
        for z,h in [(.22,.37),(.98,.108),(2.28,.162)]:
            box(a,-.135,z,.81,.087,h,bronze)
        box(a,-.19,.125,.79,.02,.135,'93938b')
        for z in [1.01,1.48]:
            box(x+s*.11,-.214,z,.037,.13,.036,'a8a39c')
        box(x+s*.11,-.275,1.25,.04,.04,.51,'d4cbb9')
        box(x+s*1.03,-.103,1.25,.095,.23,2.5,DARK)
    box(x-1.25,-.052,1.37,.216,.128,.39,DARK)
    box(x-1.25,-.122,1.37,.185,.022,.365,'c2bdb2')
    box(x-1.25,-.141,1.48,.14,.02,.083,'112321')
    for row in range(4):
        for col in range(3):
            box(x-1.25+(col-1)*.044,-.143,1.385-row*.042,.03,.021,.029,DARK)
    box(x,-.19,2.4,2.09,.39,.11,bronze)
    box(x,-.29,2.34,.66,.17,.036,'fffbe1')
    # Łukowy daszek ze szwami i metalowym obrzeżem.
    for i in range(20):
        l,r = -1.42+i*.142,-1.42+(i+1)*.142
        a,b = 2.96-.19*l*l,2.96-.19*r*r
        for y in [-1.56,-.8,-.012]:
            quad('Trim',[(x+l,y,a-.051),(x+r,y,b-.051),(x+r,y,b+.014),(x+l,y,a+.014)],bronze)
        quad('Trim',[(x+l,0,a),(x+l,-1.55,a),(x+r,-1.55,b),(x+r,0,b)],'76594b' if i%4 else '513e36')
    for s in [-1,1]:
        box(x+s*1.34,-.78,2.54,.065,1.57,.087,bronze)
        box(x+s*1.34,-1.38,1.33,.066,.066,2.49,bronze)


def courtyard():
    # Kamil Czaiński, CC BY-SA 4.0, źródło i zmiany w assets/textures/CREDITS.txt.
    # Kolumny i podziały poziome w układzie 1600 x 1200. Zasłonięte przez drzewa
    # fragmenty dolnych kondygnacji korzystają z innego piętra tej samej kolumny.
    marks = [222,341,464,540,666,804,944,1084,1172,1322,1478]
    bays = [0,2,4,5,7,9,11,13,14,16,18]
    edges = [W*(1-i/18) for i in bays]
    zstep = (H-1)/11
    for j in range(11):
        z = j*zstep
        box(W/2,D-.57,z+.087,W+.12,1.29,.17,'b6b4ae')
        for i in range(10):
            row = 10-j
            if row >= [9,9,10,8,7,4,4,4,7,6][i]:
                row = [4,5,3,2,6,2,3,1,4,2][i] - (j%2)
            def uv(px, k):
                slope = (px-222)/1256
                py = 273-87*slope+(53.6+9.65*slope)*k
                return (px/1600, 1-py/1200)
            l,r = marks[i]+2,marks[i+1]-2
            left,right = edges[i],edges[i+1]
            def panel(y,bot,top,v1,v2):
                quad('Balconies',[(left,y,z+bot),(right,y,z+bot),(right,y,z+top),(left,y,z+top)],
                     WHITE,[uv(l,row+v1),uv(r,row+v1),uv(r,row+v2),uv(l,row+v2)])
            panel(D-1.16,.0,zstep,.76,.045)
            panel(D,.14,1.17,.958,.625)
            box((left+right)/2,D, z+1.19,left-right,.066,.064,DARK)
            for k in range(4):
                box(left-(left-right)*k/4,D+.019,z+.65,.033,.05,1.1,STEEL)
    for x in edges:
        box(x,D-.58,(H-1)/2,.12,1.21,H-1,'d3cfc5')
    box(W/2,D-.61,H-.53,W,1.25,1.07,'dbcbb4','Plaster')


def export():
    for name,(verts,faces,colors,coords) in groups.items():
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(verts, [], faces)
        mesh.update()
        uv = mesh.uv_layers.new(name='UVMap')
        uv.data.foreach_set('uv', [v for pair in coords for v in pair])
        col = mesh.color_attributes.new(name='Color',type='BYTE_COLOR',domain='CORNER')
        col.data.foreach_set('color',[v for c in colors for v in c])
        mesh.materials.append(bpy.data.materials.new(name))
        bpy.context.collection.objects.link(bpy.data.objects.new(name,mesh))
    target = Path('assets/buildings/orzepowicka18.glb').resolve()
    target.parent.mkdir(exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(target),export_format='GLB',export_vertex_color='ACTIVE',export_animations=False)


street()
entrance()
courtyard()
export()
