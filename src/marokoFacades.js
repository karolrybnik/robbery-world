// Plan ścian na mapie Maroko-Nowiny: gdzie okna, balkony, drzwi i bramy. Same liczby, bez grafiki.
import { frontWall, sideWall } from './orzepowicka18.js';

const FLOOR = 3; // metry na piętro w bloku
const BAY = 3; // metry na jedno okno w bloku
const SHOPFRONT = 8; // najwyższa witryna sklepu w metrach
const UPPER = [0.51, 0.985]; // piętro na obrazku domu, bez samych brzegów (inaczej widać cienkie kreski)
const PLAIN = { name: 'blok_okna', u: [0.5, 0.5], v: [0.5, 0.5] }; // punkt samego tynku: ściana bez okien

// Prawdziwe kamienice ze zdjęcia (assets/textures/rynek.jpg, wycina je tools/cutFacades.py).
// x = od-do na obrazku w pikselach, roof: flat = płaski dach, front = dach opada w stronę ulicy.
const PHOTO_WIDTH = 2048;
const PHOTO_PAD = 4; // powtórzony brzeg obrazka, którego nie pokazujemy
export const PHOTOS = {
  lili: { x: [0, 384], roof: 'flat' }, notariusz: { x: [384, 704], roof: 'front' },
  lody: { x: [704, 1248], roof: 'front' }, degustacja: { x: [1248, 2048], roof: 'flat' },
};

