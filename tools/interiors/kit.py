"""Klocki do wnętrz: ściany z otworami, pudełka, rury i lampy. x w prawo, y w głąb budynku, z w górę, w metrach.
Moduł zbiera wielokąty (materiał, kolor, punkty), światła do wypalenia i bryły, przez które gracz nie przejdzie."""
import math
import bmesh
from mathutils import Matrix, Vector

WHITE = 0xffffff


class Module:
    def __init__(self, name):
        self.name, self.faces, self.solids, self.lights = name, [], [], []

    def face(self, mat, color, points):
        self.faces.append((mat, color, [Vector(p) for p in points]))

    def solid(self, x0, x1, y0, y1, z0, z1):
        self.solids.append([round(v, 3) for v in (x0, x1, y0, y1, z0, z1)])

    def box(self, mat, color, x, y, z, solid=False, bevel=0, turn=0):
        """x, y, z = pary od-do. bevel = zaokrąglone brzegi, turn = obrót w stopniach wokół środka."""
        center = Vector((sum(x) / 2, sum(y) / 2, sum(z) / 2))
        size = Vector((x[1] - x[0], y[1] - y[0], z[1] - z[0]))
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1)
        bmesh.ops.scale(bm, vec=size, verts=bm.verts)
        if bevel:
            bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bevel, min(size) * .45), segments=2, affect='EDGES', profile=.6)
        self.take(bm, mat, color, Matrix.Translation(center) @ Matrix.Rotation(math.radians(turn), 4, 'Z'))
        if solid:
            half = size / 2
            if turn:
                c, s = abs(math.cos(math.radians(turn))), abs(math.sin(math.radians(turn)))
                half = Vector((half.x * c + half.y * s, half.x * s + half.y * c, half.z))
            self.solid(center.x - half.x, center.x + half.x, center.y - half.y, center.y + half.y, *z)

    def tube(self, mat, color, a, b, r, sides=8, r2=None):
        a, b = Vector(a), Vector(b)
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=sides, radius1=r, radius2=r if r2 is None else r2, depth=(b - a).length)
        turn = (b - a).to_track_quat('Z', 'Y').to_matrix().to_4x4()
        self.take(bm, mat, color, Matrix.Translation((a + b) / 2) @ turn)

    def ball(self, mat, color, center, r, squash=1, detail=2):
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=detail, radius=r)
        self.take(bm, mat, color, Matrix.Translation(center) @ Matrix.Diagonal((1, 1, squash, 1)))

    def take(self, bm, mat, color, matrix):
        for f in bm.faces:
            self.face(mat, color, [matrix @ v.co for v in f.verts])
        bm.free()

    def wall(self, axis, at, along, z, holes=(), low=('paint', WHITE), high=('plaster', WHITE), split=1.4, sides='both', solid=True):
        """Ściana: axis = 'x' (stoi wzdłuż osi x) albo 'y'. at = grubość od-do, along = długość od-do,
        holes = [(od, do, dół, góra)], split = do tej wysokości farba olejna. sides: both, lo, hi (która strona jest widoczna)."""
        cuts = sorted({*along, *(h[i] for h in holes for i in (0, 1))})
        levels = sorted({z[0], z[1], *([split] if z[0] < split < z[1] else []), *(h[i] for h in holes for i in (2, 3))})
        point = (lambda s, t, h: (s, t, h)) if axis == 'x' else (lambda s, t, h: (t, s, h))
        flip = axis == 'y'
        free = lambda s, h: any(a < s < b and c < h < d for a, b, c, d in holes)
        for a, b in zip(cuts, cuts[1:]):
            for c, d in zip(levels, levels[1:]):
                if free((a + b) / 2, (c + d) / 2):
                    continue
                mat, color = low if (c + d) / 2 < split else high
                for side, t in (('lo', at[0]), ('hi', at[1])):
                    if sides not in ('both', side):
                        continue
                    quad = [point(a, t, c), point(b, t, c), point(b, t, d), point(a, t, d)]
                    self.face(mat, color, quad if (side == 'lo') != flip else quad[::-1])
                if solid:
                    x, y = ((a, b), at) if axis == 'x' else (at, (a, b))
                    self.solid(*x, *y, c, d)
        for a, b, c, d in holes:  # grubość muru dookoła okien i drzwi
            for ring in (((a, c), (a, d)), ((b, d), (b, c)), ((a, d), (b, d)), ((b, c), (a, c))):
                (s0, h0), (s1, h1) = ring
                quad = [point(s0, at[0], h0), point(s0, at[1], h0), point(s1, at[1], h1), point(s1, at[0], h1)]
                self.face(*high, quad[::-1] if flip else quad)

    def lamp(self, x, y, z, power=80, color=(1, .87, .68), r=.17):
        """Okrągła lampa pod sufitem i jej światło."""
        self.tube('plain', 0xb9bcbf, (x, y, z), (x, y, z - .03), r + .015, 20)
        self.tube('lamp', 0xfff0d2, (x, y, z - .03), (x, y, z - .1), r, 20, r * .78)
        self.lights.append(('POINT', (x, y, z - .26), power, color, .12))

    def panel(self, x, y, z, w=1.2, d=.3, power=70):
        """Prostokątna lampa LED."""
        self.box('plain', 0xe4e6e8, (x - w / 2 - .02, x + w / 2 + .02), (y - d / 2 - .02, y + d / 2 + .02), (z - .05, z))
        self.box('lamp', 0xf4f8ff, (x - w / 2, x + w / 2), (y - d / 2, y + d / 2), (z - .06, z - .02))
        self.lights.append(('AREA', (x, y, z - .08), power, (.95, .98, 1), (w, d)))

    def window(self, x, w, z0, z1, y=.12, curtains=None, sill=True):
        """Okno w ścianie frontowej (y = 0,02-0,25): rama, szyba, parapet i zasłony."""
        a, b = x - w / 2, x + w / 2
        for bar in ((a, a + .06), (b - .06, b), (x - .035, x + .035)):
            self.box('plain', 0xf2f2ef, bar, (y - .035, y + .035), (z0, z1))
        for bar in ((z0, z0 + .07), (z1 - .07, z1)):
            self.box('plain', 0xf2f2ef, (a, b), (y - .034, y + .034), bar)
        self.face('glass', 0xdcefff, [(a, y, z0), (a, y, z1), (b, y, z1), (b, y, z0)])
        self.solid(a, b, .02, .25, z0, z1)
        if sill:
            self.box('plain', 0xe9e4da, (a - .06, b + .06), (.2, .43), (z0 - .035, z0 + .005))
        if curtains:
            for side, edge in ((-1, a), (1, b)):
                for i in range(9):  # fałdy zasłony
                    s = edge + side * (.2 - i * .046)
                    self.tube('plain', curtains, (s, .34 + .014 * (i % 2), .08), (s, .34 + .014 * (i % 2), z1 + .16), .033, 8)
            self.tube('plain', 0x6d5741, (a - .32, .34, z1 + .18), (b + .32, .34, z1 + .18), .014)
        self.lights.append(('WINDOW', (x, y + .14, (z0 + z1) / 2), 15 * w * (z1 - z0), (.74, .87, 1), (w, z1 - z0)))

    def door(self, y, x, color=0x7a5230, wide=.95, high=2.06, frame=0x5c3c24, side=-1):
        """Zamknięte drzwi w ścianie bocznej x. side = w którą stronę patrzą."""
        o = side * .02
        lo, hi = sorted((x, x + o * 2))
        self.box('plain', color, (lo, hi), (y - wide / 2, y + wide / 2), (0, high))
        for a, b in ((y - wide / 2 - .07, y - wide / 2), (y + wide / 2, y + wide / 2 + .07)):
            self.box('plain', frame, sorted((x, x + side * .06)), (a, b), (0, high + .07))
        self.box('plain', frame, sorted((x, x + side * .06)), (y - wide / 2, y + wide / 2), (high, high + .07))
        for z in ((.25, .85), (1.05, 1.85)):  # wytłoczone pola
            self.box('plain', color, sorted((x + o * 2, x + side * .05)), (y - wide * .33, y + wide * .33), z, bevel=.01)
        self.tube('plain', 0xc9b27a, (x + side * .05, y - wide * .4, 1.02), (x + side * .11, y - wide * .4, 1.02), .016)
        self.box('plain', 0xc9b27a, sorted((x + side * .095, x + side * .115)), (y - wide * .42, y - wide * .3), (1.005, 1.035))
        self.ball('plain', 0x20242a, (x + side * .045, y, 1.52), .018, 1, 1)  # judasz

    def radiator(self, x, w=1, y=.3):
        for i in range(int(w / .08)):
            s = x - w / 2 + i * .08
            self.box('plain', 0xeeece5, (s, s + .062), (y, y + .09), (.16, .74), bevel=.012)
        self.box('plain', 0xeeece5, (x - w / 2, x + w / 2), (y + .03, y + .06), (.2, .7))
        self.solid(x - w / 2, x + w / 2, .2, y + .1, .1, .74)
