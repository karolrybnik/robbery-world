"""Ciało gracza z MPFB: jedna osoba w pozie do ubierania, z proporcjami z src/riderPose.js i dłonią, która umie chwycić kierownicę.
Praca w metrach, przód to -Y, lewa strona to +X (na koniec wszystko obraca się przodem do +Y, czyli -Z w grze)."""
import math
import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector
from mathutils.kdtree import KDTree
from human import FINGERS, HumanService, KEEP, asset, create
from looks import body
from motion import set_pose, spin

LOOK = dict(body=body(1, .42, .45, .55, .62), skin='young_caucasian_male', eyes='blue', hair='short02', brows='eyebrow006',
            face={'head-oval': .5, 'chin-prominent-incr': .3, 'nose-scale-horiz-decr': .3}, suit='male_casualsuit02', shoes='shoes05')
# Długości kości jak BODY w src/riderPose.js.
LENGTH = {'thigh': .43, 'calf': .43, 'upperarm': .29, 'lowerarm': .27}
GROW = 1.045  # z 1,71 m na 1,79 m
HAIRS = {'short': 'short02', 'curly': 'afro01', 'long': 'long01', 'tail': 'ponytail01'}


def fingers(rig, bends, thumb):
    """Zgięcie palców: bends = kąty trzech stawów, thumb = 0 luźno, 1 kciuk obejmuje gryp od spodu."""
    bones, turns = rig.data.bones, {}
    way = lambda name: (bones[name].tail_local - bones[name].head_local).normalized()
    for s in 'lr':
        for finger, more in (('index', .95), ('middle', 1), ('ring', 1.03), ('pinky', 1.05)):
            axis = way(f'{finger}_01_{s}').cross(way(f'{finger}_03_{s}')).normalized()
            angle = 0
            for joint, bend in zip(('01', '02', '03'), bends):
                angle += bend * more
                turns[f'{finger}_{joint}_{s}'] = spin(axis, angle)
        across = (bones['index_01_' + s].head_local - bones['pinky_01_' + s].head_local).normalized()
        ahead = (bones['middle_01_' + s].head_local - bones['hand_' + s].head_local).normalized()
        palm = across.cross(ahead).normalized()
        if palm.dot(way(f'middle_03_{s}') - way(f'middle_01_{s}')) < 0:
            palm = -palm
        for joint, (a, p, c) in (('01', (.62, .74, .28)), ('02', (.86, .42, -.22)), ('03', (.86, -.1, -.5))):
            now = way(f'thumb_{joint}_{s}')
            target = now.lerp((ahead * a + palm * p + across * c).normalized(), thumb).normalized()
            turns[f'thumb_{joint}_{s}'] = now.rotation_difference(target)
    return turns


def spots(thing):
    """Punkty siatki po ruchu kości."""
    bpy.context.view_layer.update()
    mesh = thing.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    data = np.empty(len(mesh.vertices) * 3, np.float32)
    mesh.vertices.foreach_get('co', data)
    return data.reshape(-1, 3)


def settle(thing, points):
    """Siatka zostaje w podanych punktach, bez suwaków kształtu i modyfikatorów."""
    if thing.data.shape_keys:
        thing.shape_key_clear()
    thing.modifiers.clear()
    thing.data.vertices.foreach_set('co', points.ravel())
    thing.data.update()


def only_kept_bones(thing):
    names = {g.index: g.name for g in thing.vertex_groups}
    for s in 'lr':
        hand = thing.vertex_groups.get('hand_' + s) or thing.vertex_groups.new(name='hand_' + s)
        for v in thing.data.vertices:
            extra = sum(g.weight for g in v.groups if names.get(g.group, '').split('_')[0] in FINGERS and names[g.group].endswith('_' + s))
            if extra:
                hand.add([v.index], extra, 'ADD')
    for g in list(thing.vertex_groups):
        if g.name not in KEEP:
            thing.vertex_groups.remove(g)