export const lengthOf = ([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]);
export const edgesOf = (ring) => ring.map((a, i) => [a, ring[(i + 1) % ring.length]]);
const along = ([a, b], t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

// Kawałek ściany: od ilu do ilu (0-1 długości), wysokość, obrazek i jego kawałek (u, v), accent = kolorowy pas.
const piece = (edge, t, y, picture, accent = false) => ({ a: along(edge, t[0]), b: along(edge, t[1]), y, ...picture, accent });

// Blok: na jednej stronie balkony, na drugiej okna, krótkie boki gładkie. Pionowe kolorowe pasy jak na osiedlu.
function blockWall(building, edge, longest) {
  const length = lengthOf(edge);
  if (length < 3 || (length < 15 && length < longest * 0.45)) return [piece(edge, [0, 1], [0, building.h], PLAIN)];
  const [a, b] = edge;
  const sunny = -(b[0] - a[0]) - (b[1] - a[1]) * 0.5 > 0; // ściana od południa lub zachodu
  return windowGrid(building, edge, sunny && building.h > 10 ? 'blok_balkon' : 'blok_okna');
}

// Okna albo balkony na całej ścianie, piętro przy piętrze.
function windowGrid(building, edge, name) {
  const length = lengthOf(edge);
  const columns = Math.max(1, Math.round(length / (BAY * 2)));
  const floors = Math.max(1, Math.round(building.h / FLOOR));
  return Array.from({ length: columns }, (_, i) => piece(
    edge, [i / columns, (i + 1) / columns], [0, building.h],
    { name, u: [i, i + (length < 5 ? 0.5 : 1)], v: [0, floors / 2] }, Boolean(building.a) && i % 3 === 1, // i = numer okna: obrazek ten sam, a światło w nocy inne
  ));
}

// Wieżowiec z osiedla Dworek: z przodu pas okien i jasne prostokąty po bokach, na pozostałych ścianach balkony.
const PANELS = [[0.3, 0.06, 0.34], [0.12, 0.4, 0.62], [0.3, 0.68, 0.94]]; // gdzie na ścianie: od lewej, od dołu, do góry
function highriseWall(building, edge) {
  const length = lengthOf(edge);
  if (length < 3) return [piece(edge, [0, 1], [0, building.h], PLAIN)];
  if (!faces(edge, building.f)) return windowGrid({ ...building, a: null }, edge, 'blok_balkon');
  if (length > 7) return windowGrid({ ...building, a: null }, edge, 'blok_okna'); // środek: klatka schodowa
  const bands = PANELS.flatMap(([left, from, to], i) => {
    const y = [from * building.h, to * building.h];
    const below = [i ? PANELS[i - 1][2] * building.h : 0, y[0]];
    return [
      piece(edge, [0, 1], below, PLAIN), piece(edge, [0, left], y, PLAIN),
      piece(edge, [left, left + 0.58], y, PLAIN, true), piece(edge, [left + 0.58, 1], y, PLAIN),
    ];
  });
  return [...bands, piece(edge, [0, 1], [PANELS.at(-1)[2] * building.h, building.h], PLAIN)];
}

// Dom: okna na każdym piętrze, a na najdłuższej ścianie drzwi.
function houseWall(building, edge, longest) {
  const length = lengthOf(edge);
  if (length < 2.5) return [piece(edge, [0, 1], [0, building.h], PLAIN)];
  const bays = Math.max(1, Math.round(length / 3.5));
  const floors = Math.max(1, Math.round(building.h / 3.3));
  const door = length === longest && bays > 1 ? 2 / bays : 0;
  const windows = (from, y) => piece(edge, [from, 1], y, { name: 'dom', u: [0, ((1 - from) * bays) / 2], v: UPPER });
  return Array.from({ length: floors }, (_, i) => {
    const y = [(i * building.h) / floors, ((i + 1) * building.h) / floors];
    if (i > 0 || !door) return [windows(0, y)];
    const front = piece(edge, [0, door], y, { name: 'dom', u: [0, 1], v: [0.01, 0.49] });
    return door < 0.999 ? [front, windows(door, y)] : [front];
  }).flat();
}

// Czy ściana patrzy w stronę front = [x, z]?
const faces = (edge, front) => {
  const [a, b] = edge;
  return ((b[1] - a[1]) * front[0] - (b[0] - a[0]) * front[1]) / lengthOf(edge) > 0.9;
};

// Ściana na szyld: najdłuższa od strony wejścia (a gdy go nie znamy, po prostu najdłuższa).
export function frontEdge(building, ring) {
  const edges = edgesOf(ring);
  const front = building.f ? edges.filter((edge) => faces(edge, building.f)) : [];
  return (front.length ? front : edges).reduce((best, edge) => (lengthOf(edge) > lengthOf(best) ? edge : best));
}

// Żłobek: kolorowe pionowe pasy, a co kilka pasów okno.
function stripedWall(building, edge) {
  const columns = Math.max(1, Math.round(lengthOf(edge) / 1.2));
  return Array.from({ length: columns }, (_, i) => {
    const window = columns > 4 && i % 4 === 2;
    const picture = window ? { name: 'dom', u: [0, 0.5], v: UPPER } : PLAIN;
    return { ...piece(edge, [i / columns, (i + 1) / columns], [0, building.h], picture), color: building.s[(i * 3 + (i >> 2)) % building.s.length] };
  });
}

// Sklep i garaż: witryna albo bramy od strony wejścia (zwykle najdłuższa ściana), reszta gładka.
const frontOnly = (name, size) => (building, edge, longest) => {
  const length = lengthOf(edge);
  if (building.f ? length < 5 || !faces(edge, building.f) : length !== longest) return [piece(edge, [0, 1], [0, building.h], PLAIN)];
  const top = Math.min(building.h, SHOPFRONT); // w wysokiej galerii witryna jest tylko na dole
  const front = piece(edge, [0, 1], [0, top], { name, u: [0, Math.max(1, Math.round(length / size))], v: [0, 1] });
  return top < building.h ? [front, piece(edge, [0, 1], [top, building.h], PLAIN)] : [front];
};

const WALLS = {
  block: blockWall, highrise: highriseWall, house: houseWall, shop: frontOnly('sklep', 8), garage: frontOnly('garaz', 3), stripes: stripedWall,
  plain: (building, edge) => [piece(edge, [0, 1], [0, building.h], PLAIN)],
};

// Zdjęcie rozciągnięte na cały front, nawet gdy ten składa się z kilku krótkich ścian.
function photoWall(edge, building, frontEdges) {
  const [side, up] = [[-building.f[1], building.f[0]], [0, building.h]]; // side = wzdłuż frontu
  const at = (p) => p[0] * side[0] + p[1] * side[1];
  const ends = frontEdges.flat().map(at);
  const [from, to] = [Math.min(...ends), Math.max(...ends)];
  const [left, right] = [PHOTOS[building.photo].x[0] + PHOTO_PAD, PHOTOS[building.photo].x[1] - PHOTO_PAD];
  const u = (p) => (right + ((left - right) * (at(p) - from)) / (to - from)) / PHOTO_WIDTH;
  return [{ ...piece(edge, [0, 1], up, { name: 'rynek', u: [u(edge[1]), u(edge[0])], v: [0, 1] }), color: '#ffffff' }];
}

// Blok Orzepowicka 18 (design w danych budynku): od ulicy i z boków jak prawdziwy, od podwórka balkony jak w każdym bloku.
function designWall(building, edge, front) {
  const whole = ({ t, y, color, window }) => ({
    ...piece(edge, t, y.map((v) => v * building.h), window === null ? PLAIN : {
      name: 'blok_okna', u: window % 2 ? [0.5, 1] : [0, 0.5], v: window % 4 < 2 ? [0, 0.5] : [0.5, 1], // jedno z czterech okien na obrazku
    }), color,
  });
  if (edge === front) return frontWall().map(whole);
  if (edge[0] === front[1]) return sideWall().map(whole);
  return sideWall().map(({ t, ...rest }) => whole({ ...rest, t: [1 - t[1], 1 - t[0]] })); // bok po drugiej stronie: lustrzane odbicie
}

export function facadePieces(building, ring) {
  const edges = edgesOf(ring).filter((edge) => lengthOf(edge) > 0);
  const longest = Math.max(...edges.map(lengthOf));
  if (building.design) {
    const front = edges.find((edge) => faces(edge, building.f));
    const back = edges.find((edge) => edge !== front && lengthOf(edge) > longest * 0.9);
    return edges.flatMap((edge) => (edge === back ? windowGrid(building, edge, 'blok_balkon') : designWall(building, edge, front)));
  }
  const photoEdges = building.photo ? edges.filter((edge) => faces(edge, building.f)) : [];
  return edges.flatMap((edge) => (photoEdges.includes(edge) ? photoWall(edge, building, photoEdges) : WALLS[building.k](building, edge, longest)));
}
