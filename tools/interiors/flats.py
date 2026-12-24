"""Mieszkania za drzwiami z prawej strony klatki: dwa okna, jedna duża przestrzeń. Cztery wystroje, gra losuje jeden na piętro."""
import math
from kit import Module, WHITE
from core import DOOR, FAR, H, P, R, SLAB

A, B, TOP = R + .075, 2.5 * P, H - SLAB  # od ściany klatki do końca drugiego okna
BACK = 4.92


def room(name, floor, wall, accent=None, curtains=None, floor_tone=WHITE):
    m = Module(name)
    m.box('plaster', WHITE, (A, B), (.02, FAR), (-SLAB, -.02))
    m.box(floor, floor_tone, (A, B), (.02, FAR), (-.02, 0))
    m.solid(A, B, .02, FAR, -SLAB, 0)
    top = TOP - .02  # nad sufitem jest już podłoga wyższego piętra
    m.face('plaster', WHITE, [(A, .02, top), (A, FAR, top), (B, FAR, top), (B, .02, top)])
    m.solid(A, B, .02, FAR, TOP, TOP + .1)
    paint, tint = ('plaster', wall), ('plaster', accent or wall)
    holes = [(x - .8, x + .8, .85, 2.35) for x in (P, 2 * P)]
    m.wall('x', (.02, .25), (A, B), (0, TOP), holes, paint, paint, sides='hi')
    m.wall('x', (BACK, FAR), (A, B), (0, TOP), (), tint, tint, sides='lo')
    m.wall('y', (B - .1, B), (.25, BACK), (0, TOP), (), paint, paint, sides='lo')
    way = [(DOOR['y'] - DOOR['wide'] / 2, DOOR['y'] + DOOR['wide'] / 2, 0, DOOR['high'])]
    m.wall('y', (A - .02, A), (.25, BACK), (0, TOP), way, paint, paint, sides='hi', solid=False)
    for x in (P, 2 * P):
        m.window(x, 1.6, .85, 2.35, curtains=curtains)
        m.radiator(x, 1.1)
    for a, b in ((A, B - .1), ):  # listwy przy podłodze
        m.box('plain', 0xe8e2d6, (a, b), (BACK - .015, BACK), (0, .08))
    m.box('plain', 0xe8e2d6, (B - .115, B - .1), (.25, BACK), (0, .08))
    return m


def table(m, x, y, w, d, h=.74, color=0x9a6a3e, legs=0x9a6a3e):
    m.box('plain', color, (x - w / 2, x + w / 2), (y - d / 2, y + d / 2), (h - .035, h), bevel=.008)
    for i in (-1, 1):
        for j in (-1, 1):
            m.box('plain', legs, (x + i * (w / 2 - .06) - .022, x + i * (w / 2 - .06) + .022), (y + j * (d / 2 - .06) - .022, y + j * (d / 2 - .06) + .022), (0, h - .03))
    m.solid(x - w / 2, x + w / 2, y - d / 2, y + d / 2, 0, h)


def chair(m, x, y, turn=0, seat=0x7c4a28):
    m.box('plain', seat, (x - .2, x + .2), (y - .2, y + .2), (.43, .47), bevel=.012, turn=turn)
    c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn))
    for i in (-1, 1):
        for j in (-1, 1):
            px, py = i * .17 * c - j * .17 * s, i * .17 * s + j * .17 * c
            m.tube('plain', 0x4c3220, (x + px, y + py, 0), (x + px, y + py, .92 if j > 0 else .44), .015, 6)
    bx, by = -.18 * s, .18 * c
    m.box('plain', seat, (x + bx - .19, x + bx + .19), (y + by - .014, y + by + .014), (.68, .9), bevel=.01, turn=turn)
    m.solid(x - .2, x + .2, y - .2, y + .2, 0, .5)