def make():
    """Oddaje (szkielet, części): części to siatki w pozie spoczynkowej, body ma też punkty 'fist' (zaciśnięta dłoń)."""
    rig, parts = create(LOOK)
    base = parts['body'][0]
    add = lambda kind, name, label: HumanService.add_mhclo_asset(asset(kind, name, '*.mhclo'), base, asset_type=label, subdiv_levels=0)
    things = {'body': base, 'long': parts['suit'][0], 'shoes': parts['shoes'][0], 'eyes': parts['eyes'][0], 'brows': parts['brows'][0], 'lashes': parts['lashes'][0],
              'hair-short': parts['hair'][0], 'tee': add('clothes', 'male_casualsuit04', 'Clothes')}
    for name, source in HAIRS.items():
        if name != 'short':
            things['hair-' + name] = add('hair', source, 'Hair')
    for m in list(base.modifiers):
        if m.type == 'MASK':
            base.modifiers.remove(m)
    inside = {v.index for v in base.data.vertices if any(g.group == base.vertex_groups['body'].index and g.weight > .5 for g in v.groups)}

    # Naturalnie zgięte palce, wydłużone kości i zaciśnięta pięść.
    for bone in rig.data.bones:
        bone.inherit_scale = 'NONE'
    for name, length in LENGTH.items():
        for s in 'lr':
            rig.pose.bones[f'{name}_{s}'].scale = (1, length / GROW / rig.data.bones[f'{name}_{s}'].length, 1)
    set_pose(rig, fingers(rig, (16, 24, 16), .1))
    calm = {name: spots(thing) for name, thing in things.items()}
    set_pose(rig, fingers(rig, (52, 82, 52), 1))
    fist = spots(base)
    joint = lambda name: rig.pose.bones[name].head.copy()
    # Środek i kierunek tunelu w pięści, przez który przechodzi gryp (lewa dłoń).
    grip = sum((joint(f'{f}_02_l') + (joint('hand_l') * .3 + joint(f'{f}_01_l') * .7) + joint(f'{f}_03_l') * 1.6 for f in FINGERS[:4]), Vector()) / 14.4
    across = (joint('index_01_l') - joint('pinky_01_l')).normalized()
    set_pose(rig, fingers(rig, (16, 24, 16), .1))
    bpy.context.view_layer.update()
    heads = {b.name: (b.head.copy(), b.tail.copy()) for b in rig.pose.bones if b.name in KEEP or b.name == 'Root'}
    low = calm['shoes'][:, 2].min()
    place = lambda p: (p - np.array([0, 0, low], np.float32)) * GROW
    for name, thing in things.items():
        settle(thing, place(calm[name]))
        only_kept_bones(thing)
        thing.data.materials.clear()
    things['body']['inside'] = sorted(inside)
    things['jeans'], things['long'] = loose_parts(things['long'])
    things['tee'] = loose_parts(things['tee'])[1]
    bones(rig, {name: tuple(Vector(place(np.array(p, np.float32))) for p in ends) for name, ends in heads.items()})
    rig['grip'], rig['across'] = [float(v) for v in place(np.array(grip, np.float32))], list(across)
    return rig, things, place(fist)


def bones(rig, ends):
    """Szkielet w tej samej pozie co siatki: tylko potrzebne kości."""
    for bone in rig.pose.bones:
        bone.rotation_quaternion, bone.location, bone.scale = Quaternion(), Vector(), (1, 1, 1)
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    for bone in list(rig.data.edit_bones):
        if bone.name not in ends:
            rig.data.edit_bones.remove(bone)
            continue
        bone.use_connect = False
    for bone in rig.data.edit_bones:
        bone.head, bone.tail = ends[bone.name]
        if not bone.parent:
            bone.head, bone.tail = (0, 0, 0), (0, .1, 0)
        bone.roll = 0
    bpy.ops.object.mode_set(mode='OBJECT')


class Weights:
    """Przenosi wagi kości z siatki źródłowej na nowe części: każdy punkt idzie za najbliższym punktem źródła."""

    def __init__(self, source, chosen=None):
        self.names = {g.index: g.name for g in source.vertex_groups}
        self.verts = [v for v in source.data.vertices if chosen is None or v.index in chosen]
        self.tree = KDTree(len(self.verts))
        for i, v in enumerate(self.verts):
            self.tree.insert(v.co, i)
        self.tree.balance()

    def at(self, point, near=4):
        total = {}
        for _, i, far in self.tree.find_n(point, near):
            for g in self.verts[i].groups:
                name = self.names[g.group]
                total[name] = total.get(name, 0) + g.weight / (far + .004)
        whole = sum(total.values()) or 1
        return {name: w / whole for name, w in total.items()}

    def give(self, thing, near=4):
        for g in list(thing.vertex_groups):
            thing.vertex_groups.remove(g)
        for v in thing.data.vertices:
            for name, w in self.at(v.co, near).items():
                if w > .01:
                    (thing.vertex_groups.get(name) or thing.vertex_groups.new(name=name)).add([v.index], w, 'REPLACE')


def rigid(thing, bone):
    for g in list(thing.vertex_groups):
        thing.vertex_groups.remove(g)
    thing.vertex_groups.new(name=bone).add(range(len(thing.data.vertices)), 1, 'REPLACE')


def piece(source, keep, name):
    """Kopia siatki, w której zostają ściany spełniające keep(środek, ściana)."""
    thing = source.copy()
    thing.data = source.data.copy()
    thing.name = thing.data.name = name
    bpy.context.collection.objects.link(thing)
    bm = bmesh.new()
    bm.from_mesh(thing.data)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if not keep(f.calc_center_median(), f)], context='FACES')
    bm.to_mesh(thing.data)
    bm.free()
    return thing


def loose_parts(thing):
    """Osobne kawałki siatki, od najniższego: spodnie i góra."""
    linked = {}
    for f in thing.data.polygons:
        for v in f.vertices:
            linked.setdefault(v, set()).update(f.vertices)
    left, groups = set(linked), []
    while left:
        stack, group = [left.pop()], set()
        while stack:
            v = stack.pop()
            group.add(v)
            fresh = linked[v] & left
            left -= fresh
            stack += fresh
        groups.append(group)
    groups.sort(key=lambda g: sum(thing.data.vertices[v].co.z for v in g) / len(g))
    return [piece(thing, lambda c, f: f.verts[0].index in group, thing.name + str(i)) for i, group in enumerate(groups)]


def grow(thing, amount):
    """Przesuwa punkty wzdłuż normalnych o amount(punkt)."""
    normals = [v.normal.copy() for v in thing.data.vertices]
    for v, n in zip(thing.data.vertices, normals):
        v.co += n * amount(v.co)
    thing.data.update()
    return thing


def ramp(v, a, b):
    k = max(0, min(1, (v - a) / (b - a)))
    return k * k * (3 - 2 * k)
