"""Wóz strażacki (7,6 m) i karetka (5,9 m): bryły wyciągnięte z bocznego obrysu, z wyciętymi łukami kół.
Przód w stronę +Y, góra +Z, w metrach. Warstwy kolorów jak w shape.py. Niebieskie światła miga gra (src/rescueCars.js)."""
import math
import bmesh
from mathutils import Matrix, Vector
from shape import CHROME, GLASS, LAMP, PAINT
from parts import BLACK, RUBBER, SILVER, Kit, plate

RED, WHITE, YELLOW, PANE, SEAM = 0xb01016, 0xf1f1ee, 0xe8c60c, 0x10181f, 0x2a0608
LIME, SHUTTER = 0xd3dd2a, 0xb3b9bd


def arch(y, z, r, low, steps=12):
    """Łuk nad kołem w dolnej krawędzi obrysu, od tyłu do przodu."""
    a = math.asin(max(-1, min(1, (low - z) / r)))
    return [(y - r * math.cos(t), z + r * math.sin(t)) for t in [a + (math.pi - 2 * a) * i / steps for i in range(steps + 1)]]


def prism(kit, outline, half, layer, color, taper=lambda y, z: 1, bevel=.04, steps=2, hard=lambda y, z: False):
    """Bryła z obrysu [(y, z)]. taper(y, z) = jaka część szerokości, hard(y, z) = tu krawędź zostaje ostra (łuki kół)."""
    bm = bmesh.new()
    left, right = [[bm.verts.new((side * half, y, z)) for y, z in outline] for side in (-1, 1)]
    n = len(outline)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((left[i], left[j], right[j], right[i]))
    caps = [bm.faces.new(left[::-1]), bm.faces.new(right)]
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel:
        rim = [e for cap in caps for e in cap.edges if not any(hard(v.co.y, v.co.z) for v in e.verts)]
        bmesh.ops.bevel(bm, geom=rim, offset=bevel, segments=steps, profile=.5, affect='EDGES', clamp_overlap=True)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    for v in bm.verts:
        v.co.x *= taper(v.co.y, v.co.z)
    kit.add(bm, layer, color, 32)


def decal(kit, outline, x, layer, color, taper=lambda y, z: 1, sides=(1, -1)):
    """Płaska naklejka na boku: outline [(y, z)], x = odległość od środka auta."""
    area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(outline, outline[1:] + outline[:1]))
    for side in sides:
        bm = bmesh.new()
        verts = [bm.verts.new((side * x * taper(y, z), y, z)) for y, z in outline]
        bm.faces.new(verts if (area > 0) == (side > 0) else verts[::-1])
        bmesh.ops.triangulate(bm, faces=bm.faces)
        kit.add(bm, layer, color)


def across(kit, rows, layer, color, out=0):
    """Płat z przodu albo z tyłu: rows [(y, z, pół szerokości)] od dołu do góry."""
    bm = bmesh.new()
    grid = [[bm.verts.new((s * half, y + out, z)) for s in (-1, -.5, 0, .5, 1)] for y, z, half in rows]
    front = rows[0][0] > 0
    for a, b in zip(grid, grid[1:]):
        for i in range(4):
            quad = (a[i], b[i], b[i + 1], a[i + 1])
            bm.faces.new(quad if front else quad[::-1])
    kit.add(bm, layer, color)


def behind(kit, outline, y, layer, color):
    """Płaska naklejka z tyłu auta: outline [(x, z)]."""
    area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(outline, outline[1:] + outline[:1]))
    bm = bmesh.new()
    verts = [bm.verts.new((x, y, z)) for x, z in outline]
    bm.faces.new(verts if area > 0 else verts[::-1])
    kit.add(bm, layer, color)


def words(kit, text, side, x, y, z, height, color):
    turn = Matrix(((0, 0, side), (side, 0, 0), (0, 1, 0))).to_4x4()
    kit.text(text, Vector((side * x, y, z)), height, color, turn, CHROME, 4 if height > .2 else 3)


