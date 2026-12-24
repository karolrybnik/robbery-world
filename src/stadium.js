// Stadion Miejski w Rybniku: tor żużlowy, trybuny na wale, maszty, budynek klubu i bieżnia obok. Same liczby, bez grafiki.
// Kształt pochodzi z obrysów na mapie i z pomiaru terenu, wygląd ze zdjęć, a wysokości budynków i masztów są przybliżone.
// Miejsce na stadionie: v = metry na wschód od środka, u = na południe (osie są obrócone tak jak tor). Wysokości liczymy od środka murawy.
import { worldPoint } from './campus.js';
import { insidePolygon, toPoints } from './marokoMap.js';
import { terrainAt } from './terrain.js';

const RAD = Math.PI / 180;
export const STADIUM = [1895.1, -1016.5, -14.6 * RAD]; // środek i obrót
export const FIELD = [2036.9, -933, 14.2 * RAD]; // boisko z bieżnią 400 m, między stadionem a stawem
// Owal: dwie proste o długości 2 * half i dwa łuki o promieniu r.
export const INNER = { half: 38.5, r: 31.5 }; // krawędź murawy: tor ma ok. 358 m
export const OUTER = { half: 40.5, r: 46.5 }; // banda
export const LANES = { half: 42.2, r: 36.5, count: 6, width: 1.22 };
export const GATE = { from: 3.858, to: 3.92 }; // brama wjazdowa w północno-wschodnim łuku bandy (t jak w ovalAt)

export const toLocal = ([x, z, turn], px, pz) => {
  const [cos, sin, dx, dz] = [Math.cos(turn), Math.sin(turn), px - x, pz - z];
  return [dx * cos + dz * sin, dz * cos - dx * sin];
};

// Punkt owalu odsunięty o d na zewnątrz. t: 0-1 wschodnia prosta, 1-2 południowy łuk, 2-3 zachodnia prosta, 3-4 północny łuk.
export function ovalAt({ half, r }, t, d = 0) {
  const [part, k] = [Math.floor(t) % 4, t - Math.floor(t)];
  if (part % 2 === 0) return part ? [-(r + d), half * (1 - 2 * k)] : [r + d, half * (2 * k - 1)];
  const south = part === 1 ? 1 : -1;
  return [south * Math.cos(k * Math.PI) * (r + d), south * (half + Math.sin(k * Math.PI) * (r + d))];
}
export const ovalDistance = ({ half, r }, v, u) => Math.hypot(v, Math.max(0, Math.abs(u) - half)) - r;
export const ovalRing = (shape, d = 0, steps = 64) => Array.from({ length: steps }, (_, i) => ovalAt(shape, (i * 4) / steps, d));

// Trybuny ciągną się w podkowę: q = metry wzdłuż bandy od środka wschodniej prostej, d = metry od bandy.
const BEND = Math.PI * OUTER.r;
export function alongStands(q, d) {
  const { half, r } = OUTER;
  if (q <= half) return [r + d, q];
  if (q >= half + BEND) return [-(r + d), 2 * half + BEND - q];
  const a = (q - half) / r;
  return [Math.cos(a) * (r + d), half + Math.sin(a) * (r + d)];
}
function standPlace(v, u) {
  const { half, r } = OUTER;
  if (u <= half) return v > 0 ? { q: u, d: v - r } : { q: 2 * half + BEND - u, d: -v - r };
  return { q: half + Math.atan2(u - half, v) * r, d: Math.hypot(v, u - half) - r };
}
export const stretch = (q, d) => (q > OUTER.half && q < OUTER.half + BEND ? (OUTER.r + d) / OUTER.r : 1); // na łuku dalsze rzędy są dłuższe

// near, far = pierwszy i ostatni rząd. open = na tym odcinku wał sięga ostatniego rzędu i wchodzi się też od góry, z promenady.
export const STANDS = [
  { name: 'wschodnia', from: -50, to: 43, near: 11, far: 24.5, sectors: 7, seats: 'benches', color: 0x7189a6 },
  { name: 'łuk', from: 43, to: 167, near: 9.5, far: 28, sectors: 9, seats: 'chairs', color: 0xd9a52f, open: [65, 160] },
  { name: 'zachodnia', from: 167, to: 204, near: 8.5, far: 20.5, sectors: 4, seats: 'chairs', color: 0xdcdcd6 },
  { name: 'kryta', from: 204, to: 244.5, near: 7, far: 21, sectors: 4, seats: 'chairs', color: 0xb9dcb4, roof: true },
  { name: 'północna', from: 251, to: 279, near: 9.7, far: 19.2, sectors: 2, seats: 'chairs', color: 0xc8a064 },
];
export const ROW = 0.86; // głębokość rzędu
export const AISLE = 0.9; // pół szerokości przejścia
export const RAMP = 2.5; // na takim odcinku przejście schodzi z trybuny na ziemię
export const standLevel = (d) => 1.9 + 0.365 * (d - 9.5); // wszystkie trybuny leżą na jednym stoku
export const aislesOf = ({ from, to, sectors }) => Array.from({ length: sectors + 1 }, (_, i) => from + ((to - from) * i) / sectors);
// Przejścia, którymi się tu wchodzi: z przodu wszystkie, z tyłu tylko te od promenady.
export const entries = (s, back) => aislesOf(s).filter((q) => !back || (s.open && q > s.open[0] && q < s.open[1]));

