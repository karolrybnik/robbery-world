"""Klatka schodowa: parter, zwykłe piętro, nadbudówka na dachu i winda. Kolumna okien ma P metrów, piętro H metrów.
Drzwi wejściowe są w x = 0. Z lewej schody, na wprost winda, z prawej mieszkania."""
import math
from kit import Module, WHITE

P, H, SLAB = 3.05, 3.0, .22
L, R, FAR = -1.5 * P, .5 * P, 5.05  # lewa ściana, prawa ściana i tył klatki
STAIR = dict(steps=8, tread=.29, start=1.6, a=(-2.97, -1.56), b=(L + .08, -3.09), turn=3.63)
DOOR = dict(y=2.38, wide=.95, high=2.06)  # drzwi mieszkania w prawej ścianie
LIFT = dict(x=.8, y=(3.62, 4.88), front=(3.42, 3.55), open=.5, high=2.1)
TERRAZZO, STONE = ('terrazzo', WHITE), 0xb9b4a8
METAL = 0x4a4f55


def floor(m, hole=True):
    """Płyta podłogi. hole = nad biegiem schodów i szybem windy jej nie ma."""
    s = STAIR['start']
    parts = [((L, R + .15), (.02, s)), ((-1.5, R + .15), (s, LIFT['front'][1]))]
    if not hole:
        parts = [((L, R + .15), (.02, FAR))]
    for x, y in parts:
        m.box('plaster', WHITE, x, y, (-SLAB, -.02), solid=False)
        m.box(*TERRAZZO, x, y, (-.02, 0))
        m.solid(*x, *y, -SLAB, 0)
    m.box('plain', 0x8f897d, (L, -1.5), (s - .02, s + .015), (-SLAB, .004))  # krawędź nad schodami


def stairs(m):
    """Dwa biegi: pierwszy w głąb (bliżej holu), półpiętro i drugi z powrotem do okna."""
    n, t, y0, turn = STAIR['steps'], STAIR['tread'], STAIR['start'], STAIR['turn']
    rise = H / 2 / n
    for (x0, x1), base, way in ((STAIR['a'], 0, 1), (STAIR['b'], H / 2, -1)):
        first = y0 if way > 0 else turn
        for i in range(1, n):
            y = sorted((first + way * (i - 1) * t, first + way * i * t))
            top = base + i * rise
            m.box(*TERRAZZO, (x0, x1), y, (top - .035, top))
            m.box('plaster', 0xe9e5da, (x0, x1), y, (top - rise - .02, top - .035))
            nose = first + way * (i - 1) * t
            m.box('plain', 0x6f6a60, (x0, x1), sorted((nose, nose - way * .02)), (top - .035, top + .002))
            m.solid(x0, x1, *y, top - .26, top)
        # spód biegu
        a, b = first, first + way * (n - 1) * t
        lo, hi = base - .1, base + (n - 1) * rise - .1
        under = [(x0, a, lo), (x1, a, lo), (x1, b, hi), (x0, b, hi)]
        m.face('plaster', WHITE, under if way < 0 else under[::-1])
        for x in (x0, x1):
            side = [(x, a, lo), (x, b, hi), (x, b, hi + .12), (x, a, lo + .12)]
            m.face('plaster', 0xe9e5da, side[::-1] if (x == x0) == (way > 0) else side)
        inner = x0 + .05 if way > 0 else x1 - .05  # poręcz od strony środka
        for i in range(0, n, 1):
            y = first + way * max(0, i - .5) * t
            z = base + i * rise
            m.tube('plain', METAL, (inner, y, z - .02), (inner, y, z + .9), .011, 5)
        m.tube('plain', 0x8a5a34, (inner, first, base + .95), (inner, first + way * (n - 1) * t, base + (n - 1) * rise + .95), .028, 8)
    half = H / 2
    m.box('plaster', WHITE, (L, -1.5), (turn, FAR), (half - .2, half - .02))
    m.box(*TERRAZZO, (L, -1.5), (turn, FAR), (half - .02, half))
    m.solid(L, -1.5, turn, FAR, half - .2, half)
    m.solid(-3.07, -2.99, y0, turn, 0, H)  # między biegami nie da się spaść