def sofa(m, x, y, w, color, turn=0, d=.88, pillows=()):
    """Kanapa z oparciem od strony +y (turn = 0)."""
    c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn))
    def part(x0, x1, y0, y1, z, tone=color, bevel=.05):
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        px, py = x + cx * c - cy * s, y + cx * s + cy * c
        m.box('plain', tone, (px - (x1 - x0) / 2, px + (x1 - x0) / 2), (py - (y1 - y0) / 2, py + (y1 - y0) / 2), z, bevel=bevel, turn=turn)
    part(-w / 2, w / 2, -d / 2, d / 2, (.08, .3))
    n = max(1, round(w / .75))
    for i in range(n):
        a = -w / 2 + .14 + i * (w - .28) / n
        part(a + .008, a + (w - .28) / n - .008, -d / 2 - .01, d / 2 - .2, (.28, .46))
        part(a + .012, a + (w - .28) / n - .012, d / 2 - .3, d / 2 - .1, (.44, .82), bevel=.06)
    part(-w / 2, w / 2, d / 2 - .16, d / 2, (.1, .8))
    for i in (-1, 1):
        part(i * w / 2 - (.15 if i > 0 else 0), i * w / 2 + (0 if i > 0 else .15), -d / 2, d / 2, (.1, .6))
    for px, tone in pillows:
        part(px - .2, px + .2, d / 2 - .4, d / 2 - .28, (.45, .8), tone, .05)
    a, b = (w / 2, d / 2) if turn % 180 == 0 else (d / 2, w / 2)
    m.solid(x - a, x + a, y - b, y + b, 0, .5)


def plant(m, x, y, h=1.1, pot=0xb9643f, green=0x3f7438):
    m.tube('plain', pot, (x, y, 0), (x, y, .3), .13, 14, .17)
    m.tube('plain', 0x3b2a1e, (x, y, .27), (x, y, .285), .155, 14)
    for i in range(16):
        a, r = i * 2.39996, .16 + .24 * ((i * 7) % 5) / 5
        top = h * (.62 + .38 * ((i * 3) % 7) / 7)
        mid = Vector3(x + r * .45 * math.cos(a), y + r * .45 * math.sin(a), top * .8 + .06)
        tip = Vector3(x + r * 1.5 * math.cos(a), y + r * 1.5 * math.sin(a), top)
        m.tube('plain', green, (x, y, .28), mid, .006, 4, .01)
        m.tube('plain', green, mid, tip, .035, 5, .002)
    m.solid(x - .15, x + .15, y - .15, y + .15, 0, .6)


def Vector3(*v):
    return v


def books(m, x0, x1, y, z, seed=1):
    colors = (0x8a2f2a, 0x2d4a6b, 0xd9c79a, 0x3e6b4a, 0x6b4a7a, 0xc98a3a, 0x33383d, 0xe8e0d0)
    x, i = x0, seed
    while x < x1 - .05:
        w, h = .022 + .02 * ((i * 7) % 5) / 5, .18 + .07 * ((i * 11) % 6) / 6
        m.box('plain', colors[(i * 5) % 8], (x, x + w), (y - .15, y), (z, z + h))
        x += w + (.002 if i % 9 else .09)
        i += 1


