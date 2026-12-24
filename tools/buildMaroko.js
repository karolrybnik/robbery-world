// Robi mapę dzielnic Maroko-Nowiny, Smolna i Śródmieście (centrum Rybnika) (assets/maps/maroko-nowiny.json) z danych OpenStreetMap.
// Gra tego nie potrzebuje do działania. Uruchom tylko, gdy chcesz odświeżyć mapę:
//   node tools/buildMaroko.js            (pobiera dane z internetu)
//   node tools/buildMaroko.js dane.json  (bierze dane z pliku)
import { readFile, writeFile } from 'node:fs/promises';
import { insidePolygon, signedArea } from '../src/marokoMap.js';
import { knownLook } from './marokoColors.js';
import {
  AREA_SIGNS, MAIN, PATHS, ROAD_WIDTHS, SIGNS, centerOf, clipLine, distanceToEdges, edgesOf, flat, heightOf, kindOf, labelOf, ringOf, round, toMeters,
} from './mapShapes.js';

const QUERY = `[out:json][timeout:120][bbox:50.0815,18.5000,50.1090,18.5625];
(way["building"];relation["building"];way["highway"];way["amenity"];way["natural"];way["leisure"];);out geom;`;

// Dawny mur: w przybliżeniu granica trzech dzielnic razem (metry, x = wschód, z = południe).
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

const wallEdges = edgesOf(WALL);
const clip = (points) => clipLine(points, wallEdges, (x, z) => insidePolygon(x, z, WALL));
const MARKET = [1467, 441]; // środek Rynku

// Stare centrum dookoła Rynku: domy z adresem, o których mapa nic więcej nie mówi, to zwykle kamienice na 3 piętra.
function tenement(tags, center, area) {
  const unknown = tags.building === 'yes' && tags['addr:housenumber'] && !tags.name && !tags.height && !tags['building:levels'];
  return unknown && area > 90 && area < 450 && Math.hypot(center[0] - MARKET[0], center[1] - MARKET[1]) < 400;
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

const buildings = ways.filter((w) => w.tags.building).map((w) => ({ ring: ringOf(w), tags: w.tags, osmWay: w.type === 'way' ? w.id : undefined }))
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
  return clip(w.geometry.map(toMeters)).map((points) => ({ type, width: ROAD_WIDTHS[kind], lined, oneway, name: type !== 'path' && w.tags.name, points }));
});
const parkings = ways.filter((w) => w.tags.amenity === 'parking' && w.geometry.length > 3).map(ringOf).filter(inWall);

const squares = ways.filter((w) => w.tags.highway === 'pedestrian' && w.tags.area === 'yes' && w.geometry.length > 3).map(ringOf).filter(inWall); // place, np. Rynek

const tracks = ways.filter((w) => w.tags.leisure === 'track' && w.tags.sport === 'cycling').flatMap((w) => clip(w.geometry.map(toMeters))); // pumptrack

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
    k: b.kind, h: b.h, p: flat(b.ring), osmWay: b.osmWay, ...(b.look.wall && { c: b.look.wall }), ...(b.look.accent && { a: b.look.accent }),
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
