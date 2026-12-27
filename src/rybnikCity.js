// Cały Rybnik: środek miasta (maroko-nowiny.json) połączony z resztą (rybnik.json) i pocięty na kwadraty.
// Kwadraty budujemy dopiero w pobliżu gracza (rybnikModel.js), bo całe miasto naraz by się cięło. Same liczby, bez grafiki.
import { createWalls, insidePolygon, toPoints } from './marokoMap.js';
import { boxOf, createGrid } from './grid.js';
import { shopWalls } from './praktiker.js';
import { churchWalls } from './church.js';
import { campusWalls } from './campus.js';
import { isStadium, stadiumWalls } from './stadium.js';
import { passageWalls } from './orzepowickaPassage.js';

export const TILE_SIZE = 250; // bok kwadratu w metrach
const EDGE = 1.5; // ściany na brzegu kwadratu pamiętamy też w sąsiednim

// Dokłada resztę miasta. rest = null, gdy pliku nie udało się wczytać: wtedy jest sam środek z jego starym murem.
export function joinCity(map, rest) {
  // Starsza warstwa zieleni obejmuje też drzewa wewnątrz pawilonu uczelni.
  const pavilion=map.buildings.find(b=>b.p[0]===1170.7 && b.p[1]===171.4);
  if(pavilion){
    const ring=toPoints(pavilion.p);
    map={...map,trees:toPoints(map.trees).filter(([x,z])=>
      x<1147||x>1198||z<110||z>172||!insidePolygon(x,z,ring)).flat()};
  }
  const joined = rest ? {
    ...map, wall: rest.wall, water: rest.water, districts: rest.districts, paved: rest.paved, sports: rest.sports,
    ...Object.fromEntries(['buildings', 'roads', 'parkings', 'squares', 'trees'].map((name) => [name, map[name].concat(rest[name])])),
  } : { ...map, water: [], districts: [] };
  // i = numer, od niego zależy kolor domu, więc szare bloki w miejscu stadionu wycinamy dopiero po ponumerowaniu.
  const buildings = joined.buildings.map((b, i) => ({ ...b, i })).filter((b) => !isStadium(b));
  return {
    ...joined,
    buildings,
    find: { // szybkie szukanie
      buildings: createGrid(buildings, (b) => boxOf(b.p), 50), // te same obiekty co wyżej: otwarte drzwi widać i da się przez nie przejść
      roads: createGrid(joined.roads, (r) => boxOf(r.p), 100),
    },
  };
}

export const tileKey = (x, z) => `${Math.floor(x / TILE_SIZE)},${Math.floor(z / TILE_SIZE)}`;

// Klucze wszystkich kwadratów miasta, także pustych pól i środka Zalewu. Bez nich mapa okolicy (landscapeMap.js) zostałaby tam stara i woda odbijałaby domy z innego miejsca.
export function wholeCity({ buildings, water }) {
  const boxes = [...buildings.map((b) => b.p), ...water].map(boxOf);
  const edge = (name, pick) => Math.floor(boxes.reduce((far, box) => pick(far, box[name]), pick === Math.min ? Infinity : -Infinity) / TILE_SIZE);
  const keys = [];
  for (let x = edge('minX', Math.min); x <= edge('maxX', Math.max); x++) for (let z = edge('minZ', Math.min); z <= edge('maxZ', Math.max); z++) keys.push(`${x},${z}`);
  return keys;
}

// Kwadrat → co w nim stoi. Każda rzecz jest w jednym kwadracie, a długie ulice dzielimy.
export function splitCity(map, extraTiles=[]) {
  const tiles = new Map();
  const tileAt = (x, z) => {
    const key = tileKey(x, z);
    if (!tiles.has(key)) {
      const middle = (v) => (Math.floor(v / TILE_SIZE) + 0.5) * TILE_SIZE;
      tiles.set(key, { key, x: middle(x), z: middle(z), buildings: [], roads: [], parkings: [], squares: [], trees: [] });
    }
    return tiles.get(key);
  };
  for(const key of extraTiles){
    const [x,z]=key.split(',').map(Number);
    if(Number.isFinite(x)&&Number.isFinite(z))tileAt(x*TILE_SIZE,z*TILE_SIZE);
  }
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
  const border = createWalls({ wall: map.wall, buildings: [...(map.parked ?? []), ...campusWalls(), ...stadiumWalls(), ...passageWalls()], trees: [] });
  const trees = createGrid(toPoints(map.trees), ([x, z]) => ({ minX: x - EDGE, maxX: x + EDGE, minZ: z - EDGE, maxZ: z + EDGE }), TILE_SIZE);
  const tiles = new Map();
  function tileWalls(tx, tz) {
    const key = `${tx},${tz}`;
    if (!tiles.has(key)) {
      const box = {
        minX: tx * TILE_SIZE - EDGE, maxX: (tx + 1) * TILE_SIZE + EDGE, minZ: tz * TILE_SIZE - EDGE, maxZ: (tz + 1) * TILE_SIZE + EDGE,
      };
      tiles.set(key, createWalls({ wall: [], buildings: map.find.buildings.inBox(box).flatMap((b) => (b.closed ? shopWalls(b) : b.church ? churchWalls(b) : b)), trees: trees.inBox(box).flat() }));
    }
    return tiles.get(key);
  }
  const inTile = TILE_SIZE / 10; // tyle małych kwadratów createWalls (10 m) mieści się w boku dużego
  return {
    // Dom właśnie runął albo wrócił: ściany w jego okolicy trzeba policzyć od nowa.
    forget(b) {
      const { minX, maxX, minZ, maxZ } = boxOf(b.p);
      const at = (v) => Math.floor(v / TILE_SIZE);
      for (let tx = at(minX - EDGE); tx <= at(maxX + EDGE); tx++) for (let tz = at(minZ - EDGE); tz <= at(maxZ + EDGE); tz++) tiles.delete(`${tx},${tz}`);
    },
    get(key) {
      const [cx, cz] = key.split(',').map(Number);
      const edges = tileWalls(Math.floor(cx / inTile), Math.floor(cz / inTile)).get(key);
      const outer = border.get(key);
      return edges && outer ? edges.concat(outer) : edges ?? outer;
    },
  };
}
