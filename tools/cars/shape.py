"""Gładkie nadwozie z siatki sterującej i wycinanie w nim szyb, lamp i szczelin.
Połowa auta (x >= 0), przód w stronę +Y, góra +Z, w metrach. Drugą połowę dokłada mirror()."""
import math
import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import barycentric_transform

PAINT, GLASS, CHROME, LAMP = 1, 2, 3, 4  # te same warstwy co w src/streetCars.js, 0 = plastik i guma


def grid(design):
    """Punkty siatki: stacje od przodu do tyłu, w każdej 8 punktów od środka dachu do progu."""
    lows = design['lows']
    stations = []
    for i, (y0, z0, x2, y2, z2, x3, y3, z3, ys) in enumerate(design['stations']):
        wide = design['width'] * design['plan'][i]
        rows = [(0, y0, z0), (x2 * .55, y0 + (y2 - y0) * .3, z0 + (z2 - z0) * .3), (x2, y2, z2), (x3, y3, z3)]
        for (share, z), drop in zip(lows, design['drops'][i]):
            rows.append((wide * share, ys, z + drop))
        stations.append(rows)
    return stations


def cage(design):
    bm = bmesh.new()
    stations = [[bm.verts.new(p) for p in rows] for rows in grid(design)]
    crease = bm.edges.layers.float.new('crease_edge')
    sharp = {}
    for a, b in zip(stations, stations[1:]):
        for r in range(7):
            bm.faces.new((a[r], a[r + 1], b[r + 1], b[r]))
    # Przód i tył: ta sama siatka 4 x 5, rogi w punkcie 3 pierwszej i ostatniej stacji.
    for rows, face, flip in ((stations[0], design['front'], False), (stations[-1], design['rear'], True)):
        net = [rows[:4]]
        for b, (y, z) in enumerate(face):
            line = [bm.verts.new((rows[a].co.x * design['nose'][a], y + shift * (1 if flip else -1), z))
                    for a, shift in enumerate(design['curve'])]
            net.append(line + [rows[4 + b]])
        for up, low in zip(net, net[1:]):
            for a in range(3):
                quad = (up[a], low[a], low[a + 1], up[a + 1])
                bm.faces.new(quad[::-1] if flip else quad)
        for b in range(1, 4):
            sharp[net[b + 1][0], net[b + 1][1]] = 0
    for i, row in enumerate(stations):
        for r in range(3):
            sharp[row[r], row[r + 1]] = design['across'].get(i, 0)
    for r, value in design['along'].items():
        for i, (a, b) in enumerate(zip(stations, stations[1:])):
            sharp[a[r], b[r]] = value[i] if isinstance(value, (list, tuple)) else value
    for (a, b), value in sharp.items():
        edge = bm.edges.get((a, b))
        if edge and value:
            edge[crease] = value
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if sum(f.normal.x * f.calc_area() for f in bm.faces) < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    return bm


