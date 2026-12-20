// Robi mapę dzielnic Maroko-Nowiny, Smolna i Śródmieście (centrum Rybnika) (assets/maps/maroko-nowiny.json) z danych OpenStreetMap.
// Gra tego nie potrzebuje do działania. Uruchom tylko, gdy chcesz odświeżyć mapę:
//   node tools/buildMaroko.js            (pobiera dane z internetu)
//   node tools/buildMaroko.js dane.json  (bierze dane z pliku)
import { readFile, writeFile } from 'node:fs/promises';
import { insidePolygon, signedArea, closestOnSegment } from '../src/marokoMap.js';
import { knownLook } from './marokoColors.js';

const CENTER = { lat: 50.0995, lon: 18.5215 }; // środek mapy = punkt (0, 0) w grze
const QUERY = `[out:json][timeout:120][bbox:50.0815,18.5000,50.1090,18.5625];
(way["building"];relation["building"];way["highway"];way["amenity"];way["natural"];way["leisure"];);out geom;`;

// Szary mur: w przybliżeniu granica trzech dzielnic razem (metry, x = wschód, z = południe).
// Nowiny: Wawelska na północy, Żołędziowa i Kotucza na wschodzie, Góreckiego i Chabrowa na zachodzie.
// Centrum: od Kotucza na wschód, południe Smolnej: tory kolejowe. Między dzielnicami nie ma muru.
const WALL = [
  [-375, -560], [60, -630], [230, -615], [440, -745], [535, -600], [595, -300], [620, -230], [610, -150],
  [830, 50], [1042, -131], [1328, -284], [1764, -279],
  [1724, -68], [1742, -64], [2044, -6], [2033, 86], [2221, 53], [2238, 153], [2213, 271], [2813, 424], [2867, 420], [2814, 462],
  [2844, 476], [2621, 678], [2566, 696], [2436, 812], [2418, 967], [1949, 1296], [1809, 1335], [1740, 1318],
  [1654, 1432], [1614, 1412], [1513, 1705], [1491, 1939], [1415, 1883], [1326, 1854], [905, 1832],
  [786, 1793], [656, 1712], [457, 1557], [302, 1435], [4, 1202], [-139, 1090], [-350, 924], [-560, 970], [-620, 830], [-560, 740], [-560, 650], [-670, 650], [-785, 560], [-785, 430], [-710, 400],
  [-1060, 350], [-1090, 45], [-640, 115], [-600, 30], [-480, 0], [-470, -130], [-530, -180], [-530, -305],
  [-420, -310],
];

// Osiedle Dworek: dużo drzew między wieżowcami, których nie ma w danych (miejsca drzew są przybliżone).
const DWOREK = [[835, 130], [870, 85], [975, 70], [1015, 195], [1050, 330], [1080, 395], [985, 408], [940, 240], [870, 180]];

const CAMPUS = [[1150, 40], [1335, 30], [1340, 190], [1150, 190]]; // stary park kampusu, tak samo

// Szerokość jezdni i rodzaj nawierzchni (road = asfalt z chodnikiem, path = chodnik).
const ROAD_WIDTHS = {
  primary: 8, secondary: 8, tertiary: 7, secondary_link: 5, tertiary_link: 5, residential: 5.5, unclassified: 5.5,
  living_street: 5, service: 4, footway: 2, path: 2, steps: 2, pedestrian: 4, cycleway: 2.5,
};
const MAIN = ['primary', 'secondary', 'tertiary'];
const PATHS = ['footway', 'path', 'steps', 'pedestrian', 'cycleway'];

