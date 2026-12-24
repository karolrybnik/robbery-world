"""Przemalowuje tekstury ubrań z paczki MakeHuman (CC0): usuwa logo, zmienia kolor góry i spodni.
Obraz to tablica [wiersz, kolumna, RGB] w wartościach 0-1, wiersz 0 u góry."""
import numpy as np

# logo: pole z nadrukiem (góra, dół, lewo, prawo) i skąd bierzemy czysty materiał: przesunięcie w dół albo None = z lewej.
SUITS = {
    'male_casualsuit04': dict(kind='tee', logo=(.10, .235, .49, .625, .135)),
    'male_casualsuit02': dict(kind='tee', logo=(.10, .235, .49, .625, .135)),
    'female_casualsuit01': dict(kind='tee', logo=(.14, .32, .70, .875, None)),
    'male_casualsuit06': dict(kind='white'),
    'male_casualsuit05': dict(kind='jacket'),
    'male_casualsuit03': dict(kind='shirt'),
}


def rgb(color):
    return np.array(list(color.to_bytes(3, 'big')), dtype=np.float32) / 255


def tint(pixels, color, mask):
    """Zostawia fałdy materiału (jasność względem średniej), a barwę bierze z color."""
    light = pixels @ np.array([.3, .55, .15], dtype=np.float32)
    middle = np.median(light[mask]) if mask.any() else 1
    ratio = np.clip(light / max(middle, .05), .45, 1.5)[..., None]
    pixels[mask] = np.clip(rgb(color) * ratio, 0, 1)[mask]


def paint_mask(triangles, shape, grow=5):
    """Które piksele tekstury zajmują podane trójkąty UV, z zapasem grow pikseli."""
    h, w = shape[:2]
    mask = np.zeros((h, w), bool)
    size = np.array([w, h])
    for tri in triangles:
        a, b, c = (np.array([u, 1 - v]) * size for u, v in tri)
        low = np.clip(np.floor(np.minimum(np.minimum(a, b), c)).astype(int), 0, size - 1)
        high = np.clip(np.ceil(np.maximum(np.maximum(a, b), c)).astype(int) + 1, 1, size)
        area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
        if abs(area) < 1e-9:
            continue
        x, y = np.meshgrid(np.arange(low[0], high[0]) + .5, np.arange(low[1], high[1]) + .5)
        s = ((x - a[0]) * (c[1] - a[1]) - (y - a[1]) * (c[0] - a[0])) / area
        t = ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / area
        mask[low[1]:high[1], low[0]:high[0]] |= (s >= -.05) & (t >= -.05) & (s + t <= 1.05)
    for _ in range(grow):
        mask[1:] |= mask[:-1].copy()
        mask[:-1] |= mask[1:].copy()
        mask[:, 1:] |= mask[:, :-1].copy()
        mask[:, :-1] |= mask[:, 1:].copy()
    return mask


def dress(name, pixels, legs, top, bottom, inner=None):
    """legs: maska spodni, inner: kolor koszuli pod kurtką. Cała reszta tekstury to góra ubrania."""
    info = SUITS.get(name)
    if not info:
        return pixels
    pixels = pixels.copy()
    h, w = pixels.shape[:2]
    shirt = ~legs
    if info['kind'] == 'white':  # wszystko, co na białej koszulce nie jest białe, to nadruk
        pixels[shirt] = rgb(top or 0xe8e8e6)
    elif info['kind'] == 'jacket' and top:
        spread = pixels.max(-1) - pixels.min(-1)
        coat = shirt & (spread < .13) & (pixels.max(-1) > .16) & (pixels.max(-1) < .55)
        tint(pixels, top, coat)
        if inner is not None:
            pixels[shirt & ~coat] = rgb(inner)
    elif info['kind'] == 'tee':
        t, b, l, r, shift = info['logo']
        rows, cols = slice(int(t * h), int(b * h)), slice(int(l * w), int(r * w))
        if shift:
            start = int((t + shift) * h)
            pixels[rows, cols] = pixels[start:start + rows.stop - rows.start, cols]
        else:
            pixels[rows, cols] = pixels[rows, cols.start - (cols.stop - cols.start):cols.start]
        trim = shirt & (pixels[..., 0] > pixels[..., 2])
        if top:
            tint(pixels, top, shirt & (pixels[..., 2] > pixels[..., 0] + .05))  # bez szarego tła tekstury
            pixels[trim] = rgb(top) * .7
    if bottom:
        tint(pixels, bottom, legs)
    return pixels