def facing(kit, text, y, z, height, color, tilt=0):
    """Napis z przodu (y > 0) albo z tyłu."""
    turn = Matrix.Rotation(math.pi if y > 0 else 0, 4, 'Z') @ Matrix.Rotation(math.pi / 2 - tilt, 4, 'X')
    kit.text(text, Vector((0, y, z)), height, color, turn, CHROME, 3)


def rect(a, b, low, high):
    return [(a, low), (b, low), (b, high), (a, high)]


def fender(kit, y, z, r, half, wide):
    """Ciemna wnęka nad kołem, tuż pod blachą łuku."""
    bm, r = bmesh.new(), r - .015
    turn = [i * math.pi / 12 for i in range(13)]
    for a, b in zip(turn, turn[1:]):
        for side in (1, -1):
            pts = [(side * x, y + r * math.cos(t), z + r * math.sin(t)) for x, t in ((half - wide, a), (half - .02, a), (half - .02, b), (half - wide, b))]
            bm.faces.new([bm.verts.new(p) for p in (pts if side < 0 else pts[::-1])])
    kit.add(bm, 0, 0x0c0d0e, 60)


FIRE = dict(length=7.6, half=1.235, height=3.0, axles=(2.55, -1.75), radius=.485, tyre=.30, wheel='wheel-truck',
            lamps=[(.72, 2.98, 3.02), (-.72, 2.98, 3.02), (.95, -3.62, 3.0), (-.95, -3.62, 3.0)])
AMBULANCE = dict(length=5.9, half=.99, height=2.62, axles=(1.86, -1.78), radius=.35, tyre=.225, wheel='wheel-cap-350',
                 lamps=[(.46, .62, 2.68), (-.46, .62, 2.68), (.6, -2.7, 2.62), (-.6, -2.7, 2.62)])


