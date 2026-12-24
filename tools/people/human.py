"""Buduje jedną osobę w MPFB, ubiera ją, stawia w naturalnej pozie i skleja w lekki model z jedną teksturą."""
import glob
import bmesh
import bpy
import numpy as np
from mathutils import Vector
from bl_ext.blender_org.mpfb.services import HumanService, LocationService, TargetService
from atlas import islands
from cloth import dress, paint_mask, rgb
from motion import relaxed, set_pose

DATA = LocationService.get_user_data()
FINGERS = ('index', 'middle', 'ring', 'pinky', 'thumb')
# Część → (ile trójkątów zostaje z bliska, z daleka, gęstość tekstury).
SHARE = {'body': (3400, 700, 1.0), 'suit': (2600, 750, 1.0), 'shoes': (620, 160, .75), 'hair': (1700, 420, .6), 'eyes': (90, 40, 1.2),
         'brows': (120, 0, 2.2), 'lashes': (120, 0, 2)}
WAIST = .8  # część ubrania, której środek leży niżej (w metrach), to spodnie


def asset(kind, name, pattern):
    found = sorted(glob.glob(f'{DATA}/{kind}/{name}/{pattern}'))
    return found[0] if found else None


def create(look):
    macro = TargetService.get_default_macro_info_dict()
    macro.update(look['body'])
    basemesh = HumanService.create_human(macro_detail_dict=macro)
    for target, weight in look.get('face', {}).items():  # rysy twarzy: suwaki z katalogu targets dodatku
        for side in (('l-', 'r-') if target.startswith(('cheek', 'eye')) else ('',)):
            path = f"{LocationService.get_mpfb_data('targets')}/{target.split('-')[0]}/{side}{target}.target.gz".replace('/eye/', '/eyes/')
            TargetService.load_target(basemesh, path, weight=weight)
    rig = HumanService.add_builtin_rig(basemesh, 'game_engine')
    parts = {'body': (basemesh, asset('skins', look['skin'], '*diffuse*.png'), None)}

    def add(part, kind, name, label, picture=None):
        thing = HumanService.add_mhclo_asset(asset(kind, name, '*.mhclo'), basemesh, asset_type=label, subdiv_levels=0)
        parts[part] = (thing, picture or asset(kind, name, '*diffuse*.png'), asset(kind, name, '*_normal.png'))

    add('suit', 'clothes', look['suit'], 'Clothes')
    add('shoes', 'clothes', look['shoes'], 'Clothes')
    add('eyes', 'eyes', 'low-poly', 'Eyes', asset('eyes', 'materials', look['eyes'] + '_eye.png'))
    add('brows', 'eyebrows', look.get('brows', 'eyebrow001'), 'Eyebrows', asset('eyebrows', look.get('brows', 'eyebrow001'), '*.png'))
    add('lashes', 'eyelashes', 'eyelashes01', 'Eyelashes', asset('eyelashes', 'eyelashes01', '*.png'))
    if look.get('hat'):
        add('hair', 'clothes', look['hat'], 'Clothes')
    else:
        add('hair', 'hair', look['hair'], 'Hair')
    return rig, parts


def pixels_of(path):
    image = bpy.data.images.load(path)
    w, h = image.size
    data = np.empty(w * h * 4, np.float32)
    image.pixels.foreach_get(data)
    bpy.data.images.remove(image)
    return data.reshape(h, w, 4)[::-1].copy()


def picture(name, data):
    h, w = data.shape[:2]
    image = bpy.data.images.new(name, w, h, alpha=True)
    image.alpha_mode = 'CHANNEL_PACKED'
    image.pixels.foreach_set(data[::-1].astype(np.float32).ravel())
    image.pack()
    return image


def trousers(thing, shape):
    """Maska spodni na teksturze ubrania: wyspy UV, które leżą nisko na ciele."""
    waist = WAIST * min(1, max(v.co.z for v in thing.data.vertices) / 1.4)  # dzieci są niższe
    bm = bmesh.new()
    bm.from_mesh(thing.data)
    uv, found = bm.loops.layers.uv[0], []
    for group in islands(bm, uv):
        if sum(f.calc_center_median().z for f in group) / len(group) < waist:
            for f in group:
                corners = [tuple(l[uv].uv) for l in f.loops]
                found += [(corners[0], corners[i], corners[i + 1]) for i in range(1, len(corners) - 1)]
    bm.free()
    return paint_mask(found, shape)


