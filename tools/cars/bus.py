"""Niskopodłogowy autobus miejski, 12 m. Nadwozie to zaokrąglone obrysy ułożone jeden nad drugim, szyby i pasy leżą na nim jak folia.
Przód w stronę +Y, drzwi po prawej (+X). Warstwa LIT to okna, za którymi w nocy pali się światło."""
import math
import bmesh
from mathutils import Vector
from shape import CHROME, GLASS, LAMP, PAINT
from parts import BLACK, RUBBER, SILVER, Kit, plate, tyre

LIT = 5
HALF, LENGTH = 1.275, 12.0
AXLES, RADIUS, TYRE = (3.25, -2.65), .485, .30
DOORS = ((4.02, 5.28), (-.02, 1.34), (-4.92, -3.62))  # od, do wzdłuż autobusu
SILL, LINTEL = .36, 2.40
ARCH, ARCH_TOP = .60, 1.12
WHITE, NAVY, DARK, PANE = 0xffffff, 0x17457f, 0x15181b, 0x11171d
# wysokość, wcięcie boku, przodu, tyłu, promień narożnika
LEVELS = [(.30, .035, .08, .05, .30), (.40, .010, .02, .01, .34), (.62, .002, 0, 0, .36), (.95, 0, 0, 0, .36), (1.12, .002, .012, .004, .36),
          (1.8, .0235, .085, .024, .35), (LINTEL, .042, .155, .045, .34), (2.50, .048, .165, .05, .33), (2.86, .085, .175, .07, .32), (2.95, .15, .27, .13, .31),
          (3.0, .30, .48, .30, .30), (3.03, .62, .9, .7, .28)]


def level(z):
    """Wcięcia i promień na dowolnej wysokości."""
    for a, b in zip(LEVELS, LEVELS[1:]):
        if z <= b[0]:
            t = max(0, (z - a[0]) / (b[0] - a[0]))
            return [p + (q - p) * t for p, q in zip(a[1:], b[1:])]
    return LEVELS[-1][1:]


def spot(t, z, out=0):
    """Punkt prawej połowy obrysu: t = metry od środka przodu (na wysokości okien), out = ile nad blachą."""
    side, front, rear, r = level(z)
    x, nose, tail = HALF - side, LENGTH / 2 - front, -LENGTH / 2 + rear
    flat, turn = HALF - .36, .36 * math.pi / 2  # stały podział obrysu, żeby okna były pionowe
    along = LENGTH - .72
    bow = lambda k: .10 * (1 - k * k)  # przód jest lekko wypukły
    if t <= flat:
        p, n = Vector((t / flat * (x - r), nose - .10 + bow(t / flat), z)), Vector((.12 * t / flat, 1, 0))
    elif t <= flat + turn:
        a = (t - flat) / turn * math.pi / 2
        p, n = Vector((x - r + r * math.sin(a), nose - .10 - r + r * math.cos(a), z)), Vector((math.sin(a), math.cos(a), 0))
    elif t <= flat + turn + along:
        y = LENGTH / 2 - .36 - (t - flat - turn)
        p, n = Vector((x, max(min(y, nose - .10 - r), tail + r), z)), Vector((1, 0, 0))
    elif t <= flat + 2 * turn + along:
        a = (t - flat - turn - along) / turn * math.pi / 2
        p, n = Vector((x - r + r * math.cos(a), tail + r - r * math.sin(a), z)), Vector((math.cos(a), -math.sin(a), 0))
    else:
        k = 1 - (t - flat - 2 * turn - along) / flat
        p, n = Vector((k * (x - r), tail, z)), Vector((0, -1, 0))
    return p + n.normalized() * out


FLAT, TURN = HALF - .36, .36 * math.pi / 2
ALONG = LENGTH - .72
END = 2 * FLAT + 2 * TURN + ALONG
at = lambda y: FLAT + TURN + LENGTH / 2 - .36 - y  # miejsce na boku → t


def steps(a, b, far):
    """Podział odcinka obrysu: gęsto na narożnikach, rzadko na prostych."""
    marks = {a, b}
    for start, stop, n in ((0, FLAT, 2 if far else 5), (FLAT, FLAT + TURN, 2 if far else 7), (FLAT + TURN + ALONG, END - FLAT, 2 if far else 6), (END - FLAT, END, 1)):
        marks |= {start + (stop - start) * i / n for i in range(n + 1)}
    return sorted(m for m in marks if a <= m <= b)


