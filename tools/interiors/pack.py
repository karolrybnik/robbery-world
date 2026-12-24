"""python tools/interiors/pack.py katalog_z_png
Zwykły Python z biblioteką Pillow, uruchamiany w katalogu gry po tools/buildInteriors.py. Zamienia światło na małe pliki webp
i rysuje od zera trzy powtarzane wzory (jeden obrazek = 1 metr): lastryko, klepkę i płytki."""
import random
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

OUT = Path('assets/interiors')
SIZE = 512
rng = random.Random(18)


def around(draw, shape, box, **look):
    """Rysuje też za brzegiem, żeby wzór się powtarzał bez szwu."""
    x0, y0, x1, y1 = box
    for dx in (-SIZE, 0, SIZE):
        for dy in (-SIZE, 0, SIZE):
            getattr(draw, shape)((x0 + dx, y0 + dy, x1 + dx, y1 + dy), **look)


def terrazzo():
    image = Image.new('RGB', (SIZE, SIZE), (176, 170, 158))
    draw = ImageDraw.Draw(image)
    for _ in range(5200):
        x, y, r = rng.random() * SIZE, rng.random() * SIZE, rng.choice((1, 1.5, 2, 2, 3, 4))
        tone = rng.choice(((214, 208, 196), (150, 143, 131), (118, 110, 100), (196, 182, 160), (88, 84, 80), (166, 140, 118)))
        around(draw, 'ellipse', (x - r, y - r * rng.uniform(.6, 1), x + r, y + r), fill=tone)
    return image


def parquet():
    image = Image.new('RGB', (SIZE, SIZE))
    draw = ImageDraw.Draw(image)
    across, along = 8, 2  # desek w poprzek i na długość
    w, h = SIZE // across, SIZE // along
    for i in range(across):
        shift = (i * 5 % 8) * h // 8
        for j in range(along):
            k = rng.uniform(.84, 1.1)
            base = [int(c * k) for c in (178, 128, 78)]
            y = j * h + shift
            for dy in (0, -SIZE):
                draw.rectangle((i * w, y + dy, i * w + w - 1, y + h - 1 + dy), fill=tuple(base))
            for _ in range(26):  # słoje
                x = i * w + rng.randrange(2, w - 2)
                shade = rng.uniform(.88, 1.06)
                a = y + rng.randrange(h)
                b = min(y + h - 2, a + rng.randrange(30, 180))
                for dy in (0, -SIZE):
                    draw.line((x, a + dy, x + rng.randrange(-1, 2), b + dy), fill=tuple(int(c * shade) for c in base))
            for dy in (0, -SIZE):
                draw.line((i * w, y + dy, i * w + w, y + dy), fill=(92, 62, 36), width=1)
        draw.line((i * w, 0, i * w, SIZE), fill=(98, 68, 40), width=1)
    return image


def tiles():
    image = Image.new('RGB', (SIZE, SIZE), (196, 194, 188))
    draw = ImageDraw.Draw(image)
    n = 8
    w = SIZE // n
    for i in range(n):
        for j in range(n):
            t = rng.randrange(-5, 6)
            draw.rectangle((i * w + 1, j * w + 1, i * w + w - 2, j * w + w - 2), fill=(234 + t, 236 + t, 232 + t))
    return image


OUT.mkdir(exist_ok=True)
for name, make in (('lastryko', terrazzo), ('klepka', parquet), ('plytki', tiles)):
    make().save(OUT / f'{name}.webp', quality=86, method=6)
for file in Path(sys.argv[1]).glob('*.png'):
    light = Image.open(file).convert('RGB').filter(ImageFilter.GaussianBlur(.6))
    light.save(OUT / f'{file.stem}.webp', quality=84, method=6)
print('\n'.join(f'{f.name}: {f.stat().st_size // 1024} KB' for f in sorted(OUT.iterdir())))
