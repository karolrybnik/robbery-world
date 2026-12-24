"""Buty gracza: sneakersy, wysokie, crossowe i klapki. Materiały: shoe (kolor 1, a na teksturze też kolor 2), sole (podeszwa), strap (kolor 2), sock (skarpeta)."""
import math
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from base import Weights, grow, piece, ramp
from human import thin
from wear import grid, material, merge, patch, slice_at

SOLE = .034  # do tej wysokości but to podeszwa


def ankle(side, z):
    """Środek nogi na wysokości z."""
    k = (z - .089) / (.517 - .089)
    return Vector((side * (.197 - .047 * k), -.016 - .019 * k, z))


def shaft(name, skin, leg, stops):
    """Cholewka wokół nogi. stops = [wysokość, odstęp od skóry]; z przodu zaczyna się wyżej, na podbiciu."""
    sides = []
    for side in (-1, 1):
        rows = [[around(skin, side, z + front * (1 + math.cos(a)) / 2, a, lift) for a in (k / 24 * math.tau for k in range(24))] for z, front, lift in stops]
        sides.append(grid(name, rows, 'shoe', (.39, .45), span=.03))
        leg.give(sides[-1])
    return merge(name, *sides)


def sole_slab(side, shoes, thick, wide, name='podeszwa'):
    """Płaska podeszwa w kształcie stopy."""
    low = [v.co for v in shoes.data.vertices if v.co.x * side > 0 and v.co.z < .05]
    rows = []
    front, back = min(p.y for p in low), max(p.y for p in low)
    outline = []
    for i in range(24):
        a = i / 24 * math.tau
        y = (front + back) / 2 + math.cos(a) * (back - front) / 2
        near = [p.x for p in low if abs(p.y - y) < .02] or [ankle(side, .1).x]
        middle, half = (min(near) + max(near)) / 2, (max(near) - min(near)) / 2
        squeeze = abs(math.sin(a)) ** .45
        outline.append((middle + math.copysign(1, math.sin(a)) * half * squeeze * wide, y))
    center = Vector((sum(p[0] for p in outline) / 24, (front + back) / 2, 0))
    for k, z in ((.02, 0), (.97, 0), (1.02, .006), (1.03, thick * .7), (.98, thick), (.02, thick - .002)):
        rows.append([Vector((center.x + (x - center.x) * k, center.y + (y - center.y) * k, z)) for x, y in outline])
    return grid(name, rows, 'sole', (.02, .02))


def shoes(things):
    source, jeans, body = things['shoes'], things['jeans'], things['body']
    step, leg = Weights(source), Weights(jeans)
    low = material(piece(source, lambda c, f: c.z < .15 and not is_sock(source, f), 'low'), ['shoe', 'sole'], lambda c, f: 1 if c.z < SOLE and (f.normal.z < .3) else 0)
    done = {'low': low}

    # Wysokie: ta sama podeszwa i nosek, cholewka nad kostkę z miękkim brzegiem.
    skin = tree_of(material(piece(body, lambda c, f: inside(body, f) and c.z < .5, 'noga'), ['sock']))
    upper = shaft('cholewka', skin, leg, ((.055, .045, .002), (.07, .04, .011), (.10, .025, .013), (.128, .02, .013), (.142, .02, .017), (.153, .02, .017), (.159, .02, .012), (.157, .02, .006), (.14, .02, .004)))
    done['high'] = merge('high', copy(low, 'high'), upper, *laces(leg, upper))

    # Crossowe: sztywny but do pół łydki z klamrami i grubą podeszwą.
    foot = grow(copy(low, 'boots'), lambda p: .006 * ramp(p.z, .02, .05) + .004)
    high = shaft('cholewa', skin, leg, ((.05, .05, .004), (.07, .045, .016), (.11, .03, .02), (.17, 0, .02), (.24, 0, .019), (.31, 0, .02), (.355, .012, .022), (.368, .014, .022), (.374, .014, .016), (.37, .014, .008), (.34, .014, .005)))
    done['boots'] = merge('boots', foot, high, *shins(leg, high), *buckles(leg, high), *[slab(side, source, step, .016, 1.08) for side in (-1, 1)])

    # Klapki: skarpeta, gruba podeszwa i pasek przez stopę.
    heel = piece(body, lambda c, f: inside(body, f) and c.z < .2 and c.y > -.1, 'slides')
    thin(heel, 900)
    foot = merge('slides', material(grow(heel, lambda p: .0045), ['sock']), *[toes(side, body, step) for side in (-1, 1)])
    slice_at(foot, ((0, -.165, 0), (0, 1, 0)), ((0, -.075, 0), (0, 1, 0)))
    band = patch(foot, lambda c, f: -.165 < c.y < -.075 and c.z > .022 and f.normal.z > -.2, .010, 'pasek', 'shoe', .9)
    for thing in (foot, band):
        for v in thing.data.vertices:
            v.co.z = max(v.co.z + .012, .024)
    done['slides'] = merge('slides', foot, band, *[slab(side, source, step, .026, 1.0) for side in (-1, 1)])

    # Skarpeta widoczna nad niskim butem i przy krótkich spodniach.
    done['sock'] = material(grow(piece(body, lambda c, f: inside(body, f) and .05 < c.z < .24, 'sock'), lambda p: .0035 + .002 * ramp(p.z, .215, .235)), ['sock'])
    for thing in done.values():
        thing.data.shade_smooth()
    return done