def kitchen(m, body, top, x0=1.75, x1=4.3, metal=0xbfc5c9):
    """Zabudowa przy tylnej ścianie: lodówka, szafki, zlew, kuchenka i półki."""
    y0, y1 = BACK - .6, BACK
    m.box('plain', 0xf0f0ee, (x0, x0 + .6), (y0 - .02, y1), (.02, 1.82), solid=True, bevel=.03)  # lodówka
    m.box('plain', metal, (x0 + .06, x0 + .08), (y0 - .055, y0 - .03), (.75, 1.25))
    n = round((x1 - x0 - .62) / .6)
    for i in range(n):
        a = x0 + .62 + i * .6
        m.box('plain', body, (a + .004, a + .596), (y0, y1), (.1, .85), bevel=.006)
        m.box('plain', metal, (a + .2, a + .4), (y0 - .02, y0 - .008), (.76, .775))
        if i != 1:
            m.box('plain', body, (a + .004, a + .596), (y1 - .33, y1), (1.45, 2.15), bevel=.006)
            m.box('plain', metal, (a + .2, a + .4), (y1 - .35, y1 - .338), (1.5, 1.515))
    a, b = x0 + .62, x0 + .62 + n * .6
    m.box('plain', 0x2b2d30, (a, b), (y0 + .05, y1), (0, .1))
    m.box('plain', top, (a, b), (y0 - .02, y1), (.85, .89), bevel=.005)
    m.box('tiles', WHITE, (a, b), (y1 - .012, y1), (.89, 1.45))
    m.box('plain', 0x1d1f22, (a + .64, a + 1.16), (y0 + .06, y0 + .54), (.89, .9))  # płyta
    for i in (-1, 1):
        for j in (-1, 1):
            m.tube('plain', 0x4a1713, (a + .9 + i * .12, y0 + .3 + j * .12, .9), (a + .9 + i * .12, y0 + .3 + j * .12, .903), .08, 16)
    m.box('plain', 0x1b1d20, (a + .66, a + 1.14), (y0 - .012, y0), (.2, .7))
    m.box('plain', metal, (a + .64, a + 1.16), (y1 - .42, y1), (1.62, 1.75), bevel=.01)  # okap
    m.tube('plain', metal, (a + 1.55, y1 - .12, .89), (a + 1.55, y1 - .12, 1.16), .014)
    m.tube('plain', metal, (a + 1.55, y1 - .12, 1.16), (a + 1.55, y1 - .3, 1.12), .012)
    m.box('plain', 0x7d8387, (a + 1.3, a + 1.75), (y0 + .1, y1 - .16), (.885, .892))
    m.solid(a, b, y0, y1, 0, .89)


def granny():
    """Mieszkanie z dawnych lat: meblościanka, wersalka, dywan i telewizor z kineskopem."""
    m = room('prl', 'parquet', 0xf0dfb8, 0xe6cf9e, 0xa8552e)
    m.lamp(P + .1, 2.6, TOP, 90)
    m.lamp(6, 2.6, TOP, 100)
    kitchen(m, 0xf2ecd9, 0x8d6b4a, x1=4.2)
    wood, dark = 0x6d3f22, 0x4f2c17
    x0, y = 4.75, BACK
    for i in range(4):  # meblościanka
        a, b = x0 + i * .69, x0 + i * .69 + .685
        if i == 1:
            m.box('plain', wood, (a, b), (y - .45, y), (.02, .62), bevel=.006)
            m.box('plain', dark, (a, b), (y - .03, y), (.62, 2.05))
            m.box('plain', wood, (a, b), (y - .45, y), (1.55, 2.05), bevel=.006)
        else:
            m.box('plain', wood, (a, b), (y - .45, y), (.02, 2.05), bevel=.006)
            m.box('plain', dark, (a + .335, a + .345), (y - .453, y - .449), (.05, 2))
            for z in (.62, 1.5):
                m.box('plain', dark, (a, b), (y - .454, y - .449), (z, z + .012))
            for s in (-.05, .05):
                m.ball('plain', 0xd2b566, (a + .34 + s, y - .465, 1.05), .014, 1, 1)
    m.solid(x0, x0 + 2.76, y - .45, y, 0, 2.05)
    m.box('plain', 0x2a2522, (x0 + .75, x0 + 1.32), (y - .42, y - .06), (.62, 1.06), bevel=.03)  # telewizor
    m.box('plain', 0x55685f, (x0 + .8, x0 + 1.17), (y - .435, y - .41), (.68, 1.01), bevel=.04)
    for i in range(3):
        m.tube('plain', 0xb9b2a0, (x0 + 1.24, y - .43, .74 + i * .1), (x0 + 1.24, y - .415, .74 + i * .1), .016)
    books(m, x0 + .72, x0 + 1.34, y - .06, 1.12, 4)
    m.box('plain', 0x8c2f2c, (4.55, 6.75), (1.1, 3.4), (0, .012))  # dywan
    m.box('plain', 0xd9b877, (4.67, 6.63), (1.22, 3.28), (.004, .014))
    m.box('plain', 0x7a2a2a, (4.75, 6.55), (1.3, 3.2), (.006, .016))
    for i in range(3):
        m.box('plain', 0xd9b877, (5.05 + i * .45, 5.35 + i * .45), (2.1, 2.4), (.008, .018), turn=45)
    sofa(m, B - .58, 2.3, 1.95, 0x7a6a2e, 270, pillows=((-.6, 0xc05f33), (.55, 0xd8c08a)))
    table(m, 5.95, 2.25, .6, 1.1, .5, 0x7a4a28, 0x5c371e)
    m.box('plain', 0xf4efe2, (5.8, 6.1), (2.05, 2.45), (.5, .503), turn=20)
    m.tube('plain', 0xc9dbe0, (5.95, 2.25, .503), (5.95, 2.25, .64), .035, 12, .05)
    table(m, P, .95, 1.0, .7, .74, 0xe9e2d2, 0x8d8d8d)
    chair(m, P - .1, 1.6, 180, 0x9c6a3a)
    chair(m, P + .85, .98, 90, 0x9c6a3a)
    plant(m, 7.15, .75, 1.15)
    m.box('plain', 0x6d3f22, (B - .13, B - .1), (1.75, 2.85), (1.45, 2.05), bevel=.01)  # obraz
    m.box('plain', 0x7ba0a8, (B - .136, B - .128), (1.82, 2.78), (1.75, 1.98))
    m.box('plain', 0x5b7a3f, (B - .137, B - .128), (1.82, 2.78), (1.52, 1.75))
    return m


