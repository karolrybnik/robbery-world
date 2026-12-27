// Elewacje bloków narysowane na wzór zdjęć z ulicy (Mapillary, wiosna 2025). Same liczby, bez grafiki:
// jaki wygląd ma blok i co po kolei jest na ścianie. Geometrię robi drawnWalls.js.
// Zdjęcia pokazują tylko strony od ulic. Druga strona i bloki spoza zdjęć mają układ tego samego typu, w swoich kolorach.
import { edgesOf, lengthOf } from './marokoFacades.js';

// Ściana to lista: szerokość w metrach i co tam jest. W = okno, n = wąskie okno, L = loggia, - = goła ściana,
// + = drugi kolor, | = rura spustowa. Układ powtarza się na długiej ścianie i lekko dopasowuje szerokością.
export const LOOKS = {
  // Wieżowce Nowin widziane z Kominka i Budowlanych: szeroka loggia, wąska, okno na gołej ścianie, szeroka loggia,
  // a pod samym dachem pas małych okienek. Szczyty gładkie.
  tower: { side: '0.5- 4.7L 0.5- 3L 1.3- 3W 1.4- 5.1L 0.6-', attic: true, rails: [0x4d4f52, 0x8d8e8c, 0x5e5650, 0x9a9b98, 0x6e7378] },
  // Długie wieżowce przy Budowlanych i Zebrzydowickiej: pary wąskich okien i kolorowe prostokąty porozrzucane po ścianie.
  slab: { side: '3W 3L 3L 3W 1.5n 1.5n', pairs: true, patches: true, rails: [0x8d8e8c, 0xa9aaa6, 0x6a6d70] },
  // Bloki przy Bohaterów Westerplatte: pola z oknami i rurą, między nimi jasne pasy z loggiami o pełnych balustradach.
  low: { side: '3W | 3W 3L+ 3L+', stairs: true, gable: true },
  // Bloki Orzepowicka 20 i 22 oraz żółty za nimi (orzepowickaPassage.js wpisuje je do b.look): na każdej połowie dwie pary
  // długich loggii i pas klatki, pod dachem wąski pas bez okien. Ściana z wejściami ma same okna i kolorowy pas przy drzwiach.
  estate: { side: '0.55- 5.7L 0.3- 5.7L 0.3- 3.4W 0.3- 5.7L 0.3- 5.7L 0.55-', attic: true, bands: true },
};

const ESTATES = [-700, 600, -650, 1450]; // Nowiny, Dworek i Dąbrówki: od x do x, od z do z
const WESTERPLATTE = [270, 560, 60, 300];
const CREAM = 0xe9d9a8;
const within = ([x0, x1, z0, z1], x, z) => x > x0 && x < x1 && z > z0 && z < z1;

// Ile metrów ma cała prosta ściana, do której należy krawędź (obrys bywa pocięty na kawałki w jednej linii).
export function sideLength(ring, index) {
  const edges = edgesOf(ring);
  const heading = ([a, c]) => Math.atan2(c[1] - a[1], c[0] - a[0]);
  const own = heading(edges[index]);
  const straight = (edge) => lengthOf(edge) < 0.05 || Math.cos(heading(edge) - own) > 0.99;
  let total = lengthOf(edges[index]);
  for (const step of [1, -1]) {
    for (let k = 1; k < edges.length; k++) {
      const edge = edges[(index + step * k + edges.length * k) % edges.length];
      if (!straight(edge)) break;
      total += lengthOf(edge);
    }
  }
  return total;
}

// h = wysokość z pomiaru. Część wieżowców jest w OpenStreetMap zwykłym "domem" bez liczby pięter.
export function lookOf(b, h = b.h) {
  if (b.look) return LOOKS[b.look];
  if (!['block', 'house'].includes(b.k) || b.design || b.photo || b.truck) return null;
  const ring = Array.from({ length: b.p.length / 2 }, (_, i) => [b.p[2 * i], b.p[2 * i + 1]]);
  const [x, z] = ring.reduce(([sx, sz], [px, pz]) => [sx + px / ring.length, sz + pz / ring.length], [0, 0]);
  if (h >= 24 && h <= 40 && within(ESTATES, x, z)) {
    return Math.max(...ring.map((_, i) => sideLength(ring, i))) <= 34 ? LOOKS.tower : LOOKS.slab;
  }
  return h > 9.5 && h < 18 && b.c && within(WESTERPLATTE, x, z) ? LOOKS.low : null;
}