def subdivided(bm, levels):
    mesh = bpy.data.meshes.new('siatka')
    bm.to_mesh(mesh)
    thing = bpy.data.objects.new('siatka', mesh)
    bpy.context.collection.objects.link(thing)
    mirror = thing.modifiers.new('lustro', 'MIRROR')
    mirror.use_clip = True
    smooth = thing.modifiers.new('gładko', 'SUBSURF')
    smooth.levels = smooth.render_levels = levels
    done = bpy.data.meshes.new_from_object(thing.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(thing)
    return done


class Body:
    """Blacha z zapamiętaną gładką powierzchnią, z której bierzemy normalne po wycinaniu."""

    def __init__(self, design, levels):
        source = cage(design)
        mesh, ideal = subdivided(source, levels), subdivided(source, 3)
        low, high = [[f(v.co[i] for v in ideal.vertices) for i in range(3)] for f in (min, max)]
        ratio = Vector((design['width'] / high[0], design['length'] / (high[1] - low[1]), 1))
        middle = (high[1] + low[1]) / 2
        base, top = design['ground'], design['height']

        def fit(co):
            z = base + (co.z - low[2]) * (top - base) / (high[2] - low[2])
            p = Vector((co.x * ratio.x, (co.y - middle) * ratio.y, z))
            for axle in design['axles']:  # blacha lekko wychodzi nad koła
                gap = math.hypot(p.y - axle, p.z - design['radius']) - design['arch']
                if p.x > design['width'] * .7 and gap > -.1:
                    p.x += design['flare'] * math.exp(-(max(gap, 0) / .075) ** 2)
            return p

        for data in (mesh, ideal):
            for v in data.vertices:
                sign = -1 if v.co.x < 0 else 1
                v.co.x *= sign
                v.co = fit(v.co)
                v.co.x *= sign
            data.update()
        ideal.shade_smooth()
        ideal.set_sharp_from_angle(angle=math.radians(33))
        ideal.calc_loop_triangles()
        self.points = [v.co.copy() for v in ideal.vertices]
        normals = [n.vector.copy() for n in ideal.corner_normals]
        self.tris = [tuple(t.vertices) for t in ideal.loop_triangles]
        self.bend = [[normals[k] for k in t.loops] for t in ideal.loop_triangles]
        self.tree = BVHTree.FromPolygons(self.points, self.tris)
        self.bm = bmesh.new()
        self.bm.from_mesh(mesh)
        bmesh.ops.delete(self.bm, geom=[f for f in self.bm.faces if f.calc_center_median().x < 0], context='FACES')
        self.skin = self.bm.faces.layers.int.new('blacha')
        self.tone = self.bm.faces.layers.int.new('kolor')
        self.layer = self.bm.faces.layers.int.new('warstwa')
        for f in self.bm.faces:
            f[self.skin], f[self.tone], f[self.layer] = 1, 0xffffff, PAINT

    def paint(self, faces, layer, color):
        for f in faces:
            f[self.layer], f[self.tone] = layer, color

    def normal(self, co, middle):
        spot, _, i, _ = self.tree.find_nearest(co.lerp(middle, .03))
        a, b, c = (self.points[k] for k in self.tris[i])
        return barycentric_transform(spot, a, b, c, *self.bend[i]).normalized()

    def cast(self, origin, direction):
        """Punkt i normalna blachy na drodze promienia (do doklejania klamek, lusterek, listew)."""
        spot, normal, _, _ = self.tree.ray_cast(Vector(origin), Vector(direction))
        return spot, normal

    def cut(self, poly, view, only=(PAINT,), facing=.03):
        """Wycina wypukły wielokąt widziany z kierunku view. Zwraca ściany w środku."""
        u, w, side = VIEWS[view] if isinstance(view, str) else view
        pts = [Vector(p) for p in poly]
        if sum(a.x * b.y - b.x * a.y for a, b in zip(pts, pts[1:] + pts[:1])) < 0:
            pts.reverse()
        low, high = [Vector((pick(p.x for p in pts), pick(p.y for p in pts))) for pick in (min, max)]

        def touches(f):  # tylko ściany z okolicy, żeby nie ciąć całego boku auta
            us, ws = [v.co.dot(u) for v in f.verts], [v.co.dot(w) for v in f.verts]
            return min(us) < high.x and max(us) > low.x and min(ws) < high.y and max(ws) > low.y

        region = {f for f in self.bm.faces if f[self.layer] in only and f.normal.dot(side) > facing and touches(f)}
        for a, b in zip(pts, pts[1:] + pts[:1]):
            out = Vector((b.y - a.y, a.x - b.x))
            if out.length < 1e-6:
                continue
            region = self.split(region, u, w, a, out.normalized())
        return region

    def split(self, region, u, w, start, out):
        far = {}

        def value(v):
            d = (v.co.dot(u) - start.x) * out.x + (v.co.dot(w) - start.y) * out.y
            return 0 if abs(d) < 2e-4 else d

        for f in region:
            for v in f.verts:
                if v not in far:
                    far[v] = value(v)
        for e in {e for f in region for e in f.edges}:
            a, b = e.verts
            if far[a] * far[b] < 0:
                _, v = bmesh.utils.edge_split(e, a, far[a] / (far[a] - far[b]))
                far[v] = 0
        inside = set()
        for f in region:
            values = [far[v] for v in f.verts]
            if max(values) <= 0:
                inside.add(f)
            elif min(values) < 0:
                ends = [v for v in f.verts if far[v] == 0]
                if len(ends) < 2:
                    continue
                other, _ = bmesh.utils.face_split(f, ends[0], ends[-1])
                inside.update(part for part in (f, other) if max(far[v] for v in part.verts) <= 0)
        return inside

    def recess(self, faces, rim, depth, layer=0, color=0x0b0c0e):
        """Wpuszcza pole w blachę i zostawia dookoła ciemną uszczelkę szerokości rim."""
        faces = [f for f in faces if f.is_valid]
        ring = bmesh.ops.inset_region(self.bm, faces=faces, thickness=rim, depth=-depth,
                                      use_even_offset=False, use_boundary=False)['faces']
        self.paint(ring, layer, color)
        return faces

    def seam(self, path, view, width=.009, only=(PAINT,), color=0x111214, layer=0, closed=False):
        """Szczelina między blachami: łamana o stałej szerokości."""
        pts = [Vector(p) for p in path]
        n = len(pts)
        sides = []
        for i, p in enumerate(pts):
            before = pts[i - 1] if i or closed else None
            after = pts[(i + 1) % n] if i < n - 1 or closed else None
            dirs = [d.normalized() for d in ((p - before) if before else None, (after - p) if after else None) if d]
            along = sum(dirs, Vector((0, 0))).normalized()
            across = Vector((-along.y, along.x))
            half = width / 2 / max(.5, across.dot(Vector((-dirs[0].y, dirs[0].x))))
            sides.append((p + across * half, p - across * half))
        for i in range(n if closed else n - 1):
            a, b = sides[i], sides[(i + 1) % n]
            self.paint(self.cut([a[0], b[0], b[1], a[1]], view, only), layer, color)


X, Y, Z = Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))
# Widok: oś pozioma, oś pionowa i strona, z której patrzymy.
VIEWS = {
    'side': (Y, Z, X), 'front': (X, Z, Y), 'rear': (X, Z, -Y), 'top': (X, Y, Z),
    # Narożniki lamp: x + odległość od czoła, dzięki temu klosz zawija się na bok auta.
    'frontCorner': (X - Y, Z, (X + Y).normalized()), 'rearCorner': (X + Y, Z, (X - Y).normalized()),
}


def rounded(points, radius, steps=4):
    """Wielokąt z zaokrąglonymi rogami. radius: jedna liczba albo lista na każdy róg."""
    pts = [Vector(p) for p in points]
    result = []
    for i, p in enumerate(pts):
        r = radius[i] if isinstance(radius, (list, tuple)) else radius
        a, b = pts[i - 1] - p, pts[(i + 1) % len(pts)] - p
        if r <= 0:
            result.append(p)
            continue
        reach = min(r, a.length * .48, b.length * .48)
        start, end = p + a.normalized() * reach, p + b.normalized() * reach
        for k in range(steps + 1):
            t = k / steps
            result.append(start * (1 - t) ** 2 + p * 2 * t * (1 - t) + end * t ** 2)
    return result


def circle(y, z, r, steps=28, turn=0):
    return [(y + r * math.cos(turn + i * math.tau / steps), z + r * math.sin(turn + i * math.tau / steps)) for i in range(steps)]
