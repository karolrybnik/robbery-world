# Wycina kamienice z jednego zdjęcia Rynku i układa je obok siebie w assets/textures/rynek.jpg.
# Gra tego nie potrzebuje do działania. Uruchom tylko, gdy chcesz poprawić wycinanie (potrzebny Python i Pillow):
#   python tools/cutFacades.py zdjecie.jpg assets/textures/rynek.jpg
# Zdjęcie: https://www.mapillary.com/app/?pKey=1119735648662753 (autor: kietlak, CC BY-SA), przycisk "Download image".
import sys
from PIL import Image, ImageEnhance, ImageOps

HEIGHT = 512
BRIGHTNESS = 1.35  # w grze ten front stoi w cieniu, więc zdjęcie rozjaśniamy
PAD = 4  # powtórzone brzegi, żeby z daleka nie przebijał kolor sąsiada

# x = gdzie na obrazku (te same liczby są w PHOTOS w src/marokoFacades.js).
# corners = rogi na zdjęciu: lewy górny, lewy dolny, prawy dolny, prawy górny.
# mirror = (od, do, oś, góra, dół): pas zasłonięty latarnią zastępujemy odbiciem drugiej strony.
# copy = (prostokąt, nowe miejsce): resztki latarni zasłaniamy takim samym kawałkiem ściany albo okna.
FACADES = [
    {'x': (0, 384), 'corners': [(176, 376), (172, 863), (466, 866), (466, 386)], 'mirror': [(411, 470, 330, 350, 872)]},
    {'x': (384, 704), 'corners': [(474, 482), (468, 865), (705, 867), (705, 487)],
     'mirror': [(468, 543, 587, 480, 736), (596, 622, 587, 550, 604)],
     'copy': [((537, 643, 568, 694), (537, 590)), ((609, 643, 625, 694), (609, 590)), ((641, 613, 681, 644), (567, 613))]},
    {'x': (704, 1248), 'corners': [(709, 637), (707, 869), (1099, 872), (1093, 643)], 'mirror': []},
    {'x': (1248, 2048), 'corners': [(1094, 453), (1098, 876), (1591, 882), (1583, 467)], 'mirror': []},
]


def without_lamp(photo, strips, patches):
    clean = photo.copy()
    for left, right, axis, top, bottom in strips:
        source = photo.crop((2 * axis - right, top, 2 * axis - left, bottom))
        clean.paste(ImageOps.mirror(source), (left, top))
    for area, place in patches:
        clean.paste(photo.crop(area), place)
    return clean


def main(photo_path, out_path):
    photo = Image.open(photo_path).convert('RGB')
    atlas = Image.new('RGB', (FACADES[-1]['x'][1], HEIGHT))
    for facade in FACADES:
        left, right = facade['x']
        quad = [value for corner in facade['corners'] for value in corner]
        size = (right - left - 2 * PAD, HEIGHT)
        clean = without_lamp(photo, facade['mirror'], facade.get('copy', []))
        wall = clean.transform(size, Image.Transform.QUAD, quad, Image.Resampling.BICUBIC)
        atlas.paste(wall.crop((0, 0, 1, HEIGHT)).resize((PAD, HEIGHT)), (left, 0))
        atlas.paste(wall, (left + PAD, 0))
        atlas.paste(wall.crop((size[0] - 1, 0, size[0], HEIGHT)).resize((PAD, HEIGHT)), (right - PAD, 0))
    ImageEnhance.Brightness(atlas).enhance(BRIGHTNESS).save(out_path, quality=88)


main(*sys.argv[1:3])
