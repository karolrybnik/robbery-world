"""Składa auto: blacha, wycięcia, detale. Wynik to jedna siatka z kolorami i warstwą zapisaną w UV."""
import math
import bmesh
import bpy
from mathutils import Matrix, Vector
from shape import CHROME, GLASS, LAMP, PAINT, Body, circle, rounded
from parts import BLACK, RUBBER, SILVER, Kit, handle, mirrors, plate

PANE, LENS = 0x10181f, 0x2b343d
SKIN = (PAINT, 0)  # lakier razem ze szczelinami, które klosz ma przykryć


def linear(color):
    return [((v / 255 + .055) / 1.055) ** 2.4 if v > 10 else v / 255 / 12.92 for v in color.to_bytes(3, 'big')] + [1]


def windows(body, d, far=False):
    for name in ('windows', 'window2'):
        if name not in d:
            continue
        pane = body.cut(d[name] if far else rounded(d[name], .05), 'side', facing=.2)
        body.paint(pane if far else body.recess(pane, .017, .007), GLASS, PANE)
    top, low = d['height'], d['windows'][0][1] - .1
    for y in d['pillars']:  # czarny słupek między szybami
        body.paint(body.cut([(y - .045, low), (y + .045, low), (y + .03, top), (y - .06, top)], 'side', (GLASS,)), 0, 0x0c0d0f)
    if d['quarter'] and not far:
        y = d['quarter']
        body.paint(body.cut([(y - .018, low), (y + .018, low), (y + .018, top), (y - .018, top)], 'side', (GLASS,)), 0, 0x0c0d0f)
    for name, view in (('windscreen', 'front'), ('backlight', 'rear')):
        pane = body.cut(d[name], view, facing=.12)
        body.paint(pane if far else body.recess(pane, .022, .006), GLASS, PANE)


def lamp_strip(body, points, view, color, width, inset=.03):
    """Świecący pasek wzdłuż górnej krawędzi klosza."""
    a, b, c = [Vector(p) for p in points[:3]]
    path = [a + Vector((inset, -inset)), b + Vector((0, -inset)), c + Vector((-inset * 1.2, -inset))]
    body.seam(path, view, width, (GLASS,), color, LAMP)


def lights(body, d):
    nose, tail = d['length'] / 2, -d['length'] / 2
    front = [(x + (-nose if x > 0 else 0), z) for x, z in d['lights']['front']]
    rear = [(x + tail, z) for x, z in d['lights']['rear']]
    lens = body.recess(body.cut(rounded(front, .02, 2), 'frontCorner', SKIN, .1), .008, .012)
    body.paint(lens, GLASS, LENS)
    lamp_strip(body, front, 'frontCorner', 0xf1f8ff, .017)
    low = sum(z for _, z in front[-3:]) / 3
    high = sum(z for _, z in front[:3]) / 3
    middle = low + (high - low) * .42
    for share in (.36, .62):  # dwa soczewkowe reflektory
        x = front[0][0] + (front[2][0] - front[0][0]) * share
        r = min(.034, (high - low) * .3)
        body.paint(body.cut(circle(x, middle, r + .009, 12), 'frontCorner', (GLASS,)), CHROME, 0x8d979e)
        body.paint(body.cut(circle(x, middle, r, 12), 'frontCorner', (CHROME,)), LAMP, 0xdfeaf2)
    glow = body.recess(body.cut(rounded(rear, .018, 2), 'rearCorner', SKIN, .1), .007, .010)
    body.paint(glow, GLASS, 0x6d0a12)
    lamp_strip(body, rear, 'rearCorner', 0xff2a2f, .024, .026)
    lower = [Vector(rear[-1]), Vector(rear[-2])]
    along = (lower[1] - lower[0]).normalized()
    body.seam([lower[0] + Vector((.04, .034)), lower[0] + along * (lower[1] - lower[0]).length + Vector((0, .034))], 'rearCorner', .016, (GLASS,), 0xc0201f, LAMP)


