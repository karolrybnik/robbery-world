// Przejazd między blokami Orzepowicka 20 i 22, odtworzony ze zdjęcia z ulicy (grudzień 2026). Same liczby, bez grafiki.
// Rysują go: orzepowickaPassageModel.js (rzeczy na ziemi) i orzepowickaHouses.js (stacja, stary budynek, dodatki na blokach).
import { insidePolygon, toPoints } from './marokoMap.js';
import { groundLevel } from './shopPlan.js';
import { terrainAt } from './terrain.js';

// Układ bloku 20: s = metry od jego wschodniego rogu wzdłuż ściany z wejściami (na zachód), d = metry od ściany.
const CORNER = [-103.1, -153.2];
const WEST = [-0.9746, -0.2238];
const OUT = [0.2238, -0.9746];
export const wallPoint = (s, d = 0) => [CORNER[0] + WEST[0] * s + OUT[0] * d, CORNER[1] + WEST[1] * s + OUT[1] * d];
export function toWall(x, z) {
  const [dx, dz] = [x - CORNER[0], z - CORNER[1]];
  return { s: dx * WEST[0] + dz * WEST[1], d: dx * OUT[0] + dz * OUT[1] };
}

const BLOCK = [-157.1, -165.6, -103.1, -153.2, -106.3, -139.5, -160.3, -151.9]; // obrys bloku 20
export const LIFT = 1.25; // o tyle metrów parter bloku 20 jest nad ziemią
// Stacja transformatorowa stoi przy szczycie bloku 22 (na mapie była kilka metrów dalej, na środku drogi).
export const STATION = [-99.3, -164.3, -91.8, -162.8, -93, -157, -100.5, -158.5];

// Co jest czym na mapie: punkt w środku budynku i co się w nim zmienia.
const CHANGES = [
  { at: [-100, -158.5], set: { k: 'plain', h: 4.95, p: STATION, place: 'substation' } },
  { at: [-98, -146], set: { k: 'house', h: 4.7, f: [0.97, 0.22], c: '#b9b1a4', place: 'cottage' } },
  { at: [-93, -190], set: { look: 'estate', a: '#a9cda6', rail: 0x8b8d90, posts: 0xc9cbcd, plinth: 0xb9cbee, cellar: 0x56585c, basement: 2.53, dress: 'block22' } },
  { at: [-130, -152], set: { look: 'estate', h: 33.5 - LIFT, a: '#79b98c', rail: 0x8b8d90, posts: 0xc9cbcd, plinth: 0xb9cbee, lift: LIFT, bare: true, dress: 'block20' } },
  { at: [-18, -133], set: { look: 'estate', a: '#e6c750', rail: 0xe9ebec, basement: 1.6 } }, // żółty blok w tle
];

// Oś jezdni z kostki od Orzepowickiej do parkingu za blokiem 22.
export const LANE = {
  t: 'service', w: 4.8, paved: true,
  p: [-162.6, -176.9, -145, -172.6, -127, -168.8, -122.4, -167.6, -118.2, -165.9, -114.4, -163.7, -111, -161.3, -108, -159.1, -105.2, -157.3, -102.4, -156.2, -98.6, -155.2, -93, -153.9, -88.4, -152.1],
};
const OLD_BEND = '-121.6,-166.8,-114.7,-157.6,-88.4,-152.1'; // po tym zakręcie poznajemy starą drogę z mapy, dalej przez parking zostaje asfaltowa

// Brzeg jezdni: side = 1 to prawa strona dla jadącego na podwórko, far = ile metrów od osi.
export function edgeOf(side, far) {
  const points = toPoints(LANE.p);
  return points.map(([x, z], i) => {
    const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [x - ((b[1] - a[1]) / length) * side * far, z + ((b[0] - a[0]) / length) * side * far];
  });
}

// Place z kostki: chodnik pod blokiem 20, dojście do jego drugiej klatki i podjazd przed stacją. Zachodzą trochę na jezdnię.
const SIDEWALK = [...edgeOf(1, LANE.w / 2 - 0.1).slice(2, -1), wallPoint(-12.9, 0.5), wallPoint(-12.9, 0.05), wallPoint(17, 0.05), wallPoint(17, 3.6), wallPoint(24, 3.9)];
const SECOND = [wallPoint(40.4, 0.05), wallPoint(40.4, 7.3), wallPoint(42.7, 7.3), wallPoint(42.7, 0.05)];
const FORECOURT = [...edgeOf(-1, LANE.w / 2 - 0.1).slice(6, 12), [-93, -157], [-100.5, -158.5], [-99.3, -164.3], [-105.4, -165.6], [-109.2, -165.6]];
export const YARDS = [SIDEWALK, SECOND, FORECOURT].map((ring) => ring.flat());

// Wejścia do bloku 20: podest na wysokości parteru, na nim balustrada, a na wprost drzwi schody. deck = od którego do którego metra jest podest.
export const ENTRIES = [{ s: 13.85, deck: [7.4, 15.2] }, { s: 41.55, deck: [40.2, 42.9] }];
export const DECK = { deep: 1.55, half: 1.05, step: 0.28, rise: 0.165 }; // głębokość podestu, pół szerokości schodów, wymiary stopnia
export const deckLevel = () => groundLevel(toPoints(BLOCK), undefined, terrainAt, LIFT);
export function stairsOf({ s }) {
  const foot = terrainAt(...wallPoint(s, DECK.deep + 2));
  const count = Math.max(1, Math.round((deckLevel() - foot) / DECK.rise));
  return { count, foot, run: count * DECK.step };
}

