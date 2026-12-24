"""Tekstury szafy. Kolory wybiera gracz, więc na obrazkach są tylko: szwy i fałdy (R), miejsca w drugim kolorze (G) oraz mapy wypukłości.
R jest podzielone przez LIGHT, żeby jaśniejsze miejsca też się zmieściły (tak samo liczy src/realRiderCloth.js)."""
from pathlib import Path
import bpy
import numpy as np
from cloth import SUITS, dress, paint_mask
from human import asset, pixels_of

LIGHT = 1.5
OUT = Path('assets/people/rider').resolve()


def shrink(data, size):
    k = data.shape[0] // size
    return data[:size * k, :size * k].reshape(size, k, size, k, -1).mean((1, 3)) if k > 1 else data


def save(name, data, quality=84):
    h, w = data.shape[:2]
    if data.shape[2] == 3:
        data = np.dstack([data, np.ones((h, w), np.float32)])
    image = bpy.data.images.new(name, w, h, alpha=True)
    image.alpha_mode = 'CHANNEL_PACKED'
    image.pixels.foreach_set(np.clip(data[::-1], 0, 1).astype(np.float32).ravel())
    image.file_format = 'WEBP'
    image.save(filepath=str(OUT / (name + '.webp')), quality=quality)
    bpy.data.images.remove(image)



def light_of(pixels):
    return pixels[..., :3] @ np.array([.3, .55, .15], np.float32)


def places(thing, size):
    """Punkt ciała pod każdym pikselem tekstury (NaN, gdzie nic nie ma)."""
    mesh, uv = thing.data, thing.data.uv_layers[0].data
    spots = np.full((size, size, 3), np.nan, np.float32)
    mesh.calc_loop_triangles()
    for tri in mesh.loop_triangles:
        a, b, c = (np.array([uv[l].uv.x * size, (1 - uv[l].uv.y) * size]) for l in tri.loops)
        p = [np.array(mesh.vertices[v].co) for v in tri.vertices]
        low = np.clip(np.floor(np.minimum(np.minimum(a, b), c)).astype(int) - 1, 0, size - 1)
        high = np.clip(np.ceil(np.maximum(np.maximum(a, b), c)).astype(int) + 1, 1, size)
        area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
        if abs(area) < 1e-9:
            continue
        x, y = np.meshgrid(np.arange(low[0], high[0]) + .5, np.arange(low[1], high[1]) + .5)
        s = ((x - a[0]) * (c[1] - a[1]) - (y - a[1]) * (c[0] - a[0])) / area
        t = ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / area
        inside = (s >= -.06) & (t >= -.06) & (s + t <= 1.06)
        spot = p[0] + s[..., None] * (p[1] - p[0]) + t[..., None] * (p[2] - p[0])
        spots[low[1]:high[1], low[0]:high[0]][inside] = spot[inside]
    return spots


def noise3(p, seed=0):
    """Gładki szum 3D (-1..1) dla tablicy punktów."""
    rng = np.random.default_rng(seed)
    table = rng.random(4096).astype(np.float32) * 2 - 1
    cell = np.floor(p).astype(np.int64)
    f = p - cell
    f = f * f * (3 - 2 * f)
    total = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                key = ((cell[..., 0] + dx) * 73856093 ^ (cell[..., 1] + dy) * 19349663 ^ (cell[..., 2] + dz) * 83492791) & 4095
                weight = (f[..., 0] if dx else 1 - f[..., 0]) * (f[..., 1] if dy else 1 - f[..., 1]) * (f[..., 2] if dz else 1 - f[..., 2])
                total = total + table[key] * weight
    return total


def folds(spots):
    """Wysokość fałd w metrach: grube zagniecenia w poprzek i drobne na łokciach oraz w talii."""
    p = np.nan_to_num(spots)
    far = np.abs(p[..., 0])
    sleeve = far > .19
    shift = noise3(p * 6, 1)[..., None] * np.array([.03, .03, .05], np.float32)
    q = p + shift
    # Wzdłuż rękawa fałdy idą w poprzek ręki, na tułowiu ukośnie do dołu.
    along = np.where(sleeve, far * .72 - p[..., 2] * .69, p[..., 2] + .35 * far)
    across = np.where(sleeve, far * .69 + p[..., 2] * .72, far)
    r = np.stack([across * 9, q[..., 1] * 9, (along + shift[..., 2]) * 26], -1)
    big = 1 - np.abs(noise3(r, 2)) * 2.2
    small = 1 - np.abs(noise3(r * 2.3, 3)) * 2
    elbow = np.exp(-((far - .385) / .07) ** 2) * sleeve
    waist = np.exp(-((p[..., 2] - .98) / .09) ** 2) * ~sleeve
    armpit = np.exp(-((far - .19) / .05) ** 2) * (p[..., 2] < 1.38)
    strength = .35 + .9 * elbow + .6 * waist + .5 * armpit
    return np.maximum(big, -.4) * .0026 * strength + np.maximum(small, -.4) * .0009 * strength


def blur(a, times):
    for _ in range(times):
        a = (np.roll(a, 1, 0) + np.roll(a, -1, 0) + np.roll(a, 1, 1) + np.roll(a, -1, 1) + a * 4) / 8
    return a


