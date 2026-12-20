// Wspólne części narzędzi, które robią mapy Rybnika (buildMaroko.js i buildRybnik.js): przeliczanie na metry, rodzaje budynków i ulic, szyldy.
import { signedArea, closestOnSegment } from '../src/marokoMap.js';

const CENTER = { lat: 50.0995, lon: 18.5215 }; // środek mapy = punkt (0, 0) w grze

// Szerokość jezdni i rodzaj nawierzchni (road = asfalt z chodnikiem, path = chodnik).
export const ROAD_WIDTHS = {
  motorway: 10, primary: 8, secondary: 8, tertiary: 7, primary_link: 5, secondary_link: 5, tertiary_link: 5, residential: 5.5, unclassified: 5.5,
  living_street: 5, service: 4, footway: 2, path: 2, steps: 2, pedestrian: 4, cycleway: 2.5,
};
export const MAIN = ['primary', 'secondary', 'tertiary'];
export const PATHS = ['footway', 'path', 'steps', 'pedestrian', 'cycleway'];

// Szyldy na budynkach: kawałek nazwy z mapy → napis w grze.
export const SIGNS = [
  ['św. Jadwigi', 'KOŚCIÓŁ'], ['Matki Bożej', 'KOŚCIÓŁ'], ['Wanda', 'C.H. WANDA'], ['Bushido', 'BUSHIDO'], ['Lidl', 'LIDL'],
  ['Aldi', 'ALDI'], ['Netto', 'NETTO'], ['Biedronka', 'BIEDRONKA'], ['Auchan', 'AUCHAN'], ['Action', 'ACTION'], ['Bingo', 'BINGO'],
  ['Shell', 'SHELL'], ['Żabka', 'ŻABKA'], ['Młodzieżowy Dom', 'MDK'], ['Opieki Zdrowotnej', 'PRZYCHODNIA'], ['numer 11 imienia Maks', 'SZKOŁA 11'],
  ['Pizza', 'PIZZA'], ['Żłobek', 'ŻŁOBEK'],
  ['Świętego Józefa', 'FRANCISZKANIE'], ['Klasztor', 'KLASZTOR'], ['Katolicki Kościół', 'KOŚCIÓŁ'], ['Kaufland', 'KAUFLAND'],
  ['Domus', 'DOMUS'], ['TAURON', 'TAURON'], ['Straż Miejska', 'STRAŻ MIEJSKA'], ['NZOZ', 'PRZYCHODNIA'], ['AMIC', 'AMIC'],
  ['Ratusz', 'RATUSZ'], ['Bazylika', 'BAZYLIKA'], ['Focus Park', 'FOCUS PARK'], ['Rybnik Plaza', 'RYBNIK PLAZA'], ['Hermes', 'HERMES'],
  ['Teatr Ziemi', 'TEATR'], ['Biblioteka Publiczna', 'BIBLIOTEKA'], ['Zamek w Rybniku', 'ZAMEK'], ['Dworzec kolejowy', 'DWORZEC PKP'],
  ['Miejska Policji', 'POLICJA'], ['Straży Pożarnej', 'STRAŻ POŻARNA'], ['Sąd Okręgowy', 'SĄD'], ['Urząd Miasta', 'URZĄD MIASTA'],
  ['Hotel Rynkowy', 'HOTEL'], ['K1', 'K1'], ['Kościół', 'KOŚCIÓŁ'], ['Okrąglak', 'OKRĄGLAK'], ['MOSIR', 'MOSIR'], ['Parowozownia', 'PAROWOZOWNIA'],
  ['Politechnika', 'POLITECHNIKA'], ['Ubezpieczeń', 'ZUS'], ['Starostwo', 'STAROSTWO'], ['Pekao', 'BANK PEKAO'], ['mBank', 'MBANK'],
  ['Centrum Medyczne', 'PRZYCHODNIA'], ['Kebab', 'KEBAB'], ['MOL', 'MOL'], ['KFC', 'KFC'], ['Cukiernia', 'CUKIERNIA'], ['ATMax', 'MEBLE'],
];
// Tu nazwę ma cały teren, więc szyld dostaje największy budynek w środku.
export const AREA_SIGNS = [
  ['Sportowego numer 10', 'SZKOŁA 10'], ['Zespół Szkół numer 3', 'SZKOŁA'], ['Przedszkole', 'PRZEDSZKOLE'], ['numer 34 imienia', 'SZKOŁA 34'],
  ['I Liceum', 'I LICEUM'], ['numer 1 imienia Janusza', 'SZKOŁA 1'], ['numer 9 imienia Adama', 'SZKOŁA 9'], ['Mechaniczno', 'MECHANIK'],
  ['Technicznych', 'TYGIEL'], ['Urszulańskich', 'URSZULANKI'], ['Szkoła Muzyczna', 'SZKOŁA MUZYCZNA'],
];

