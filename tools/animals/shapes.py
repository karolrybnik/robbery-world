"""Bryły zwierząt: ciało układa się z kul wzdłuż odcinków, które Blender stapia w jedną gładką siatkę.
Miary w metrach dla psa o wysokości 57 cm w kłębie. Przód to -Y, prawa strona pary ma ujemne x."""
import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector, noise


def limb(part, a, b, ra, rb, flat=1):
    """Odcinek ciała od a do b o promieniach ra i rb. flat < 1 = węższy w bok (ucho, ogon)."""
    return dict(part=part, a=Vector(a), b=Vector(b), ra=ra, rb=rb, flat=flat)


def pair(part, a, b, ra, rb, flat=1):
    return [limb(part, (s * a[0], *a[1:]), (s * b[0], *b[1:]), ra, rb, flat) for s in (1, -1)]


def dog(ears='down', muzzle=1, tail='down', fluff=1, legs=1):
    """fluff > 1 = więcej sierści, legs < 1 = krótsze nogi."""
    z = lambda v: v * legs  # wszystko poniżej łokcia i kolana
    drop = .43 - (.13 + z(.30))  # o tyle niżej jest tułów na krótszych nogach
    up = lambda p: (p[0], p[1], p[2] - drop)
    f = fluff
    list_ = [
        limb('body', up((0, -.17, .425)), up((0, 0, .425)), .118 * f, .112 * f, .84),
        limb('body', up((0, 0, .43)), up((0, .24, .455)), .110 * f, .088 * f, .88),
        limb('body', up((0, .24, .455)), up((0, .31, .445)), .092 * f, .084 * f, .9),
        limb('neck', up((0, -.19, .47)), up((0, -.315, .615)), .088 * f, .066 * f),
        limb('head', up((0, -.35, .665)), up((0, -.405, .665)), .076, .066, .95),
        limb('muzzle', up((0, -.42, .645)), up((0, -.42 - .115 * muzzle, .628)), .046, .035, .92),
        limb('nose', up((0, -.434 - .115 * muzzle, .642)), up((0, -.438 - .115 * muzzle, .642)), .017, .016),
    ]
    if ears == 'down':
        list_ += pair('ear', up((.066, -.345, .705)), up((.092, -.36, .615)), .024, .034, .42)
    elif ears == 'up':
        list_ += pair('ear', up((.045, -.335, .71)), up((.054, -.335, .778)), .036, .009, .55)
    else:  # klapnięte końcówki
        list_ += pair('ear', up((.05, -.34, .715)), up((.066, -.345, .765)), .032, .022, .5)
        list_ += pair('ear', up((.066, -.345, .765)), up((.078, -.385, .74)), .022, .012, .5)
    list_ += pair('leg', up((.062, -.175, .40)), (.072, -.125, z(.285)), .064 * f, .042 * f)
    list_ += pair('leg', (.072, -.125, z(.285)), (.068, -.150, z(.115)), .040 * f, .026 * f)
    list_ += pair('paw', (.068, -.150, z(.115)), (.068, -.155, .035), .027 * f, .027 * f)
    list_ += pair('paw', (.068, -.160, .030), (.068, -.190, .027), .031, .027)
    list_ += pair('leg', up((.056, .265, .42)), (.076, .195, z(.285)), .086 * f, .056 * f)
    list_ += pair('leg', (.076, .195, z(.285)), (.073, .315, z(.155)), .048 * f, .025 * f)
    list_ += pair('paw', (.073, .315, z(.155)), (.073, .295, .035), .024 * f, .024 * f)
    list_ += pair('paw', (.073, .290, .029), (.073, .255, .026), .029, .026)
    ends = {'down': [(0, .37, .475), (0, .47, .41), (0, .56, .31)], 'out': [(0, .37, .485), (0, .49, .475), (0, .61, .49)], 'up': [(0, .36, .50), (0, .41, .60), (0, .37, .70)]}[tail]
    list_ += [limb('tail', up(ends[0]), up(ends[1]), .036 * f, .034 * f), limb('tail', up(ends[1]), up(ends[2]), .034 * f, .015)]
    joints = dict(drop=drop, legs=legs, tail=[Vector(up(p)) for p in ends])
    return list_, joints


