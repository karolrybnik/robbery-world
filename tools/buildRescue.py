"""Blender 5.3 --background --factory-startup --python-exit-code 1 --python tools/buildRescue.py
Uruchom w katalogu gry. Buduje wóz strażacki, karetkę i nosze: assets/cars/rescue.glb. Wymiary: tools/cars/rescue.py."""
import sys
from pathlib import Path
import bpy

sys.path.insert(0, str(Path('tools/cars').resolve()))
from assemble import mesh_of
from bus import bus_wheel
from parts import wheel
from rescue import AMBULANCE, VEHICLES, helmet, stretcher

bpy.ops.wm.read_factory_settings(use_empty=True)


def show(name, kit, **data):
    mesh = mesh_of(name, kit.faces)
    thing = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(thing)
    for key, value in data.items():
        thing[key] = value
    mesh.calc_loop_triangles()
    print(f'{name}: {len(mesh.loop_triangles)} trójkątów')


for name, (d, make) in VEHICLES.items():
    show(name, make(), length=d['length'], height=d['height'], axles=list(d['axles']), radius=d['radius'], wheel=d['wheel'],
         track=d['half'] - d['tyre'] / 2 - .03, lamps=[v for lamp in d['lamps'] for v in lamp])
    show(name + '-far', make(far=True))
show('wheel-truck', bus_wheel())
show(AMBULANCE['wheel'], wheel('cap', AMBULANCE['radius'], AMBULANCE['tyre']))
show('stretcher', stretcher())
show('helmet', helmet())
bpy.ops.export_scene.gltf(filepath=str(Path('assets/cars/rescue.glb').resolve()), export_format='GLB', export_extras=True,
                          export_vertex_color='ACTIVE', export_animations=False)