def sheet(kit, ts, zs, layer, color, out=0, sides=(1, -1), skip=None, smooth=50):
    """Płat blachy albo szyby między podanymi t i wysokościami. skip(t, z) = tu jest dziura."""
    for side in sides:
        bm = bmesh.new()
        grid = [[bm.verts.new(Vector((p.x * side, p.y, p.z))) for p in (spot(t, z, out) for t in ts)] for z in zs]
        for i in range(len(zs) - 1):
            for j in range(len(ts) - 1):
                if skip and skip((ts[j] + ts[j + 1]) / 2, (zs[i] + zs[i + 1]) / 2, side):
                    continue
                quad = (grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1])
                bm.faces.new(quad if side > 0 else quad[::-1])
        kit.add(bm, layer, color, smooth)


def patch(kit, outline, layer, color, out, sides=(1, -1)):
    """Płaska naklejka na boku: outline = [(y, z)]."""
    for side in sides:
        bm = bmesh.new()
        verts = [bm.verts.new(Vector((p.x * side, p.y, p.z))) for p in (spot(at(y), z, out) for y, z in outline)]
        area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(outline, outline[1:] + outline[:1]))
        bm.faces.new(verts if (area > 0) == (side > 0) else verts[::-1])
        kit.add(bm, layer, color)


def ring(y, z, r, n=14):
    return [(y + r * math.cos(i * math.tau / n), z + r * math.sin(i * math.tau / n)) for i in range(n)]


def shell(kit, far):
    zs = [l[0] for l in LEVELS]
    zs = sorted(set(zs + [SILL, ARCH_TOP]))
    marks = {at(y) for pair in DOORS for y in pair} | {at(y + s * ARCH) for y in AXLES for s in (-1, 1)}
    ts = sorted(set(steps(0, END, far)) | marks)

    def hole(t, z, side):
        y = LENGTH / 2 - .36 - (t - FLAT - TURN)
        if z < ARCH_TOP and any(abs(y - a) < ARCH for a in AXLES):
            return True
        return side > 0 and SILL < z < LINTEL and any(a < y < b for a, b in DOORS)

    sheet(kit, ts, zs, PAINT, WHITE, skip=hole)
    bm = bmesh.new()  # środek dachu
    top = [spot(t, LEVELS[-1][0]) for t in ts]
    bm.faces.new([bm.verts.new(p) for p in top[1:-1]][::-1] + [bm.verts.new((-p.x, p.y, p.z)) for p in top[1:-1]])
    kit.add(bm, PAINT, WHITE)
    for y in AXLES:  # łuk nad kołem i ciemna wnęka
        n = 6 if far else 14
        for side in (1, -1):
            bm = bmesh.new()
            put = lambda py, pz, x=0: bm.verts.new(Vector(((spot(at(py), max(.3, pz)).x - x) * side, py, pz)))
            arc = [(y + (ARCH - .03) * math.cos(a), RADIUS + (ARCH - .03) * math.sin(a)) for a in [math.pi * i / n for i in range(n + 1)]]
            arc = [(y + ARCH - .03, .3)] + arc + [(y - ARCH + .03, .3)]
            edge = [(y + ARCH, .3)] + [(max(y - ARCH, min(y + ARCH, y + (py - y) * 1.6)), min(ARCH_TOP, RADIUS + (pz - RADIUS) * 1.6)) for py, pz in arc[1:-1]] + [(y - ARCH, .3)]
            inner, outer, deep = [[put(*p, x) for p in line] for line, x in ((arc, 0), (edge, 0), (arc, .42))]
            for i in range(len(arc) - 1):
                a, b = (outer[i], outer[i + 1], inner[i + 1], inner[i]), (inner[i], inner[i + 1], deep[i + 1], deep[i])
                bm.faces.new(a if side > 0 else a[::-1])
                bm.faces.new(b if side > 0 else b[::-1])
            bm.faces.new(deep if side > 0 else deep[::-1])
            for f in bm.faces:
                f.material_index = 0
            outside = [f for f in bm.faces if all(v in outer + inner for v in f.verts)]
            other = bmesh.new()
            for f in outside:
                other.faces.new([other.verts.new(v.co) for v in f.verts])
            bmesh.ops.remove_doubles(other, verts=other.verts, dist=.0001)
            bmesh.ops.delete(bm, geom=outside, context='FACES')
            kit.add(other, PAINT, WHITE)
            kit.add(bm, 0, 0x0b0c0d, 60)


