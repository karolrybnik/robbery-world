"""Dopasowanie obrysów OSM do GUGiK dla miasta Rybnik (TERYT 2473)."""
import argparse
import collections
import json
import math
import re
import sys
import zipfile
from pathlib import Path

CACHE = Path("node_modules/.rybnik")
sys.path.insert(0, str(CACHE / "gis"))
import shapely as geo
from pyproj import Transformer
from pilotTrees import select_trees

# Takie same osie i skale jak w tools/mapShapes.js. GML zawiera najpierw easting.
crs = Transformer.from_crs(2180, 4326, always_xy=True)
sx = 111320 * math.cos(math.radians(50.0995))


def coordinates(points):
    lon, lat = crs.transform([p[0] for p in points], [p[1] for p in points])
    return [((x-18.5215)*sx, (50.0995-y)*111195) for x, y in zip(lon, lat)]


def buildings(level):
    # Odczyt po arkuszu, bez rozpakowywania pełnego CityGML na dysku.
    with zipfile.ZipFile(CACHE / f"lod{level}.zip") as archive:
        for name in sorted(archive.namelist()):
            if not name.endswith(".gml"):
                continue
            xml = archive.read(name)
            if b"<bldg:Building " in xml and b"EPSG::2180" not in xml:
                raise ValueError(f"Nieznany układ współrzędnych w {name}")
            for part in xml.split(b"<bldg:Building ")[1:]:
                key = part.split(b"<gen:value>", 1)[1].split(b"<", 1)[0].decode("ascii")
                yield key, part


def solids():
    for key, part in buildings(1):
        ground = part.split(b"</gml:Polygon>", 1)[0]
        if b"<gml:interior" in ground:
            continue
        coords = list(map(float, ground.split(b"<gml:posList>")[1].split(b"<")[0].split()))
        shape = geo.Polygon(coordinates(list(zip(coords[::3],coords[1::3]))))
        h = float(part.split(b"<bldg:measuredHeight ")[1].split(b">")[1].split(b"<")[0])
        if shape.is_valid and shape.area > 12 and 2.4 <= h <= 55:
            yield key, shape, h


# Własne projekty, trasy i obiekty rozpoznawalne mają pierwszeństwo.
zones = {
    "Kampus i pumptrack": geo.box(1080,-230,1400,240),
    "Praktiker z otoczeniem": geo.box(2690,680,2990,905),
    "Rynek": geo.box(1360,337,1570,546),
}


def eligible(b, polygon):
    if any(b.get(k) for k in ("closed","design","photo","t","truck","osmWay","sign")):
        return False
    if b["k"] not in ("house","block","plain","garage","shop"):
        return False
    if not polygon.is_valid or not 16 < polygon.area < 1750:
        return False
    return not any(polygon.intersects(zone) for zone in zones.values())


def yards(rows, obstacles, paths, trees):
    """Umowne ogrodzenia przy domach. Zostaw przejazd w osiach dojść i podjazdów."""
    index = geo.STRtree([p.buffer(1.05) for p in paths]+[geo.Point(x,z).buffer(.9) for x,z,h in trees])
    taken = collections.defaultdict(list)
    def cells(shape):
        x,z,r,t=shape.bounds
        return [(i,j) for i in range(math.floor(x/25),math.floor(r/25)+1)
                for j in range(math.floor(z/25),math.floor(t/25)+1)]
    def reserve(shape):
        for key in cells(shape):
            taken[key].append(shape)
    def clear(shape):
        return (not any(len(layer.query(shape,predicate="intersects")) for layer in (*obstacles,index))
                and not any(shape.intersects(other) for key in cells(shape) for other in taken[key])
                and not any(zone.intersects(shape) for zone in zones.values()))
    for row in rows.values():
        if row["kind"]!="house" or row["h"]>11 or not row.get("ways"):
            continue
        depth = row["ways"][0][1]
        if not 2.9<depth<24:
            continue
        ring = list(zip(row["p"][::2],row["p"][1::2]))
        i = row["front"]
        a,b = ring[i],ring[(i+1)%len(ring)]
        width = math.dist(a,b)
        u,v = (b[0]-a[0])/width,(b[1]-a[1])/width
        def place(s,d):
            return [round(a[0]+u*s+v*d,2),round(a[1]+v*s-u*d,2)]
        fence = []
        end = min(depth-.94,9)
        axis = [(x-a[0])*u+(z-a[1])*v for x,z in ring]
        left,right=min(axis)-.55,max(axis)+.55
        for side in (-1,1):
            x = left if side==-1 else right
            # Podjazd mieści się w całości obok domu, poza obrysami ulic.
            l,r = x+.35*side,x+3.12*side
            corners = [place(l,-3),place(r,-3),place(r,depth-.5),place(l,depth-.5)]
            paved = geo.Polygon(corners)
            if "drive" not in row and clear(paved) and len(obstacles[1].query(paved,predicate="dwithin",distance=1.2)):
                row["drive"] = corners
                reserve(paved)
            line=geo.LineString([place(x,.15),place(x,end)])
            if clear(line.buffer(.19)):
                fence.append(line)
        # Ciągłe przęsła po obu stronach wejścia. Odrzuć samotne fragmenty.
        n=max(1,int(width/3.55+.5))
        door=(row["ways"][0][0]+.5)*width/n
        for start,stop in ((left,door-1.29),(door+1.29,right)):
            line=geo.LineString([place(start,end),place(stop,end)])
            attached=any(line.touches(other) for other in fence)
            if stop-start>1 and (attached or line.length>=2.8) and clear(line.buffer(.16)):
                fence.append(line)
        for line in fence:
            if line.length<2.8 and not any(line.touches(other) for other in fence if other is not line):
                continue
            row.setdefault("fence",[]).append(list(line.coords[0])+list(line.coords[1]))
        if row.get("fence"):
            reserve(geo.MultiLineString(fence).buffer(.12))