def pigeon():
    list_ = [
        limb('body', (0, -.035, .108), (0, .045, .098), .046, .036, .95),
        limb('body', (0, .045, .100), (0, .10, .092), .034, .018, 1.1),
        limb('neck', (0, -.062, .130), (0, -.082, .172), .030, .021),
        limb('head', (0, -.086, .186), (0, -.090, .186), .0215, .021),
    ]
    return list_


def melt(list_, voxel, smooth, triangles, shag=0):
    """Jedna siatka ze wszystkich odcinków. shag = głębokość nierówności sierści."""
    bm = bmesh.new()
    for item in list_:
        long = (item['b'] - item['a']).length
        n = max(2, int(long / (min(item['ra'], item['rb']) * .3)) + 1)
        for i in range(n):
            t = i / (n - 1)
            r = item['ra'] * (1 - t) + item['rb'] * t
            place = Matrix.Translation(item['a'].lerp(item['b'], t)) @ Matrix.Diagonal((r * item['flat'], r, r, 1))
            bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1, matrix=place)
    mesh = bpy.data.meshes.new('zwierz')
    bm.to_mesh(mesh)
    bm.free()
    thing = bpy.data.objects.new('zwierz', mesh)
    bpy.context.collection.objects.link(thing)
    bpy.context.view_layer.objects.active = thing
    melted = thing.modifiers.new('stapianie', 'REMESH')
    melted.mode, melted.voxel_size = 'VOXEL', voxel
    soft = thing.modifiers.new('gładkie', 'SMOOTH')
    soft.factor, soft.iterations = .5, smooth
    bake(thing)
    if shag:
        for v in thing.data.vertices:
            v.co += v.normal * shag * (noise.noise(v.co * 38) + .6 * noise.noise(v.co * 90))
    cut = thing.modifiers.new('odchudzanie', 'DECIMATE')
    cut.ratio = min(1, triangles / (2 * len(thing.data.polygons)))
    bake(thing)
    thing.data.shade_smooth()
    return thing


def bake(thing):
    graph = bpy.context.evaluated_depsgraph_get()
    mesh = bpy.data.meshes.new_from_object(thing.evaluated_get(graph), depsgraph=graph)
    thing.modifiers.clear()
    thing.data = mesh


def gap(p, a, b):
    """Odległość punktów p (n, 3) od odcinka a-b."""
    a, b = np.array(a), np.array(b)
    way = b - a
    t = np.clip(((p - a) @ way) / max(way @ way, 1e-9), 0, 1)
    return np.linalg.norm(p - a - t[:, None] * way, axis=1)


def points_of(thing):
    p = np.empty(len(thing.data.vertices) * 3)
    thing.data.vertices.foreach_get('co', p)
    return p.reshape(-1, 3)


def part_of(points, list_):
    """Do którego odcinka należy każdy punkt siatki: numer na liście."""
    far = np.array([gap(points, i['a'], i['b']) / max(i['ra'], i['rb']) for i in list_])
    return far.argmin(0)


def paint(thing, colors):
    """colors: tablica (n, 3) barw 0-1 (sRGB) dla wierzchołków."""
    layer = thing.data.color_attributes.new('Color', 'BYTE_COLOR', 'POINT')
    rgba = np.concatenate([np.clip(colors, 0, 1), np.ones((len(colors), 1))], axis=1)
    layer.data.foreach_set('color_srgb', rgba.ravel())
    thing.data.color_attributes.active_color = layer


def ball(at, r, color, name='oko'):
    """Mała kula (oko, nos) w jednym kolorze."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r, matrix=Matrix.Translation(at))
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    thing = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(thing)
    mesh.shade_smooth()
    paint(thing, np.tile(color, (len(mesh.vertices), 1)))
    return thing


def join(things):
    bpy.ops.object.select_all(action='DESELECT')
    for thing in things:
        thing.select_set(True)
    bpy.context.view_layer.objects.active = things[0]
    bpy.ops.object.join()
    return things[0]
