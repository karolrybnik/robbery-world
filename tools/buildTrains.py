"""Blender 5.3 --background --factory-startup --python-exit-code 1 --python tools/buildTrains.py
Uruchom w katalogu gry. Buduje wagony: assets/trains/rybnik.glb. Kształty są w tools/trains, wspólne klocki w tools/cars. Lakier i odbicia nakłada gra (src/streetCars.js)."""
import sys
from pathlib import Path
import bpy

for folder in ('tools/cars', 'tools/trains'):
    sys.path.insert(0, str(Path(folder).resolve()))
from assemble import mesh_of
from stock import MODELS

bpy.ops.wm.read_factory_settings(use_empty=True)
for name, make in MODELS.items():
    for far in (False, True):
        mesh = mesh_of(name + ('-far' if far else ''), make(far).faces)
        bpy.context.collection.objects.link(bpy.data.objects.new(mesh.name, mesh))
        mesh.calc_loop_triangles()
        print(f'{mesh.name}: {len(mesh.loop_triangles)} trójkątów')
Path('assets/trains').mkdir(exist_ok=True)
bpy.ops.export_scene.gltf(filepath=str(Path('assets/trains/rybnik.glb').resolve()), export_format='GLB', export_extras=True,
                          export_vertex_color='ACTIVE', export_animations=False)