def streets(rows,maps):
    """Wybór elewacji przy drodze. Pomijaj dojścia przez bryły i nasadzenia na jezdni."""
    def points(p):
        return list(zip(p[::2],p[1::2]))
    buildings = geo.STRtree([geo.Polygon(points(b["p"])) for m in maps for b in m["buildings"]])
    roads = geo.STRtree([geo.LineString(points(r["p"])).buffer(r["w"]/2+(2 if r["t"]=="road" else 0),quad_segs=2)
                         for m in maps for r in m["roads"] if len(r["p"])>=4])
    parking = geo.STRtree([geo.Polygon(points(p)) for m in maps for p in m["parkings"]])
    trees = geo.STRtree([geo.Point(p) for m in maps for p in points(m["trees"])])
    paths = []
    for row in rows.values():
        ring = points(row["p"])
        if row["kind"] in ("plain","garage"):
            continue
        choices = []
        block = row["kind"]=="block" or row.get("eave",row["h"])>11
        for i,(a,b) in enumerate(zip(ring,ring[1:]+ring[:1])):
            width = math.dist(a,b)
            if width<3.2:
                continue
            u,v = (b[0]-a[0])/width,(b[1]-a[1])/width
            def at(s,d):
                return a[0]+u*s+v*d,a[1]+v*s-u*d
            if block and width<.65*max(math.dist(x,y) for x,y in zip(ring,ring[1:]+ring[:1])):
                continue
            count = max(1,int(width/(3.05 if block else 3.55)+.5))
            doors = [int(count*f) for f in ((.25,.75) if count>=12 else (.46,))]
            ways = []
            for col in doors:
                pos = (col+.5)*width/count
                start = geo.Point(at(pos,0))
                ray = geo.LineString([start,at(pos,26)])
                ends = [start.distance(ray.intersection(roads.geometries[j])) for j in roads.query(ray,predicate="intersects")]
                length = min(ends,default=26)
                path = geo.LineString([at(pos,.2),at(pos,max(.3,length))]).buffer(.85,cap_style="flat")
                if len(buildings.query(path,predicate="intersects")):
                    ways = []
                    break
                ways.append([col,round(length,2) if length<26 else 0])
            if ways:
                choices.append((sum(d or 30 for _,d in ways)/len(ways)-min(width,16)*.35,i,ways))
        if not choices:
            continue
        _,i,ways = min(choices)
        row.update(front=i,ways=ways)
        a,b = ring[i],ring[(i+1)%len(ring)]
        width = math.dist(a,b)
        u,v = (b[0]-a[0])/width,(b[1]-a[1])/width
        count = max(1,int(width/(3.05 if block else 3.55)+.5))
        for col,d in ways:
            s = (col+.5)*width/count
            paths.append(geo.LineString([at(s,0),at(s,max(d,1.5))]))
        spots = []
        for n in range(1,int(width),2):
            if any(abs(n-(col+.5)*width/count)<1.9 for col,_ in ways):
                continue
            x,z = at(n,1.27)
            disc = geo.Point(x,z).buffer(1.18,quad_segs=3)
            if any(len(index.query(disc,predicate="intersects")) for index in (roads,parking,trees,buildings)):
                continue
            spots.append([round(x,2),round(z,2)])
        if spots:
            row["shrubs"] = spots
    obstacles = buildings,roads,parking,trees
    selected = select_trees(CACHE,coordinates,obstacles,zones,paths)
    yards(rows,obstacles,paths,selected)
    return selected


