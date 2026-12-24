"""Blender w trybie --background. Kompaktowe siatki dachów i powtarzalne moduły fasad."""
import json
from pathlib import Path
from collections import Counter
import bpy

rows = json.loads(Path("node_modules/.rybnik/matched.json").read_bytes())


def roof_mesh(name, faces, footprint):
    # Wspólny wierzchołek na styku połaci. Kilka wysokości w tym samym XY
    # (np. po dopasowaniu narożnika) zamieniamy na ich średnią.
    heights = {}
    for face in faces:
        for x,z,h in face:
            heights.setdefault((x,z),set()).add(h)
    ids = {p:i for i,p in enumerate(heights)}
    verts = [(x,z,round(sum(h)/len(h),2)) for (x,z),h in heights.items()]
    polys = []
    for face in faces:
        indices = list(dict.fromkeys(ids[x,z] for x,z,h in face))
        if len(indices)<3:
            return None
        polys.append(indices)
    mesh = bpy.data.meshes.new(name)
    try:
        # Triangulacja w rzucie na ziemię zapobiega nachodzeniu trójkątów
        # na stromych, lekko niepłaskich połaciach z pomiaru.
        mesh.from_pydata([(x,z,0) for x,z,h in verts],[],polys)
        if mesh.validate():
            return None
        mesh.calc_loop_triangles()
        tris, edges = [], {}
        area = 0
        for tri in mesh.loop_triangles:
            a,b,c = tri.vertices
            if tri.normal.z < 0:
                b,c = c,b
            x,y,_ = verts[a]
            u,v,_ = verts[b]
            s,t,_ = verts[c]
            twice = (u-x)*(t-y)-(v-y)*(s-x)
            if twice < .00001:
                return None
            area += twice/2
            tris.extend([a,b,c])
            for i,j in [(a,b),(b,c),(c,a)]:
                if (j,i) in edges:
                    del edges[j,i]
                else:
                    edges[i,j] = True
        ring = list(zip(footprint[::2],footprint[1::2]))
        target = sum(x*v-y*u for (x,y),(u,v) in zip(ring,ring[1:]+ring[:1]))/2
        if not tris or len(edges)<3 or abs(area-target)>.12:
            return None
        return dict(v=verts,t=tris,rim=[n for pair in edges for n in pair])
    finally:
        bpy.data.meshes.remove(mesh)


def kit():
    # Jeden prefabrykat w metrach, powielany przez grę. Lokalnie X wzdłuż
    # fasady, Y od ściany, Z w górę. Kolory oraz płaszczyzny zawiera eksport.
    parts = {}
    def part(name,x,y,z,w,d,h,color):
        bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z))
        obj = bpy.context.object
        obj.dimensions = (w,d,h)
        bpy.context.view_layer.update()
        points = [tuple(round(c,4) for c in obj.matrix_world @ v.co) for v in obj.data.vertices]
        parts.setdefault(name,[]).append([color,points,[list(f.vertices) for f in obj.data.polygons]])
    part("sill",0,.077,0,1.81,.20,.058,0xccc9bc)
    part("canopy",0,.46,0,1.92,.96,.095,0x484644)
    for x in (-.68,.68):
        part("canopy",x,.24,-.085,.06,.5,.1,0x5d5c58)
    part("balcony",0,.53,0,2.64,1.1,.135,0xb7b2a7)
    part("balcony",0,1.035,.52,2.56,.055,.74,0x939794)
    for y in (.16,.95):
        part("balcony",0,1.05,y+.14,2.62,.052,.045,0x464643)
    for x in (-1.28,1.28):
        part("balcony",x,.53,1.09,.042,1.05,.043,0x464643)
        part("balcony",x,1.05,.57,.047,.05,1.07,0x474947)
        part("balcony",x,.51,.51,.044,1,.71,0x858780)
    # Detale otoczenia powtarzane przez instancje. Rozpiętość przęsła 1,55 m.
    for x in (-.742,.742):
        part("fence",x,0,.62,.074,.09,1.24,0x454947)
        part("fence",x,0,1.25,.092,.105,.032,0x7d807b)
    for z in (.32,1.04):
        part("fence",0,0,z,1.47,.05,.058,0x3e4543)
    part("fence",0,0,.104,1.55,.18,.208,0xa69f92)
    for i in range(-5,6):
        part("fence",i*.128,0,.712,.032,.035,.94,0x404744)
    part("chimney",0,0,.13,.67,.54,1.72,0x735145)
    part("chimney",0,0,1,.78,.62,.10,0x524c46)
    for x in (-.17,.17):
        part("chimney",x,0,1.18,.19,.2,.29,0x473d35)
        part("chimney",x,0,1.33,.24,.25,.04,0x292620)
    part("aerial",0,0,1.25,.04,.04,2.5,0x707778)
    part("aerial",0,0,2.34,1.35,.028,.028,0x858785)
    for i in range(6):
        part("aerial",i*.224-.56,0,2.35,.028,.89-i*.089,.023,0xbbbbb3)
    # Trzy warianty balkonu. Układ i wyposażenie nie identyfikują mieszkania.
    parts["plants"]=list(parts["balcony"])
    parts["chairs"]=list(parts["balcony"])
    for x in (-.64,.52):
        part("plants",x,1.135,.972,.86,.216,.213,0x904932)
        for i in range(7):
            part("plants",x-.342+i*.112,1.14,1.105+(i%3)*.035,.13,.24,.125,0x3e672c)
            part("plants",x-.342+i*.112,1.233,1.15+(i%3)*.035,.067,.088,.07,0xd64457 if x<0 else 0xe9ddd2)
    for x in (-.76,.76):
        part("chairs",x,.475,.704,.49,.092,.5,0xe6e1d6)
        part("chairs",x,.64,.48,.5,.4,.06,0xd9d8cd)
    part("chairs",0,.67,.715,.49,.52,.056,0xb3936b)
    part("chairs",0,.67,.38,.064,.064,.72,0x6a6a67)
    return parts


records = []
stats = Counter()
for key,row in rows.items():
    record = dict(p=row["p"],h=row["h"])
    for k in ("front","ways","shrubs","fence","drive"):
        if k in row:
            record[k]=row[k]
    if "faces" in row:
        roof = roof_mesh(key,row["faces"],row["p"])
        if roof:
            record.update(roof=roof,h=row["eave"])
    if row.get("flat"):
        record["flat"] = True
    stats["slope" if "roof" in record else "flat" if "flat" in record else "height"] += 1
    records.append(record)
# Plik roboczy. Do gry trafiają dopiero sprawdzone paczki z packDistrict.js.
path = Path("node_modules/.rybnik/district.json")
trees = json.loads(Path("node_modules/.rybnik/selected-trees.json").read_bytes())
path.write_text(json.dumps(dict(version=1,parts=kit(),buildings=records,trees=trees),
                           separators=(",",":"),allow_nan=False),encoding="utf-8")
print("GUGiK 2473",len(records),dict(stats),path.stat().st_size,"bytes")