def glazing(kit, far):
    low, high = 1.10, 2.47
    zs = [low, 1.45, 1.8, 2.15, LINTEL, high] if not far else [low, 1.8, high]
    tail = at(-LENGTH / 2 + .42)
    nothing = lambda t, z, side: side > 0 and any(at(b) - .001 < t < at(a) + .001 for a, b in DOORS) and z < LINTEL + .001
    marks = {at(y) for pair in DOORS for y in pair}
    ts = sorted(set(steps(at(LENGTH / 2 - .5), tail, far)) | marks)
    sheet(kit, ts, sorted(set(zs + [LINTEL])), GLASS, 0x0b0d10, .005, skip=nothing)  # czarny pas przez cały bok
    # Szyba przednia zachodzi na narożniki, nad nią czarne pole tablicy.
    sheet(kit, [t for t in steps(0, FLAT + TURN * .9, far)], [.98, 1.3, 1.8, 2.2, 2.46] if not far else [.98, 1.8, 2.46], GLASS, PANE, .007)
    sheet(kit, [t for t in steps(0, FLAT + TURN * .9, far)], [2.46, 2.50, 2.86], GLASS, 0x08090b, .0085)
    back = steps(END - FLAT - TURN * .35, END, far)
    sheet(kit, back, [1.55, 2.0, 2.42], GLASS, PANE, .006)
    sheet(kit, back, [2.45, 2.62, 2.80], GLASS, 0x08090b, .006)
    # Osobne szyby. Za nimi siedzenia i pasażerowie: w nocy świeci tło, a oni zostają ciemni.
    rows = [(3.96, 2.72), (2.68, 1.40), (-.08, -1.30), (-1.34, -2.44), (-2.48, -3.56)], [(5.34, 4.2), (4.16, 2.9), (2.86, 1.6), (1.56, .3), (.26, -1.0), (-1.04, -2.3), (-2.34, -3.6), (-3.64, -4.9)]
    for side, panes in zip((1, -1), rows):
        for k, (b, a) in enumerate(panes):
            box = [(a, 1.17), (b, 1.17), (b, 2.40), (a, 2.40)]
            patch(kit, box, LIT, 0x18212a, .008, (side,))
            if far:
                continue
            patch(kit, [(a, 2.055), (b, 2.055), (b, 2.075), (a, 2.075)], 0, 0x050607, .012, (side,))  # uchylane okienko
            for j in range(2):  # oparcia i pasażerowie
                y = a + (b - a) * (.27 + .46 * j)
                patch(kit, [(y - .21, 1.175), (y + .19, 1.175), (y + .17, 1.52), (y - .16, 1.52)], GLASS, 0x1b3d63, .0095, (side,))
                if (k * 7 + j * 3 + (side > 0)) % 5 < 3:
                    lift = .05 * ((k + j) % 2)
                    dress = (0x23272d, 0x4a2a2c, 0x2b3a30, 0x3c3a46)[(k * 2 + j) % 4]
                    patch(kit, [(y - .19, 1.18), (y + .21, 1.18), (y + .20, 1.44 + lift), (y + .09, 1.55 + lift), (y - .07, 1.55 + lift), (y - .18, 1.44 + lift)], GLASS, dress, .0105, (side,))
                    patch(kit, ring(y + .015, 1.665 + lift, .105), GLASS, (0x7a5b48, 0x33261d)[j], .0115, (side,))
    for y in (3.98, 2.70, 1.38, -1.32, -2.46, -3.58):
        patch(kit, [(y - .012, low), (y + .012, low), (y + .012, high), (y - .012, high)], 0, 0x030304, .0125, (1,))