def modern():
    """Nowe mieszkanie: wyspa kuchenna, narożnik i duży telewizor."""
    m = room('nowe', 'parquet', 0xf3f3f1, 0x55646c, 0xc9ced1, 0xe2d2b4)
    m.panel(6, 2.6, TOP, 1.4, .3, 85)
    kitchen(m, 0xf6f6f4, 0xb98a56, x1=4.9)
    m.box('plain', 0x39434a, (2.75, 4.35), (3.0, 3.55), (.02, .88), solid=True, bevel=.008)  # wyspa
    m.box('plain', 0xb98a56, (2.7, 4.4), (2.85, 3.6), (.88, .92), bevel=.006)
    for x in (3.1, 3.95):
        m.tube('plain', 0x22262a, (x, 3.2, TOP), (x, 3.2, 1.95), .006, 5)
        m.tube('plain', 0x22262a, (x, 3.2, 1.98), (x, 3.2, 1.78), .03, 16, .13)
        m.ball('lamp', 0xffe2b0, (x, 3.2, 1.79), .045)
        m.lights.append(('POINT', (x, 3.2, 1.66), 34, (1, .85, .62), .05))
        m.tube('plain', 0x22262a, (x, 2.6, 0), (x, 2.6, .62), .02)
        m.tube('plain', 0x22262a, (x, 2.6, 0), (x, 2.6, .015), .17, 18)
        m.tube('plain', 0xb98a56, (x, 2.6, .62), (x, 2.6, .67), .17, 18)
        m.solid(x - .15, x + .15, 2.45, 2.75, 0, .67)
    m.box('plain', 0xd9d6cd, (4.9, 7.2), (1.0, 3.2), (0, .016))
    m.box('plain', 0xb9c2c4, (5, 7.1), (1.1, 3.1), (.004, .02))
    sofa(m, 6.0, 4.35, 2.4, 0x6f7d86, 0, pillows=((-.7, 0xe0a63a), (.75, 0xe9e9e6)))
    sofa(m, B - .57, 3.25, 1.35, 0x6f7d86, 270)
    table(m, 5.75, 2.9, 1.0, .55, .38, 0xd8b98a, 0x22262a)
    m.box('plain', 0x2b2f33, (5, 7), (.52, .9), (.12, .5), solid=True, bevel=.008)  # szafka RTV pod oknem
    m.box('plain', 0x0e1012, (B - .15, B - .11), (.95, 2.4), (.95, 1.8), bevel=.01)  # telewizor
    m.box('plain', 0x24364a, (B - .156, B - .148), (.98, 2.37), (.98, 1.77))
    for z in (.95, 1.35, 1.75):
        m.box('plain', 0xb98a56, (5.0, 7.0), (BACK - .24, BACK), (z + .3, z + .33))
    books(m, 5.05, 5.9, BACK - .02, 1.28, 2)
    books(m, 6.2, 6.8, BACK - .02, 1.68, 6)
    plant(m, 4.62, .72, 1.45, 0xe7e7e3, 0x47803f)
    plant(m, 7.2, 4.4, .9, 0x33383d, 0x5a8f4a)
    return m


