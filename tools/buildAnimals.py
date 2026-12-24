"""Blender 5.3 --background --python-exit-code 1 --python tools/buildAnimals.py -- [nazwy]
Uruchom w katalogu gry. Buduje psy na smyczy i gołębia: assets/animals/<nazwa>.glb. Kształty: tools/animals/shapes.py."""
import math
import sys
from pathlib import Path
import bpy
import numpy as np
from mathutils import Vector, noise

for folder in ('tools/people', 'tools/animals'):
    sys.path.insert(0, str(Path(folder).resolve()))
from motion import FPS, animate, curve, set_pose, spin
from shapes import ball, dog, gap, join, melt, paint, part_of, pigeon, points_of

names = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
rgb = lambda color: np.array(list(color.to_bytes(3, 'big'))) / 255

DOGS = {
    'labrador': dict(shape=dict(ears='down', tail='out'), size=1, base=0xb98a4c, light=0xdcc194, dark=0x9a6c36, face=0xc99c5e),
    'owczarek': dict(shape=dict(ears='up', tail='down', fluff=1.08, muzzle=1.12), size=1.06, base=0x8a5a2f, light=0xb48a5a, dark=0x211b18, face=0x2b211c, saddle=True),
    'terier': dict(shape=dict(ears='tip', tail='up', fluff=1.12, muzzle=.8, legs=.86), size=.56, base=0xe9e3d6, light=0xf4f0e8, dark=0x8a5630, face=0xe9e3d6, patches=True, shag=.006),
}
# Kąty łap co 10% cyklu, od postawienia łapy: do przodu = plus. Zgięcie = ile łapa jest podkurczona.
FRONT = [32, 24, 14, 4, -8, -18, -25, -8, 18, 32]
REAR = [29, 23, 14, 5, -5, -15, -26, -11, 14, 28]
FOLD = [2, 4, 3, 2, 3, 9, 34, 50, 30, 8]
START = dict(rear_l=0, front_l=.25, rear_r=.5, front_r=.75)  # kolejność łap w chodzie


def rough(points, scale):
    return np.array([noise.noise(Vector(p) * scale) for p in points])


def coat(points, parts, look):
    """Kolor sierści: jaśniejszy brzuch i łapy, ciemniejsze uszy, u owczarka czaprak, u teriera łaty."""
    base, light, dark, face = (rgb(look[k]) for k in ('base', 'light', 'dark', 'face'))
    back = points[:, 2].max() * .55
    out = np.tile(base, (len(points), 1))
    down = np.clip((back * 1.25 - points[:, 2]) / back, 0, 1)[:, None]
    out = out * (1 - .7 * down) + light * .7 * down
    for i, part in enumerate(parts):
        z, soft = points[i, 2], .5 + .5 * noise.noise(Vector(points[i]) * 9)
        if part == 'ear':
            out[i] = dark
        elif part in ('muzzle', 'head'):
            out[i] = face if part == 'muzzle' or look.get('saddle') and soft > .55 else out[i]
        elif look.get('saddle') and part in ('body', 'neck', 'tail') and z + .05 * soft > back * 1.22:
            out[i] = dark * (.8 + .5 * soft)
        elif look.get('patches') and part in ('body', 'tail') and noise.noise(Vector(points[i]) * 6 + Vector((3, 1, 7))) > .12:
            out[i] = dark
    if look.get('patches'):  # łata wokół oka
        eye = parts == 'head'
        out[eye & (points[:, 0] > .01)] = dark
    tip = points[:, 1].min()
    out[(points[:, 1] < tip + .024) & (points[:, 2] > np.median(points[points[:, 1] < tip + .03, 2]) - .004)] = rgb(0x17120f)  # nos
    return out * (1 + .10 * rough(points, 60) + .10 * rough(points, 14))[:, None]


