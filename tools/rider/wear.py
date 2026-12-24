"""Szafa gracza: ubrania z src/outfit.js uszyte z koszulki, długiego rękawa, dżinsów i sneakersów z paczki MakeHuman (CC0).
Każda część to osobna siatka na wspólnym szkielecie. Materiały: cloth (kolor 1), sleeve (rękawy), trim (kolor 2), print i badge (nadruki)."""
import math
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from base import Weights, grow, piece, ramp
from human import thin
from sewing import along_arm, is_sleeve, material, pattern_uv, slice_at, level, both, refine, merge, grid, patch, planar, crumple


def top_base(source, name, body, sleeves, seam=.02):
    """Góra ubrania z osobnym materiałem rękawów, odsunięta od ciała: body(punkt) i sleeves(metry od barku)."""
    thing = piece(source, lambda c, f: True, name)
    grow(thing, lambda p: sleeves(along_arm(p)[0]) if is_sleeve(p, seam) else body(p))
    return thing


def collar(name, r, height, thick, mat, lean=.012):
    """Stójka wokół szyi: pierścień o owalnym przekroju, z przodu niżej."""
    rows = []
    for i in range(29):
        a = i / 28 * math.tau
        x, y = math.sin(a), math.cos(a)  # a = 0 to kark
        middle = Vector((x * r, y * r * .98 - .012, 1.497 + .017 * y + height * .4))
        out = Vector((x, y, 0))
        rows.append([middle + out * (thick * math.cos(b) + lean * math.sin(b)) + Vector((0, 0, height * math.sin(b))) for b in (k / 10 * math.tau for k in range(10))])
    return grid(name, rows, mat)


def hood():
    """Kaptur leżący na plecach: gruby zwój wokół karku, z tyłu szeroki, opadający, z wgłębieniem w środku."""
    rows = []
    for i in range(41):
        a = i / 40 * math.tau
        x, y = math.sin(a), math.cos(a)
        back = ramp(y, -.8, .75)
        middle = Vector((x * (.086 + .030 * back), y * (.078 + .046 * back) - .012, 1.480 + .012 * back))
        thick, tall = .015 + .026 * back, .020 + .085 * back ** 1.4
        row = []
        for k in range(16):
            b = k / 16 * math.tau
            up = max(0, math.sin(b))
            fold = 1 + .07 * math.sin(4 * a + 2 * b) * back
            inside = -.030 * back * up ** 2 * max(0, -math.cos(b) + .4)  # brzeg otworu zawinięty do środka
            row.append(middle + Vector((x, y, 0)) * (thick * math.cos(b) * fold + inside) + Vector((0, 0, tall * math.sin(b) * fold * (.42 if math.sin(b) > 0 else 1) - .018 * back)))
        rows.append(row)
    return grid('kaptur', rows, 'cloth')


def strings(surface):
    """Sznurki bluzy leżące na piersi."""
    tree = BVHTree.FromObject(surface, bpy.context.evaluated_depsgraph_get())
    parts = []
    for side in (-1, 1):
        path = []
        for i in range(9):
            z = 1.462 - i * .017
            x = side * (.034 + .003 * math.sin(i * .9))
            hit = tree.ray_cast(Vector((x, -.6, z)), Vector((0, 1, 0)))[0]
            path.append(Vector((x, (hit.y if hit else -.1) - .004, z)))
        rows = [[p + Vector((math.cos(b), math.sin(b), 0)) * (.0034 if i < 8 else .0045) for b in (k / 6 * math.tau for k in range(6))] for i, p in enumerate(path)]
        parts.append(grid('sznurek', rows, 'trim'))
    return parts


def hem_ribs(low, cuff):
    """Ściągacz na dole i przy nadgarstkach dostaje drugi materiał."""
    return lambda p: p.z < low if not is_sleeve(p) else along_arm(p)[0] > cuff