def renovation():
    """Remont: folia, wiadra, drabina i gołe ściany."""
    m = room('remont', 'terrazzo', 0xcfc6b6, 0xbdb3a2, None, 0xa9a49b)
    for x in (P + .2, 6):  # goła żarówka
        m.tube('plain', 0x2a2a2a, (x, 2.6, TOP), (x, 2.6, TOP - .35), .006, 5)
        m.ball('lamp', 0xffe0a8, (x, 2.6, TOP - .4), .05)
        m.lights.append(('POINT', (x, 2.6, TOP - .48), 85, (1, .82, .58), .05))
    for x, y, w, h in ((2.2, BACK, 1.1, 1.3), (4.8, BACK, 1.6, .9), (6.4, BACK, .8, 1.7)):  # świeża gładź
        m.box('plain', 0xefece4, (x, x + w), (y - .006, y), (.4, .4 + h))
    m.box('plain', 0xbfd3dc, (4.4, 7.2), (.9, 3.6), (0, .006))  # folia
    for x, y, c in ((5.2, 1.6, 0xf2f2f0), (5.65, 1.95, 0xf2f2f0), (6.3, 1.3, 0x3b7fc4), (3.1, 3.9, 0x8a8f93)):
        m.tube('plain', c, (x, y, 0), (x, y, .34), .14, 18, .16)
        m.tube('plain', 0xe8dfc8, (x, y, .3), (x, y, .335), .148, 18)
        m.solid(x - .15, x + .15, y - .15, y + .15, 0, .34)
    for i in (-1, 1):  # drabina
        for a, b in (((6.6 + i * .24, 3.1, 0), (6.6 + i * .17, 3.55, 1.9)), ((6.6 + i * .24, 4.1, 0), (6.6 + i * .17, 3.65, 1.9))):
            m.tube('plain', 0xb8bec3, a, b, .022, 6)
    for k in range(6):
        t = (k + .7) / 6.6
        m.tube('plain', 0xb8bec3, (6.38, 3.1 + .45 * t, 1.9 * t), (6.82, 3.1 + .45 * t, 1.9 * t), .016, 6)
    m.solid(6.33, 6.87, 3.05, 4.15, 0, 1.9)
    for i in range(5):  # płyty gipsowe i worki
        m.box('plain', 0xd9d8d2, (1.9, 3.1), (BACK - .06 - i * .022, BACK - .042 - i * .022), (.02, 2.1))
    m.solid(1.9, 3.1, BACK - .16, BACK, 0, 2.1)
    for i in range(4):
        m.box('plain', 0xc7b48a, (3.6 + .03 * i, 4.2 + .03 * i), (4.25, 4.75), (i * .13, .125 + i * .13), bevel=.05, turn=4 * i - 5)
    m.solid(3.55, 4.3, 4.2, 4.8, 0, .5)
    table(m, 3.2, 1.1, 1.5, .6, .8, 0xc9a06a, 0xa57c49)
    m.box('plain', 0xd8542c, (2.8, 3.1), (1, 1.12), (.8, .95), bevel=.02)
    return m


