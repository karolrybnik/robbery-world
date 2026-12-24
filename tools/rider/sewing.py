"""Krawieckie narzędzia do szafy gracza (wear.py): cięcie i zszywanie siatek, łaty, zagniecenia i UV materiału."""
import math
from collections import Counter
import bmesh
import bpy
from mathutils import Vector, noise
from base import piece, ramp

PLAIN = (.30, .86)  # gładkie miejsce materiału na teksturze góry (UV)
HEM, WRIST, ANKLE = .92, .235, .085  # dół bluzy (wysokość), koniec rękawa (metry od nadgarstka w górę), kostka
SHOULDER, ELBOW, HAND = Vector((.193, -.021, 1.408)), Vector((.384, -.02, 1.19)), Vector((.52, -.213, 1.06))


def along_arm(p):
    """(metry od barku wzdłuż ręki, odległość od osi ręki, kierunek od osi)."""
    q = Vector((abs(p.x), p.y, p.z))
    best = None
    for a, b, start in ((SHOULDER, ELBOW, 0), (ELBOW, HAND, .29)):
        way = b - a
        k = max(0 if start else -.3, min(1.2 if start else 1, (q - a).dot(way) / way.length_squared))
        out = q - (a + way * k)
        if best is None or out.length < best[1]:
            best = (start + k * way.length, out.length, out)
    return best


def is_sleeve(p, seam=.02):
    s, _, _ = along_arm(p)
    return abs(p.x) > .17 and s > seam


def material(thing, names, choose=None):
    """names: materiały części, choose(środek, ściana) → numer."""
    thing.data.materials.clear()
    for name in names:
        thing.data.materials.append(bpy.data.materials.get(name) or bpy.data.materials.new(name))
    for f in thing.data.polygons:
        f.material_index = choose(f.center, f) if choose else 0
    return thing


def pattern_uv(thing, legs=False):
    """Drugi układ UV do wzorów: u dookoła (0 plecy, 0.5 przód), v od dołu do góry, w tej samej skali na tułowiu, rękawach i nogawkach."""
    mesh = thing.data
    layer = mesh.uv_layers.get('pattern') or mesh.uv_layers.new(name='pattern')

    def spot(p, sleeve):
        if legs:
            side = 1 if p.x > 0 else -1
            x, y = p.x - side * (.11 + .087 * ramp(p.z, .95, .1)), p.y + .012
            return (math.atan2(x * side, y) / math.tau) % 1, .42, (p.z - .06) / .9
        if sleeve:
            s, _, out = along_arm(p)
            return (math.atan2(out.y, out.z) / math.tau) % 1, .42, 1 - s / .62
        return (math.atan2(p.x, p.y) / math.tau) % 1, 1, (p.z - .86) / .66

    for f in mesh.polygons:
        sleeve = not legs and is_sleeve(f.center)
        first = None
        for l in f.loop_indices:
            u, wide, v = spot(mesh.vertices[mesh.loops[l].vertex_index].co, sleeve)
            first = u if first is None else first
            u += round(first - u)  # ściana na szwie nie rozciąga wzoru dookoła
            layer.data[l].uv = (u * wide, v)
    return thing


def slice_at(thing, *planes):
    """Równe krawędzie kolorów: przecina siatkę płaszczyznami (punkt, normalna)."""
    bm = bmesh.new()
    bm.from_mesh(thing.data)
    for point, normal in planes:
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=point, plane_no=normal, dist=.0008)
    bm.to_mesh(thing.data)
    bm.free()
    return thing


def level(z):
    return (0, 0, z), (0, 0, 1)


def both(x, z=0, tilt=0):
    """Para płaszczyzn po lewej i prawej stronie ciała."""
    return [((side * x, 0, z), (1, 0, side * tilt)) for side in (-1, 1)]


def refine(thing, keep=None):
    """Zagęszcza siatkę (ściany, dla których keep(środek))."""
    bm = bmesh.new()
    bm.from_mesh(thing.data)
    edges = {e for f in bm.faces if keep is None or keep(f.calc_center_median()) for e in f.edges}
    bmesh.ops.subdivide_edges(bm, edges=list(edges), cuts=1, use_grid_fill=True, smooth=.6)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    bm.to_mesh(thing.data)
    bm.free()
    return thing


def merge(name, *things):
    bpy.ops.object.select_all(action='DESELECT')
    for thing in things:
        thing.select_set(True)
    bpy.context.view_layer.objects.active = things[0]
    bpy.ops.object.join()
    things[0].name = things[0].data.name = name
    return things[0]


def grid(name, rows, mat, uv=PLAIN, loop=True, span=.1):
    """Powłoka z rzędów punktów. uv: gdzie na teksturze leży (mały kawałek gładkiego materiału)."""
    bm = bmesh.new()
    layer = bm.loops.layers.uv.new('UVMap')
    lines = [[bm.verts.new(p) for p in row] for row in rows]
    n = len(rows[0])
    for i, (a, b) in enumerate(zip(lines, lines[1:])):
        for j in range(n if loop else n - 1):
            k = (j + 1) % n
            f = bm.faces.new((a[j], a[k], b[k], b[j]))
            for l, (r, c) in zip(f.loops, ((i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j))):
                l[layer].uv = (uv[0] + span * c / n, uv[1] + span * r / len(rows))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    thing = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(thing)
    return material(thing, [mat])


def patch(source, keep, lift, name, mat, edge=.4):
    """Naszyta kieszeń albo pas: kopia ścian ubrania podniesiona nad nie, z brzegiem schodzącym do materiału."""
    thing = piece(source, keep, name)
    uses = Counter(k for f in thing.data.polygons for k in f.edge_keys)
    border = {v for k, n in uses.items() if n == 1 for v in k}
    normals = [v.normal.copy() for v in thing.data.vertices]
    for v, n in zip(thing.data.vertices, normals):
        v.co += n * lift * (edge if v.index in border else 1)
    return material(thing, [mat])


def planar(thing, box):
    """UV nadruku na prostokąt box = (lewo, prawo, dół, góra); lewo i prawo tak, jak widzi je patrzący."""
    left, right, low, high = box
    layer = thing.data.uv_layers.active
    for l in thing.data.loops:
        p = thing.data.vertices[l.vertex_index].co
        u = (p.x - left) / (right - left)
        layer.data[l.index].uv = (u, (p.z - low) / (high - low))
    return thing


# Zagniecenia: delikatne, nierówne fałdy. Mocniej w talii i na łokciach.
def crumple(p, size=1):
    q = Vector((p.x * 7, p.y * 7, p.z * 15))
    return (noise.noise(q) + .5 * noise.noise(q * 2.1)) * .0055 * size