def tops(things):
    """Sześć ubrań na górę: każde ma siatkę, nadruk na plecach i znaczek z przodu."""
    long, tee = things['long'], things['tee']
    skin = Weights(long)
    done = {}
    parts = lambda c, f: 1 if is_sleeve(c) else 0

    done['tshirt'] = material(top_base(tee, 'tshirt', lambda p: .003 + .008 * ramp(p.z, 1.2, .95) + crumple(p, .6), lambda s: .004 + .05 * max(0, s - .03) * .6), ['cloth', 'sleeve'], parts)
    vest = slice_at(piece(tee, lambda c, f: True, 'szelki'), *both(.158, 1.4, .12))
    done['tank'] = piece(vest, lambda c, f: abs(c.x) + .12 * (c.z - 1.4) < .158 or c.z < 1.27, 'tank')
    material(grow(done['tank'], lambda p: .003 + .008 * ramp(p.z, 1.2, .95) + crumple(p, .6)), ['cloth'])
    done['longsleeve'] = material(top_base(long, 'longsleeve', lambda p: .003 + .005 * ramp(p.z, 1.2, .95) + crumple(p, .7), lambda s: .003 + .003 * math.sin(s * 40) ** 2), ['cloth', 'sleeve'], parts)

    # Bluza: luźniejsza, z zebranym dołem i mankietami, kaptur, kieszeń i sznurki.
    loose = lambda p: .011 + .016 * ramp(p.z, 1.3, 1.0) * ramp(p.z, .915, .965) + crumple(p, 1.3) * ramp(p.z, .91, .96)
    arm = lambda s: .010 + .008 * ramp(s, .1, .45) - .016 * ramp(s, .50, .53) + .0035 * math.sin(s * 46) * ramp(s, .1, .2) * ramp(s, .52, .48)
    body = material(top_base(long, 'hoodie', loose, arm), ['cloth', 'sleeve'], parts)
    pocket = patch(body, lambda c, f: c.y < -.03 and abs(c.x) < .125 - .05 * ramp(c.z, 1.0, 1.1) and .955 < c.z < 1.105, .009, 'kieszeń', 'cloth')
    extra = [hood()] + strings(body)
    for thing in extra:
        skin.give(thing)
    done['hoodie'] = merge('hoodie', body, pocket, *extra)

    # Bejsbolówka: stójka i dół w prążki, zapięcie na napy, rękawy w drugim kolorze.
    body = top_base(long, 'varsity', lambda p: .010 + .014 * ramp(p.z, 1.3, 1.0) * ramp(p.z, .925, .96) + crumple(p), arm)
    slice_at(body, level(.928), *both(.019))
    ribs = hem_ribs(.928, .515)
    material(body, ['cloth', 'sleeve', 'trim'], lambda c, f: (2 if not is_sleeve(c) else 0) if ribs(c) else parts(c, f))
    front = patch(body, lambda c, f: c.y < -.03 and abs(c.x) < .019 and .9 < c.z < 1.46, .004, 'zapięcie', 'trim', .9)
    neck = collar('stójka', .071, .021, .009, 'trim')
    skin.give(neck)
    done['varsity'] = merge('varsity', body, front, neck, *snaps(body, skin))

    # Puchówka: pikowane wałki, wysoki kołnierz i zamek.
    body = refine(top_base(long, 'puffer', lambda p: .006, lambda s: .005))
    wave = lambda v, step: abs(math.sin(math.pi * v / step)) ** .55
    puff = lambda p: (.006 + .021 * wave(along_arm(p)[0] + .01, .073) * ramp(along_arm(p)[0], .56, .5)) if is_sleeve(p) else (.006 + (.027 - .006 * ramp(p.z, 1.3, 1.45)) * wave(p.z - .885, .078)) * (1 if p.z > .885 else .5)
    grow(body, lambda p: puff(p) + crumple(p, .8))
    thin(body, 5200)
    material(slice_at(body, *both(.013)), ['cloth', 'sleeve'], parts)
    zipper = patch(body, lambda c, f: c.y < -.03 and abs(c.x) < .013 and c.z < 1.47, .005, 'zamek', 'trim', .9)
    neck = collar('kołnierz', .083, .038, .019, 'cloth', .010)
    skin.give(neck)
    done['puffer'] = merge('puffer', body, zipper, neck)

    prints = {}
    for name, thing in done.items():
        high = 1.385 if name != 'hoodie' else 1.36
        prints[name + '-print'] = planar(patch(thing, lambda c, f: f.normal.y > .25 and abs(c.x) < .19 and high - .27 < c.z < high + .02, .0035, name + '-print', 'print', 1), (.17, -.17, high - .19, high - .02))
        prints[name + '-badge'] = planar(patch(thing, lambda c, f: f.normal.y < -.3 and abs(c.x) < .1 and 1.16 < c.z < 1.36, .0045, name + '-badge', 'badge', 1), (-.075, .075, 1.19, 1.34))
        smooth = pattern_uv(thing)
        smooth.data.shade_smooth()
    return {**done, **prints}


