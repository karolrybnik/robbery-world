"""Tabor: zespół elektryczny w barwach Kolei Śląskich, towarowy elektrowóz ET22 i węglarka z węglem. Długości muszą się zgadzać z KINDS w src/train.js."""
import math
import random
import bmesh
from hull import body, bogie, ends, hull, pantograph
from parts import Kit
from shape import CHROME, GLASS, LAMP, PAINT

LIT = 5
WHITE, BLUE, YELLOW, GREY, NIGHT = 0xe9edef, 0x123f86, 0xf2b10c, 0x8d959b, 0x0b0d10
# wysokość, wcięcie boku, przodu, promień
SIDE = [(.36, .10), (.52, .03), (.80, .006), (1.10, 0), (1.35, .001), (2.0, .012), (2.72, .05), (3.05, .085), (3.28, .16), (3.46, .30), (3.60, .52), (3.68, .80), (3.70, 1.0)]
NOSE = [.55, .30, .10, .02, .04, .42, 1.18, 1.55, 1.85, 2.15, 2.45, 2.75, 3.0]


def pane(m, kit, a, b, z0, z1, layer, color, out, side):
    """Prostokąt na burcie od a do b, wygięty razem z nią."""
    m.sheet(kit, [m.at(b), m.at(a)], [z0] + [l[0] for l in m.LEVELS if z0 + .02 < l[0] < z1 - .02] + [z1], layer, color, out, (side,))


def panes(m, kit, far, spans, z0, z1, seed):
    """Okna z siedzeniami i ludźmi w środku."""
    dice = random.Random(seed)
    for side in (1, -1):
        for a, b in spans:
            pane(m, kit, a, b, z0, z1, LIT, 0x18212a, .009, side)
            if far:
                continue
            n = max(1, round((b - a) / .8))
            for j in range(n):
                y = a + (b - a) * (j + .5) / n
                m.patch(kit, [(y - .22, z0 + .01), (y + .2, z0 + .01), (y + .18, z0 + .42), (y - .17, z0 + .42)], GLASS, 0x1d3f73, .0105, (side,))
                if dice.random() < .5:
                    lift, dress = dice.random() * .06, dice.choice((0x23272d, 0x5a2a2c, 0x2b3a30, 0x3c3a56, 0x6a6257))
                    m.patch(kit, [(y - .2, z0 + .02), (y + .2, z0 + .02), (y + .17, z0 + .3 + lift), (y + .07, z0 + .4 + lift), (y - .07, z0 + .4 + lift), (y - .17, z0 + .3 + lift)], GLASS, dress, .0115, (side,))
                    m.patch(kit, m.ring(y + .01, z0 + .52 + lift, .105), GLASS, dice.choice((0x7a5b48, 0x8d6a52, 0x33261d)), .0125, (side,))


def doors(m, kit, far, places):
    for y in places:
        for side in (1, -1):
            pane(m, kit, y - .72, y + .72, .60, 2.74, 0, 0x0a0b0c, .009, side)
            for s in (-1, 1):
                a, b = sorted((y + s * .02, y + s * .69))
                pane(m, kit, a, b, .64, 2.70, PAINT, YELLOW, .014, side)
                pane(m, kit, a + .12, b - .12, 1.30, 2.55, LIT, 0x18212a, .018, side)
            if not far:
                m.patch(kit, [(y - .80, .52), (y + .80, .52), (y + .80, .57), (y - .80, .57)], 0, 0x9aa0a4, .03, (side,))