def trim(kit, far):
    """Granatowy pas, zderzaki, światła, lusterka, urządzenia na dachu, tablice."""
    band = lambda z0, z1, color, layer=CHROME, out=.004: sheet(
        kit, sorted(set(steps(0, END, far)) | {at(y) for pair in DOORS for y in pair} | {at(y + s * ARCH) for y in AXLES for s in (-1, 1)}), [z0, z1], layer, color, out,
        skip=lambda t, z, side: (side > 0 and z > SILL and any(at(b) < t < at(a) for a, b in DOORS)) or (z < ARCH_TOP and any(at(y + ARCH) < t < at(y - ARCH) for y in AXLES)))
    band(.301, .352, DARK, 0, .006)
    band(.66, .90, NAVY)
    band(.93, .955, 0xe3a51d)
    nose, tail = LENGTH / 2, -LENGTH / 2
    sheet(kit, steps(0, FLAT + TURN * .55, far), [.36, .46, .56], 0, DARK, .012)
    for side in (1, -1):
        # Reflektory: ciemny klosz, dwie soczewki, kreska światła dziennego.
        t0, t1 = FLAT - .28, FLAT + TURN * .62
        sheet(kit, [t for t in steps(t0, t1, far)], [.68, .78, .90], GLASS, 0x2a323b, .016, (side,))
        sheet(kit, [t for t in steps(t0 + .03, t1 - .03, far)], [.875, .893], LAMP, 0xeef6ff, .02, (side,))
        for t in (FLAT - .17, FLAT + .06):
            p, q = spot(t, .775, .005), spot(t, .775, .03)
            kit.rod((p.x * side, p.y, p.z), (q.x * side, q.y, q.z), .058, 0x8d979e, CHROME, 8 if far else 16)
            q2 = spot(t, .775, .034)
            kit.rod((p.x * side, p.y, p.z), (q2.x * side, q2.y, q2.z), .044, 0xdfeaf2, LAMP, 8 if far else 16)
        # Światła tylne w pionie.
        t = END - FLAT - TURN * .5
        for z0, z1, color in ((1.02, 1.30, 0xd0141a), (1.32, 1.42, 0xe58a14), (.90, 1.0, 0xe8ebee)):
            sheet(kit, [t - .11, t, t + .11], [z0, z1], LAMP if color == 0xd0141a else CHROME, color, .012, (side,))
        # Duże lusterka na wysięgnikach.
        top = spot(FLAT + TURN * .45, 2.52)
        arm = [(top.x * side, top.y, top.z), ((top.x + .13) * side, top.y + .26, 2.50), ((top.x + .20) * side, top.y + .30, 2.28)]
        for a, b in zip(arm, arm[1:]):
            kit.rod(a, b, .022, BLACK, 0, 6)
        kit.box(((top.x + .20) * side, top.y + .29, 2.04), (.24, .10, .46), BLACK, bevel=0 if far else .035)
        kit.box(((top.x + .20) * side, top.y + .237, 2.04), (.19, .012, .40), 0x51626f, GLASS)
    # Dach: klimatyzacja i pojemniki na baterie.
    for y, size in ((2.9, 2.3), (-.4, 2.6), (-3.6, 2.4)):
        kit.box((0, y, 3.09), (1.72, size, .24), WHITE, PAINT, bevel=0 if far else .06)
        if not far:
            for i in range(9):
                kit.box((0, y - size * .3 + i * size * .075, 3.213), (1.3, .03, .012), 0x2a2e32)
    # Silnik: kratka z tyłu, tablice rejestracyjne, wycieraczki.
    sheet(kit, steps(END - FLAT * .82, END, far), [.74, 1.4], 0, 0x24282c, .006)
    for i in range(0 if far else 9):
        sheet(kit, steps(END - FLAT * .78, END, far), [.80 + i * .066, .825 + i * .066], 0, 0x0a0b0c, .012)
    if far:
        kit.box((0, nose + .02, .42), (.52, .02, .11), 0xdfe2de)
        return
    plate(kit, Vector((0, nose + .022, .46)), 1, 0, 'SR 7104E')
    plate(kit, Vector((0, tail - .016, .56)), -1, 0, 'SR 7104E')
    for x, reach in ((-.62, .62), (.10, .62)):
        path = [Vector((x + reach * k, spot(abs(x + reach * k), 1.02 + .20 * k, .03).y, 1.02 + .20 * k)) for k in (0, .5, 1)]
        kit.tube(path, .011, 0x0c0d0e)
    for y, z in ((2.3, .55), (-.9, .55), (-5.2, .55)):  # odblaski
        patch(kit, [(y - .06, z), (y + .06, z), (y + .06, z + .05), (y - .06, z + .05)], CHROME, 0xe58a14, .006)