def shell(m, front, top=H - SLAB, flat=True, out=False):
    """Ściany klatki. front = otwory w ścianie od ulicy, flat = otwór na drzwi mieszkania albo wyjście na dach."""
    z = (0, top)
    m.wall('x', (.02, .25), (L, R + .15), z, front, sides='hi')
    m.wall('y', (L, L + .08), (.25, FAR), z, sides='hi')
    m.wall('x', (4.92, FAR), (L, -1.5), z, sides='lo')
    m.wall('y', (-1.56, -1.44), (STAIR['start'], FAR), z)
    m.wall('x', (4.92, FAR), (-1.5, R + .15), z, sides='lo', solid=False)
    way = [(DOOR['y'] - DOOR['wide'] / 2, DOOR['y'] + DOOR['wide'] / 2, 0, DOOR['high'])] if flat else []
    m.wall('y', (R - .075, R + .075), (.25, FAR), z, way, sides='lo')
    a = LIFT['open']
    m.wall('x', LIFT['front'], (-1.5, R), z, [(-a, a, 0, LIFT['high'])])
    for x in (-a - .1, a):  # stalowa rama windy
        m.box('steel', 0xc4c9ce, (x, x + .1), (LIFT['front'][0] - .03, LIFT['front'][0]), (0, LIFT['high'] + .1))
    m.box('steel', 0xc4c9ce, (-a, a), (LIFT['front'][0] - .03, LIFT['front'][0]), (LIFT['high'], LIFT['high'] + .1))
    m.box('plain', 0x2b2f34, (a + .2, a + .32), (LIFT['front'][0] - .025, LIFT['front'][0]), (1.02, 1.3), bevel=.008)
    m.box('lamp', 0xff8a3c, (a + .235, a + .285), (LIFT['front'][0] - .034, LIFT['front'][0]), (1.1, 1.15))
    for x0, x1 in ((-1.5, -LIFT['x'] - .05), (LIFT['x'] + .05, R)):  # szyb obok kabiny
        m.solid(x0, x1, LIFT['front'][1], FAR, *z)
    for x0, x1 in ((L + .08, -3.0), ):
        m.box('plain', 0xd8d3c7, (x0, x0 + .015), (.3, 4.9), (0, .09))
    ceil = top
    m.lamp(0, 1.9, ceil, 36)
    m.lamp(-3.03, .95, ceil, 28)


def hall_details(m):
    m.radiator(0, 1)
    m.box('plain', 0x7d8a86, (R - .1, R - .075), (.75, 1.35), (1.2, 1.9), bevel=.006)  # skrzynka z licznikami
    m.box('plain', 0xe0b13a, (R - .105, R - .1), (1, 1.1), (1.62, 1.72))
    m.box('plain', 0x5a4636, (.6, 1.38), (2.02, 2.74), (0, .018))  # wycieraczka
    m.tube('plain', 0xd9d6cc, (-1.36, 3.3, 0), (-1.36, 3.3, H - SLAB), .03)
    m.tube('plain', 0xc4342c, (-1.33, 1.9, .52), (-1.33, 1.9, .98), .075, 14)  # gaśnica
    m.tube('plain', 0x1b1b1d, (-1.33, 1.9, .98), (-1.33, 1.9, 1.06), .03)
    m.box('plain', 0xffffff, (-1.44, -1.43), (1.8, 2), (1.2, 1.4))


def typical():
    m = Module('pietro')
    floor(m)
    stairs(m)
    shell(m, [(-.7, .7, .92, 2.4), (-P - .6, -P + .6, .92, 2.4)])
    m.window(0, 1.4, .92, 2.4)
    m.window(-P, 1.2, .92, 2.4)
    hall_details(m)
    for x, r, tone in ((-.42, .13, 0x4c7a3d), (.38, .1, 0x5d8c46)):  # kwiatki na parapecie
        m.tube('plain', 0x9c5a3c, (x, .33, .925), (x, .33, 1.05), .055, 10, .075)
        for k in range(9):
            a = k * 2.4
            m.tube('plain', tone, (x, .33, 1.04), (x + r * math.cos(a), .33 + r * .6 * math.sin(a), 1.16 + .03 * (k % 4)), .012, 4, .002)
    return m


