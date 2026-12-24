"""Arkusze GUGiK z części archiwum Rybnik. Przetwarzanie strumieniowe bez zapisu XML."""
import math
import re
import struct
import zlib
import shapely as geo


def sheets(path):
    # Dwa pełne strumienie DEFLATE pobrane razem z lokalnymi nagłówkami ZIP.
    with path.open("rb") as file:
        for _ in range(2):
            signature,version,flags,method,time,date,crc,size,raw_size,n,extra = struct.unpack("<4s5H3I2H",file.read(30))
            name = file.read(n).decode("ascii")
            file.read(extra)
            if signature!=b"PK\x03\x04" or method!=8 or flags&8 or not name.endswith(".gml"):
                raise ValueError(f"Niepoprawny arkusz {name}")
            stream = zlib.decompressobj(-15)
            checksum, length, tail = 0,0,b""
            while size:
                part = file.read(min(131072,size))
                if not part:
                    raise ValueError(f"Niepełny arkusz {name}")
                size -= len(part)
                chunk = stream.decompress(part)
                checksum = zlib.crc32(chunk,checksum)
                length += len(chunk)
                records = (tail+chunk).split(b"</veg:SolitaryVegetationObject>")
                tail = records.pop()
                for tree in records:
                    h = float(tree.split(b"<veg:height ",1)[1].split(b">",1)[1].split(b"<",1)[0])
                    values = list(map(float,tree.split(b"<gml:posList>",1)[1].split(b"<",1)[0].split()))
                    # Pierwszy wielokąt to okrąg podstawy pnia. Ostatni punkt zamyka pierścień.
                    x,z = [sum(values[k:-3:3])/(len(values)//3-1) for k in (0,1)]
                    yield x,z,h
            if length!=raw_size or checksum!=crc or not stream.eof:
                raise ValueError(f"Niepoprawna suma kontrolna {name}")


def select_trees(cache,coordinates,obstacles,zones,paths):
    trees = []
    for side in ["north","south"]:
        trees.extend(sheets(cache/f"trees-{side}.bin"))
    candidates = []
    for (x,z),(_,_,h) in zip(coordinates(trees),trees):
        if 4.5<=h<=29 and math.hypot(x+185.2,z+98)<820:
            candidates.append((round(h,1),round(x,1),round(z,1)))
    # Istniejące nasadzenia przy Orzepowickiej, dodatkowe chodniki oraz trasy.
    paths = geo.STRtree(paths)
    occupied = {}
    selected = []
    for h,x,z in sorted(candidates,reverse=True):
        if -235<x< -107 and -155<z< -20 or -239<x< -134 and 92<z<178:
            continue
        p = geo.Point(x,z)
        if any(zone.contains(p) for zone in zones.values()):
            continue
        if any(len(index.query(p,predicate="dwithin",distance=r)) for index,r in
               zip((*obstacles,paths),(max(3,h*.24),1.25,1.8,5,1.35))):
            continue
        # Zachowaj wyższe drzewa i nie nakładaj na siebie sąsiednich koron.
        a,b = math.floor(x/9),math.floor(z/9)
        if any(math.hypot(x-u,z-v)<max(5,(height+h)*.29)
               for i in range(a-2,a+3) for j in range(b-2,b+3)
               for u,v,height in occupied.get((i,j),[])):
            continue
        occupied.setdefault((a,b),[]).append((x,z,h))
        selected.append([x,z,h])
    print("Drzewa",len(trees),"w promieniu 820 m po filtrze wysokości",len(candidates),"wybrane",len(selected))
    return selected