def fire(far=False):
    kit, half = Kit(), FIRE['half']
    front, rear = FIRE['axles']
    low, r = .50, .60
    near_wheel = lambda y, z: any(math.hypot(y - a, z - FIRE['radius']) < r + .03 for a in FIRE['axles'])
    n = 5 if far else 12
    soft = 0 if far else .05
    # Kabina z czwórką drzwi: pochyła szyba, wycięcie na przednie koło.
    cab = arch(front, FIRE['radius'], r, low, n)[::-1]
    outline = [(3.72, low), (3.78, .95), (3.76, 1.42), (3.50, 2.62), (3.36, 2.78), (.98, 2.82), (.92, 2.72), (.92, low)]
    lean = lambda y, z: 1 - .055 * max(0, z - 1.45) / 1.3
    prism(kit, outline + cab[::-1], half - .01, PAINT, RED, lean, soft, hard=near_wheel)
    # Zabudowa: skrytki z żaluzjami i dach roboczy.
    box = [(.86, low), (.86, 2.92), (-3.72, 2.92), (-3.78, 2.84), (-3.78, low)]
    prism(kit, box + arch(rear, FIRE['radius'], r, low, n), half, PAINT, RED, bevel=soft, hard=near_wheel)
    kit.box((0, .9, 1.5), (half * 2 - .2, .2, 2), 0x141517)
    kit.box((0, 0, .62), (1.5, 7.1, .34), 0x101113)
    for y in FIRE['axles']:
        fender(kit, y, FIRE['radius'], r, half, .46)
    # Pasy: biały zderzak, biała linia i żółty odblask przez cały bok.
    kit.box((0, 3.74, .66), (half * 2 - .02, .22, .40), WHITE, 0, bevel=0 if far else .05)
    for a, b in ((3.70, front + .64), (front - .64, .94), (.84, rear + .64), (rear - .64, -3.72)):
        decal(kit, rect(b, a, 1.12, 1.30), half + .004, CHROME, WHITE)
        decal(kit, rect(b, a, 1.06, 1.11), half + .004, LAMP if far else CHROME, LIME)
    decal(kit, rect(rear - .64, rear + .64, 1.12, 1.30), half + .004, CHROME, WHITE)
    decal(kit, rect(front - .64, front + .64, 1.12, 1.30), half + .004, CHROME, WHITE)
    # Szyby: przednia, drzwi kierowcy i załogi.
    slope = lambda z: 3.76 - .26 * (z - 1.42) / 1.2
    across(kit, [(slope(z), z, w) for z, w in ((1.46, 1.09), (2.0, 1.07), (2.50, 1.04))], GLASS, PANE, .012)
    side = lambda outline: decal(kit, outline, half + .001, GLASS, PANE, lean)
    side([(2.62, 1.50), (3.56, 1.50), (3.36, 2.46), (2.62, 2.46)])
    side(rect(1.18, 2.36, 1.50, 2.46))
    # Żaluzje skrytek.
    boxes = ((.70, -.42), (-.52, -1.20), (-2.42, -3.60)), ((.70, -.42), (-.52, -1.20), (-2.42, -3.60))
    for s, spans in zip((1, -1), boxes):
        for a, b in spans:
            decal(kit, rect(b, a, 1.36, 2.66), half + .003, CHROME, SHUTTER, sides=(s,))
            for i in range(0 if far else 16):
                z = 1.40 + i * .08
                decal(kit, rect(b + .02, a - .02, z, z + .010), half + .0045, 0, 0x686e73, sides=(s,))
            if not far:
                kit.box((s * (half + .015), (a + b) / 2, 1.42), (.02, (a - b) * .5, .03), 0x23262a)
    decal(kit, rect(-2.30, -1.28, 1.36, 2.66), half + .003, PAINT, RED)
    # Przód: atrapa, reflektory, napis.
    across(kit, [(3.785, .92, .92), (3.79, 1.10, .92), (3.775, 1.30, .92)], 0, 0x111214, .008)
    for s in (1, -1):
        kit.box((s * .93, 3.84, .70), (.40, .04, .17), 0x8d979e, CHROME)
        kit.box((s * .93, 3.862, .70), (.32, .01, .10), 0xe6f0f6, LAMP)
        kit.box((s * 1.06, -3.80, .80), (.20, .03, .44), 0xb0141a, LAMP)
        kit.box((s * (half + .12), 3.44, 2.10), (.16, .10, .46), BLACK, bevel=0 if far else .03)
        kit.rod((s * (half - .12), 3.42, 2.36), (s * (half + .12), 3.44, 2.34), .02, BLACK, 0, 6)
    # Tył: roleta autopompy, ukośne pasy ostrzegawcze.
    across(kit, [(-3.785, 1.36, .78), (-3.785, 2.60, .78)], CHROME, SHUTTER, -.004)
    for s in (1, -1):  # ukośne pasy ostrzegawcze: żółty słupek i czerwone skosy
        behind(kit, [(s * .84, 1.02), (s * 1.17, 1.02), (s * 1.17, 2.72), (s * .84, 2.72)], -3.788, CHROME, LIME)
        for i in range(3 if far else 6):
            z = 1.04 + i * (.56 if far else .28)
            behind(kit, [(s * .84, z + .20), (s * 1.17, z), (s * 1.17, z + .14), (s * .84, z + .34)], -3.791, CHROME, 0xd01818)
    # Dach: drabina, działko, kosze, zawory.
    for x in (.34, .74):
        kit.box((x, -1.4, 3.10), (.05, 4.3, .07), SILVER, CHROME)
    for i in range(4 if far else 14):
        kit.box((.54, -3.4 + i * (1.33 if far else .305), 3.10), (.38, .035, .035), SILVER, CHROME)
    kit.box((-.62, -.4, 3.03), (.72, 1.7, .20), 0x9aa0a4, CHROME, bevel=0 if far else .03)
    kit.rod((-.5, -2.7, 2.92), (-.5, -2.7, 3.16), .10, 0x8e1a1a, 0, 10)
    kit.rod((-.5, -2.9, 3.18), (-.5, -2.0, 3.32), .055, 0x8e1a1a, 0, 10, .035)
    for x, y, z in FIRE['lamps']:  # podstawy pod niebieskie światła
        kit.box((x, y, z - .06), (.56 if y > 0 else .22, .24, .06), 0x1a1c1f)
    if far:
        for y in FIRE['axles']:
            kit.rod((half - .3, y, FIRE['radius']), (half + .004, y, FIRE['radius']), FIRE['radius'], RUBBER, 0, 14, mirror=True)
            kit.rod((half - .1, y, FIRE['radius']), (half + .01, y, FIRE['radius']), .27, 0xa8adb0, CHROME, 10, mirror=True)
        return kit
    for s in (1, -1):
        words(kit, 'STRAŻ POŻARNA', s, half + .007, -1.79, 1.60, .13, WHITE)
        words(kit, '998', s, half + .007, -1.79, 1.95, .46, WHITE)
        words(kit, 'GBA 2,5/16', s, (half + .002), 1.77, 1.38, .09, 0x1c1c1c)
        for a, b in ((2.52, 2.50), (1.04, 1.02)):  # szczeliny drzwi
            decal(kit, rect(b, a, .60 if a < 2 else 1.1, 2.58), half + .002, 0, SEAM, lean, (s,))
        for y in (2.70, 1.16):
            kit.box((s * (half + .012), y + .08, 1.42), (.022, .16, .035), 0x16181a)
        kit.box((s * (half - .10), 1.75, .52), (.30, 1.1, .05), 0x54595d, CHROME)  # stopień
    facing(kit, 'STRAŻ', 3.80, 1.36, .15, WHITE)
    plate(kit, Vector((0, 3.862, .60)), 1, 0, 'S 998 PSP')
    plate(kit, Vector((0, -3.80, .74)), -1, 0, 'S 998 PSP')
    for x0, x1 in ((-.75, -.1), (.05, .7)):
        kit.tube([Vector((x0, slope(1.47) + .03, 1.47)), Vector((x1, slope(1.60) + .03, 1.60))], .012, BLACK)
    return kit