def snaps(surface, skin):
    """Napy na zapięciu."""
    tree = BVHTree.FromObject(surface, bpy.context.evaluated_depsgraph_get())
    parts = []
    for i in range(6):
        z = .955 + i * .092
        hit = tree.ray_cast(Vector((0, -.6, z)), Vector((0, 1, 0)))[0]
        if not hit:
            continue
        rows = [[Vector((math.cos(b) * r, hit.y - .006 - h, z + math.sin(b) * r)) for b in (k / 10 * math.tau for k in range(10))] for r, h in ((.0085, 0), (.0085, .003), (.006, .0045), (.0005, .0045))]
        parts.append(grid('napa', rows, 'cloth'))
        skin.give(parts[-1])
    return parts


LEG = .087 / .85  # nogi rozchodzą się w dół


def bottoms(things):
    """Pięć par spodni z dżinsów."""
    leg = lambda p: abs(p.x) - (.11 + LEG * (.95 - p.z))
    side = lambda out: both(.11 + out + LEG * .45, .5, LEG)  # płaszczyzny wzdłuż boków nogawek
    under = lambda p: 1 - ramp(p.z, .9, 1.0)  # pod bluzą spodnie są blisko ciała
    cut = lambda name, *planes: slice_at(piece(things['jeans'], lambda c, f: True, name), *planes)
    done = {}

    slim = grow(cut('joggers', level(.13)), lambda p: (.004 + .006 * ramp(p.z, .3, .17) * ramp(p.z, .125, .16) - .013 * ramp(p.z, .14, .118) + crumple(p, .7)) * under(p))
    done['joggers'] = material(slim, ['cloth', 'trim'], lambda c, f: 1 if c.z < .13 else 0)

    knee = lambda p: ramp(-p.y, .035, .075) * ramp(p.z, .40, .45) * ramp(p.z, .60, .55)
    pads = grow(cut('cross', level(.42), level(.59), level(.86), ((0, -.052, 0), (0, 1, 0)), *side(.05)), lambda p: (.006 + .014 * knee(p) + crumple(p, .7)) * under(p))
    done['cross'] = material(pads, ['cloth', 'trim'], lambda c, f: 1 if (c.y < -.052 and .42 < c.z < .59) or (leg(c) > .05 and .59 < c.z < .86) else 0)

    done['wide'] = material(grow(cut('wide'), lambda p: (.006 + .034 * ramp(p.z, .85, .25) + crumple(p, 1.4)) * under(p)), ['cloth'])

    cargo = material(grow(cut('cargo', level(.55), level(.70), level(.745), *side(.035)), lambda p: (.007 + .012 * ramp(p.z, .85, .5) + crumple(p, 1.2) - .006 * ramp(p.z, .12, .09)) * under(p)), ['cloth'])
    bag = patch(refine(piece(cargo, lambda c, f: leg(c) > .035 and .55 < c.z < .70, 'płat')), lambda c, f: True, .020, 'kieszeń boczna', 'cloth', .1)
    flap = patch(cargo, lambda c, f: leg(c) > .035 and .70 < c.z < .745, .021, 'klapka', 'trim', .8)
    done['cargo'] = merge('cargo', cargo, bag, flap)

    short = grow(cut('krótkie', level(.565), level(.59)), lambda p: (.006 + .016 * ramp(p.z, .85, .56) + crumple(p, 1.2)) * under(p))
    done['shorts'] = material(piece(short, lambda c, f: c.z > .565, 'shorts'), ['cloth', 'trim'], lambda c, f: 1 if c.z < .59 else 0)
    for thing in done.values():
        pattern_uv(thing, legs=True)
        thing.data.shade_smooth()
    return done