def nose(body, kit, d):
    """Osłona chłodnicy z listwami, wlot w zderzaku, znaczek."""
    for name, depth, gap in (('grille', .035, .034), ('intake', .05, .045)):
        poly = d[name]
        body.paint(body.recess(body.cut(rounded(poly, .025, 2), 'front', SKIN, .2), .012, depth), 0, 0x08090a)
        zs, xs = [z for _, z in poly], [x for x, _ in poly]
        z = min(zs) + gap * .7
        while z < max(zs) - gap * .4:
            wide = max(x for x in [xs[0]] + [reach(poly, z)]) - .022
            start = min(xs) if min(xs) > 0 else 0
            spots = [body.cast((x, 4, z), (0, -1, 0))[0] for x in (start + .02 if start else 0, (start + wide) / 2, wide)]
            if all(spots):
                path = [s + Vector((0, -.004, 0)) for s in spots]
                kit.tube(path, .0065, 0x3a3f44 if name == 'grille' else 0x1d2023, CHROME if name == 'grille' else 0, mirror=True)
            z += gap
    spot, _ = body.cast((0, 4, max(z for _, z in d['grille']) - .035), (0, -1, 0))
    kit.rod(spot + Vector((0, -.02, 0)), spot + Vector((0, .010, 0)), .046, SILVER, CHROME, 20)
    kit.rod(spot + Vector((0, .008, 0)), spot + Vector((0, .013, 0)), .034, 0x20262b, CHROME, 16)


def reach(poly, z):
    """Najdalszy x wielokąta na wysokości z."""
    found = [0]
    for (a, p), (b, q) in zip(poly, poly[1:] + poly[:1]):
        if (p - z) * (q - z) <= 0 and p != q:
            found.append(a + (b - a) * (z - p) / (q - p))
    return max(found)


def seams(body, d):
    doors, nose_y, tail = d['doors'], d['length'] / 2, -d['length'] / 2
    belt, sill = d['windows'][0][1] - .02, doors['sill']
    side = lambda path, **k: body.seam(path, 'side', **k)
    front, middle, rear = doors['front'], doors['middle'], doors['rear']
    side([(front - .02, belt), (front + .015, sill + .25), (front - .03, sill), (middle, sill), (middle - .01, belt + .02)])
    if rear is not None:
        side([(middle, sill), (rear + .16, sill), (rear + .13, sill + .10), (rear - .10, sill + .38), (rear - .14, belt + .05)])
    fuel = (d['axles'][1] - .03, belt - .12)
    side(rounded([(fuel[0] - .075, fuel[1] - .07), (fuel[0] + .075, fuel[1] - .07), (fuel[0] + .075, fuel[1] + .07), (fuel[0] - .075, fuel[1] + .07)], .03, 3), closed=True, width=.006)
    # Zderzaki i maska.
    lamp = d['lights']
    side([(d['axles'][0] + d['arch'] * .72, lamp['front'][3][1] - .02), (nose_y - .30, lamp['front'][3][1] - .012), (nose_y - .10, lamp['front'][3][1] - .015)], width=.007)
    side([(d['axles'][1] - d['arch'] * .72, lamp['rear'][3][1] - .06), (tail + .28, lamp['rear'][3][1] - .03), (tail + .05, lamp['rear'][3][1] - .03)], width=.007)
    rows = d['stations']
    hood = [(rows[0][2] + .02, rows[0][3] - .02), (rows[1][2] + .03, rows[1][3]), (rows[2][2] + .035, rows[2][3]), (rows[3][2] + .03, rows[3][3])]
    body.seam(hood, 'top')
    body.seam([(-.01, rows[0][0] + .005), (rows[0][2] * .55, rows[0][0] - .012), hood[0]], 'top', width=.007)
    boot = d['boot']
    body.seam([(boot['wide'] + .06, boot['top'] + .02), (boot['wide'], boot['line'] - .13), (boot['wide'] - .05, boot['line'] - .17), (-.01, boot['line'] - .17)], 'rear')