const AREA = { minX: -150, maxX: -105, minZ: -171, maxZ: -153 };
let ready = null; // schody policzone dla tego terenu
// O ile podest albo schody są wyżej niż ziemia. Dodaje się do wysokości w groundAt (pumptrack.js).
export function entryHeight(x, z) {
  if (x < AREA.minX || x > AREA.maxX || z < AREA.minZ || z > AREA.maxZ) return 0;
  const level = deckLevel();
  if (ready?.level !== level) ready = { level, list: ENTRIES.map((e) => ({ ...e, ...stairsOf(e) })) };
  const { s, d } = toWall(x, z);
  if (d < -0.3) return 0;
  for (const e of ready.list) {
    if (d <= DECK.deep && s >= e.deck[0] && s <= e.deck[1]) return Math.max(0, level - terrainAt(x, z));
    if (d > DECK.deep && d < DECK.deep + e.run && Math.abs(s - e.s) < DECK.half) {
      return Math.max(0, level + ((e.foot - level) * (d - DECK.deep)) / e.run - terrainAt(x, z));
    }
  }
  return 0;
}

// Drobiazgi ze zdjęcia: [x, z].
export const BOLLARDS = [[-106.6, -162.7], [-105.7, -162.05], [-104.7, -161.4], [-103.6, -160.75], [-102.2, -159.95], wallPoint(1.3, 0.55)];
export const PLANTERS = [[-108.7, -165], [-111, -166.3], [-112.9, -167.5], [-115, -168.9]];
export const RACK = { x: -106.1, z: -164.2, turn: -0.3 }; // stojak i rower
export const LOW_RAIL = [wallPoint(3.7, 1.4), wallPoint(7.2, 1.4)]; // niska brązowa barierka przed podestem
export const GUARD = [wallPoint(15, 4.5), wallPoint(16.9, 4.65)]; // biało-czerwona barierka obok schodów
export const GAS = wallPoint(2.9, 0.4); // żółta skrzynka na słupku
export const MIRROR = [-83, -148.1];
export const PLAYGROUND = { x: -69, z: -146, turn: 0.2262, half: [7.5, 5], gate: [-1.2, 1.2] }; // furtka jest od strony przejazdu
export const TURN = Math.atan2(WEST[1], WEST[0]); // obrót układu [s, d] dla modeli
export function playPoint(u, v) {
  const { x, z, turn } = PLAYGROUND;
  return [x + u * Math.cos(turn) - v * Math.sin(turn), z + u * Math.sin(turn) + v * Math.cos(turn)];
}
export function playFence() {
  const { half: [u, v], gate } = PLAYGROUND;
  return [[-u, gate[1], -u, v], [-u, v, u, v], [u, v, u, -v], [u, -v, -u, -v], [-u, -v, -u, gate[0]]].map(([a, b, c, d]) => [playPoint(a, b), playPoint(c, d)]);
}

// Balustrady podestów i boki schodów: odcinki [od, do] w układzie ściany [s, d].
export function railings() {
  return ENTRIES.flatMap((e) => {
    const [{ deep, half }, { run }] = [DECK, stairsOf(e)];
    const [from, to] = e.deck;
    return [
      [[from, 0], [from, deep]], [[from, deep], [e.s - half, deep]], [[e.s + half, deep], [to, deep]], [[to, deep], [to, 0]],
      [[e.s - half, deep], [e.s - half, deep + run]], [[e.s + half, deep], [e.s + half, deep + run]],
    ];
  });
}

// O co można uderzyć: słupki, donice, barierka, balustrady i płot. Kształt jak budynki w createWalls.
export function passageWalls() {
  const square = ([x, z], r) => ({ p: [x - r, z - r, x + r, z - r, x + r, z + r, x - r, z + r] });
  const line = ([a, b]) => ({ p: [...a, ...b] });
  return [
    ...BOLLARDS.map((at) => square(at, 0.05)), ...PLANTERS.map((at) => square(at, 0.26)), square(GAS, 0.18), square(MIRROR, 0.05), square([RACK.x, RACK.z], 0.4),
    line(GUARD), line(LOW_RAIL), ...railings().map((ends) => line(ends.map(([s, d]) => wallPoint(s, d)))), ...playFence().map(line),
  ];
}

// Poprawia dane mapy: budynki, drogę i place. Budynków jest tyle samo i w tej samej kolejności, bo od numeru zależy kolor domów.
export function withPassage(map) {
  const afterBend = ({ p }) => p.slice(p.findIndex((v, i) => v === -88.4 && p[i + 1] === -152.1));
  return {
    ...map,
    buildings: map.buildings.map((b) => {
      const found = CHANGES.find(({ at }) => insidePolygon(...at, toPoints(b.p)));
      return found ? { ...b, ...found.set } : b;
    }),
    roads: map.roads.flatMap((road) => (road.p.join().includes(OLD_BEND) ? [LANE, { ...road, p: afterBend(road) }] : [road])),
    squares: [...map.squares, ...YARDS],
  };
}
