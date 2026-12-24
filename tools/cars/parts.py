"""Drobne części auta: klocki, pręty, tablice, lusterka i koła. Każda ściana ma warstwę i kolor."""
import math
import bmesh
import bpy
from mathutils import Matrix, Vector
from shape import CHROME, GLASS, LAMP, PAINT

BLACK, SILVER, RUBBER = 0x14171b, 0xacb5bb, 0x1b1c1e


class Kit:
    """Zbiera trójkąty wszystkich części. smooth = kąt, do którego krawędź jest wygładzana."""

    def __init__(self):
        self.faces = []  # (punkty, normalne albo None, warstwa, kolor)

    def add(self, bm, layer, color, smooth=40, mirror=False):
        bm.normal_update()
        limit = math.cos(math.radians(smooth))
        for f in bm.faces:
            normals = []
            for v in f.verts:
                near = [g.normal * g.calc_area() for g in v.link_faces if g.normal.dot(f.normal) > limit]
                normals.append(sum(near, Vector()).normalized() or f.normal)
            points = [v.co.copy() for v in f.verts]
            self.faces.append((points, normals, layer, color))
            if mirror:
                self.flip(points, normals, layer, color)
        bm.free()

    def flip(self, points, normals, layer, color):
        turn = lambda v: Vector((-v.x, v.y, v.z))
        self.faces.append(([turn(p) for p in points[::-1]], [turn(n) for n in normals[::-1]], layer, color))

    def box(self, at, size, color, layer=0, turn=(0, 0, 0), bevel=0, steps=2, mirror=False):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1)
        bmesh.ops.scale(bm, vec=size, verts=bm.verts)
        if bevel:
            bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=steps, profile=.5, affect='EDGES')
        spin = Matrix.Rotation(turn[2], 4, 'Z') @ Matrix.Rotation(turn[1], 4, 'Y') @ Matrix.Rotation(turn[0], 4, 'X')
        bmesh.ops.transform(bm, matrix=Matrix.Translation(at) @ spin, verts=bm.verts)
        self.add(bm, layer, color, 50, mirror)

    def rod(self, a, b, r, color, layer=0, sides=8, tip=None, mirror=False):
        a, b = Vector(a), Vector(b)
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=sides, radius1=r, radius2=r if tip is None else tip, depth=(b - a).length)
        turn = (b - a).to_track_quat('Z', 'Y').to_matrix().to_4x4()
        bmesh.ops.transform(bm, matrix=Matrix.Translation((a + b) / 2) @ turn, verts=bm.verts)
        self.add(bm, layer, color, 50, mirror)

    def tube(self, path, r, color, layer=0, mirror=False):
        for a, b in zip(path, path[1:]):
            self.rod(a, b, r, color, layer, 6, mirror=mirror)

    def blob(self, at, size, color, layer=0, squash=None, mirror=False):
        """Zaokrąglona bryła (lusterko): sześcian wygładzony do elipsoidy, squash zmienia punkty."""
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1)
        bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=2, use_grid_fill=True)
        for v in bm.verts:
            v.co = v.co.lerp(v.co.normalized() * .56, .62)
            if squash:
                v.co = squash(v.co)
            v.co = Vector(at) + Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
        self.add(bm, layer, color, 60, mirror)

    def text(self, words, at, height, color, turn, layer=0, smooth=1):
        curve = bpy.data.curves.new('napis', 'FONT')
        curve.body, curve.size, curve.resolution_u = words, height, smooth
        curve.align_x, curve.align_y = 'CENTER', 'CENTER'
        thing = bpy.data.objects.new('napis', curve)
        bpy.context.collection.objects.link(thing)
        mesh = bpy.data.meshes.new_from_object(thing.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        bpy.data.objects.remove(thing)
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.transform(bm, matrix=Matrix.Translation(at) @ turn, verts=bm.verts)
        self.add(bm, layer, color)

    def lathe(self, profile, color, layer=0, steps=32, smooth=40):
        """Bryła obrotowa wokół osi X: profil (x, promień)."""
        bm = bmesh.new()
        rings = [[bm.verts.new((x, r * math.cos(i * math.tau / steps), r * math.sin(i * math.tau / steps)))
                  for i in range(steps)] for x, r in profile]
        for a, b in zip(rings, rings[1:]):
            for i in range(steps):
                j = (i + 1) % steps
                bm.faces.new((a[i], a[j], b[j], b[i]))
        self.add(bm, layer, color, smooth)


def plate(kit, at, side, tilt, words):
    """Polska tablica: niebieski pasek, czarne znaki. side: 1 przód, -1 tył."""
    turn = Matrix.Rotation(math.pi if side > 0 else 0, 4, 'Z') @ Matrix.Rotation(math.pi / 2 + tilt, 4, 'X')
    place = lambda x, y, z: Matrix.Translation(at) @ turn @ Vector((x, y, z))
    angles = (math.pi / 2 + tilt, 0, math.pi if side > 0 else 0)
    kit.box(place(0, 0, -.004), (.545, .132, .016), BLACK, turn=angles)
    kit.box(place(0, 0, .004), (.52, .112, .006), 0xe9ece8, turn=angles)
    kit.box(place(-.238, 0, .0055), (.044, .11, .005), 0x184994, turn=angles)
    kit.text(words, place(.022, -.002, .0095), .098, 0x16181a, turn)


def mirrors(kit, at):
    """Lusterko zewnętrzne z ramieniem, czarnym spodem i szkłem od strony kierowcy."""
    x, y, z = at
    slim = lambda p: Vector((p.x, p.y * (1 - .35 * p.x) + .12 * p.x * -1, p.z * (1 - .18 * p.x)))
    kit.blob((x + .085, y, z + .082), (.225, .15, .15), 0xffffff, PAINT, slim, mirror=True)
    kit.blob((x + .07, y - .004, z + .04), (.2, .125, .09), BLACK, 0, slim, mirror=True)
    kit.box((x + .088, y - .073, z + .084), (.16, .012, .1), 0x3d4c5b, GLASS, mirror=True)
    kit.rod((x - .09, y + .02, z - .005), (x + .05, y, z + .045), .036, BLACK, 0, 6, .026, mirror=True)


def handle(kit, spot, normal):
    if spot is None:
        return
    x, y, z = spot
    kit.box((x + .002, y, z), (.012, .165, .045), 0x0d0e10, mirror=True)
    kit.box((x + .022, y, z + .008), (.022, .19, .026), 0xffffff, PAINT, bevel=.007, steps=1, mirror=True)


def tyre(kit, r, width, rim):
    w = width / 2
    kit.lathe([(-w + .012, rim), (-w, rim + .02), (-w - .003, (r + rim) / 2), (-w + .012, r - .022), (-w + .035, r - .004),
               (-.03, r), (-.027, r - .009), (-.017, r - .009), (-.014, r), (.014, r), (.017, r - .009), (.027, r - .009), (.03, r),
               (w - .035, r - .004), (w - .012, r - .022), (w + .003, (r + rim) / 2), (w, rim + .02), (w - .012, rim)], RUBBER, 0, 32, 48)


def bar(kit, points, color, layer):
    """Ramię felgi: przekroje (promień, pół szerokości, x wierzchu, x spodu)."""
    def make(angle, twist=0):
        bm = bmesh.new()
        rings = []
        for r, half, top, low in points:
            ring = []
            for x, s in ((low, -1), (top - .006, -1), (top, -.72), (top, .72), (top - .006, 1), (low, 1)):
                t = angle + twist * r + s * half / r
                ring.append(bm.verts.new((x, r * math.sin(t), r * math.cos(t))))
            rings.append(ring)
        for a, b in zip(rings, rings[1:]):
            for i in range(5):
                bm.faces.new((a[i], b[i], b[i + 1], a[i + 1]))
        kit.add(bm, layer, color, 35)
    return make


def wheel(kind, r, width):
    """Koło stroną zewnętrzną w stronę +X, oś w punkcie 0."""
    kit = Kit()
    w = width / 2
    rim = r - (.085 if kind == 'sport' else .1 if kind != 'cap' else .115)
    tyre(kit, r, width, rim)
    metal = {'twin': 0xc3c8cc, 'sport': 0x5b6066, 'cap': 0xaeb4b8}[kind]
    kit.lathe([(w - .012, rim), (w - .002, rim - .004), (w - .004, rim - .013), (w - .03, rim - .02)], metal, CHROME, 32, 40)
    kit.lathe([(w - .03, rim - .02), (-.03, rim - .032)], 0x55595d, CHROME, 32)
    kit.lathe([(-.028, rim - .034), (-.026, .02)], 0x17191b, 0, 24)
    if kind == 'cap':
        kit.lathe([(w - .018, rim - .012), (w - .003, rim - .03), (w + .006, rim * .72)], metal, CHROME, 32)
        kit.lathe([(w - .02, rim * .74), (w - .02, .05)], 0x1c1e20, 0, 24)
        spoke = bar(kit, [(rim * .75, .034, w + .006, w - .03), (rim * .45, .026, w + .01, w - .03), (.05, .022, w + .008, w - .03)], metal, CHROME)
        for i in range(9):
            spoke(i * math.tau / 9)
    else:
        kit.lathe([(-.006, rim * .7), (.004, rim * .7), (.004, rim * .4)], 0x4d5154, CHROME, 28)  # tarcza hamulca
        shape = [(rim - .018, .017, w - .012, w - .05), (rim * .66, .0135, w - .012, w - .055), (.075, .014, w - .026, w - .07), (.04, .013, w - .03, w - .07)]
        spoke = bar(kit, shape, metal, CHROME)
        pairs, gap = (5, .17) if kind == 'twin' else (7, .11)
        for i in range(pairs):
            spoke(i * math.tau / pairs - gap)
            spoke(i * math.tau / pairs + gap)
    kit.lathe([(w - .03, .074), (w - .02, .066), (w - .018, .034), (w - .012, .03), (w - .011, .001)], metal, CHROME, 20)
    for i in range(5):
        t = i * math.tau / 5
        kit.rod((w - .024, .05 * math.sin(t), .05 * math.cos(t)), (w - .014, .05 * math.sin(t), .05 * math.cos(t)), .008, 0x35383b, 0, 6)
    return kit
