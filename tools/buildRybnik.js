// Robi mapę reszty Rybnika (assets/maps/rybnik.json), czyli wszystkiego poza środkiem z buildMaroko.js, z danych OpenStreetMap.
// Gra tego nie potrzebuje do działania. Uruchom tylko, gdy chcesz odświeżyć mapę:
//   node tools/buildRybnik.js            (pobiera dane z internetu, trwa to kilkanaście minut)
//   node tools/buildRybnik.js dane.json  (bierze dane z pliku)
import { readFile, writeFile } from 'node:fs/promises';
import { closestOnSegment, insidePolygon, signedArea, toPoints } from '../src/marokoMap.js';
import { boxOf, createGrid } from '../src/grid.js';
import { downloadMap } from './downloadMap.js';
import {
  AREA_SIGNS, MAIN, PATHS, ROAD_WIDTHS, SIGNS, centerOf, clipLine, distanceToEdges, edgesOf, flat, heightOf, kindOf, labelOf, ringOf, round, toMeters,
} from './mapShapes.js';

const MAPS = new URL('../assets/maps/', import.meta.url);
const BORDER_DETAIL = 25; // o tyle metrów mur może odbiegać od prawdziwej granicy miasta (prostszy kształt)
const SPACING = { wood: 16, park: 18 }; // co tyle metrów stoi drzewo
const MIN_WATER = 400; // m²: mniejszych kałuż nie rysujemy

const readMap = async (file) => JSON.parse(await readFile(file, 'utf8'));
const { city, districts, elements } = process.argv[2] ? await readMap(process.argv[2]) : await downloadMap();
const center = await readMap(new URL('maroko-nowiny.json', MAPS));

// Dawny Praktiker przy Żorskiej 16 stoi pusty: wygląd w src/praktikerModel.js.
const EMPTY_SHOP = { kind: 'plain', h: 8.5, sign: 'OPUSZCZONY PRAKTIKER', wall: '#a8a397', closed: 1 };

const same = (a, b) => a.lat === b.lat && a.lon === b.lon;

// Relacja ma obrys w kawałkach, które trzeba skleić końcami. Zwraca zamknięte kształty (geometry).
function outlines(e) {
  if (e.type !== 'relation') return e.geometry ? [e] : [];
  const left = e.members.filter((m) => m.role === 'outer' && m.geometry).map((m) => m.geometry);
  const rings = [];
  while (left.length > 0) {
    let ring = left.shift();
    while (!same(ring[0], ring.at(-1))) {
      const i = left.findIndex((part) => same(part[0], ring.at(-1)) || same(part.at(-1), ring.at(-1)));
      if (i < 0) break;
      const [part] = left.splice(i, 1);
      ring = [...ring, ...(same(part[0], ring.at(-1)) ? part : [...part].reverse()).slice(1)];
    }
    if (ring.length > 3 && same(ring[0], ring.at(-1))) rings.push({ ...e, geometry: ring });
  }
  return rings;
}

// Upraszcza linię: wyrzuca punkty, które leżą bliżej niż detail metrów od prostej między sąsiadami.
function simplify(points, detail) {
  const [a, b] = [points[0], points.at(-1)];
  let [far, at] = [0, 0];
  points.forEach(([x, z], i) => {
    const c = closestOnSegment(x, z, ...a, ...b);
    const d = Math.hypot(x - c.x, z - c.z);
    if (d > far) [far, at] = [d, i];
  });
  if (far <= detail) return [a, b];
  return [...simplify(points.slice(0, at + 1), detail).slice(0, -1), ...simplify(points.slice(at), detail)];
}

const border = ringOf(outlines(city).sort((a, b) => b.geometry.length - a.geometry.length)[0]);
const half = Math.floor(border.length / 2);
const WALL = [...simplify(border.slice(0, half + 1), BORDER_DETAIL).slice(0, -1), ...simplify([...border.slice(half), border[0]], BORDER_DETAIL).slice(0, -1)]
  .map((p) => p.map(round));
const OLD = toPoints(center.wall); // dawny mur: to, co w środku, jest już w maroko-nowiny.json
const [wallEdges, oldEdges] = [edgesOf(WALL), edgesOf(OLD)];
const inCenter = (ring) => ring.every(([x, z]) => insidePolygon(x, z, OLD) && distanceToEdges(x, z, oldEdges) > 1.5);
const inCity = (ring) => ring.every(([x, z]) => insidePolygon(x, z, WALL)) && ring.every(([x, z]) => distanceToEdges(x, z, wallEdges) > 1.5);
const isNew = (ring) => !inCenter(ring) && inCity(ring);
const outside = (x, z) => insidePolygon(x, z, WALL) && !insidePolygon(x, z, OLD);

const ways = elements.flatMap(outlines);
const areas = ways.filter((w) => w.geometry.length > 3 && same(w.geometry[0], w.geometry.at(-1)));

const drawn = new Set(); // ten sam dom bywa w danych dwa razy
const buildings = areas.filter((w) => w.tags.building).map((w) => ({ ring: ringOf(w), tags: w.tags }))
  .filter((b) => b.ring.length >= 3 && signedArea(b.ring) > 4 && isNew(b.ring))
  .filter((b) => { const shape = flat(b.ring).join(); return !drawn.has(shape) && drawn.add(shape); })
  .map((b) => {
    const area = signedArea(b.ring);
    const kind = kindOf(b.tags, area);
    return { ...b, area, kind, h: Math.max(2, Math.min(60, heightOf(b.tags, area, kind))), sign: labelOf(SIGNS, b.tags.name), ...(b.tags.old_name === 'Praktiker' && EMPTY_SHOP) };
  });