// Trybuna w tym miejscu: level = jej wysokość, mix = 1 na trybunie i mniej na zejściu. null = zwykła ziemia.
export function standAt(v, u) {
  const { q, d } = standPlace(v, u);
  for (const s of STANDS) {
    if (q < s.from || q > s.to || d < s.near - RAMP || d > s.far + RAMP) continue;
    if (d >= s.near && d <= s.far) return { stand: s, level: standLevel(d), mix: 1 };
    if (!entries(s, d > s.far).some((a) => Math.abs(q - a) * stretch(a, d) < AISLE)) continue;
    const edge = d < s.near ? s.near : s.far;
    return { stand: s, level: standLevel(edge), mix: 1 - Math.abs(d - edge) / RAMP };
  }
  return null;
}

// O ile trybuna wystaje ponad teren. Dodaje się do wysokości ziemi w groundAt (pumptrack.js).
export function stadiumHeight(x, z) {
  if (Math.abs(x - STADIUM[0]) > 130 || Math.abs(z - STADIUM[1]) > 130) return 0;
  const spot = standAt(...toLocal(STADIUM, x, z));
  return spot ? Math.max(0, terrainAt(STADIUM[0], STADIUM[1]) + spot.level - terrainAt(x, z)) * spot.mix : 0;
}

export const MASTS = [[-65, 66], [-71, -64], [79, 46], [77, -62]];
export const ROAD_WALL = { v: -69.6, from: 71, to: -17.5 }; // biały mur od strony Gliwickiej
// Budynki: v i u = [od, do], h = wysokość dachu, windows = na ilu piętrach są okna od strony toru.
export const BLOCKS = [
  { name: 'biuro', v: [-70, -58], u: [-105, -90], h: 7, windows: 2 },
  { name: 'wieża', v: [-58, -46], u: [-101, -90], h: 15, windows: 0 },
  { name: 'taras', v: [-46, -20.6], u: [-101, -90], h: 4, windows: 1 },
  { name: 'klub', v: [-20.6, 9.8], u: [-101.3, -92.6], h: 7.6, windows: 2 },
  { name: 'zaplecze', v: [-23.8, -6.6], u: [-132, -101.3], h: 7.6, windows: 2 },
  { name: 'pawilon', v: [-68.5, -53.5], u: [-78, -52], h: 4.4, windows: 1 },
];

// Barierka z przodu (d = near) albo z tyłu: kawałki między przejściami.
export function railParts(s, d, back = false) {
  const parts = [];
  let start = s.from;
  for (const q of entries(s, back)) {
    const gap = AISLE / stretch(q, d);
    if (q - gap > start) parts.push([start, q - gap]);
    start = q + gap;
  }
  return start < s.to ? [...parts, [start, s.to]] : parts;
}

// Boki trybuny, których nie zasłania sąsiednia: [q, od d, do d].
export function openSides(s) {
  return [s.from, s.to].flatMap((q) => {
    const next = STANDS.find((o) => o !== s && (o.from === q || o.to === q));
    if (!next) return [[q, s.near, s.far]];
    return [[s.near, Math.min(s.far, next.near)], [Math.max(s.near, next.far), s.far]].filter(([a, b]) => b > a).map(([a, b]) => [q, a, b]);
  });
}