def coach(front, far=False):
    """Wagon elektrycznego zespołu. front = z kabiną i nosem."""
    length = 19 if front else 17.4
    m = hull(1.425, length, [(z, s, n if front else 0, .78 if front else .05) for (z, s), n in zip(SIDE, NOSE)], .14 if front else 0)
    kit = Kit()
    body(m, kit, far, WHITE)
    half = length / 2
    start = m.at(half - 3.3) if front else m.at(half - .3)
    everywhere = m.steps(0 if front else m.FLAT + m.TURN * .9, m.at(-half + .02), far)
    m.sheet(kit, everywhere, [.42, .52, .80, .98], PAINT, BLUE, .004)
    m.sheet(kit, everywhere, [.985, 1.03], PAINT, YELLOW, .005)
    m.sheet(kit, m.steps(m.FLAT + m.TURN * .9, m.at(-half + .02), far), [2.86, 3.05, 3.28], PAINT, BLUE, .004)
    m.sheet(kit, m.steps(start, m.at(-half + .3), far), [1.38, 2.0, 2.66], GLASS, NIGHT, .005)
    places = [half - 6.6, -half + 4.6] if front else [half - 4.4, -half + 4.4]
    doors(m, kit, far, places)
    edges = [-half + .45] + [v for y in sorted(places) for v in (y - .86, y + .86)] + [half - 3.5 if front else half - .45]
    spans = []
    for a, b in zip(edges[::2], edges[1::2]):
        n = max(1, round((b - a) / 1.75))
        spans += [(a + (b - a) * i / n + .03, a + (b - a) * (i + 1) / n - .03) for i in range(n)]
    panes(m, kit, far, spans, 1.44, 2.60, 7 if front else 3)
    if front:
        cab = m.FLAT + m.TURN * .96
        m.sheet(kit, m.steps(0, cab, far), [1.03, 1.10, 1.35, 1.52], PAINT, YELLOW, .006)
        m.sheet(kit, m.steps(0, cab, far), [1.52, 1.75, 2.0, 2.3, 2.72, 3.0], GLASS, NIGHT, .008)
        m.sheet(kit, m.steps(0, m.FLAT * .75, far), [3.06, 3.24], LAMP, 0xffb52e, .012)  # tablica kierunkowa
        for side in (1, -1):
            m.patch(kit, [(half - 3.2, 1.45), (half - 2.55, 1.45), (half - 2.75, 2.5), (half - 3.2, 2.5)], GLASS, 0x1a222a, .010, (side,))
            t = m.FLAT * .92
            m.sheet(kit, [t - .2, t, t + .2], [.84, .93], LAMP, 0xf4f8ff, .014, (side,))
            m.sheet(kit, [t - .2, t, t + .2], [.76, .82], LAMP, 0xb0161a, .014, (side,))
        kit.box((0, half - .42, .42), (2.0, .5, .34), 0x15181b, bevel=0 if far else .08)
        kit.box((0, half - .12, .62), (.34, .5, .26), 0x2b2e31, bevel=0 if far else .04)
    for way in ([-1] if front else [1, -1]):  # przejście do sąsiedniego wagonu
        kit.box((0, way * (half + .14), 1.95), (2.3, .34, 2.7), 0x1a1c1e)
    for y in (half - 3.7 if front else half - 3.0, -half + 3.0):
        bogie(kit, y, far)
    for y, long in ((0, length * .34),):  # skrzynie pod podłogą
        for side in (1, -1):
            kit.box((side * .95, y, .56), (.62, long, .42), 0x2a2e32, bevel=0 if far else .03)
    for y, long in ((half * .30, 2.6), (-half * .36, 2.9)):  # klimatyzacja
        kit.box((0, y, 3.72), (1.35, long, .10), 0xb9c0c4, bevel=0 if far else .03)
    if not front:
        pantograph(kit, 0, 3.72, 5.32, far)
    elif not far:
        for side in (1, -1):
            kit.text('Koleje Śląskie', (side * 1.436, -1.2, .74), .26, 0xffffff, side_turn(side), CHROME)
    return kit


def side_turn(side):
    from mathutils import Matrix
    return Matrix.Rotation(side * math.pi / 2, 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'X')


def loco(far=False):
    GREEN, CREAM = 0x23553a, 0xe6c04a
    rows = [(.62, .06, .10, .34), (.80, .01, .04, .36), (1.3, 0, 0, .36), (1.9, .0, .03, .36), (2.05, .004, .06, .36), (2.85, .03, .42, .34), (3.1, .07, .50, .32),
            (3.35, .20, .60, .3), (3.52, .48, .85, .3), (3.60, .85, 1.3, .3)]
    m = hull(1.49, 18.4, rows, .16, both=True)
    kit = Kit()
    body(m, kit, far, GREEN)
    all_round = m.steps(0, m.END, far)
    m.sheet(kit, all_round, [1.30, 1.62], PAINT, CREAM, .004)
    m.sheet(kit, all_round, [.63, .80, .86], 0, 0x1d2023, .005)
    for back in (False, True):
        span = lambda a, b: [m.END - t if back else t for t in m.steps(a, b, far)][::-1 if back else 1]
        m.sheet(kit, span(.05, m.FLAT * .98), [2.02, 2.4, 2.84], GLASS, 0x0c1014, .012)
        m.sheet(kit, span(0, .05), [2.02, 2.84], PAINT, GREEN, .013)
        for side in (1, -1):
            for t, r, z in ((m.FLAT * .72, .17, 1.08), (m.FLAT * .3, .09, 1.08)):
                t = m.END - t if back else t
                p, q = m.spot(t, z, .0), m.spot(t, z, .06)
                kit.rod((p.x * side, p.y, z), (q.x * side, q.y, z), r, 0x9aa1a5, CHROME, 8 if far else 18)
                q = m.spot(t, z, .07)
                kit.rod((p.x * side, p.y, z), (q.x * side, q.y, z), r * .8, 0xf3f6ee if r > .1 else 0xa5161a, LAMP, 8 if far else 18)
    for way in (1, -1):
        for side in (1, -1):
            a, b = sorted((way * 7.9, way * 7.25))
            m.patch(kit, [(a, 2.0), (b, 2.0), (b, 2.8), (a, 2.8)], GLASS, 0x0c1014, .008, (side,))
            a, b = sorted((way * 7.0, way * 6.4))
            pane(m, kit, a, b, .9, 2.85, 0, 0x17351f, .009, side)
            pane(m, kit, a + .03, b - .03, .93, 2.82, PAINT, GREEN, .013, side)
        ends(kit, way * 9.0, far)
    for side in (1, -1):  # żaluzje i okna maszynowni
        for k in range(7):
            y = -5.1 + k * 1.7
            m.patch(kit, [(y - .55, 1.95), (y + .55, 1.95), (y + .55, 2.72), (y - .55, 2.72)], 0 if k % 2 else GLASS, 0x14251a if k % 2 else 0x0c1014, .007, (side,))
            for j in range(0 if far or not k % 2 else 7):
                m.patch(kit, [(y - .52, 2.0 + j * .1), (y + .52, 2.0 + j * .1), (y + .52, 2.05 + j * .1), (y - .52, 2.05 + j * .1)], PAINT, 0x2c6646, .012, (side,))
        if not far:
            kit.text('ET22-1147', (side * 1.50, 0, 1.46), .27, 0x14301f, side_turn(side))
    for y in (5.2, -5.2):
        bogie(kit, y, far, (1.75, 0, -1.75), .62, 1.12)
    kit.box((0, 0, .85), (2.2, 3.4, .5), 0x202427, bevel=0 if far else .05)
    for y, long in ((0, 6.5),):
        kit.box((0, y, 3.66), (1.4, long, .16), 0x3d4a43, bevel=0 if far else .04)
    pantograph(kit, 6.0, 3.62, 5.32, far)
    pantograph(kit, -6.0, 3.62, 5.32, far, up=False)
    return kit


