"""Skóra, dłonie, rękawiczki, włosy i broda gracza."""
import bpy
from mathutils import Vector, noise
from mathutils.kdtree import KDTree
from base import grow, piece, ramp, rigid
from feet import inside
from human import thin
from wear import along_arm, material

WRIST = .545  # metry od barku, gdzie zaczyna się dłoń


def body_parts(things, fist):
    body = things['body']
    real = lambda f: inside(body, f)
    done = {}
    head = material(piece(body, lambda c, f: real(f) and c.z > 1.42 and abs(c.x) < .115 and (c.z > 1.47 or abs(c.x) < .09), 'head'), ['skin'])
    grow(head, lambda p: -.006 * ramp(p.z, 1.52, 1.45))  # dół szyi chowa się pod ubraniem
    done['arms'] = material(piece(body, lambda c, f: real(f) and abs(c.x) > .11 and c.z > 1.05 and along_arm(c)[0] < WRIST + .03, 'arms'), ['skin'])
    grow(done['arms'], lambda p: -.006 * ramp(abs(p.x), .2, .15))
    done['shins'] = material(piece(body, lambda c, f: real(f) and .19 < c.z < .64, 'shins'), ['skin'])
    grow(done['shins'], lambda p: -.006 * ramp(p.z, .57, .62))
    for name in ('arms', 'shins'):
        thin(done[name], 1500)
    thin(head, 3300)
    done['face'] = head

    # Dłonie i rękawiczki mają dwa kształty: luźny i zaciśnięty na gripie.
    hand = lambda c, f: real(f) and along_arm(c)[0] > WRIST - .012 and abs(c.x) > .4
    done['hands'] = with_fist(body, hand, fist, 'hands', 'skin', lambda p: 0)
    # Rękawiczka z ochraniaczem na kostkach.
    glove = with_fist(body, hand, fist, 'gloves', 'glove', lambda p: .0028 + .004 * ramp(along_arm(p)[0], WRIST + .012, WRIST - .008))
    done['gloves'] = guard(glove)
    return done


def with_fist(body, hand, fist, name, mat, lift):
    """Dłoń z drugim kształtem 'fist'. Odchudzona siatka bierze przesunięcia z najbliższych punktów pełnej."""
    thing = material(grow(piece(body, hand, name), lift), [mat])
    closed = body.copy()
    closed.data = body.data.copy()
    closed.data.vertices.foreach_set('co', fist.ravel())
    closed.data.update()
    bpy.context.collection.objects.link(closed)
    used = {v for f in body.data.polygons if hand(f.center, Face(body, f)) for v in f.vertices}
    ends = {v: (closed.data.vertices[v].co + closed.data.vertices[v].normal * lift(body.data.vertices[v].co)) for v in used}
    starts = {v: body.data.vertices[v].co + body.data.vertices[v].normal * lift(body.data.vertices[v].co) for v in used}
    tree = KDTree(len(used))
    for v, p in starts.items():
        tree.insert(p, v)
    tree.balance()
    thin(thing, 3400)
    thing.shape_key_add(name='Basis')
    key = thing.shape_key_add(name='fist')
    for v, point in zip(thing.data.vertices, key.data):
        near = tree.find_n(v.co, 3)
        whole = sum(1 / (far + 1e-5) for _, _, far in near)
        point.co = v.co + sum(((ends[i] - starts[i]) / (far + 1e-5) for _, i, far in near), Vector()) / whole
    bpy.data.objects.remove(closed)
    return thing


class Face:
    """Ściana siatki z listą punktów, jak w bmesh."""
    def __init__(self, thing, polygon):
        self.index, self.verts = polygon.index, [thing.data.vertices[i] for i in polygon.vertices]


def guard(glove):
    """Twardy ochraniacz na wierzchu dłoni: te same ściany, wyżej i w drugim materiale."""
    glove.data.materials.append(bpy.data.materials.get('guard') or bpy.data.materials.new('guard'))
    for f in glove.data.polygons:
        c = Vector((abs(f.center.x), f.center.y, f.center.z))
        s = along_arm(c)[0]
        n = Vector((abs(f.normal.x) if f.center.x * f.normal.x > 0 else -abs(f.normal.x), f.normal.y, f.normal.z))
        if .60 < s < .655 and n.dot(BACK) > .72:
            f.material_index = 1
    return glove


BACK = Vector((.55, -.25, .8)).normalized()  # wierzch lewej dłoni w pozie do ubierania


def hairs(things):
    done = {}
    for name in ('short', 'curly', 'long', 'tail'):
        done['hair-' + name] = material(piece(things['hair-' + name], lambda c, f: True, 'hair-' + name), ['hair-' + name])
    for thing in done.values():
        thin(thing, 2600)
    curly = done['hair-curly']
    done['hair-afro'] = material(piece(curly, lambda c, f: True, 'hair-afro'), ['hair-curly'])
    middle = Vector((0, -.05, 1.68))
    for v in done['hair-afro'].data.vertices:
        out = v.co - middle
        v.co = middle + out * (1 + .34 * ramp(v.co.y, -.17, -.09)) + Vector((0, .008, .012))
    for v in curly.data.vertices:
        v.co = middle + (v.co - middle) * (1 - .05 * ramp(v.co.z, 1.6, 1.75))
    return done


def beard_and_stubble(things):
    """Jeżyk (też pod irokezem) i broda: skóra głowy podniesiona o kilka milimetrów, w kolorze włosów."""
    body = things['body']
    real = lambda f: inside(body, f)
    scalp = piece(body, lambda c, f: real(f) and c.z > 1.6 and hairline(c), 'hair-buzz')
    material(grow(scalp, lambda p: .0045 + .0012 * noise.noise(p * 260)), ['stubble'])
    beard = piece(body, lambda c, f: real(f) and bearded(c), 'beard')
    material(grow(beard, lambda p: (.007 + .003 * noise.noise(p * 190)) * edge(p)), ['stubble'])
    for thing in (scalp, beard):
        rigid(thing, 'head')
    return {'hair-buzz': scalp, 'beard': beard}


def hairline(c):
    """Nad czołem wysoko, nad uszami niżej, z tyłu do karku."""
    if c.y < -.095:
        return c.z > 1.725 - .02 * ramp(abs(c.x), .03, .06)
    if c.y < -.045:
        return c.z > 1.725 - .055 * ramp(c.y, -.095, -.06)
    return c.z > (1.675 if c.y < -.02 else 1.60) and abs(c.x) < .083


def bearded(c):
    if c.y > -.045 or c.z > 1.645:
        return False
    if c.y > -.09:
        return c.z < 1.64 and c.z > 1.535 and abs(c.x) > .03
    lip = abs(c.x) < .027 and 1.578 < c.z < 1.594
    return 1.53 < c.z < 1.608 + .02 * ramp(abs(c.x), .03, .06) and not lip


def edge(p):
    return .35 + .65 * ramp(p.z, 1.612, 1.595) if abs(p.x) < .05 else .35 + .65 * ramp(p.z, 1.64, 1.61)