// Szyldy na budynkach: kawałek nazwy z mapy → napis w grze.
const SIGNS = [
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
const AREA_SIGNS = [
  ['Sportowego numer 10', 'SZKOŁA 10'], ['Zespół Szkół numer 3', 'SZKOŁA'], ['Przedszkole', 'PRZEDSZKOLE'], ['numer 34 imienia', 'SZKOŁA 34'],
  ['I Liceum', 'I LICEUM'], ['numer 1 imienia Janusza', 'SZKOŁA 1'], ['numer 9 imienia Adama', 'SZKOŁA 9'], ['Mechaniczno', 'MECHANIK'],
  ['Technicznych', 'TYGIEL'], ['Urszulańskich', 'URSZULANKI'], ['Szkoła Muzyczna', 'SZKOŁA MUZYCZNA'],
];

const labelOf = (list, name = '') => list.find(([part]) => name.includes(part))?.[1];
const round = (v) => Math.round(v * 10) / 10;
const toMeters = (p) => [
  (p.lon - CENTER.lon) * 111320 * Math.cos((CENTER.lat * Math.PI) / 180),
  (CENTER.lat - p.lat) * 111195,
];
const flat = (points) => points.flatMap(([x, z]) => [round(x), round(z)]);
const edgesOf = (ring) => ring.map((a, i) => [a, ring[(i + 1) % ring.length]]);
const wallEdges = edgesOf(WALL);

function distanceToEdges(x, z, edges) {
  let best = Infinity;
  for (const [a, b] of edges) {
    const c = closestOnSegment(x, z, a[0], a[1], b[0], b[1]);
    best = Math.min(best, Math.hypot(x - c.x, z - c.z));
  }
  return best;
}

// Zamknięty kształt bez powtórzonego ostatniego punktu, zawsze w tym samym kierunku.
function ringOf(way) {
  const ring = way.geometry.map(toMeters).slice(0, -1);
  return signedArea(ring) < 0 ? ring.reverse() : ring;
}

const SHOPS = ['retail', 'supermarket', 'commercial', 'kiosk'];
const SMALL = ['outbuilding', 'shed', 'roof', 'service', 'farm_auxiliary', 'ruins'];
const MARKET = [1467, 441]; // środek Rynku
const HOMES = ['house', 'detached', 'semidetached_house'];
const centerOf = (ring) => [0, 1].map((k) => ring.reduce((sum, p) => sum + p[k], 0) / ring.length);

// Rodzaj budynku: od niego zależy, jakie ma ściany i dach (src/marokoFacades.js).
function kindOf(tags, area) {
  const kind = tags.building;
  if (kind === 'church') return 'plain';
  if (kind === 'garage' || kind === 'garages') return 'garage';
  if (SMALL.includes(kind) || area < 45) return 'plain';
  if (SHOPS.includes(kind) || tags.shop) return 'shop';
  const tall = Number(tags.height) > 10 || Number(tags['building:levels']) > 3;
  return !tall && (HOMES.includes(kind) || area < 260) ? 'house' : 'block';
}

// Wysokość: ze zdjęć lub z mapy, a gdy jej tam nie ma, zgadujemy po rodzaju i wielkości budynku.
function heightOf(tags, area, kind, floors) {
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

// Stare centrum dookoła Rynku: domy z adresem, o których mapa nic więcej nie mówi, to zwykle kamienice na 3 piętra.
function tenement(tags, center, area) {
  const unknown = tags.building === 'yes' && tags['addr:housenumber'] && !tags.name && !tags.height && !tags['building:levels'];
  return unknown && area > 90 && area < 450 && Math.hypot(center[0] - MARKET[0], center[1] - MARKET[1]) < 400;
}

// Zostawia tylko te kawałki ulicy, które są w środku muru.
function clipLine(points) {
  const pieces = [];
  let piece = null;
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const cuts = [0, 1];
    for (const [c, d] of wallEdges) {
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
      if (!insidePolygon(middle[0], middle[1], WALL)) { piece = null; continue; }
      if (!piece) pieces.push(piece = [at(cuts[k - 1])]);
      piece.push(at(cuts[k]));
    }
  }
  return pieces;
}

// Drzewa w lasach (gęsto) i parkach (rzadko), z dala od ulic i budynków. Zawsze w tych samych miejscach.
function plantTrees(areas, lines) {
  let seed = 7;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const trees = [];
  for (const { ring, spacing } of areas) {
    const xs = ring.map((p) => p[0]);
    const zs = ring.map((p) => p[1]);
    for (let x = Math.min(...xs); x < Math.max(...xs); x += spacing) {
      for (let z = Math.min(...zs); z < Math.max(...zs); z += spacing) {
        const tx = x + random() * spacing * 0.8;
        const tz = z + random() * spacing * 0.8;
        if (!insidePolygon(tx, tz, ring) || !insidePolygon(tx, tz, WALL)) continue;
        if (distanceToEdges(tx, tz, wallEdges) < 3 || distanceToEdges(tx, tz, lines) < 5) continue;
        trees.push([tx, tz]);
      }
    }
  }
  return trees;
}

async function loadElements(file) {
  if (file) return JSON.parse(await readFile(file, 'utf8')).elements;
  const response = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST', headers: { 'User-Agent': 'map-data-script' }, body: new URLSearchParams({ data: QUERY }),
  });
  if (!response.ok) throw new Error(`OpenStreetMap nie odpowiada (${response.status})`);
  return (await response.json()).elements;
}

// Budynek z dziedzińcem to w danych "relacja": bierzemy jego zewnętrzny obrys.
const outline = (e) => (e.type === 'relation' ? { ...e, geometry: e.members.find((m) => m.role === 'outer')?.geometry } : e);
const ways = (await loadElements(process.argv[2])).map(outline).filter((e) => e.geometry);
const inWall = (ring) => ring.every(([x, z]) => insidePolygon(x, z, WALL) && distanceToEdges(x, z, wallEdges) > 1.5);

