"""Blender 5.3 --background --python-exit-code 1 --python tools/buildRider.py -- [siatki] [tekstury]
Uruchom w katalogu gry. Potrzebny dodatek MPFB z paczką "MakeHuman system assets" (CC0).
Buduje gracza: assets/people/rider/rider.glb (szkielet i cała szafa z src/outfit.js, każda rzecz osobno) oraz tekstury materiałów obok."""
import sys
from pathlib import Path
import bpy
from mathutils import Matrix, Vector

for folder in ('tools/people', 'tools/rider'):
    sys.path.insert(0, str(Path(folder).resolve()))
import base
import cloth_maps
import feet
import skin
import wear
from human import asset

wanted = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
folder = Path('assets/people/rider').resolve()
folder.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.read_homefile(use_empty=True)
rig, things, fist = base.make()

if not wanted or 'tekstury' in wanted:
    cloth_maps.garment('cloth-long', 'male_casualsuit02', things['long'], things['jeans'])
    cloth_maps.garment('cloth-tee', 'male_casualsuit04', things['tee'], things['jeans'])
    cloth_maps.sneakers()
    cloth_maps.skin(asset('skins', base.LOOK['skin'], '*diffuse*.png'))
    for name, source in base.HAIRS.items():
        cloth_maps.hair(name, source)
    cloth_maps.small_things()

if not wanted or 'siatki' in wanted:
    made = {**wear.tops(things), **wear.bottoms(things), **feet.shoes(things), **skin.body_parts(things, fist), **skin.hairs(things), **skin.beard_and_stubble(things)}
    for name in ('eyes', 'brows'):
        made[name] = wear.material(base.piece(things[name], lambda c, f: True, name + '-gracz'), [name])
    for thing in list(bpy.data.objects):
        if thing.type == 'MESH' and thing not in made.values():
            bpy.data.objects.remove(thing)
    turn = Matrix.Rotation(3.141592653589793, 4, 'Z')  # przód w grze to -Z, w Blenderze +Y
    rig.data.transform(turn)
    for name, thing in made.items():
        thing.data.transform(turn, shape_keys=True)
        thing.name = thing.data.name = name
        thing.parent = rig
        thing.modifiers.clear()
        thing.modifiers.new('kości', 'ARMATURE').object = rig
        while len(thing.data.uv_layers) > 2:
            thing.data.uv_layers.remove(thing.data.uv_layers[-1])
    # Gdzie w pięści lewej dłoni jest gryp i w którą stronę biegnie: dwa puste punkty.
    grip, across = Vector(rig['grip']), Vector(rig['across'])
    for name, point in (('grip', grip), ('across', grip + across * .1)):
        spot = bpy.data.objects.new(name, None)
        spot.location = turn @ point
        bpy.context.collection.objects.link(spot)
    bpy.ops.export_scene.gltf(filepath=str(folder / 'rider.glb'), export_format='GLB', export_yup=True, export_image_format='NONE',
                              export_skins=True, export_def_bones=False, export_animations=False, export_morph=True, export_morph_normal=True, export_morph_tangent=False)
    for name, thing in made.items():
        print(f'{name}: {sum(len(p.vertices) - 2 for p in thing.data.polygons)} trójkątów')
