"""Kadłub wagonu: te same płaty i naklejki co w autobusie (tools/cars/bus.py), ale z długim nosem z przodu i płaskim końcem z tyłu.
Przód w stronę +Y, z = 0 to wierzch szyny, w metrach."""
import importlib.util
import math
from pathlib import Path
from mathutils import Vector


def hull(half, length, levels, bow=.12, both=False):
    """levels = [(wysokość, wcięcie boku, wcięcie przodu, promień przodu)]. both = z tyłu taki sam nos jak z przodu (lokomotywa)."""
    spec = importlib.util.spec_from_file_location('kadlub', Path('tools/cars/bus.py'))
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    m.HALF, m.LENGTH, m.LEVELS = half, length, [(z, side, front, 0, r) for z, side, front, r in levels]
    m.FLAT, m.TURN = half - .36, .36 * math.pi / 2
    m.ALONG = length - .72
    m.END = 2 * m.FLAT + 2 * m.TURN + m.ALONG

    def spot(t, z, out=0):
        side, front, _, r = m.level(z)
        x = half - side
        flat, turn, along = m.FLAT, m.TURN, m.ALONG
        rear = t > flat + turn + along / 2
        if rear:
            t = m.END - t
            if not both:
                front, r = 0, .05
        nose, curve = length / 2 - front, bow if (both or not rear) else 0
        if t <= flat:
            k = t / flat
            p, n = Vector((k * (x - r), nose - curve * k * k, z)), Vector((2 * curve * k, 1, 0))
        elif t <= flat + turn:
            a = (t - flat) / turn * math.pi / 2
            p, n = Vector((x - r + r * math.sin(a), nose - curve - r + r * math.cos(a), z)), Vector((math.sin(a), math.cos(a), 0))
        else:
            p, n = Vector((x, min(length / 2 - .36 - (t - flat - turn), nose - curve - r), z)), Vector((1, 0, 0))
        p += n.normalized() * out
        return Vector((p.x, -p.y, p.z)) if rear else p

    m.spot = spot
    m.at = lambda y: m.FLAT + m.TURN + length / 2 - .36 - y
    return m


def body(m, kit, far, color, holes=()):
    """Blacha dookoła i dach."""
    import bmesh
    from shape import PAINT
    ts, zs = m.steps(0, m.END, far), [l[0] for l in m.LEVELS]
    m.sheet(kit, ts, zs, PAINT, color)
    for z, layer, tone in ((zs[-1], PAINT, color), (zs[0], 0, 0x101214)):  # dach i spód
        bm = bmesh.new()
        ring = [m.spot(t, z) for t in ts]
        bm.faces.new([bm.verts.new(p) for p in ring[1:-1]][::-1] + [bm.verts.new((-p.x, p.y, p.z)) for p in ring[1:-1]])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        if (bm.faces[:][0].normal.z > 0) != (z > 1):
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
        kit.add(bm, layer, tone)


def bogie(kit, y, far, axles=(1.25, -1.25), radius=.43, wide=1.0):
    """Wózek: rama, sprężyny, maźnice i koła na szynach."""
    long = axles[0] - axles[-1]
    for side in (1, -1):
        for a in axles:
            kit.rod((side * .69, y + a, radius), (side * .83, y + a, radius), radius, 0x4a4541, 0, 10 if far else 22)
            if not far:
                kit.rod((side * .83, y + a, radius), (side * .85, y + a, radius), radius * .8, 0x2b2927, 0, 18)
                kit.rod((side * .85, y + a, radius), (side * 1.12, y + a, radius), .15, 0x3a3835, 0, 12)
        kit.box((side * wide, y, radius + .1), (.16, long + 1.0, .2), 0x24272a, bevel=0 if far else .03)
        if far:
            continue
        for a in axles:
            for s in (-.28, .28):
                kit.rod((side * wide, y + a + s, radius + .18), (side * wide, y + a + s, radius + .42), .085, 0x54585b, 0, 8)
    kit.box((0, y, radius + .12), (1.5, .5, .22), 0x1b1d1f)


def ends(kit, y, far, z=1.05):
    """Zderzaki i hak na końcu wagonu."""
    way = 1 if y > 0 else -1
    for side in (1, -1):
        kit.rod((side * .875, y, z), (side * .875, y + way * .30, z), .09, 0x2a2c2e, 0, 6 if far else 12)
        kit.rod((side * .875, y + way * .30, z), (side * .875, y + way * .34, z), .22, 0x3b3e40, 0, 8 if far else 18)
    kit.box((0, y + way * .14, z - .05), (.12, .3, .2), 0x1b1d1f)


def pantograph(kit, y, base, top, far, up=True):
    """Odbierak prądu. up = podniesiony do przewodu na wysokości top."""
    r, n, tone = .024, 4 if far else 7, 0x7e2a22
    kit.box((0, y, base + .1), (1.3, 1.5, .06), 0x51565a)
    for x in (-.5, .5):
        for s in (-.6, .6):
            kit.rod((x, y + s, base - .02), (x, y + s, base + .1), .05, 0x6d4a35, 0, n)
    high = top if up else base + .34
    knee = Vector((0, y - .95, base + (high - base) * .48))
    for x in (-.42, .42):
        kit.rod((x, y + .45, base + .13), (x * .7, knee.y, knee.z), r, tone, 0, n)
        kit.rod((x * .7, knee.y, knee.z), (x * .9, y + .25, high - .05), r * .8, tone, 0, n)
    for s in (0, .28):
        kit.box((0, y + .12 + s, high - .02), (1.25, .05, .04), 0x2c2f31)
        for side in (1, -1):
            kit.rod((side * .62, y + .12 + s, high - .02), (side * .86, y + .12 + s, high - .2), .02, 0x2c2f31, 0, n)