const buildings = ways.filter((w) => w.tags.building).map((w) => ({ ring: ringOf(w), tags: w.tags }))
  .filter((b) => b.ring.length >= 3 && inWall(b.ring))
    .map((b) => {
    const area = signedArea(b.ring);
    const look = knownLook(b.tags, centerOf(b.ring));
    if (!look.kind && !look.floors && !look.height && tenement(b.tags, centerOf(b.ring), area)) Object.assign(look, { kind: 'house', height: 9.9 });
    const kind = look.kind ?? (look.floors ? 'block' : kindOf(b.tags, area));
    if (kind === 'highrise') look.towers = [{ at: centerOf(b.ring).map(round), size: 6, h: look.height + 2.6, spire: 0.1, roof: '#5b5b5b' }]; // budka windy na dachu
    return { ...b, area, look, kind, h: look.height ?? heightOf(b.tags, area, kind, look.floors), sign: look.sign ?? labelOf(SIGNS, b.tags.name) };
  });
for (const w of ways) {
  const sign = !w.tags.building && w.tags.amenity && labelOf(AREA_SIGNS, w.tags.name);
  if (!sign) continue;
  const ring = ringOf(w);
  const inside = buildings.filter((b) => !b.sign && insidePolygon(b.ring[0][0], b.ring[0][1], ring));
  const biggest = inside.sort((a, b) => b.area - a.area)[0];
  if (biggest) biggest.sign = sign;
}

const roads = ways.filter((w) => ROAD_WIDTHS[w.tags.highway] && !w.tags.tunnel).flatMap((w) => {
  const kind = w.tags.highway;
  const type = PATHS.includes(kind) ? 'path' : kind === 'service' ? 'service' : 'road';
  const lined = MAIN.includes(kind) && w.tags.oneway !== 'yes' && !w.tags.junction; // przerywana linia na środku
  const oneway = w.tags.oneway === 'yes' || w.tags.junction === 'roundabout'; // auta jadą tylko w kolejności punktów
  return clipLine(w.geometry.map(toMeters)).map((points) => ({ type, width: ROAD_WIDTHS[kind], lined, oneway, name: type !== 'path' && w.tags.name, points }));
});
const parkings = ways.filter((w) => w.tags.amenity === 'parking' && w.geometry.length > 3).map(ringOf).filter(inWall);

const squares = ways.filter((w) => w.tags.highway === 'pedestrian' && w.tags.area === 'yes' && w.geometry.length > 3).map(ringOf).filter(inWall); // place, np. Rynek

const tracks = ways.filter((w) => w.tags.leisure === 'track' && w.tags.sport === 'cycling').flatMap((w) => clipLine(w.geometry.map(toMeters))); // pumptrack

const lines = [
  ...buildings.flatMap((b) => edgesOf(b.ring)), ...[...parkings, ...squares].flatMap(edgesOf),
  ...[...roads.map((r) => r.points), ...tracks].flatMap((points) => points.slice(1).map((p, i) => [points[i], p])),
];
const green = ways.filter((w) => w.geometry.length > 3 && (w.tags.natural === 'wood' || w.tags.leisure === 'park'))
  .map((w) => ({ ring: ringOf(w), spacing: w.tags.natural === 'wood' ? 9 : 16 }));
green.push({ ring: DWOREK, spacing: 11 }, { ring: CAMPUS, spacing: 11 });

const map = {
  source: '© współtwórcy OpenStreetMap, licencja ODbL (openstreetmap.org/copyright)',
  wall: flat(WALL),
  buildings: buildings.map((b) => ({
    k: b.kind, h: b.h, p: flat(b.ring), ...(b.look.wall && { c: b.look.wall }), ...(b.look.accent && { a: b.look.accent }),
    ...(b.look.front && { f: b.look.front }), ...(b.look.stripes && { s: b.look.stripes }), ...(b.look.towers && { t: b.look.towers }), ...(b.look.photo && { photo: b.look.photo }), ...(b.look.design && { design: b.look.design }), ...(b.sign && { sign: b.sign }),
  })),
  roads: roads.map((r) => ({ t: r.type, w: r.width, ...(r.lined && { lined: 1 }), ...(r.oneway && { o: 1 }), ...(r.name && { n: r.name }), p: flat(r.points) })),
  parkings: parkings.map(flat),
  squares: squares.map(flat),
  tracks: tracks.map(flat),
  trees: flat(plantTrees(green, lines)),
};
const out = new URL('../assets/maps/maroko-nowiny.json', import.meta.url);
await writeFile(out, JSON.stringify(map));
console.log(`Budynki: ${buildings.length}, ulice: ${roads.length}, parkingi: ${parkings.length}, drzewa: ${map.trees.length / 2}`);
console.log(`Szyldy: ${buildings.filter((b) => b.sign).map((b) => b.sign).join(', ')}`);