// Stary szereg domów po północnej stronie Zebrzydowickiej: beżowe i piaskowe tynki, dachy pomarańczowe i ceglane.
const STREET = { x: -169, z: 224, slope: 0.211, from: -270, to: 270, near: 2, far: 29 };
const SAND = [0xcdb48c, 0xbfa883, 0xd2b796, 0xc4b08e];
const BRICK = [0xc9743f, 0xb35a40, 0xbd6844];
export function streetHouse(b, seed) {
  if (b.k !== 'house') return null;
  const [x, z] = [b.p[0], b.p[1]];
  const away = STREET.z + (x - STREET.x) * STREET.slope - z;
  if (x < STREET.from || x > STREET.to || away < STREET.near || away > STREET.far) return null;
  return { wall: SAND[seed % SAND.length], roof: BRICK[seed % BRICK.length] };
}

// Co jest na ścianie o długości w: [{ kind, from, to, accent }] w metrach od jej początku.
export function sectionsOf(pattern, w) {
  const items = pattern.split(' ').map((word) => {
    const [, wide, kind, accent] = word.match(/^([\d.]*)([Wn\-L|])(\+?)$/);
    return { kind, wide: Number(wide || 0), accent: Boolean(accent) };
  });
  const whole = items.reduce((sum, { wide }) => sum + wide, 0);
  const times = Math.max(1, Math.round(w / whole));
  const scale = w / (whole * times);
  let at = 0;
  return Array.from({ length: times }, () => items).flat().map(({ kind, wide, accent }) => ({ kind, accent, from: at, to: (at += wide * scale) }));
}

// Ściana z wejściem w wieżowcu: nad drzwiami okna klatki, obok kawałek gołej ściany, a dalej loggie po dwa pola.
export function entrancePattern(count, doors, pitch) {
  const kinds = Array.from({ length: count }, (_, i) => (doors.includes(i) ? 'W' : 'L'));
  for (const door of doors) if (kinds[door + 1] === 'L' && kinds[door + 2] === 'L') kinds[door + 1] = '-';
  const words = [];
  for (let i = 0; i < count; i++) {
    if (kinds[i] !== 'L') words.push(`${pitch.toFixed(3)}${kinds[i]}`);
    else {
      const pair = kinds[i + 1] === 'L';
      words.push('0.25-', `${(pitch * (pair ? 2 : 1) - 0.5).toFixed(3)}L`, '0.25-');
      if (pair) i++;
    }
  }
  return words.join(' ');
}

// Ściana z wejściem w blokach z b.look: okno w każdym polu, a przy drzwiach drugi kolor, oddzielony rurami.
export const inBand = (doors, i) => doors.some((door) => Math.abs(door - i) <= 2);
export const bandPattern = (count, doors, pitch) => Array.from({ length: count }, (_, i) => {
  const band = inBand(doors, i);
  return `${i && band !== inBand(doors, i - 1) ? '| ' : ''}${pitch.toFixed(3)}W${band ? '+' : ''}`;
}).join(' ');

// Od jakiej długości ściana ma okna. W wieżowcach krótsze boki to gładkie szczyty.
export const blankBelow = (look, ring, front) => (look?.attic ? Math.max(...ring.map((_, i) => sideLength(ring, i))) * 0.85 : Math.min(15, lengthOf(front) * 0.42));

// Kolorowe prostokąty jak na bloku przy Budowlanych: 1-2 okna szerokie, 2-4 piętra wysokie, każdy w innym miejscu.
export function patchesOf(seed, columns, floors) {
  const cells = new Set();
  let state = (seed + 1) >>> 0;
  const upTo = (n) => Math.floor(((state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296) * n);
  for (let column = upTo(2); column < columns; column += 2 + upTo(2)) {
    const wide = 1 + upTo(2);
    for (let floor = upTo(4); floor < floors;) {
      const high = 2 + upTo(3);
      for (let i = column; i < Math.min(columns, column + wide); i++) for (let j = floor; j < Math.min(floors, floor + high); j++) cells.add(`${i},${j}`);
      floor += high + 2 + upTo(4);
    }
  }
  return cells;
}

// Kolor kawałka ściany. column = numer trzymetrowego pola, floor = piętro.
export function painterOf(look, b, { seed, floors, color }, w) {
  const second = b.a ?? (look.gable ? CREAM : color);
  const spots = look.patches && b.a ? patchesOf(seed + Math.round(w * 10), Math.max(1, Math.round(w / 3.05)), floors) : null;
  return { second, at: (s, floor) => (spots?.has(`${Math.floor(s / 3.05)},${floor}`) ? second : color) };
}