def slab(side, source, step, thick, wide):
    thing = sole_slab(side, source, thick, wide)
    step.give(thing)
    return thing


def copy(source, name):
    return piece(source, lambda c, f: True, name)


def inside(body, face):
    marks = INSIDE.setdefault(body.name, set(body['inside']))
    return all(v.index in marks for v in face.verts)


INSIDE = {}


def is_sock(source, face):
    """Skarpety w pliku butów leżą na szarym polu w rogu tekstury."""
    layer = source.data.uv_layers[0].data
    uv = layer[source.data.polygons[face.index].loop_start].uv
    return uv.x > .77 and uv.y < .16


def toes(side, body, step):
    """Przód stopy w skarpecie: gładki, bez palców."""
    marks = set(body['inside'])
    foot = [v.co for v in body.data.vertices if v.index in marks and v.co.x * side > 0 and v.co.z < .1 and v.co.y < -.02]
    front = min(p.y for p in foot)
    rows = []
    for i in range(10):
        k = i / 9
        y = -.03 + (front - .004 + .03) * math.sin(k * math.pi / 2)
        near = [p for p in foot if abs(p.y - max(y, front + .012)) < .013]
        middle = Vector((sum((min(p.x for p in near), max(p.x for p in near))) / 2, y, sum((min(p.z for p in near), max(p.z for p in near))) / 2))
        end = 1 if i < 7 else (1 - min(1, (i - 6) / 3) ** 2) ** .5
        row = []
        for a in (j / 16 * math.tau for j in range(16)):
            way = Vector((math.cos(a), 0, math.sin(a)))
            reach = max((p - middle).x * way.x + (p - middle).z * way.z for p in near)
            row.append(middle + way * (reach * .97 + .0045) * end)
        rows.append(row)
    thing = grid('palce', rows, 'sock', (.8, .02))
    step.give(thing)
    return thing


def around(tree, side, z, angle, lift):
    """Punkt tuż nad cholewką: promień od środka nogi pod kątem (0 = przód)."""
    middle = ankle(side, z)
    way = Vector((math.sin(angle), -math.cos(angle), 0))
    hits = [tree.ray_cast(middle + way * .2, -way)[0]]
    return hits[0] + way * lift if hits[0] else middle + way * (.075 + lift)


def tree_of(thing):
    bpy.context.view_layer.update()
    return BVHTree.FromObject(thing, bpy.context.evaluated_depsgraph_get())


def buckles(leg, high):
    """Trzy pasy z klamrami po zewnętrznej stronie buta crossowego."""
    parts, tree = [], tree_of(high)
    for side in (-1, 1):
        for z in (.15, .225, .30):
            turns = [k / 20 * math.tau for k in range(20)]
            parts.append(grid('pas', [[around(tree, side, z + h, a, out) for a in turns] for h, out in ((-.012, -.003), (-.011, .0035), (.011, .0035), (.012, -.003))], 'strap', (.45, .3)))
            middle = around(tree, side, z, side * math.pi / 2, .005)
            half = Vector((.004, .017, .015))
            rows = [[middle + Vector((x * half.x * side, y * half.y * k, h * half.z * k)) for y, h in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for x, k in ((-1, 1), (1, 1), (1.6, .7), (1.6, .02))]
            parts.append(grid('klamra', rows, 'sole', (.02, .02)))
    for thing in parts:
        leg.give(thing)
    return parts


def shins(leg, high):
    """Sztywna płyta z przodu buta crossowego."""
    parts, tree = [], tree_of(high)
    for side in (-1, 1):
        rows = [[around(tree, side, z, half * (k / 5 - 1), .006 if 0 < k < 10 else .001) for k in range(11)]
                for z, half in ((.125, .3), (.15, .62), (.21, .8), (.28, .85), (.34, .72), (.366, .4))]
        parts.append(grid('piszczel', rows, 'strap', (.45, .3), loop=False))
        leg.give(parts[-1])
    return parts


def laces(leg, upper):
    """Sznurówki wysokich butów: paski w poprzek cholewki."""
    parts, tree = [], tree_of(upper)
    for side in (-1, 1):
        for z in (.112, .125, .138, .151):
            rows = [[around(tree, side, z + h, a, lift) for a in (-.6 + k / 5 for k in range(7))] for h, lift in ((-.0035, 0), (-.002, .003), (.002, .003), (.0035, 0))]
            parts.append(grid('sznurówka', rows, 'strap', (.45, .3), loop=False))
    for thing in parts:
        leg.give(thing)
    return parts
