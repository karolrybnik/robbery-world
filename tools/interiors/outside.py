"""To, co widać z ulicy: nadbudówka z drzwiami na dach i drzwi wejściowe. Bez wypalonego światła, bo oświetla je słońce z gry."""
import math
from kit import Module
from core import DOOR, FAR, L, R

GREY = 0xb7b2a7


def hut():
    m = Module('nadbudowka')
    left, right, top = L - .09, R + .15, 2.72
    y0, y1 = DOOR['y'] - DOOR['wide'] / 2, DOOR['y'] + DOOR['wide'] / 2
    look = ('plain', GREY)
    m.wall('x', (.015, .2), (left, right), (-.05, top), (), look, look, sides='lo')
    m.wall('x', (FAR, FAR + .09), (left, right), (-.05, top), (), look, look, sides='hi')
    m.wall('y', (left, left + .1), (.015, FAR + .09), (-.05, top), (), look, look, sides='lo')
    m.wall('y', (right - .08, right), (.015, FAR + .09), (-.05, top), [(y0, y1, 0, DOOR['high'])], look, look, sides='hi')
    m.face('plain', 0x15171a, [(right - .1, y0, 0), (right - .1, y1, 0), (right - .1, y1, DOOR['high']), (right - .1, y0, DOOR['high'])])  # ciemny środek
    m.box('plain', 0x55595c, (left - .12, right + .16), (-.1, FAR + .2), (top, top + .12))
    m.box('plain', 0x6b6f70, (left - .14, right + .18), (-.12, FAR + .22), (top + .07, top + .1))
    a = math.radians(108)  # otwarte stalowe drzwi
    for i in range(2):
        c = (right + .03 + math.sin(a) * .47, y1 + .02 - math.cos(a) * .47)
        m.box('plain', (0x6e7f86, 0x5d6d74)[i], (c[0] - .47 + i * .1, c[0] + .47 - i * .1), (c[1] - .02 - i * .006, c[1] + .02 + i * .006), (.02 + i * .15, 2.03 - i * .15), turn=18)
    m.box('plain', 0x8f897d, (right, right + 1.2), (y0 - .1, y1 + .1), (0, .012))
    m.box('plain', 0x2c3034, (right, right + .07), (y0 + .35, y0 + .6), (2.2, 2.32))
    x, y = left + .8, FAR - .8  # maszt z antenami
    m.tube('plain', 0x9aa0a4, (x, y, top), (x, y, top + 3.4), .028, 8)
    for z, w in ((top + 3.1, .5), (top + 2.6, .7)):
        m.tube('plain', 0x9aa0a4, (x - w, y, z), (x + w, y, z), .014, 6)
        for k in range(7):
            s = x - w + k * w / 3
            m.tube('plain', 0x9aa0a4, (s, y - .22, z), (s, y + .22, z), .007, 5)
    m.tube('plain', 0xd6d8d8, (x + .1, y - .1, top + 1.7), (x + .25, y - .22, top + 1.76), .3, 18, .02)
    for px, py in ((right - .7, FAR - .8), (right - 1.6, FAR - .8)):  # wywietrzniki
        m.tube('plain', 0x8b8f90, (px, py, top + .1), (px, py, top + .55), .16, 14)
        m.tube('plain', 0x6f7374, (px, py, top + .55), (px, py, top + .75), .26, 14, .04)
    for z in range(8):  # drabinka na daszek
        m.tube('plain', 0x5f6468, (left - .1, 3.2, .4 + z * .3), (left - .1, 3.6, .4 + z * .3), .014, 6)
    for y in (3.2, 3.6):
        m.tube('plain', 0x5f6468, (left - .1, y, .2), (left - .1, y, 2.9), .018, 6)
    return m


def entrance():
    """Drzwi od ulicy: y ujemne = przed ścianą."""
    m = Module('wejscie')
    w, h, out = .86, 2.42, -.09
    m.box('plain', 0x3a4148, (-w, w), (out, .02), (0, h), bevel=.008)
    for s in (-1, 1):
        a, b = sorted((s * .03, s * (w - .07)))
        m.box('plain', 0x24343f, (a + .06, b - .06), (out - .012, out), (.72, 2.0))
        m.box('plain', 0x4b555d, (a + .06, b - .06), (out - .014, out), (.12, .64), bevel=.004)
        m.box('plain', 0x51606b, (a + .1, a + .2), (out - .015, out - .011), (.8, 1.9))  # odblask na szybie
        m.tube('plain', 0xc9ced2, (s * .11, out - .07, .85), (s * .11, out - .07, 1.45), .016, 8)
        for z in (.9, 1.4):
            m.tube('plain', 0xc9ced2, (s * .11, out - .07, z), (s * .11, out, z), .01, 6)
    m.box('plain', 0x24343f, (-w + .1, w - .1), (out - .012, out), (2.09, 2.34))
    m.box('plain', 0xb9bec2, (w + .1, w + .3), (-.045, .02), (1.2, 1.62), bevel=.01)  # domofon
    for i in range(10):
        m.box('plain', 0x3a4148, (w + .13 + (i % 2) * .075, w + .185 + (i % 2) * .075), (-.05, -.044), (1.24 + i // 2 * .05, 1.27 + i // 2 * .05))
    m.box('plain', 0x1c1f22, (w + .13, w + .27), (-.05, -.044), (1.52, 1.59))
    m.box('plain', 0x4a4e52, (-.22, .22), (-.2, .02), (h + .06, h + .14), bevel=.02)  # lampa nad drzwiami
    m.box('plain', 0xfff3d6, (-.18, .18), (-.18, -.03), (h + .035, h + .07))
    m.box('plain', 0xa8a297, (-1.15, 1.15), (-.75, .02), (-.02, .012))  # próg
    return m
