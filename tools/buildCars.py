"""Blender 5.3 --background --factory-startup --python-exit-code 1 --python tools/buildCars.py
Uruchom w katalogu gry. Buduje auta i autobus z ulic Rybnika: assets/cars/rybnik.glb.
Wymiary są w tools/cars/designs.py i tools/cars/bus.py. Lakier i odbicia nakłada gra (src/streetCars.js)."""
import sys
from pathlib import Path
import bpy

sys.path.insert(0, str(Path('tools/cars').resolve()))
import bus
from assemble import build, mesh_of
from designs import DESIGNS
from parts import wheel

bpy.ops.wm.read_factory_settings(use_empty=True)
only = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []


def show(name, mesh, **data):
    thing = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(thing)
    for key, value in data.items():
        thing[key] = value
    mesh.calc_loop_triangles()
    print(f'{name}: {len(mesh.loop_triangles)} trójkątów')


for name, d in DESIGNS.items():
    if only and name not in only:
        continue
    rim = f"wheel-{d['wheel']}-{d['radius'] * 1000:.0f}"  # auta o tych samych kołach mają wspólną siatkę
    show(name, build(name, d), length=d['length'], height=d['height'], axles=list(d['axles']), radius=d['radius'],
         track=d['width'] - d['tyre'] / 2 - .012, wheel=rim)
    show(name + '-far', build(name + '-far', d, far=True))
    if rim not in bpy.data.objects:
        show(rim, mesh_of(rim, wheel(d['wheel'], d['radius'], d['tyre']).faces))

if not only or 'bus' in only:
    show('bus', mesh_of('bus', bus.bus().faces), length=bus.LENGTH, height=3.2, axles=list(bus.AXLES), radius=bus.RADIUS, track=bus.HALF - bus.TYRE / 2 - .03,
         wheel='wheel-bus', doors=[y for pair in bus.DOORS for y in pair], sill=bus.SILL)
    show('bus-far', mesh_of('bus-far', bus.bus(far=True).faces))
    show('bus-door', mesh_of('bus-door', bus.door().faces))
    show('wheel-bus', mesh_of('wheel-bus', bus.bus_wheel().faces))

if not only:
    bpy.ops.export_scene.gltf(filepath=str(Path('assets/cars/rybnik.glb').resolve()), export_format='GLB', export_extras=True,
                              export_vertex_color='ACTIVE', export_animations=False)