def ambulance(far=False):
    kit, half = Kit(), AMBULANCE['half']
    low, r = .27, .44
    near_wheel = lambda y, z: any(math.hypot(y - a, z - AMBULANCE['radius']) < r + .03 for a in AMBULANCE['axles'])
    front, rear = AMBULANCE['axles']
    n = 5 if far else 12
    arches = arch(rear, AMBULANCE['radius'], r, low, n) + arch(front, AMBULANCE['radius'], r, low, n)
    outline = [(2.86, low), (2.94, .42), (2.95, .70), (2.88, .98), (2.62, 1.12), (2.16, 1.26), (1.42, 2.18), (1.20, 2.38), (.86, 2.52), (.2, 2.60),
               (-2.70, 2.58), (-2.86, 2.50), (-2.93, 2.2), (-2.95, low)]
    taper = lambda y, z: (1 - .085 * max(0, z - 1.05) / 1.5) * (1 - .10 * max(0, y - 2.1) / .85)
    prism(kit, outline + arches, half, PAINT, YELLOW, taper, 0 if far else .075, 3, near_wheel)
    kit.box((0, 0, .36), (1.3, 5.3, .22), 0x101113)
    for y in AMBULANCE['axles']:
        fender(kit, y, AMBULANCE['radius'], r, half, .4)
    # Szyby: przednia, drzwi, matowe z tyłu.
    base = lambda z: 2.16 - .74 * (z - 1.26) / .92
    across(kit, [(base(z), z, w) for z, w in ((1.30, .83), (1.75, .80), (2.16, .75))], GLASS, PANE, .014)
    x = half + .003
    decal(kit, [(1.02, 1.28), (1.94, 1.28), (1.36, 2.04), (1.02, 2.04)], x, GLASS, PANE, taper)
    decal(kit, rect(-.55, .62, 1.38, 2.04), x, GLASS, 0x5d6a72, taper)
    decal(kit, rect(-2.55, -1.35, 1.52, 2.04), x, GLASS, 0x5d6a72, taper)
    for s in (1, -1):
        bm = bmesh.new()
        flat = [(s * .10, 1.32), (s * .72, 1.32), (s * .68, 2.08), (s * .10, 2.08)]
        bm.faces.new([bm.verts.new((px, -2.962 + .02 * (pz > 2.2), pz)) for px, pz in (flat if s > 0 else flat[::-1])])
        kit.add(bm, GLASS, 0x5d6a72)
    # Czerwony pas z białą obwódką i niebieska gwiazda życia.
    for a, b in ((2.70, front + .47), (front - .47, rear + .47), (rear - .47, -2.86)):
        decal(kit, rect(b, a, .88, 1.10), x, CHROME, 0xc01818, taper)
        decal(kit, rect(b, a, 1.10, 1.125), x, CHROME, WHITE, taper)
        decal(kit, rect(b, a, .855, .88), x, CHROME, WHITE, taper)
    for a, b in ((rear - .47, rear + .47), (front - .47, 2.1), (2.1, front + .47)):  # przód zwęża się od y = 2.1
        decal(kit, rect(a, b, .88, 1.10), x, CHROME, 0xc01818, taper)
        decal(kit, rect(a, b, 1.10, 1.125), x, CHROME, WHITE, taper)
    star = lambda y, z, size, color: [decal(kit, [(y + math.cos(t) * u - math.sin(t) * v, z + math.sin(t) * u + math.cos(t) * v) for u, v in
                                                  ((-size, -size * .3), (size, -size * .3), (size, size * .3), (-size, size * .3))], x + .002, CHROME, color, taper)
                                      for t in (math.pi / 2, math.pi / 6, -math.pi / 6)]
    star(-.98, 1.70, .21, 0x1c3f9c)
    # Zderzaki, atrapa, lampy.
    kit.box((0, 2.88, .42), (half * 1.76, .20, .26), 0x1b1d20, bevel=0 if far else .05)
    across(kit, [(2.965, .62, .52), (2.965, .72, .54), (2.935, .88, .54)], 0, 0x101214, .006)
    for s in (1, -1):
        kit.box((s * .74, 2.90, .80), (.28, .10, .22), 0x8d979e, CHROME, turn=(0, 0, -s * .22), bevel=0 if far else .02)
        kit.box((s * .74, 2.952, .80), (.20, .012, .13), 0xe6f0f6, LAMP, turn=(0, 0, -s * .22))
        kit.box((s * .86, -2.955, 1.10), (.13, .03, .62), 0xb0141a, LAMP)
        kit.box((s * (half + .10), 1.86, 1.42), (.18, .10, .30), BLACK, bevel=0 if far else .03)
    kit.box((0, -2.98, .40), (half * 1.8, .12, .16), 0x1b1d20)
    for px, y, z in AMBULANCE['lamps']:
        kit.box((px, y, z - .05), (.80 if y > 0 else .30, .24, .07), 0x1a1c1f)
    if far:
        for y in AMBULANCE['axles']:
            kit.rod((half - .25, y, AMBULANCE['radius']), (half + .004, y, AMBULANCE['radius']), AMBULANCE['radius'], RUBBER, 0, 14, mirror=True)
            kit.rod((half - .1, y, AMBULANCE['radius']), (half + .008, y, AMBULANCE['radius']), .22, 0x9aa0a4, CHROME, 10, mirror=True)
        return kit
    for s in (1, -1):
        words(kit, 'RATOWNICTWO MEDYCZNE', s, x * taper(0, 1) + .003, -.10, .99, .125, WHITE)
        words(kit, '999', s, x * taper(0, 1.7) + .008, .04, 1.23, .16, 0xc01818)
        for y, top in ((2.02, 1.2), (.94, 2.3), (-.68, 2.3)):
            decal(kit, rect(y - .005, y + .005, .40, top), x + .001, 0, 0x5b4d08, taper, (s,))
        for y in (1.10, -.52):
            kit.box((s * half * taper(y, 1.18), y + .02, 1.18), (.03, .17, .035), 0x16181a)
    kit.box((0, -2.955, 1.42), (.012, .012, 2.0), 0x5b4d08)
    # AMBULANS na masce jest pisany lustrzanie, żeby dało się go przeczytać w lusterku.
    slant = math.atan2(.14, .46)
    turn = Matrix.Translation((0, 2.41, 1.205)) @ Matrix.Rotation(math.pi, 4, 'Z') @ Matrix.Rotation(slant, 4, 'X') @ Matrix.Diagonal((-1, 1, 1, 1))
    kit.text('AMBULANS', Vector((0, 0, 0)), .24, 0xc01818, turn, CHROME, 3)
    facing(kit, 'AMBULANS', -2.97, .93, .16, 0xc01818)
    plate(kit, Vector((0, 2.99, .44)), 1, 0, 'SR 999PR')
    plate(kit, Vector((0, -2.985, .62)), -1, 0, 'SR 999PR')
    for x0, x1 in ((-.62, -.05), (.02, .6)):
        kit.tube([Vector((x0, base(1.31) + .03, 1.31)), Vector((x1, base(1.42) + .03, 1.42))], .010, BLACK)
    return kit