def cabin(kit, far):
    """Wejścia: podłoga, jasne ściany, żółte poręcze i lampa. Widać je, gdy drzwi są otwarte."""
    for a, b in DOORS:
        middle, wide = (a + b) / 2, b - a
        face = HALF - .03
        kit.box((face - .62, middle, SILL - .02), (1.24, wide, .04), 0x3a3f45)
        kit.box((face - .012, middle, SILL + .004), (.05, wide, .012), 0xe0b01e)
        kit.box((face - 1.24, middle, 1.4), (.03, wide, 2.1), 0x6b7681)
        for y in (a, b):
            kit.box((face - .63, y, 1.4), (1.2, .03, 2.08), 0x59636d)
        kit.box((face - .62, middle, LINTEL + .02), (1.24, wide, .04), 0xc9ccc8)
        kit.box((face - .5, middle, LINTEL - .008), (.12, wide * .8, .016), 0xfff2d8, LAMP)
        if not far:
            for y in (a + .12, b - .12):
                kit.rod((face - .16, y, SILL), (face - .16, y, LINTEL), .018, 0xe5b51d, 0, 8)
            kit.rod((face - .85, middle, SILL), (face - .85, middle, LINTEL), .018, 0xe5b51d, 0, 8)


def bus(far=False):
    kit = Kit()
    shell(kit, far)
    glazing(kit, far)
    trim(kit, far)
    cabin(kit, far)
    kit.box((0, 0, .36), (HALF * 2 - .9, LENGTH - 1.2, .16), 0x0b0c0d)
    if far:
        for y in AXLES:
            kit.rod((HALF - .30, y, RADIUS), (HALF - .02, y, RADIUS), RADIUS, RUBBER, 0, 14, mirror=True)
            kit.rod((HALF - .10, y, RADIUS), (HALF - .012, y, RADIUS), RADIUS * .56, 0x8f9498, CHROME, 10, mirror=True)
        for a, b in DOORS:
            sheet(kit, [at(b), at(a)], [SILL, LINTEL], GLASS, PANE, .004, (1,))
    return kit


def door():
    """Jedno skrzydło drzwi: środek dolnej krawędzi w zerze, na zewnątrz +X."""
    kit = Kit()
    wide, high = (DOORS[1][1] - DOORS[1][0]) / 2 - .012, LINTEL - SILL - .01
    kit.box((0, 0, high / 2), (.035, wide, high), 0x0d0f12, bevel=.012, steps=1)
    for side in (1, -1):
        kit.box((side * .017, 0, high / 2), (.006, wide - .09, high - .12), 0x16202a, LIT)
        kit.rod((side * .05, -wide / 2 + .07, .55), (side * .05, -wide / 2 + .07, 1.25), .014, 0xe5b51d, 0, 8)
    return kit


def bus_wheel():
    """Koło ciężarowe: głęboka felga z dziesięcioma śrubami."""
    kit, w, rim = Kit(), TYRE / 2, RADIUS - .19
    tyre(kit, RADIUS, TYRE, rim)
    kit.lathe([(w - .015, rim + .004), (w - .004, rim - .008), (w - .02, rim - .022), (w - .10, rim - .035), (w - .13, .19), (w - .09, .165), (w - .085, .12)], 0xb4babe, CHROME, 32, 35)
    kit.lathe([(w - .088, .125), (w - .03, .11), (w - .012, .095), (w - .008, .001)], 0x6d7377, CHROME, 20, 35)
    for i in range(10):
        a = i * math.tau / 10
        kit.rod((w - .10, .143 * math.sin(a), .143 * math.cos(a)), (w - .062, .143 * math.sin(a), .143 * math.cos(a)), .014, SILVER, CHROME, 6)
        b = a + math.pi / 10
        kit.rod((w - .125, .228 * math.sin(b), .228 * math.cos(b)), (w - .112, .222 * math.sin(b), .222 * math.cos(b)), .024, 0x141618, 0, 10)
    return kit