def coal(far=False):
    """Węglarka: 14 m ze zderzakami."""
    kit, RUST, RIB = Kit(), 0x6e3a28, 0x5b2f21
    half, long, floor, top = 1.42, 13.0, 1.22, 3.02
    kit.box((0, 0, 1.12), (2.5, long, .2), 0x2f2622)
    for side in (1, -1):
        kit.box((side * 1.1, 0, .98), (.12, long - .6, .3), 0x2f2622)
        kit.box((side * half, 0, (floor + top) / 2), (.07, long, top - floor), RUST)
        kit.box((0, side * (long / 2 - .03), (floor + top) / 2), (half * 2, .07, top - floor), RUST)
        kit.box((side * (half + .035), 0, top), (.13, long + .04, .12), RIB)
        kit.box((side * (half + .035), 0, floor + .03), (.10, long, .14), RIB)
        kit.box((0, side * (long / 2 + .01), top), (half * 2 + .1, .12, .12), RIB)
        for k in range(10):
            y = -long / 2 + .06 + k * (long - .12) / 9
            kit.box((side * (half + .06), y, (floor + top) / 2), (.10, .13, top - floor), RIB)
        if not far:
            for k in (3, 6):  # drzwi w burcie
                y = -long / 2 + .06 + (k - .5) * (long - .12) / 9
                kit.box((side * (half + .045), y, 2.05), (.04, .5, .06), 0x3a3a3a)
            for k in range(3):
                kit.box((side * .75 * (k - 1), long / 2 * side + side * .05, 2.1), (.12, .08, top - floor), RIB)
            kit.box((side * (half + .045), 5.3, 1.75), (.02, .9, .5), 0xd9d6cc)
            kit.text('Eaos', (side * (half + .058), 5.3, 1.86), .2, 0x20201e, side_turn(side))
            kit.text('31 51 5971 0140', (side * (half + .058), 5.3, 1.64), .1, 0x20201e, side_turn(side))
        ends(kit, side * long / 2, far)
    dice, bm = random.Random(5), bmesh.new()  # węgiel: dwa usypane garby
    nx, ny = (4, 10) if far else (12, 52)
    grid = []
    for j in range(ny + 1):
        y = -long / 2 + .06 + (long - .12) * j / ny
        row = []
        for i in range(nx + 1):
            x = -half + .04 + (half * 2 - .08) * i / nx
            edge = min(1, (half - abs(x)) / .7) * min(1, (long / 2 - abs(y)) / .9)
            z = 2.72 + .38 * edge * (.72 + .28 * math.cos(y * 1.05)) + (0 if far else dice.uniform(-.05, .05))
            row.append(bm.verts.new((x, y, z)))
        grid.append(row)
    for a, b in zip(grid, grid[1:]):
        for i in range(nx):
            bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    kit.add(bm, 0, 0x17181a, 12)
    for y in (4.5, -4.5):
        bogie(kit, y, far, (.9, -.9), .46, 1.0)
    return kit


MODELS = {'front': lambda far: coach(True, far), 'middle': lambda far: coach(False, far), 'loco': loco, 'coal': coal}