def arches(body, kit, d):
    """Otwory na koła z zagiętym rantem i ciemną wnęką."""
    r, z = d['arch'], d['radius']
    for y in d['axles']:
        if d['cladding']:
            body.paint(body.cut(circle(y, z, r + .055), 'side', facing=.2), 0, 0x1a1c1e)
        hole = body.cut(circle(y, z, r), 'side', (PAINT, 0), facing=.2)
        bmesh.ops.delete(body.bm, geom=list(hole), context='FACES')
        rim = [e for e in body.bm.edges if e.is_boundary and all(abs(math.hypot(v.co.y - y, v.co.z - z) - r) < .012 for v in e.verts)]
        turned = bmesh.ops.extrude_edge_only(body.bm, edges=rim)['geom']
        for part in turned:
            if isinstance(part, bmesh.types.BMVert):
                part.co.x -= .045
            elif isinstance(part, bmesh.types.BMFace):
                part[body.skin], part[body.layer], part[body.tone] = 0, 0, 0x101113
        points = [(y + (r - .004) * math.cos(a), z + (r - .004) * math.sin(a)) for a in [i * math.pi / 14 - .25 for i in range(17)]]
        bm = bmesh.new()
        inner, outer = [[bm.verts.new((x, py, pz)) for py, pz in points] for x in (d['width'] - .36, d['width'] - .05)]
        for i in range(len(points) - 1):
            bm.faces.new((inner[i], inner[i + 1], outer[i + 1], outer[i]))
        bm.faces.new(inner)
        kit.add(bm, 0, 0x0c0d0e, 60, mirror=True)


def extras(body, kit, d):
    w, half, sill = d['width'], d['length'] / 2, d['ground']
    low, high = d['axles'][1] + d['arch'], d['axles'][0] - d['arch']
    kit.box((0, 0, sill + .10), (w * 2 - .5, d['length'] - .3, .16), 0x0b0c0d)
    kit.box((0, (low + high) / 2, sill + .05), (w * 2 - .13, high - low, .12), 0x0b0c0d)
    if d['cladding']:
        body.paint(body.cut([(low - .1, 0), (high + .1, 0), (high + .1, d['doors']['sill'] - .015), (low - .1, d['doors']['sill'] - .015)], 'side', facing=.2), 0, 0x1a1c1e)
    skirt = sill + (.10 if d['cladding'] else .055)
    for view in ('front', 'rear'):
        low_edge = body.cut([(-.1, 0), (1.2, 0), (1.2, skirt), (-.1, skirt)], view, facing=.05)
        body.paint([f for f in low_edge if abs(f.calc_center_median().y) > abs(d['axles'][0]) + d['arch'] * .6], 0, 0x1a1c1e)
    body.paint(body.cut([(.44, skirt + .05), (.66, skirt + .05), (.66, skirt + .08), (.44, skirt + .08)], 'rear'), CHROME, 0xa01c1c)  # odblaski
    belt = d['windows'][0][1]
    front, middle, rear = (d['doors'][k] for k in ('front', 'middle', 'rear'))
    for y in (middle + .16, rear + .14 if rear is not None else None):
        if y is not None:
            handle(kit, *body.cast((3, y, belt - .10), (-1, 0, 0)))
    spot, _ = body.cast((3, front - .16, belt - .015), (-1, 0, 0))
    mirrors(kit, spot)
    for at, side in zip(d['plates'], (1, -1)):
        spot, normal = body.cast((0, 4 * side, at[1]), (0, -side, 0))
        tilt = max(-.35, min(.35, math.asin(max(-1, min(1, normal.z)))))
        plate(kit, spot + Vector((0, side * .016, 0)), side, -tilt, d['plate'])
    # Wycieraczki, antena, listwy na dachu, rury wydechowe, światło stopu.
    base = d['windscreen']
    for x0, x1 in ((.46, -.12), (-.10, -.60)):
        path = []
        for t in (0, .5, 1):
            x = x0 + (x1 - x0) * t
            spot, _ = body.cast((abs(x), 4, base[0][1] + .008 + .055 * t), (0, -1, 0))
            path.append(Vector((x, spot.y + .012, spot.z + .008)))
        kit.tube(path, .0075, 0x0c0d0e)
    spot, _ = body.cast((0, d['fin'], 4), (0, 0, -1))
    kit.rod(spot + Vector((0, .05, -.012)), spot + Vector((0, -.045, .03)), .03, 0x15171a, 0, 8, .008)
    if d.get('rails'):
        a, b = d['stations'][4][3] - .10, d['stations'][-3][3] + .02
        path = [body.cast((d['stations'][5][2] - .045, a + (b - a) * t, 4), (0, 0, -1))[0] + Vector((0, 0, lift)) for t, lift in
                ((0, .0), (.06, .036), (.35, .04), (.65, .04), (.94, .036), (1, .0))]
        kit.tube(path, .014, 0x9aa1a6, CHROME, mirror=True)
    if d['wheel'] != 'cap':
        for x in (.52, .60) if d['wheel'] == 'sport' else (.55,):
            kit.rod((x, -half + .25, sill + .035), (x, -half + .07, sill + .03), .03, 0x7d8387, CHROME, 12, mirror=True)