def slopes(height, meters, strength=1):
    """Mapa normalnych z wysokości. meters = ile metrów ma cała tekstura."""
    size = height.shape[0]
    step = meters / size
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) / (2 * step) * strength
    dy = (np.roll(height, 1, 0) - np.roll(height, -1, 0)) / (2 * step) * strength
    n = np.stack([-dx, -dy, np.ones_like(dx)], -1)
    return (n / np.linalg.norm(n, axis=-1, keepdims=True) * .5 + .5).astype(np.float32)


def garment(name, suit, top, legs, size=1024):
    """Wspólna tekstura góry i spodni jednego kompletu."""
    source = pixels_of(asset('clothes', suit, '*diffuse*.png'))
    uv = legs.data.uv_layers[0].data
    legs.data.calc_loop_triangles()
    mask = paint_mask([tuple(tuple(uv[l].uv) for l in t.loops) for t in legs.data.loop_triangles], source.shape)
    second = ~mask & ((source[..., 0] > source[..., 2]) | ((source[..., 2] > .35) & (source[..., 0] < .1)))
    top_, low, left, right, _ = SUITS[suit]['logo']
    h, w = mask.shape
    second[int((top_ - .02) * h):int((low + .02) * h), int((left - .02) * w):int((right + .02) * w)] = False
    clean = dress(suit, source[..., :3], mask, 0x808080, None)
    light = light_of(clean)
    for part in (mask, ~mask):
        light[part] /= np.median(light[part & (light > .05)])
    light[second] = 1
    # Dżins ma własne przetarcia: łagodnie, żeby pasowały też do dresu.
    light = np.where(mask, np.clip(light, .3, 1.6) ** .55, np.clip(light, .5, 1.3))
    shade = shrink(light[..., None].astype(np.float32), size)[..., 0]
    extra = shrink(second[..., None].astype(np.float32), size)[..., 0]
    spots = places(top, size)
    height = blur(folds(spots), 2)
    cloth = ~np.isnan(spots[..., 0])
    height = np.where(cloth, height, 0)
    deep = np.clip((blur(height, 60) - height) / .0022, 0, 1)
    shade = np.where(cloth, shade * (1 - .38 * deep), shade)
    normal = slopes(height, 2.35)
    own = asset('clothes', suit, '*_normal.png')
    jeans = shrink(pixels_of(own)[..., :3], size)
    small = shrink(mask[..., None].astype(np.float32), size)
    save(name, np.stack([shade / LIGHT, extra, np.zeros_like(shade)], -1))
    save(name + '-normal', jeans * small + normal * (1 - small), 88)


def sneakers(size=512):
    source = pixels_of(asset('clothes', 'shoes05', '*diffuse*.png'))
    light = light_of(source)
    second = (light < .4) | (source[..., :3].max(-1) - source[..., :3].min(-1) > .16)
    ratio = np.where(second, light / .16, light / np.median(light[light > .5]))
    data = np.stack([np.clip(ratio, .45, 1.4) / LIGHT, second.astype(np.float32), np.zeros_like(light)], -1).astype(np.float32)
    save('shoes', shrink(data, size))
    height = blur(np.clip(light, 0, .8), 1) * .0016
    save('shoes-normal', slopes(shrink(height[..., None].astype(np.float32), size)[..., 0], .42), 86)


def to_srgb(v):
    v = np.clip(v, 0, 1)
    return np.where(v <= .0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - .055)


def to_linear(v):
    return np.where(v <= .04045, v / 12.92, ((v + .055) / 1.055) ** 2.4)


SKIN = .6  # jasność policzka na obrazku skóry


def skin(path, size=1024):
    """Skóra bez własnego koloru: policzek ma jasność SKIN, a usta, uszy i cienie odcień względem niego."""
    data = to_linear(pixels_of(path)[..., :3])
    h, w = data.shape[:2]
    middle = np.median(data[int(.36 * h):int(.74 * h), int(.80 * w):int(.95 * w)].reshape(-1, 3), 0)
    save('skin', to_srgb(shrink((data / middle * SKIN).astype(np.float32), size)), 86)


def hair(name, source, size=512):
    data = pixels_of(asset('hair', source, '*diffuse*.png'))
    light = data[..., :3].mean(-1)
    middle = np.percentile(light[(data[..., 3] > .5) & (light > .09)], 60)
    ratio = np.clip((light / middle) ** .85, .25, 1.5) * .66
    data = shrink(np.dstack([ratio, ratio, ratio, data[..., 3]]).astype(np.float32), size)
    save('hair-' + name, data)


def small_things():
    save('eyes', shrink(pixels_of(asset('eyes', 'materials', 'grey_eye.png')), 512)[..., :3])
    brows = pixels_of(asset('eyebrows', 'eyebrow006', '*.png'))
    brows[..., :3] = 1
    save('brows', shrink(brows, 256))
    # Zarost: krótkie włoski, nierówne i gęste.
    rng = np.random.default_rng(5)
    dots = blur(rng.random((256, 256)).astype(np.float32), 1)
    dots = (dots - dots.min()) / (dots.max() - dots.min())
    save('stubble', np.repeat((.25 + .9 * dots)[..., None], 3, -1) * .66)