def skeleton(j):
    """Szkielet psa: pelvis jest korzeniem, żeby pasował do animate() z tools/people/motion.py."""
    up, z = (lambda *p: Vector((p[0], p[1], p[2] - j['drop']))), (lambda v: v * j['legs'])
    bones = [('pelvis', None, up(0, .28, .45), up(0, .02, .45)), ('spine', 'pelvis', up(0, .02, .45), up(0, -.19, .46)),
             ('neck', 'spine', up(0, -.19, .47), up(0, -.32, .625)), ('head', 'neck', up(0, -.32, .64), up(0, -.53, .63)),
             ('tail_1', 'pelvis', j['tail'][0], j['tail'][1]), ('tail_2', 'tail_1', j['tail'][1], j['tail'][2])]
    for s, x in (('l', 1), ('r', -1)):
        bones += [('arm_' + s, 'spine', up(x * .062, -.175, .40), Vector((x * .072, -.125, z(.285)))),
                  ('fore_' + s, 'arm_' + s, Vector((x * .072, -.125, z(.285))), Vector((x * .068, -.15, z(.115)))),
                  ('hand_' + s, 'fore_' + s, Vector((x * .068, -.15, z(.115))), Vector((x * .068, -.18, .02))),
                  ('thigh_' + s, 'pelvis', up(x * .056, .265, .42), Vector((x * .076, .195, z(.285)))),
                  ('shin_' + s, 'thigh_' + s, Vector((x * .076, .195, z(.285))), Vector((x * .073, .315, z(.155)))),
                  ('foot_' + s, 'shin_' + s, Vector((x * .073, .315, z(.155))), Vector((x * .073, .275, .02)))]
    data = bpy.data.armatures.new('pies')
    rig = bpy.data.objects.new('pies', data)
    bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    for name, parent, head, tail in bones:
        bone = data.edit_bones.new(name)
        bone.head, bone.tail = head, tail
        bone.parent = data.edit_bones[parent] if parent else None
    bpy.ops.object.mode_set(mode='OBJECT')
    return rig


def attach(thing, rig):
    """Wagi kości z odległości. Łapy nie ciągną siatki po drugiej stronie ciała."""
    p = points_of(thing)
    near = []
    for bone in rig.data.bones:
        far = gap(p, bone.head_local, bone.tail_local) + .004
        side = 1 if bone.name.endswith('_l') else -1 if bone.name.endswith('_r') else 0
        near.append(np.where(side * p[:, 0] < -.004, 9, far) if side else far)
    weights = np.array(near) ** -5.0
    weights[weights < np.sort(weights, axis=0)[-4]] = 0
    weights /= weights.sum(0)
    for bone, row in zip(rig.data.bones, weights):
        group = thing.vertex_groups.new(name=bone.name)
        for i in np.nonzero(row > .01)[0]:
            group.add([int(i)], float(row[i]), 'REPLACE')
    thing.parent = rig
    thing.modifiers.new('kości', 'ARMATURE').object = rig


def walk(t, d):
    beat = math.sin(2 * math.tau * t)
    turns = {'pelvis': spin((0, 1, 0), 2 * math.sin(math.tau * t)), 'spine': spin((0, 0, 1), 2 * math.cos(math.tau * t))}
    turns['neck'] = spin((1, 0, 0), 4 + 3 * beat)
    turns['head'] = spin((1, 0, 0), 2 + 1.5 * beat)
    turns['tail_1'] = spin((0, 0, 1), 12 * math.sin(math.tau * t))
    turns['tail_2'] = spin((0, 0, 1), 22 * math.sin(math.tau * t - .6))
    for s in 'lr':
        reach, fold = curve(FRONT, t - START['front_' + s]), curve(FOLD, t - START['front_' + s])
        turns['arm_' + s] = spin((1, 0, 0), -reach + fold * .15)
        turns['fore_' + s] = spin((1, 0, 0), -reach - fold * .45)
        turns['hand_' + s] = spin((1, 0, 0), -reach * .5 + fold * 1.1)
        reach, fold = curve(REAR, t - START['rear_' + s]), curve(FOLD, t - START['rear_' + s])
        turns['thigh_' + s] = spin((1, 0, 0), -reach - fold * .25)
        turns['shin_' + s] = spin((1, 0, 0), -reach + fold * .55)
        turns['foot_' + s] = spin((1, 0, 0), -reach * .6 - fold * .1)
    return turns


