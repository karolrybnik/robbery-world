"""Jedna tekstura na osobę: układa wyspy UV wszystkich części obok siebie i wypieka na nie kolor oraz fałdy."""
import bpy
import bmesh
import numpy as np
from mathutils import Vector


def islands(bm, uv):
    """Grupy ścian połączonych w układzie UV."""
    left, groups = set(bm.faces), []
    while left:
        stack, group = [left.pop()], []
        while stack:
            face = stack.pop()
            group.append(face)
            for loop in face.loops:
                other = loop.link_loop_radial_next
                if other.face in left and (loop[uv].uv - other.link_loop_next[uv].uv).length < 1e-4 and (loop.link_loop_next[uv].uv - other[uv].uv).length < 1e-4:
                    left.discard(other.face)
                    stack.append(other.face)
        groups.append(group)
    return groups


def layout(thing, density, chin):
    """Nowe UV 'atlas'. density: gęstość tekstury dla numeru materiału, głowa dostaje jej najwięcej."""
    mesh = thing.data
    mesh.uv_layers.new(name='atlas', do_init=True)
    mesh.uv_layers.active = mesh.uv_layers['atlas']
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bm.faces.ensure_lookup_table()
    uv = bm.loops.layers.uv['atlas']
    for group in islands(bm, uv):
        area = sum(f.calc_area() for f in group)
        flat = sum(abs(sum(a[uv].uv.cross(b[uv].uv) for a, b in zip(f.loops, list(f.loops)[1:] + [f.loops[0]]))) / 2 for f in group)
        number = group[0].material_index
        head = number == 0 and sum(f.calc_center_median().z for f in group) / len(group) > chin
        size = density[number] * (2.6 if head else 1) * (area / max(flat, 1e-9)) ** .5
        middle = sum((l[uv].uv for f in group for l in f.loops), Vector((0, 0))) / sum(len(f.loops) for f in group)
        for f in group:
            for l in f.loops:
                l[uv].uv = (l[uv].uv - middle) * size
    bm.to_mesh(mesh)
    bm.free()
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = thing
    thing.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, margin_method='FRACTION', margin=.004)
    bpy.ops.object.mode_set(mode='OBJECT')


def source_material(name, image, bumps):
    """Materiał do wypiekania: świeci samym kolorem, a mapa fałd idzie na normalne."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    nodes.clear()
    old = nodes.new('ShaderNodeUVMap')
    old.uv_map = 'UVMap'
    tex = nodes.new('ShaderNodeTexImage')
    tex.name, tex.image = 'kolor', image
    glow = nodes.new('ShaderNodeEmission')
    out = nodes.new('ShaderNodeOutputMaterial')
    links.new(old.outputs[0], tex.inputs[0])
    links.new(tex.outputs['Color'], glow.inputs['Color'])
    links.new(glow.outputs[0], out.inputs['Surface'])
    skin = nodes.new('ShaderNodeBsdfDiffuse')
    skin.name = 'skora'
    if bumps:
        relief = nodes.new('ShaderNodeTexImage')
        relief.image = bpy.data.images.load(bumps)
        relief.image.colorspace_settings.name = 'Non-Color'
        bump = nodes.new('ShaderNodeNormalMap')
        bump.uv_map = 'UVMap'
        links.new(old.outputs[0], relief.inputs[0])
        links.new(relief.outputs[0], bump.inputs['Color'])
        links.new(bump.outputs[0], skin.inputs['Normal'])
    target = nodes.new('ShaderNodeTexImage')
    target.name = 'cel'
    nodes.active = target
    return mat


def bake(thing, size, folds):
    """Zwraca (kolor z przezroczystością, fałdy) jako obrazy."""
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 4
    scene.cycles.device = 'CPU'
    scene.view_settings.view_transform = 'Standard'
    materials = [s.material for s in thing.material_slots]

    def run(kind, image, wire):
        for mat in materials:
            nodes, links = mat.node_tree.nodes, mat.node_tree.links
            nodes['cel'].image = image
            nodes.active = nodes['cel']
            out = next(n for n in nodes if n.type == 'OUTPUT_MATERIAL')
            glow = next(n for n in nodes if n.type == 'EMISSION')
            links.new((nodes['skora'] if wire == 'normal' else glow).outputs[0], out.inputs['Surface'])
            if wire != 'normal':
                links.new(nodes['kolor'].outputs['Alpha' if wire == 'alpha' else 'Color'], glow.inputs['Color'])
        bpy.ops.object.bake(type=kind, margin=6, use_clear=True)

    color = bpy.data.images.new('kolor', size, size, alpha=True)
    alpha = bpy.data.images.new('maska', size, size)
    alpha.colorspace_settings.name = 'Non-Color'
    normal = bpy.data.images.new('faldy', folds, folds)
    normal.colorspace_settings.name = 'Non-Color'
    run('EMIT', color, 'color')
    run('EMIT', alpha, 'alpha')
    run('NORMAL', normal, 'normal')
    data, mask = (np.empty(size * size * 4, np.float32) for _ in range(2))
    color.pixels.foreach_get(data)
    alpha.pixels.foreach_get(mask)
    data[3::4] = mask[0::4]
    joined = bpy.data.images.new('ubranie', size, size, alpha=True)
    joined.alpha_mode = 'CHANNEL_PACKED'
    joined.pixels.foreach_set(data)
    joined.pack()
    normal.pack()
    return joined, normal


def final_material(color, normal):
    mat = bpy.data.materials.new('osoba')
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    nodes.clear()  # nazwy gotowych węzłów zależą od języka Blendera, więc tworzymy własne
    shader, out = nodes.new('ShaderNodeBsdfPrincipled'), nodes.new('ShaderNodeOutputMaterial')
    links.new(shader.outputs[0], out.inputs['Surface'])
    shader.inputs['Roughness'].default_value = .82
    tex = nodes.new('ShaderNodeTexImage')
    tex.image = color
    links.new(tex.outputs['Color'], shader.inputs['Base Color'])
    cut = nodes.new('ShaderNodeMath')
    cut.operation = 'GREATER_THAN'
    cut.inputs[1].default_value = .5
    links.new(tex.outputs['Alpha'], cut.inputs[0])
    links.new(cut.outputs[0], shader.inputs['Alpha'])
    relief, bump = nodes.new('ShaderNodeTexImage'), nodes.new('ShaderNodeNormalMap')
    relief.image = normal
    links.new(relief.outputs[0], bump.inputs['Color'])
    links.new(bump.outputs[0], shader.inputs['Normal'])
    return mat