def band(thing, shape, low, high):
    """Maska poziomego pasa ubrania między dwiema wysokościami (odblaski na tułowiu, rękawach i nogawkach)."""
    bm = bmesh.new()
    bm.from_mesh(thing.data)
    uv, found = bm.loops.layers.uv[0], []
    for f in bm.faces:
        ring = [(l.vert.co.z, l[uv].uv.copy()) for l in f.loops]
        for level, sign in ((low, 1), (high, -1)):  # przycina ścianę z dołu, potem z góry
            cut = []
            for (za, a), (zb, b) in zip(ring, ring[1:] + ring[:1]):
                if (za - level) * sign >= 0:
                    cut.append((za, a))
                if (za - level) * (zb - level) < 0:
                    cut.append((level, a.lerp(b, (level - za) / (zb - za))))
            ring = cut
        found += [(tuple(ring[0][1]), tuple(ring[i][1]), tuple(ring[i + 1][1])) for i in range(1, len(ring) - 1)]
    bm.free()
    return paint_mask(found, shape, 0)


def label(thing, order, picture):
    """Zapisuje w UV, co można w grze przemalować: wyspy góry ubrania przesuwa o 1, spodni o 2, włosów o 3 (tekstura się powtarza,
    więc wygląd się nie zmienia). Zwraca zwykłą jasność tych trzech części, w barwach liniowych."""
    suit, hair = order.index('suit'), order.index('hair')
    bm = bmesh.new()
    bm.from_mesh(thing.data)
    uv = bm.loops.layers.uv['atlas']
    top = max(v.co.z for f in bm.faces if f.material_index == suit for v in f.verts)
    waist = WAIST * min(1, top / 1.4)
    found = {1: [], 2: [], 3: []}
    for group in islands(bm, uv):
        number = group[0].material_index
        if number not in (suit, hair):
            continue
        low = sum(f.calc_center_median().z for f in group) / len(group) < waist
        kind = 3 if number == hair else 2 if low else 1
        for f in group:
            corners = [tuple(l[uv].uv) for l in f.loops]
            found[kind] += [(corners[0], corners[i], corners[i + 1]) for i in range(1, len(corners) - 1)]
            for l in f.loops:
                l[uv].uv.x += kind
    bm.to_mesh(thing.data)
    bm.free()
    w, h = picture.size
    data = np.empty(w * h * 4, np.float32)
    picture.pixels.foreach_get(data)
    data = data.reshape(h, w, 4)[::-1]
    light = np.where(data[..., :3] <= .04045, data[..., :3] / 12.92, ((data[..., :3] + .055) / 1.055) ** 2.4) @ np.array([.2126, .7152, .0722], np.float32)
    tones = []
    for kind in (1, 2, 3):
        mask = paint_mask(found[kind], (h, w), 0) & (data[..., 3] > .5)
        tones.append(round(float(np.median(light[mask])), 4) if mask.any() else 0)
    return tones


def cut_faces(thing, wrong):
    bm = bmesh.new()
    bm.from_mesh(thing.data)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if wrong(f.calc_center_median())], context='FACES')
    bm.to_mesh(thing.data)
    bm.free()


def trim(parts, look):
    """Skarpety schowane w nogawkach nie przebijają, a grzywka kończy się przy brwiach."""
    if look['suit'] != 'female_elegantsuit01':
        cut_faces(parts['shoes'][0], lambda c: c.z > .15)
    if look.get('hat'):
        return
    spots = [v.co for v in parts['eyes'][0].data.vertices]
    front, brow = min(p.y for p in spots), max(p.z for p in spots) + .004
    half = max(p.x for p in spots) + .008
    hair = parts['hair'][0]
    bm = bmesh.new()
    bm.from_mesh(hair.data)
    face = lambda f: any(abs(v.co.x) < half and v.co.y < front + .02 for v in f.verts)
    for plane, normal in (((0, 0, brow), (0, 0, 1)), ((half, 0, 0), (1, 0, 0)), ((-half, 0, 0), (1, 0, 0))):
        near = [f for f in bm.faces if face(f)]
        bmesh.ops.bisect_plane(bm, geom=near + list({e for f in near for e in f.edges} | {v for f in near for v in f.verts}), plane_co=plane, plane_no=normal)
    middle = lambda f: f.calc_center_median()
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if abs(middle(f).x) < half and middle(f).y < front + .02 and middle(f).z < brow], context='FACES')
    bm.to_mesh(hair.data)
    bm.free()