def stretcher():
    """Nosze z przykrytym kocem rannym: głowa w stronę +Y, uchwyty z obu końców."""
    kit = Kit()
    for s in (1, -1):
        kit.rod((s * .25, -1.12, 0), (s * .25, 1.12, 0), .018, 0xd8b21c, 0, 8)
    kit.box((0, 0, .015), (.50, 1.86, .03), 0xc86a18)
    for y, wide, tall, long in ((-.62, .30, .13, .5), (-.18, .34, .16, .5), (.26, .40, .20, .52)):
        kit.box((0, y, tall / 2 + .03), (wide, long, tall), 0x8fa7b8, bevel=.06, steps=3)
    kit.blob((0, .70, .13), (.18, .23, .21), 0xc79a7c)
    kit.blob((0, .755, .155), (.195, .19, .19), 0x4a3626)
    for y in (-.45, .15):
        kit.box((0, y, .13), (.44, .05, .20), 0x1c1e22, bevel=.02)
    return kit


def helmet():
    """Hełm strażaka: skorupa z grzebieniem, rondo i przezroczysta osłona. Środek głowy w punkcie 0, przód w stronę +Y."""
    kit = Kit()
    shell = lambda p: Vector((p.x, p.y * 1.16 - .012, max(p.z, -.02) * (1.02 if p.z > 0 else 1)))
    kit.blob((0, 0, .015), (.232, .232, .27), 0xd8dc2e, PAINT, shell)
    kit.blob((0, -.02, .028), (.05, .262, .285), 0xc4c820, 0, lambda p: Vector((p.x, p.y, max(p.z, -.02))))
    kit.box((0, .0, -.012), (.244, .30, .022), 0x1b1c1e, bevel=.01, steps=2)
    kit.box((0, .152, .035), (.15, .012, .075), 0xc9ced2, CHROME, turn=(-.35, 0, 0), bevel=.004)
    kit.box((0, .162, -.02), (.19, .035, .012), 0x1b1c1e)
    for s in (1, -1):
        kit.box((s * .118, .01, -.06), (.012, .10, .10), 0x2a2622)
    return kit


VEHICLES = {'fire': (FIRE, fire), 'ambulance': (AMBULANCE, ambulance)}