def far_parts(body, kit, d):
    """Z daleka zostają: plamy lamp, tablice, lusterka i koła wtopione w bryłę."""
    nose_y, tail = d['length'] / 2, -d['length'] / 2
    for points, shift, view, color in ((d['lights']['front'], -nose_y, 'frontCorner', 0xaebccb), (d['lights']['rear'], tail, 'rearCorner', 0x9c1218)):
        body.paint(body.cut([(x + (shift if x > 0 or view == 'rearCorner' else 0), z) for x, z in points], view, facing=.1), LAMP, color)
    body.paint(body.cut(d['grille'], 'front', facing=.2), 0, 0x08090a)
    for y in d['axles']:
        body.paint(body.cut(circle(y, d['radius'], d['arch'], 12), 'side', (PAINT, 0), facing=.2), 0, 0x0c0d0e)
        x = d['width'] + .006
        kit.rod((x - .2, y, d['radius']), (x, y, d['radius']), d['radius'], RUBBER, 0, 14, mirror=True)
        kit.rod((x - .01, y, d['radius']), (x + .004, y, d['radius']), d['radius'] * .68, 0x8f9498, CHROME, 10, mirror=True)
    for at, side in zip(d['plates'], (1, -1)):
        spot, _ = body.cast((0, 4 * side, at[1]), (0, -side, 0))
        kit.box(spot + Vector((0, side * .012, 0)), (.52, .02, .112), 0xdfe2de)
    spot, _ = body.cast((3, d['doors']['front'] - .16, d['windows'][0][1] - .015), (-1, 0, 0))
    kit.box(spot + Vector((.09, 0, .08)), (.2, .12, .13), 0xffffff, PAINT, mirror=True)
    kit.box((0, 0, d['ground'] + .10), (d['width'] * 2 - .3, d['length'] - 1, .16), 0x0b0c0d)


def side_text(body, kit, words, y, z, height, color, mirror=(1, -1)):
    """Napis na obu bokach, czytany od lewej do prawej z każdej strony."""
    spot, _ = body.cast((3, y, z), (-1, 0, 0))
    for side in mirror:
        turn = Matrix(((0, 0, side), (side, 0, 0), (0, 1, 0))).to_4x4()
        kit.text(words, Vector((side * (spot.x + .006), y, z)), height, color, turn, CHROME)