def match(limit,maps):
    features = list(solids())
    index = geo.STRtree([p for _,p,h in features])
    candidates = []
    for osm in maps:
        for b in osm["buildings"]:
            p = b["p"]
            shape = geo.Polygon(list(zip(p[::2],p[1::2])))
            if not eligible(b,shape):
                continue
            for i in index.query(shape):
                key, actual, height = features[i]
                overlap = shape.intersection(actual).area
                score = overlap / (shape.area + actual.area - overlap)
                if score >= .63:
                    candidates.append((score,key,b,shape,height))
    # Jedna para na obiekt. Preferuj największą część wspólną.
    unique = {}
    seen = set()
    for score,key,b,shape,h in sorted(candidates, key=lambda row:-row[0]):
        if key in unique or tuple(b["p"]) in seen:
            continue
        seen.add(tuple(b["p"]))
        c = shape.centroid
        unique[key] = dict(p=b["p"], kind=b["k"], h=round(h,2), iou=round(score,4),
                           distance=round(math.hypot(c.x+185.2,c.y+98),1))
    print("LoD1 po filtrowaniu",len(features),"dopasowania",len(unique),flush=True)
    order = sorted(unique,key=lambda k:unique[k]["distance"])
    return {k:unique[k] for k in order[:limit]}


def vertices(surface):
    return [tuple(map(float, p.split())) for p in re.findall(rb"<gml:pos [^>]+>([^<]+)",surface)][:-1]


def add_roof(row, part):
    # LoD2 i LoD1 mają różne układy wysokościowe. Używaj tylko wysokości względnych.
    ground = part.split(b"</bldg:GroundSurface>")
    if len(ground)!=2 or b"<gml:interior" in part:
        return
    base = vertices(ground[0])
    if len(base)<3:
        return
    p = row["p"]
    osm = geo.Polygon(list(zip(p[::2],p[1::2])))
    old = geo.Polygon(coordinates(base))
    if not old.is_valid or osm.intersection(old).area < .76*max(osm.area,old.area):
        return
    roofs = [vertices(r.split(b"</bldg:RoofSurface>")[0]) for r in part.split(b"<bldg:RoofSurface ")[1:]]
    if not roofs or any(len(r)<3 for r in roofs):
        return
    low = min(p[2] for r in roofs for p in r)
    high = max(p[2] for r in roofs for p in r)
    h = low-base[0][2]
    if not 2.1 <= h <= 55 or not (h-1.6 <= row["h"] <= h+high-low+1.6):
        return
    if high-low < .36:
        row["flat"] = True
        return
    if high-low>10:
        return
    # Przenieś dach na ściany gry. Zachowaj oryginalny obrys kolizji.
    dx,dz = osm.centroid.x-old.centroid.x,osm.centroid.y-old.centroid.y
    edges = osm.exterior
    corners = [geo.Point(*xy) for xy in edges.coords[:-1]]
    faces = []
    for r in roofs:
        face = []
        for (x,z), (_,_,y) in zip(coordinates(r),r):
            point = geo.Point(x+dx,z+dz)
            if old.exterior.distance(geo.Point(x,z)) < .12:
                target = edges.interpolate(edges.project(point))
                nearest = min(corners,key=point.distance)
                if nearest.distance(point) < 1.15:
                    target = nearest
                if target.distance(point)>1.65:
                    return
                point = target
            face.append([round(point.x,3),round(point.y,3),round(y-low,2)])
        poly = geo.Polygon([v[:2] for v in face])
        if not poly.is_valid or poly.area<.01:
            return
        faces.append(face)
    polygons = [geo.Polygon([v[:2] for v in f]) for f in faces]
    total = sum(g.area for g in polygons)
    if abs(total-osm.area)>.12 or geo.unary_union(polygons).symmetric_difference(osm).area>.12:
        return
    row.update(faces=faces,eave=round(h,2))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--limit",type=int,default=1000)
    args = parser.parse_args()
    if args.limit<1:
        parser.error("limit musi być dodatni")
    maps = [json.loads(Path(f"assets/maps/{name}.json").read_bytes()) for name in ("maroko-nowiny","rybnik")]
    rows = match(args.limit,maps)
    for key,part in buildings(2):
        if key in rows:
            add_roof(rows[key],part)
    trees = streets(rows,maps)
    (CACHE/"selected-trees.json").write_text(json.dumps(trees),encoding="utf-8")
    print("Modele",len(rows),"dachy pochyłe",sum("faces" in b for b in rows.values()),
          "płaskie",sum("flat" in b for b in rows.values()),collections.Counter(b["kind"] for b in rows.values()))
    (CACHE/"matched.json").write_text(json.dumps(rows,allow_nan=False),encoding="utf-8")
