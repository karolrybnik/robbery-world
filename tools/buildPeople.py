"""Blender 5.3 --background --python-exit-code 1 --python tools/buildPeople.py -- [imiona]
Uruchom w katalogu gry. Potrzebny dodatek MPFB z paczką "MakeHuman system assets" (CC0).
Buduje przechodniów Rybnika: assets/people/rybnik/<imię>.glb. Kto jest kim: tools/people/looks.py."""
import sys
from pathlib import Path
import bpy

sys.path.insert(0, str(Path('tools/people').resolve()))
from atlas import bake, final_material, layout, source_material
from duty import carry_pose, hose_pose, kneel_drop, kneel_pose
from human import SHARE, colored, create, join, label, picture, rest_in_pose, sole_points, thin, trim
from looks import PEOPLE
from motion import FPS, animate, idle_pose, walk_pose, walk_speed
from poses import bike_lift, bike_pose, phone_pose, point, sit_drop, sit_pose, talk_pose

names = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []


def build(name, look):
    bpy.ops.wm.read_homefile(use_empty=True)
    bpy.context.scene.render.fps = FPS
    rig, parts = create(look)
    order = [p for p in SHARE if p in parts]
    things = [parts[p][0] for p in order]
    rest_in_pose(rig, things)
    soles = sole_points(parts['shoes'][0])
    trim(parts, look)
    for part, thing in zip(order, things):
        thing.data.materials.clear()
        thing.data.materials.append(source_material(part, picture(part, colored(part, parts[part][1], look, thing)), parts[part][2]))
        thing.data.uv_layers[0].name = 'UVMap'
        thin(thing, SHARE[part][0])
        thing.data.shade_smooth()
    near = join(things, name)
    layout(near, [SHARE[p][2] for p in order], rig.data.bones['neck_01'].tail_local.z)
    color, normal = bake(near, 1024, 512)
    rig['tones'] = label(near, order, color)
    # Wersja z daleka to ta sama osoba po dalszym odchudzeniu, z tą samą teksturą.
    far = near.copy()
    far.data = near.data.copy()
    far.name = far.data.name = name + '-far'
    bpy.context.collection.objects.link(far)
    thin(far, sum(SHARE[p][1] for p in order))
    mat = final_material(color, normal)
    for thing in things:
        bpy.data.objects.remove(thing)
    for thing in (near, far):
        thing.data.materials.clear()
        thing.data.materials.append(mat)
        thing.data.polygons.foreach_set('material_index', [0] * len(thing.data.polygons))
        thing.data.uv_layers.remove(thing.data.uv_layers['UVMap'])
        thing.parent = rig
        thing.modifiers.new('kości', 'ARMATURE').object = rig
        print(f'{thing.name}: {sum(len(p.vertices) - 2 for p in thing.data.polygons)} trójkątów')
    female = look['body']['gender'] < .5
    pace = look.get('slow', 1)
    d = dict(sway=1.5 if female else .9, arms=(.85 if female else 1) * pace, lean=0 if look['body']['age'] < .8 else 5, stride=1.06 * (pace * .6 + .4))
    seconds = (.99 if female else 1.04) / (pace * .5 + .5)
    seconds = round(seconds * FPS / 2) * 2 / FPS  # parzysta liczba klatek, bo zapisujemy co drugą
    rig['speed'] = round(walk_speed(rig, seconds, d), 3)
    actions = [animate(rig, soles, 'Walk', walk_pose, seconds, d), animate(rig, soles, 'Idle', idle_pose, 5, d),
               animate(rig, soles, 'Sit', sit_pose(rig, d), 6, d, sit_drop(rig)), animate(rig, soles, 'Phone', phone_pose(rig, d), 5, d),
               animate(rig, soles, 'Talk', talk_pose(rig, d), 6, d)]
    if look.get('bike'):  # rower ma siodełko na wysokości tej osoby
        lift = bike_lift(rig)
        rig['saddle'] = round(point(rig, 'thigh_l').z + lift.z - .10, 3)
        actions.append(animate(rig, soles, 'Bike', bike_pose(rig, d), 1.2, d, lift))
    if look.get('job'):
        actions += [animate(rig, soles, 'Hose', hose_pose(rig, d), 3, d), animate(rig, soles, 'Kneel', kneel_pose(rig, d), 4, d, kneel_drop(rig)),
                    animate(rig, soles, 'Carry', carry_pose(rig, d), seconds, d)]
    rig.animation_data.action = None
    for action in actions:
        track = rig.animation_data.nla_tracks.new()
        track.name = action.name
        track.strips.new(action.name, 0, action)
    print(f"{name}: wzrost {max(v.co.z for v in near.data.vertices):.2f} m, chód {rig['speed']} m/s, kości {len(rig.data.bones)}")
    return rig, near, far


for name in names or PEOPLE:
    build(name, PEOPLE[name])
    bpy.ops.export_scene.gltf(filepath=str(Path(f'assets/people/rybnik/{name}.glb').resolve()), export_format='GLB', export_extras=True,
                              export_image_format='WEBP', export_image_quality=82, export_animation_mode='NLA_TRACKS', export_optimize_animation_size=True, export_frame_step=2,
                              export_skins=True, export_def_bones=False, export_yup=True)