def office():
    """Biuro: cztery biurka, tablica i szafy na dokumenty."""
    m = room('biuro', 'plain', 0xf1f2f1, 0x4f7f8f, None, 0x6b7378)
    for x in (P + .1, 6):
        for y in (1.5, 3.6):
            m.panel(x, y, TOP, 1.2, .3, 46)
    for x, y, turn in ((3.35, 1.15, 1), (3.35, 3.35, -1), (6.1, 1.15, 1), (6.1, 3.35, -1)):
        table(m, x, y, 1.5, .75, .74, 0xe3d6bd, 0x8f979c)
        m.box('plain', 0x15181b, (x - .32, x + .32), (y - .02 - turn * .12, y + .02 - turn * .12), (.88, 1.25), bevel=.008)
        s = y - turn * .12 + turn * .022
        m.box('plain', 0x3a78a8, (x - .3, x + .3), sorted((s, s + turn * .004)), (.9, 1.23))
        m.box('plain', 0x15181b, (x - .03, x + .03), (y - .03 - turn * .12, y + .03 - turn * .12), (.74, .9))
        m.box('plain', 0x24282c, (x - .22, x + .22), (y + turn * .16 - .07, y + turn * .16 + .07), (.74, .76))
        cy = y + turn * .52  # krzesło na kółkach
        m.tube('plain', 0x2a2e33, (x, cy, .08), (x, cy, .45), .03)
        for k in range(5):
            a = k * 1.2566
            m.tube('plain', 0x2a2e33, (x, cy, .1), (x + .27 * math.cos(a), cy + .27 * math.sin(a), .05), .02, 6)
        m.box('plain', 0x2f4b5c, (x - .23, x + .23), (cy - .22, cy + .22), (.44, .53), bevel=.035)
        m.box('plain', 0x2f4b5c, (x - .21, x + .21), (cy + turn * .24 - .035, cy + turn * .24 + .035), (.6, 1.12), bevel=.03)
        m.solid(x - .22, x + .22, cy - .2, cy + .22, 0, .55)
    for i in range(4):  # szafy
        a = 1.8 + i * .8
        m.box('plain', 0xd8dadb, (a + .004, a + .796), (BACK - .42, BACK), (0, 1.3), bevel=.006)
        m.box('plain', 0x9aa1a6, (a + .38, a + .42), (BACK - .435, BACK - .42), (.6, .75))
        books(m, a + .05, a + .72, BACK - .1, 1.3, 3 + i * 5)
    m.solid(1.8, 5, BACK - .42, BACK, 0, 1.6)
    m.box('plain', 0xc7ccd0, (B - .13, B - .1), (1.2, 3.3), (.95, 2.05))  # tablica
    m.box('plain', 0xfbfcfc, (B - .135, B - .125), (1.24, 3.26), (.99, 2.01))
    for i, (y, z, w, c) in enumerate(((1.5, 1.8, .7, 0x2a5fa8), (1.5, 1.66, 1.1, 0x33383d), (1.5, 1.52, .9, 0x33383d), (2.75, 1.3, .3, 0xc0392b))):
        m.box('plain', c, (B - .138, B - .134), (y, y + w), (z, z + .018))
    m.tube('plain', 0xeef2f4, (5.5, 4.65, 0), (5.5, 4.65, 1), .16, 16)  # dystrybutor wody
    m.tube('plain', 0x86bfe0, (5.5, 4.65, 1), (5.5, 4.65, 1.36), .13, 16)
    m.solid(5.35, 5.65, 4.5, 4.8, 0, 1.3)
    plant(m, 7.15, 4.45, 1.5, 0xe7e7e3)
    return m