def ground():
    m = Module('parter')
    floor(m, hole=False)
    stairs(m)
    shell(m, [(-.72, .72, 0, 2.3), (-P - .6, -P + .6, .92, 2.4)])
    m.window(-P, 1.2, .92, 2.4)
    hall_details(m)
    m.faces = [f for f in m.faces if not (f[0] == 'plain' and f[1] == 0xeeece5)]  # bez kaloryfera pod drzwiami
    m.solids = [s for s in m.solids if not (s[5] == .74 and s[0] == -.5)]
    for x in (-.68, -.02, .64):  # drzwi wejściowe od środka
        m.box('plain', 0x3f464d, (x, x + .04), (.08, .15), (0, 2.3))
    for z in ((0, .1), (1.0, 1.06), (2.24, 2.3)):
        m.box('plain', 0x3f464d, (-.68, .68), (.085, .145), z)
    m.face('glass', 0xdcefff, [(-.7, .11, .1), (-.7, .11, 2.24), (.7, .11, 2.24), (.7, .11, .1)])
    for i in range(12):  # skrzynki na listy
        y, z = 2.25 + (i % 4) * .24, 1.05 + (i // 4) * .24
        m.box('plain', 0x9aa4ab, (-1.44, -1.32), (y, y + .225), (z, z + .225), bevel=.006)
        m.box('plain', 0x2c3136, (-1.322, -1.316), (y + .04, y + .185), (z + .15, z + .17))
    m.solid(-1.44, -1.31, 2.25, 3.2, 1.05, 1.78)
    m.box('plain', 0x6b4a2e, (-1.44, -1.41), (1.75, 2.15), (1.15, 1.85))  # tablica ogłoszeń
    for y, z, w, h, c in ((1.79, 1.5, .13, .28, 0xf7f3e6), (1.95, 1.55, .16, .22, 0xf3e6a2), (1.8, 1.2, .3, .24, 0xffffff)):
        m.box('plain', c, (-1.411, -1.405), (y, y + w), (z, z + h))
    m.box('plain', 0x33373b, (-.6, .6), (.45, 1.25), (0, .015))
    m.box('plain', 0x8f897d, (L + .08, -1.56), (1.62, 1.7), (0, .9), solid=False)
    m.faces = [f for f in m.faces if not (f[1] == 0x8f897d and f[2][0].y > 1.6 and f[2][0].z > .01)]
    return m


def roof():
    """Nadbudówka: schody kończą się tutaj, a z prawej są drzwi na dach."""
    m = Module('dach')
    floor(m)
    top = 2.62
    shell(m, [], top)
    m.box('plaster', WHITE, (L, R + .15), (.02, FAR), (top, top + .02))
    y = STAIR['start']
    x0, x1 = STAIR['a'][0] - .06, STAIR['a'][1]
    m.solid(x0, x1, y - .04, y + .02, 0, 1.05)
    for i in range(12):
        x = x0 + (x1 - x0) * i / 11
        m.tube('plain', METAL, (x, y, 0), (x, y, 1), .011, 5)
    m.tube('plain', 0x8a5a34, (x0, y, 1.02), (x1, y, 1.02), .028, 8)
    m.solid(-3.07, -2.99, y, STAIR['turn'], 0, H)
    m.box('plain', 0x8a9096, (R - .12, R - .075), (.6, 1.3), (1.1, 1.9), bevel=.006)
    m.box('plain', 0xf2c230, (R - .125, R - .12), (.85, 1.05), (1.45, 1.65))
    m.box('plain', 0x59605f, (.5, 1.3), (.35, .75), (0, .5), solid=True, bevel=.02)  # skrzynia z narzędziami
    return m


def lift():
    m = Module('winda')
    x, (y0, y1) = LIFT['x'], LIFT['y']
    top = 2.25
    m.box('plain', 0x3a3d40, (-x, x), (LIFT['front'][1] - .1, y1), (-.05, 0))
    m.solid(-x, x, LIFT['front'][0], y1 + .1, -.2, 0)
    steel = 0xc3c8cc
    for wall in ('l', 'r'):
        s = -x if wall == 'l' else x
        quad = [(s, y0 - .06, 0), (s, y1, 0), (s, y1, top), (s, y0 - .06, top)]
        m.face('steel', steel, quad if wall == 'l' else quad[::-1])
        m.tube('plain', 0x8d9398, (s * .93, y0 + .1, .95), (s * .93, y1 - .05, .95), .02)
        m.box('plain', 0x55595e, sorted((s, s * .985)), (y0, y1), (0, .14))
    m.solid(-x - .1, -x, y0 - .07, y1 + .1, 0, top)
    m.solid(x, x + .1, y0 - .07, y1 + .1, 0, top)
    m.solid(-x, x, y1, y1 + .1, 0, top)
    m.face('steel', steel, [(-x, y1, 0), (x, y1, 0), (x, y1, top), (-x, y1, top)])
    m.box('plain', 0xaebdc8, (-.68, -.06), (y1 - .012, y1), (.85, 1.95), bevel=.004)  # lustro
    m.box('plain', 0x55595e, (.04, .7), (y1 - .02, y1), (.98, 1.98), bevel=.006)  # tło tablicy z guzikami
    m.box('plain', 0x9fa5aa, (-x, x), (y0 - .06, y1), (top, top + .03))
    m.box('plain', 0x55595e, (-x, x), (y0 - .06, y0 - .02), (LIFT['high'], top))
    m.panel(0, (y0 + y1) / 2, top, .9, .5, 26)
    return m


def leaf():
    """Skrzydło drzwi windy: jedno, gra ustawia drugie obok."""
    m = Module('skrzydlo')
    m.box('steel', 0xaeb5bb, (0, LIFT['open']), (LIFT['front'][0] + .02, LIFT['front'][0] + .05), (0, LIFT['high']))
    m.box('plain', 0x7c8389, (0, .012), (LIFT['front'][0] + .015, LIFT['front'][0] + .055), (0, LIFT['high']))
    m.lights.append(('POINT', (0, 1.4, 2.4), 80, (1, .87, .68), .12))
    return m


def flat_door():
    """Drzwi mieszkania z zawiasem w (0, 0): zamknięte leżą wzdłuż +y."""
    m = Module('drzwi')
    w, h = DOOR['wide'], DOOR['high']
    m.box('plain', 0x7a5230, (-.022, .022), (.01, w - .01), (0, h - .01))
    for side in (-1, 1):
        for z in ((.25, .85), (1.05, 1.85)):
            m.box('plain', 0x815837, sorted((side * .022, side * .032)), (w * .17, w * .83), z, bevel=.008)
        m.tube('plain', 0xc9b27a, (side * .02, w * .9, 1.02), (side * .08, w * .9, 1.02), .016)
        m.box('plain', 0xc9b27a, sorted((side * .066, side * .086)), (w * .78, w * .92), (1.005, 1.035))
        m.lights.append(('POINT', (side * 1.6, .5, 2.4), 95, (1, .87, .68), .12))
    return m
