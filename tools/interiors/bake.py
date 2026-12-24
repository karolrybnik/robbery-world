"""Siatka z modułu, dwa układy obrazka (0 = metry na powtarzany wzór, 1 = światło) i wypalanie światła w Cycles."""
import bpy
from mathutils import Vector

DROP = 1e-4


def visible(faces):
    """Bez ścianek, które stykają się plecami (środek muru z kilku klocków)."""
    seen = {}
    for i, (_, _, points) in enumerate(faces):
        key = tuple(sorted(tuple(round(v, 3) for v in p) for p in points))
        seen.setdefault(key, []).append(i)
    gone = {i for group in seen.values() if len(group) == 2 for i in group}
    return [f for i, f in enumerate(faces) if i not in gone]


def material(name):
    mat = bpy.data.materials.get(name)
    if mat:
        return mat
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    nodes.clear()
    out, tint = nodes.new('ShaderNodeOutputMaterial'), nodes.new('ShaderNodeVertexColor')
    tint.layer_name = 'Col'
    if name == 'glass':
        shader = nodes.new('ShaderNodeBsdfTransparent')
    else:
        shader = nodes.new('ShaderNodeBsdfDiffuse')
        links.new(tint.outputs['Color'], shader.inputs['Color'])
    links.new(shader.outputs[0], out.inputs['Surface'])
    target = nodes.new('ShaderNodeTexImage')
    target.name = 'target'
    nodes.active = target
    return mat


def linear(hexa):
    parts = [((hexa >> s) & 255) / 255 for s in (16, 8, 0)]
    return [p / 12.92 if p <= .04045 else ((p + .055) / 1.055) ** 2.4 for p in parts] + [1]


def build(module):
    faces = visible(module.faces)
    mesh = bpy.data.meshes.new(module.name)
    points = [p for f in faces for p in f[2]]
    index, polygons = 0, []
    for _, _, pts in faces:
        polygons.append(range(index, index + len(pts)))
        index += len(pts)
    mesh.from_pydata(points, [], polygons)
    names = sorted({f[0] for f in faces})
    for name in names:
        mesh.materials.append(material(name))
    tint = mesh.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER')
    tile = mesh.uv_layers.new(name='tile')
    for poly, (mat, color, pts) in zip(mesh.polygons, faces):
        poly.material_index = names.index(mat)
        n = poly.normal
        axis = max(range(3), key=lambda k: abs(n[k]))
        for loop, p in zip(poly.loop_indices, pts):
            tint.data[loop].color = linear(color)
            tile.data[loop].uv = ((p.y, p.z), (p.x, p.z), (p.x, p.y))[axis]
    mesh.color_attributes.active_color = tint
    obj = bpy.data.objects.new(module.name, mesh)
    bpy.context.collection.objects.link(obj)
    light = mesh.uv_layers.new(name='light')
    mesh.uv_layers.active = light
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=.0025, area_weight=0, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    obj.select_set(False)
    return obj


def lights(module, shift=(0, 0, 0)):
    made = []
    for kind, spot, power, color, size in module.lights:
        data = bpy.data.lights.new('lampa', 'POINT' if kind == 'POINT' else 'AREA')
        data.energy, data.color = power, color
        obj = bpy.data.objects.new('lampa', data)
        obj.location = Vector(spot) + Vector(shift)
        if kind == 'POINT':
            data.shadow_soft_size = size
        else:
            data.shape = 'RECTANGLE'
            data.size, data.size_y = size
            if kind == 'WINDOW':
                obj.rotation_euler = (1.5708, 0, 3.14159)  # świeci w głąb pokoju
        bpy.context.collection.objects.link(obj)
        made.append(obj)
    return made


def bake(obj, path, size=1024, samples=1200):
    scene = bpy.context.scene
    image = bpy.data.images.new(obj.name, size, size)
    for slot in obj.material_slots:
        node = slot.material.node_tree.nodes['target']
        node.image = image
        slot.material.node_tree.nodes.active = node
    for other in scene.objects:
        other.select_set(other == obj)
    bpy.context.view_layer.objects.active = obj
    obj.data.uv_layers.active = obj.data.uv_layers['light']
    scene.cycles.samples = samples
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=6, use_clear=True)
    image.filepath_raw = str(path)
    image.file_format = 'PNG'
    image.save()
    bpy.data.images.remove(image)