def idle(t, d):
    """Stoi, rozgląda się i merda ogonem."""
    look = math.sin(math.tau * t)
    turns = {'neck': spin((0, 0, 1), 12 * look) @ spin((1, 0, 0), 1.5 * math.sin(3 * math.tau * t))}
    turns['head'] = spin((0, 0, 1), 26 * look) @ spin((1, 0, 0), 3 * math.sin(2 * math.tau * t))
    turns['tail_1'] = spin((0, 0, 1), 16 * math.sin(9 * math.tau * t))
    turns['tail_2'] = spin((0, 0, 1), 28 * math.sin(9 * math.tau * t - .7))
    for part in ('arm_', 'fore_', 'hand_', 'thigh_', 'shin_', 'foot_'):
        for s in 'lr':
            turns[part + s] = spin((1, 0, 0), 0)
    return turns


def material(name, roughness):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    nodes.clear()
    shader, out, tone = nodes.new('ShaderNodeBsdfPrincipled'), nodes.new('ShaderNodeOutputMaterial'), nodes.new('ShaderNodeVertexColor')
    tone.layer_name = 'Color'
    shader.inputs['Roughness'].default_value = roughness
    links.new(tone.outputs[0], shader.inputs['Base Color'])
    links.new(shader.outputs[0], out.inputs['Surface'])
    return mat


def build_dog(name, look):
    list_, joints = dog(**look['shape'])
    thing = melt(list_, .0085, 5, 2300, look.get('shag', 0))
    p = points_of(thing)
    parts = np.array([i['part'] for i in list_])[part_of(p, list_)]
    paint(thing, coat(p, parts, look))
    drop = joints['drop']
    eyes = [ball((x * .036, -.452, .690 - drop), .0105, rgb(0x1a100b)) for x in (1, -1)]
    thing = join([thing, *eyes])
    thing.name = thing.data.name = name
    thing.data.materials.clear()
    thing.data.materials.append(material('siersc', .85))
    rig = skeleton(joints)
    attach(thing, rig)
    soles = {part + s: [(x * .07, y, 0) for y in ys] for s, x in (('l', 1), ('r', -1)) for part, ys in (('hand_', (-.14, -.21)), ('foot_', (.31, .24)))}
    seconds = 1
    spots = []
    for t in (.10, .45):  # o ile cofa się przednia łapa, która stoi na ziemi
        set_pose(rig, walk(t + START['front_l'], None))
        bpy.context.view_layer.update()
        spots.append(rig.pose.bones['hand_l'].tail.y)
    rig['speed'] = round((spots[1] - spots[0]) / (.35 * seconds) * look['size'], 3)
    rig['neck'] = round((.55 - drop) * look['size'], 3)  # wysokość obroży
    actions = [animate(rig, soles, 'Walk', walk, seconds, None), animate(rig, soles, 'Idle', idle, 6, None)]
    rig.animation_data.action = None
    for action in actions:
        track = rig.animation_data.nla_tracks.new()
        track.name = action.name
        track.strips.new(action.name, 0, action)
    rig.scale = (look['size'],) * 3
    print(f"{name}: {len(thing.data.polygons)} ścian, chód {rig['speed']} m/s, wysokość {p[:, 2].max() * look['size']:.2f} m")