def livery(body, kit, d, far):
    """Oklejenie służb: radiowóz ma niebieski pas z napisem, taksówka lampę na dachu."""
    if d.get('livery') == 'police':
        blue, low, high = 0x123f94, .60, .755
        body.paint(body.cut([(-2.3, low), (2.3, low), (2.3, high), (-2.3, high)], 'side', facing=.3), CHROME, blue)
        body.paint(body.cut([(-.1, d['plates'][1][1] - .16), (1, d['plates'][1][1] - .16), (1, d['plates'][1][1] - .11), (-.1, d['plates'][1][1] - .11)], 'rear', facing=.3), CHROME, blue)
        if not far:
            side_text(body, kit, 'POLICJA', .10, (low + high) / 2, .15, 0xf4f6f8)
            spot, normal = body.cast((0, 1.2, 4), (0, 0, -1))
            across = Vector((-1, 0, 0))
            turn = Matrix((across, normal.cross(across), normal)).transposed().to_4x4()
            kit.text('POLICJA', spot + normal * .008, .17, blue, turn, CHROME)
    if d.get('livery') == 'taxi':
        kit.box((0, -.30, d['height'] + .05), (.46, .17, .12), 0xf7ba31, LAMP, bevel=0 if far else .025)
        if not far:
            for side in (1, -1):
                turn = Matrix(((-side, 0, 0), (0, 0, side), (0, 1, 0))).to_4x4()
                kit.text('TAXI', (0, -.30 + side * .088, d['height'] + .05), .1, 0x101214, turn)


def build(name, d, far=False):
    """Siatka całego auta bez kół (z bliska) albo uproszczona razem z kołami (z daleka)."""
    body, kit = Body(d, 1 if far else 2), Kit()
    windows(body, d, far)
    if far:
        far_parts(body, kit, d)
    else:
        seams(body, d)
        lights(body, d)
        nose(body, kit, d)
        arches(body, kit, d)
        extras(body, kit, d)
    livery(body, kit, d, far)
    sheet = Kit()
    for f in body.bm.faces:
        middle = f.calc_center_median()
        normals = [body.normal(v.co, middle) for v in f.verts] if f[body.skin] else [f.normal.copy()] * len(f.verts)
        points = [v.co.copy() for v in f.verts]
        sheet.faces.append((points, normals, f[body.layer], f[body.tone]))
        sheet.flip(points, normals, f[body.layer], f[body.tone])
    limits = d['width'] + .3, d['length'] / 2 + .1, d['height'] + .2
    for corners, *_ in sheet.faces + kit.faces:
        assert all(abs(p[i]) < limits[i] for p in corners for i in range(3)), f'{name}: coś wystaje poza auto {corners}'
    count = lambda faces: sum(len(f[0]) - 2 for f in faces)
    print(f'  {name}: blacha {count(sheet.faces)}, detale {count(kit.faces)}')
    return mesh_of(name, sheet.faces + kit.faces)


def mesh_of(name, faces):
    """Łączy ściany w jedną siatkę. Kolor idzie do wierzchołków, warstwa do UV.x."""
    spots, points, polys = {}, [], []
    for corners, *_ in faces:
        poly = []
        for p in corners:
            key = tuple(round(v, 5) for v in p)
            if key not in spots:
                spots[key] = len(points)
                points.append(p)
            poly.append(spots[key])
        polys.append(poly)
    good = [i for i, poly in enumerate(polys) if len(set(poly)) == len(poly)]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points, [], [polys[i] for i in good])
    uv = mesh.uv_layers.new(name='UVMap')
    tint = mesh.color_attributes.new(name='Color', type='BYTE_COLOR', domain='CORNER')
    layers, colors, normals = [], [], []
    for i in good:
        corners, bends, layer, color = faces[i]
        rgb = linear(color)
        for n in bends:
            layers += [layer, 0]
            colors += rgb
            normals.append(n)
    uv.data.foreach_set('uv', layers)
    tint.data.foreach_set('color', colors)
    mesh.shade_smooth()
    mesh.normals_split_custom_set(normals)
    mesh.materials.append(bpy.data.materials.get('auto') or bpy.data.materials.new('auto'))
    return mesh
