// Cały Rybnik: środek miasta (maroko-nowiny.json) połączony z resztą (rybnik.json) i pocięty na kwadraty.
// Kwadraty budujemy dopiero w pobliżu gracza (rybnikModel.js), bo całe miasto naraz by się cięło. Same liczby, bez grafiki.
import { createWalls, toPoints } from './marokoMap.js';
import { boxOf, createGrid } from './grid.js';
import { shopWalls } from './praktiker.js';

export const TILE_SIZE = 250; // bok kwadratu w metrach
const EDGE = 1.5; // ściany na brzegu kwadratu pamiętamy też w sąsiednim

// Dokłada resztę miasta. rest = null, gdy pliku nie udało się wczytać: wtedy jest sam środek z jego starym murem.
export function joinCity(map, rest) {
  const joined = rest ? {
    ...map, wall: rest.wall, water: rest.water, districts: rest.districts,
    ...Object.fromEntries(['buildings', 'roads', 'parkings', 'squares', 'trees'].map((name) => [name, map[name].concat(rest[name])])),
  } : { ...map, water: [], districts: [] };
  return {
    ...joined,
    buildings: joined.buildings.map((b, i) => ({ ...b, i })), // i = numer, od niego zależy kolor domu
    find: { // szybkie szukanie
      buildings: createGrid(joined.buildings, (b) => boxOf(b.p), 50),
      roads: createGrid(joined.roads, (r) => boxOf(r.p), 100),
    },
  };
}

const tileKey = (x, z) => `${Math.floor(x / TILE_SIZE)},${Math.floor(z / TILE_SIZE)}`;

// Kwadrat → co w nim stoi. Każda rzecz jest w jednym kwadracie, a długie ulice dzielimy.
export function splitCity(map) {
  const tiles = new Map();
  const tileAt = (x, z) => {
    const key = tileKey(x, z);
    if (!tiles.has(key)) {
      const middle = (v) => (Math.floor(v / TILE_SIZE) + 0.5) * TILE_SIZE;
      tiles.set(key, { key, x: middle(x), z: middle(z), buildings: [], roads: [], parkings: [], squares: [], trees: [] });
    }
    return tiles.get(key);
  };
  for (const b of map.buildings) tileAt(b.p[0], b.p[1]).buildings.push(b);
  for (const name of ['parkings', 'squares']) for (const ring of map[name]) tileAt(ring[0], ring[1])[name].push(ring);
  for (let i = 0; i < map.trees.length; i += 2) tileAt(map.trees[i], map.trees[i + 1]).trees.push(map.trees[i], map.trees[i + 1]);
  for (const road of map.roads) {
    let [tile, piece] = [null, null];
    for (let i = 2; i < road.p.length; i += 2) {
      const here = tileAt((road.p[i - 2] + road.p[i]) / 2, (road.p[i - 1] + road.p[i + 1]) / 2);
      if (here !== tile) {
        piece = { ...road, p: [road.p[i - 2], road.p[i - 1]] };
        here.roads.push(piece);
        tile = here;
      }
      piece.p.push(road.p[i], road.p[i + 1]);
    }
  }
  return tiles;
}

// Ściany jak createWalls, ale liczone dopiero wtedy, gdy ktoś się zbliży do danego kwadratu.
export function createCityWalls(map) {
  const border = createWalls({ wall: map.wall, buildings: [], trees: [] });
  const trees = createGrid(toPoints(map.trees), ([x, z]) => ({ minX: x - EDGE, maxX: x + EDGE, minZ: z - EDGE, maxZ: z + EDGE }), TILE_SIZE);
  const tiles = new Map();
  function tileWalls(tx, tz) {
    const key = `${tx},${tz}`;
    if (!tiles.has(key)) {
      const box = {
        minX: tx * TILE_SIZE - EDGE, maxX: (tx + 1) * TILE_SIZE + EDGE, minZ: tz * TILE_SIZE - EDGE, maxZ: (tz + 1) * TILE_SIZE + EDGE,
      };
      tiles.set(key, createWalls({ wall: [], buildings: map.find.buildings.inBox(box).flatMap((b) => (b.closed ? shopWalls(b) : b)), trees: trees.inBox(box).flat() }));
    }
    return tiles.get(key);
  }
  const inTile = TILE_SIZE / 10; // tyle małych kwadratów createWalls (10 m) mieści się w boku dużego
  return {
    get(key) {
      const [cx, cz] = key.split(',').map(Number);
      const edges = tileWalls(Math.floor(cx / inTile), Math.floor(cz / inTile)).get(key);
      const outer = border.get(key);
      return edges && outer ? edges.concat(outer) : edges ?? outer;
    },
  };
}
