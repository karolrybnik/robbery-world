"""Blender 5.3 --background --factory-startup --python-exit-code 1 --python tools/buildInteriors.py -- katalog_na_obrazki [nazwa ...]
Uruchom w katalogu gry. Z podanymi nazwami wypala światło tylko tych modułów. Buduje wnętrza bloków: assets/interiors/blok.glb (kształty) i blok.json (przez co nie da się przejść).
Światło każdego modułu zapisuje jako PNG w podanym katalogu; tools/interiors/pack.py robi z nich małe pliki webp.
Kształty: tools/interiors/core.py (klatka, winda, dach) i flats.py (mieszkania)."""
import json
import sys
from pathlib import Path
import bpy

sys.path.insert(0, str(Path('tools/interiors').resolve()))
import core
import flats
import outside
from bake import bake, build, lights

arguments = sys.argv[sys.argv.index('--') + 1:]
pictures, only = Path(arguments[0]), arguments[1:]
pictures.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
prefs = bpy.context.preferences.addons['cycles'].preferences
for kind in ('OPTIX', 'CUDA'):
    try:
        prefs.compute_device_type = kind
        prefs.get_devices()
        for device in prefs.devices:
            device.use = device.type == kind
        scene.cycles.device = 'GPU'
        break
    except TypeError:
        continue
scene.world = bpy.data.worlds.new('noc')
scene.world.use_nodes = True
scene.world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0
scene.cycles.max_bounces = scene.cycles.diffuse_bounces = 8

MODULES = [core.ground(), core.typical(), core.roof(), core.lift(), core.leaf(), core.flat_door(), flats.granny(), flats.modern(), flats.renovation(), flats.office()]
STREET = [outside.hut(), outside.entrance()]  # te oświetla gra
objects = {m.name: build(m) for m in MODULES + STREET}
modules = {m.name: m for m in MODULES + STREET}

# Co stoi dookoła w czasie wypalania: (moduł, o ile metrów wyżej).
H = core.H
AROUND = {'parter': [('pietro', H)], 'pietro': [('pietro', H), ('pietro', -H)], 'dach': [('pietro', -H)]}
STAIRWELL = ('parter', 'pietro', 'dach')


def copy(name, x=0, y=0, z=0):
    obj = objects[name].copy()  # ta sama siatka drugi raz
    obj.location = (x, y, z)
    scene.collection.objects.link(obj)
    return obj


for name, obj in objects.items():
    if (only and name not in only) or modules[name] in STREET:
        continue
    for other in objects.values():
        other.hide_render = other != obj
    extra = [copy(n, z=z) for n, z in AROUND.get(name, [])]
    for o in extra:
        o.hide_render = False
    lamps = lights(modules[name])
    for n, z in AROUND.get(name, []):
        lamps += lights(modules[n], (0, 0, z))
    if name in STAIRWELL or name.startswith(('prl', 'nowe', 'remont', 'biuro')):  # zamknięte drzwi mieszkania
        door = copy('drzwi', core.R, core.DOOR['y'] - core.DOOR['wide'] / 2)
        door.hide_render = False
        extra.append(door)
    if name in STAIRWELL:
        for x in (0, -core.LIFT['open']):
            o = copy('skrzydlo', x)
            o.hide_render = False
            extra.append(o)
    bake(obj, pictures / f'{name}.png', 512 if name in ('winda', 'skrzydlo', 'drzwi') else 1024)
    for o in extra + lamps:
        bpy.data.objects.remove(o)
    print('światło:', name, flush=True)

for obj in objects.values():
    obj.hide_render = False
    obj.data.calc_loop_triangles()
    print(f'{obj.name}: {len(obj.data.loop_triangles)} trójkątów')
out = Path('assets/interiors')
out.mkdir(exist_ok=True)
for lamp in [o for o in scene.objects if o.type == 'LIGHT']:
    bpy.data.objects.remove(lamp)
bpy.ops.export_scene.gltf(filepath=str((out / 'blok.glb').resolve()), export_format='GLB', export_vertex_color='ACTIVE',
                          export_animations=False, export_normals=False, export_image_format='NONE')
plan = {
    'column': core.P, 'floor': H, 'left': round(core.L, 3), 'right': round(core.R + .15, 3), 'depth': core.FAR, 'flat': flats.B,
    'door': {'x': core.R, 'y': core.DOOR['y'], 'wide': core.DOOR['wide'], 'high': core.DOOR['high']},
    'lift': {'x': core.LIFT['x'], 'y': list(core.LIFT['y']), 'front': core.LIFT['front'][0], 'open': core.LIFT['open'], 'high': core.LIFT['high']},
    'solids': {m.name: m.solids for m in MODULES if m.solids},
}
(out / 'blok.json').write_text(json.dumps(plan, separators=(',', ':')) + '\n', encoding='utf-8')