def colored(part, path, look, thing):
    """Tekstura części po przemalowaniu, z cieniem fałd z mapy AO."""
    data = pixels_of(path)
    if part == 'suit':
        shade = asset('clothes', look['suit'], '*_ao.png')
        data[..., :3] = dress(look['suit'], data[..., :3], trousers(thing, data.shape), look.get('top'), look.get('bottom'), look.get('inner'))
        if shade:
            ao = pixels_of(shade)[..., :1]
            if ao.shape[:2] == data.shape[:2]:
                data[..., :3] *= .35 + .65 * ao
        for level in look.get('strips', ()):  # odblask: żółty pas ze srebrnym środkiem
            for half, color in ((.034, 0xd6e021), (.015, 0xe4e8ea)):
                data[band(thing, data.shape, level - half, level + half), :3] = rgb(color)
        data[..., 3] = 1
    elif part == 'hair' and not look.get('hat'):
        light = data[..., :3].mean(-1)
        middle = np.percentile(light[(data[..., 3] > .5) & (light > .09)], 60)  # bez czarnego tła
        data[..., :3] = np.clip(rgb(look['hair_color']) * np.clip((light / middle) ** look.get('hair_contrast', .8), .3, 1.45)[..., None], 0, 1)
    elif part == 'brows':  # brwi w kolorze włosów, trochę ciemniejsze
        data[..., :3] = rgb(look.get('hair_color', 0x8d8780)) * .6
    elif part == 'lashes':
        data[..., :3] = .04
    elif part != 'hair':
        data[..., 3] = 1
    return data


def baked_mesh(thing):
    """Siatka po wszystkich modyfikatorach (ukryte ciało pod ubraniem znika), z wagami kości."""
    graph = bpy.context.evaluated_depsgraph_get()
    mesh = bpy.data.meshes.new_from_object(thing.evaluated_get(graph), preserve_all_data_layers=True, depsgraph=graph)
    thing.modifiers.clear()
    if thing.data.shape_keys:
        thing.shape_key_clear()
    thing.data = mesh


def thin(thing, triangles):
    """Zmniejsza liczbę trójkątów do podanej."""
    now = sum(len(p.vertices) - 2 for p in thing.data.polygons)
    if now <= triangles:
        return
    cut = thing.modifiers.new('odchudzanie', 'DECIMATE')
    cut.ratio = triangles / now
    cut.use_collapse_triangulate = True
    baked_mesh(thing)


def merge_fingers(thing):
    """Palce są już ułożone, więc ich wagi przechodzą na dłoń (mniej kości w grze)."""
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


KEEP = {'pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head'} | {
    f'{b}_{s}' for s in 'lr' for b in ('clavicle', 'upperarm', 'lowerarm', 'hand', 'thigh', 'calf', 'foot', 'ball')}


def rest_in_pose(rig, things):
    """Naturalna postawa staje się pozycją spoczynkową szkieletu."""
    set_pose(rig, relaxed(rig))
    bpy.context.view_layer.update()
    for thing in things:
        baked_mesh(thing)
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode='POSE')
    bpy.ops.pose.armature_apply(selected=False)
    bpy.ops.object.mode_set(mode='EDIT')
    for bone in list(rig.data.edit_bones):
        if bone.name not in KEEP and bone.name != 'Root':
            rig.data.edit_bones.remove(bone)
    bpy.ops.object.mode_set(mode='OBJECT')
    # Stopy na ziemi: cała postać w dół albo w górę o tyle samo.
    low = min(v.co.z for thing in things for v in thing.data.vertices)
    for thing in things:
        merge_fingers(thing)
        for v in thing.data.vertices:
            v.co.z -= low
    bpy.ops.object.mode_set(mode='EDIT')
    for bone in rig.data.edit_bones:
        if not bone.parent:
            bone.head.z = bone.tail.z = 0
            continue
        bone.use_connect = False
    for bone in rig.data.edit_bones:
        if bone.parent:
            bone.head.z -= low
            bone.tail.z -= low
    bpy.ops.object.mode_set(mode='OBJECT')


def join(things, name):
    copies = []
    for thing in things:
        copy = thing.copy()
        copy.data = thing.data.copy()
        bpy.context.collection.objects.link(copy)
        copies.append(copy)
    bpy.ops.object.select_all(action='DESELECT')
    for copy in copies:
        copy.select_set(True)
    bpy.context.view_layer.objects.active = copies[0]
    bpy.ops.object.join()
    done = bpy.context.view_layer.objects.active
    done.name = done.data.name = name
    return done


def sole_points(shoes):
    """Pięta i czubek każdej podeszwy, do trzymania stóp na ziemi w animacji."""
    points = {}
    for s, side in (('l', 1), ('r', -1)):
        low = [v.co for v in shoes.data.vertices if v.co.x * side > 0 and v.co.z < .035]
        front, back = min(p.y for p in low), max(p.y for p in low)
        middle = sum(p.x for p in low) / len(low)
        points['foot_' + s] = [(middle, back - .01, 0), (middle, back * .3 + front * .7, 0)]
        points['ball_' + s] = [(middle, front + .03, .004)]
    return points