def build_pigeon():
    grey, dark, green, purple = (rgb(c) for c in (0x8b939c, 0x4c535c, 0x3f6e5c, 0x6d4f72))
    mat = material('piora', .55)

    def done(thing, name):
        thing.name = thing.data.name = name
        thing.data.materials.clear()
        thing.data.materials.append(mat)
        return thing

    list_ = pigeon()
    body = melt(list_, .005, 4, 420)
    p = points_of(body)
    tones = np.tile(grey, (len(p), 1))
    neck = np.clip((p[:, 2] - .125) / .03, 0, 1)[:, None]
    shine = (.5 + .5 * np.sin(p[:, 2] * 190 + p[:, 0] * 60))[:, None]
    tones = tones * (1 - neck) + (green * shine + purple * (1 - shine)) * neck
    tones[p[:, 2] > .176] = dark
    tones[p[:, 1] > .075] = dark * 1.15
    paint(body, tones)
    extra = [ball((x * .0185, -.096, .190), .0042, rgb(0xd9702c)) for x in (1, -1)]
    beak = melt([dict(a=Vector((0, -.108, .183)), b=Vector((0, -.128, .178)), ra=.0065, rb=.003, flat=.8)], .002, 1, 40)
    paint(beak, np.tile(rgb(0x3a3633), (len(beak.data.vertices), 1)))
    legs = []
    for x in (1, -1):
        for a, b, r in (((.017, .002, .075), (.02, -.004, .004), .0036), ((.02, -.004, .004), (.023, -.034, .003), .003), ((.02, -.004, .004), (.018, .018, .003), .0025)):
            leg = melt([dict(a=Vector((x * a[0], *a[1:])), b=Vector((x * b[0], *b[1:])), ra=r, rb=r * .8, flat=1)], .0022, 1, 36)
            paint(leg, np.tile(rgb(0xb5524c), (len(leg.data.vertices), 1)))
            legs.append(leg)
    done(join([body, *extra, beak, *legs]), 'body')
    fan = plate([(-.018, .085), (.018, .085), (.040, .165), (-.040, .165)], .092, .083, lambda x, y: dark if y > .145 else grey * .92)
    done(fan, 'tail')
    # Złożone skrzydła leżą na bokach, rozłożone są płaskie i obracają się przy ciele.
    folded = [melt([dict(a=Vector((x * .036, -.035, .118)), b=Vector((x * .022, .095, .102)), ra=.030, rb=.012, flat=.35)], .004, 3, 130) for x in (1, -1)]
    for wing in folded:
        q = points_of(wing)
        bars = (np.abs(q[:, 1] - .028) < .007) | (np.abs(q[:, 1] - .052) < .007)
        paint(wing, np.where((bars | (q[:, 1] > .082))[:, None], dark * .8, grey * 1.06))
    done(join(folded), 'folded')
    for x, name in ((1, 'wing_l'), (-1, 'wing_r')):
        ring = [(0, -.045), (.10, -.062), (.20, -.038), (.30, .022), (.24, .052), (.15, .062), (.07, .070), (0, .062)]
        wing = plate([(x * u, v) for u, v in ring], 0, 0, lambda u, v: dark if abs(u) > .20 or v > .048 else grey * 1.08)
        wing.location = (x * .022, -.005, .128)
        done(wing, name)


def plate(ring, z0, z1, tone):
    """Cienka płytka z obrysu (skrzydło, ogon), pocięta na trójkąty od środka."""
    mesh = bpy.data.meshes.new('piora')
    low, high = min(v for _, v in ring), max(v for _, v in ring)
    at = lambda u, v: (u, v, z0 + (z1 - z0) * (v - low) / (high - low))
    middle = tuple(sum(c) / len(ring) for c in zip(*ring))
    dots = [at(*middle)] + [at(*p) for p in ring]
    n = len(ring)
    mesh.from_pydata(dots, [], [(0, i + 1, (i + 1) % n + 1) for i in range(n)])
    thing = bpy.data.objects.new('piora', mesh)
    bpy.context.collection.objects.link(thing)
    paint(thing, np.array([tone(p[0], p[1]) for p in dots]))
    return thing


for name in names or [*DOGS, 'golab']:
    bpy.ops.wm.read_homefile(use_empty=True)
    bpy.context.scene.render.fps = FPS
    if name == 'golab':
        build_pigeon()
    else:
        build_dog(name, DOGS[name])
    bpy.ops.export_scene.gltf(filepath=str(Path(f'assets/animals/{name}.glb').resolve()), export_format='GLB', export_extras=True, export_yup=True,
                              export_vertex_color='ACTIVE', export_animation_mode='NLA_TRACKS', export_optimize_animation_size=True, export_frame_step=2, export_skins=True)