export const labelOf = (list, name = '') => list.find(([part]) => name.includes(part))?.[1];
export const round = (v) => Math.round(v * 10) / 10;
export const toMeters = (p) => [
  (p.lon - CENTER.lon) * 111320 * Math.cos((CENTER.lat * Math.PI) / 180),
  (CENTER.lat - p.lat) * 111195,
];
export const flat = (points) => points.flatMap(([x, z]) => [round(x), round(z)]);
export const edgesOf = (ring) => ring.map((a, i) => [a, ring[(i + 1) % ring.length]]);

export function distanceToEdges(x, z, edges) {
  let best = Infinity;
  for (const [a, b] of edges) {
    const c = closestOnSegment(x, z, a[0], a[1], b[0], b[1]);
    best = Math.min(best, Math.hypot(x - c.x, z - c.z));
  }
  return best;
}

// Zamknięty kształt bez powtórzonego ostatniego punktu, zawsze w tym samym kierunku.
export function ringOf(way) {
  const ring = way.geometry.map(toMeters).slice(0, -1);
  return signedArea(ring) < 0 ? ring.reverse() : ring;
}

const SHOPS = ['retail', 'supermarket', 'commercial', 'kiosk'];
const SMALL = ['outbuilding', 'shed', 'roof', 'service', 'farm_auxiliary', 'ruins'];
const HOMES = ['house', 'detached', 'semidetached_house'];
export const centerOf = (ring) => [0, 1].map((k) => ring.reduce((sum, p) => sum + p[k], 0) / ring.length);

// Rodzaj budynku: od niego zależy, jakie ma ściany i dach (src/marokoFacades.js).
export function kindOf(tags, area) {
  const kind = tags.building;
  if (kind === 'church') return 'plain';
  if (kind === 'garage' || kind === 'garages') return 'garage';
  if (SMALL.includes(kind) || area < 45) return 'plain';
  if (SHOPS.includes(kind) || tags.shop) return 'shop';
  const tall = Number(tags.height) > 10 || Number(tags['building:levels']) > 3;
  return !tall && (HOMES.includes(kind) || area < 260) ? 'house' : 'block';
}

// Wysokość: ze zdjęć lub z mapy, a gdy jej tam nie ma, zgadujemy po rodzaju i wielkości budynku.
export function heightOf(tags, area, kind, floors) {
  if (tags.height === '40') return 33.5; // na mapie wpisano 40 m, ale te bloki mają 11 pięter
  if (Number(tags.height) > 0) return Number(tags.height);
  const levels = floors ?? Number(tags['building:levels']);
  if (levels > 0) return levels * 3 + 0.5;
  if (tags.building === 'church') return 16;
  if (kind === 'garage' || kind === 'plain') return 3;
  if (kind === 'shop' || tags.building === 'kindergarten') return 6;
  if (tags.building === 'school') return 9.5;
  return kind === 'block' && ['apartments', 'residential'].includes(tags.building) ? 12.5 : 6.5;
}

// Zostawia tylko te kawałki ulicy, które są w środku (inside). edges = krawędzie murów, na których ją przecinamy.
export function clipLine(points, edges, inside) {
  const pieces = [];
  let piece = null;
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const cuts = [0, 1];
    for (const [c, d] of edges) {
      const cross = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]);
      if (Math.abs(cross) < 1e-9) continue;
      const t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / cross;
      const u = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / cross;
      if (t > 0 && t < 1 && u >= 0 && u <= 1) cuts.push(t);
    }
    cuts.sort((p, q) => p - q);
    const at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    for (let k = 1; k < cuts.length; k++) {
      const middle = at((cuts[k - 1] + cuts[k]) / 2);
      if (!inside(middle[0], middle[1])) { piece = null; continue; }
      if (!piece) pieces.push(piece = [at(cuts[k - 1])]);
      piece.push(at(cuts[k]));
    }
  }
  return pieces;
}