export const PROMENADE = [[66, 88, 28, 35], [88, 167, 28, 41]]; // betonowy plac za łukiem: [od q, do q, od d, do d]; na wschodnim końcu wał jest węższy
export const DRIVE = { v: [47, 82], u: [-62, -50.5] }; // dojazd od ulicy do bramy
export const BOARDS = Array.from({ length: 17 }, (_, i) => -40 + i * 14); // żółte tablice na trawie za bandą: miejsca q
export const BOARD = { d: 3.4, wide: 1.8, high: 0.75 };
export const KIOSKS = [{ v: [28, 35], u: [112, 117], h: 2.6 }, { v: [-65.5, -60], u: [89, 93], h: 2.6 }]; // namioty na promenadzie
export const COVERS = [{ v: [-12, -6], u: [-57, -54], h: 1.5 }, { v: [14, 21], u: [-55, -52], h: 1.5 }]; // białe pokrowce na materace na boisku
export const CAGE = Array.from({ length: 8 }, (_, i) => { // klatka do rzutu młotem: otwarta w stronę boiska
  const a = ((i - 3.5) / 3.5) * 2.1;
  return [22 + Math.sin(a) * 4, 58 + Math.cos(a) * 4];
});

// Punkty co najwyżej step metrów od from do to.
export function steps(from, to, step) {
  const count = Math.max(1, Math.ceil(Math.abs(to - from) / step));
  return Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count);
}
export const bandPoints = () => steps(GATE.to, 4 + GATE.from, 0.03).map((t) => ovalAt(OUTER, t));

// O co można się obić, w takiej samej postaci jak budynki na mapie.
export function stadiumWalls() {
  const world = (points, at = STADIUM) => ({ p: points.flatMap(([v, u]) => worldPoint(at, v, u)) });
  const chain = (points, at) => points.slice(1).map((p, i) => world([points[i], p], at));
  const rail = (parts, d) => parts.flatMap(([a, b]) => chain(steps(a, b, 3).map((q) => alongStands(q, d))));
  const box = ({ v: [v0, v1], u: [u0, u1] }, at) => world([[v0, u0], [v1, u0], [v1, u1], [v0, u1]], at);
  return [
    ...chain(bandPoints()),
    ...STANDS.flatMap((s) => [
      ...rail(railParts(s, s.near), s.near - 0.2),
      ...rail(railParts(s, s.far, true), s.far + 0.2),
      ...openSides(s).map(([q, a, b]) => world([alongStands(q, a - 0.2), alongStands(q, b + 0.2)])),
    ]),
    world([[ROAD_WALL.v, ROAD_WALL.from], [ROAD_WALL.v, ROAD_WALL.to]]),
    ...MASTS.map(([v, u]) => box({ v: [v - 0.8, v + 0.8], u: [u - 0.8, u + 0.8] })),
    ...[...BLOCKS, ...KIOSKS].map((b) => box(b)),
    ...BOARDS.map((q) => world([-1, 1].map((side) => alongStands(q + (side * BOARD.wide) / 2, BOARD.d)))),
    ...COVERS.map((b) => box(b, FIELD)),
    ...chain(CAGE, FIELD),
  ];
}

// Na mapie trybuny i klub były zwykłymi blokami. Poznajemy je po pierwszym punkcie obrysu.
const OLD = [[1952.2, -1076.6], [1823.4, -1078.8], [1878.8, -1116.7]];
export const isStadium = ({ p }) => OLD.some(([x, z]) => p[0] === x && p[1] === z);

// Usuwa drzewa, które stałyby na stadionie, i zaznacza miejsce bez wysokiej trawy.
export function withStadium(map) {
  const flat = (place, points) => points.flatMap(([v, u]) => worldPoint(place, v, u));
  const ring = (place, shape, d) => flat(place, ovalRing(shape, d));
  const { v: [v0, v1], u: [u0, u1] } = DRIVE;
  const paved = [
    ring(STADIUM, OUTER, 30), ring(FIELD, LANES, 10), flat(STADIUM, [[v0, u0], [v1, u0], [v1, u1], [v0, u1]]),
    ...PROMENADE.map(([q0, q1, d0, d1]) => flat(STADIUM, [...steps(q0, q1, 3).map((q) => alongStands(q, d0)), ...steps(q1, q0, 3).map((q) => alongStands(q, d1))])),
  ];
  const rings = paved.map(toPoints);
  const far = ([x, z]) => Math.hypot(x - STADIUM[0], z - STADIUM[1]) > 350;
  return {
    ...map,
    trees: toPoints(map.trees).filter((tree) => far(tree) || !rings.some((r) => insidePolygon(...tree, r))).flat(),
    paved,
    sports: [ // na mapie miasta (klawisz M): [obrys, kolor]
      [ring(STADIUM, OUTER, 24), '#d6b36a'], [ring(STADIUM, OUTER, 7), '#b9cfa0'], [ring(STADIUM, OUTER, 0), '#b79b78'], [ring(STADIUM, INNER, 0), '#6f9e5b'],
      [ring(FIELD, LANES, 7.3), '#b0604f'], [ring(FIELD, LANES, 0), '#6f9e5b'],
    ],
  };
}