const buildingGrid = createGrid(buildings, (b) => boxOf(b.ring.flat()), 100);
const CITY_SIGNS = [...AREA_SIGNS, ['Szkoła', 'SZKOŁA'], ['Liceum', 'SZKOŁA'], ['Szpital', 'SZPITAL'], ['Straż', 'STRAŻ POŻARNA']];
for (const w of areas) {
  const sign = !w.tags.building && w.tags.amenity && labelOf(CITY_SIGNS, w.tags.name);
  if (!sign) continue;
  const ring = ringOf(w);
  const inside = buildingGrid.inBox(boxOf(ring.flat())).filter((b) => !b.sign && insidePolygon(b.ring[0][0], b.ring[0][1], ring));
  const biggest = inside.sort((a, b) => b.area - a.area)[0];
  if (biggest) biggest.sign = sign;
}

const roads = ways.filter((w) => w.type === 'way' && ROAD_WIDTHS[w.tags.highway] && !w.tags.tunnel).flatMap((w) => {
  const kind = w.tags.highway;
  const type = PATHS.includes(kind) ? 'path' : kind === 'service' ? 'service' : 'road';
  const lined = MAIN.includes(kind) && w.tags.oneway !== 'yes' && !w.tags.junction;
  const oneway = w.tags.oneway === 'yes' || w.tags.junction === 'roundabout';
  return clipLine(w.geometry.map(toMeters), [...wallEdges, ...oldEdges], outside)
    .map((points) => ({ type, width: ROAD_WIDTHS[kind], lined, oneway, name: type !== 'path' && w.tags.name, points }));
});
const parkings = areas.filter((w) => w.tags.amenity === 'parking').map(ringOf).filter(isNew);
const squares = areas.filter((w) => w.tags.highway === 'pedestrian' && w.tags.area === 'yes').map(ringOf).filter(isNew);
const water = areas.filter((w) => w.tags.natural === 'water').map(ringOf)
  .filter((ring) => signedArea(ring) > MIN_WATER && ring.some(([x, z]) => insidePolygon(x, z, WALL)));

// Drzewa w lasach i parkach, z dala od ulic, budynków i wody. Zawsze w tych samych miejscach.
function plantTrees(greens) {
  const lines = [
    ...[...buildings.map((b) => b.ring), ...parkings, ...squares, ...center.buildings.map((b) => toPoints(b.p))].flatMap(edgesOf),
    ...[...roads.map((r) => r.points), ...center.roads.map((r) => toPoints(r.p))].flatMap((points) => points.slice(1).map((p, i) => [points[i], p])),
  ];
  const lineGrid = createGrid(lines, (line) => boxOf(line.flat()), 50);
  const waterGrid = createGrid(water, (ring) => boxOf(ring.flat()), 200);
  let seed = 7;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const taken = new Set(); // lasy w danych czasem na siebie nachodzą: jedno drzewo na kawałek ziemi
  const trees = [];
  for (const { ring, spacing } of greens) {
    const box = boxOf(ring.flat());
    for (let cx = Math.floor(box.minX / spacing); cx <= box.maxX / spacing; cx++) {
      for (let cz = Math.floor(box.minZ / spacing); cz <= box.maxZ / spacing; cz++) {
        const [x, z] = [(cx + random() * 0.8) * spacing, (cz + random() * 0.8) * spacing];
        const spot = `${Math.floor(x / SPACING.wood)},${Math.floor(z / SPACING.wood)}`;
        if (taken.has(spot) || !insidePolygon(x, z, ring) || !outside(x, z)) continue;
        if (distanceToEdges(x, z, wallEdges) < 3 || distanceToEdges(x, z, lineGrid.near(x, z, 5)) < 5) continue;
        if (waterGrid.near(x, z).some((pond) => insidePolygon(x, z, pond))) continue;
        taken.add(spot);
        trees.push([x, z]);
      }
    }
  }
  return trees;
}
const green = areas.filter((w) => w.tags.natural === 'wood' || w.tags.landuse === 'forest' || w.tags.leisure === 'park')
  .map((w) => ({ ring: ringOf(w), spacing: w.tags.leisure === 'park' ? SPACING.park : SPACING.wood }));

const map = {
  source: center.source,
  wall: flat(WALL),
  districts: districts.map((d) => ({ name: d.tags.name.toUpperCase(), at: toMeters(d.center) }))
    .map(({ name, at: [x, z] }) => ({ name, x: Math.round(x), z: Math.round(z) })),
  buildings: buildings.map((b) => ({ k: b.kind, h: b.h, p: flat(b.ring), ...(b.wall && { c: b.wall }), ...(b.closed && { closed: 1 }), ...(b.sign && { sign: b.sign }) })),
  roads: roads.map((r) => ({ t: r.type, w: r.width, ...(r.lined && { lined: 1 }), ...(r.oneway && { o: 1 }), ...(r.name && { n: r.name }), p: flat(r.points) })),
  parkings: parkings.map(flat),
  squares: squares.map(flat),
  water: water.map(flat),
  trees: plantTrees(green).flat().map(Math.round),
};
await writeFile(new URL('rybnik.json', MAPS), JSON.stringify(map));
console.log(`Mur: ${WALL.length} punktów, budynki: ${buildings.length}, ulice: ${roads.length}, parkingi: ${parkings.length}, woda: ${water.length}, drzewa: ${map.trees.length / 2}, dzielnice: ${districts.length}`);
