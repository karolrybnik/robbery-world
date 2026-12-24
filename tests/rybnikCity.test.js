import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { boxOf, createGrid } from '../src/grid.js';
import { TILE_SIZE, createCityWalls, joinCity, splitCity, tileKey, wholeCity } from '../src/rybnikCity.js';
import { SPAWN, closeTo, createWalls, insidePolygon, signedArea, slide, toPoints } from '../src/marokoMap.js';
import { carNetwork, createLife, stepLife } from '../src/marokoLife.js';
import { nearestStreet } from '../src/marokoStreets.js';
import { landing } from '../src/hall18.js';
import { PATH, withPumptrack } from '../src/pumptrack.js';
import { rails, withRailway } from '../src/railway.js';
import { withSkatepark } from '../src/skatepark.js';
import { centerLine } from '../src/track.js';
import { RAMP } from '../src/ramp.js';
import { COUNTERS, DOOR, SHELVES, shopArrival, shopFrame, wallParts } from '../src/praktiker.js';
import { bridge, court, worldPoint } from '../src/campus.js';

const read = (name) => JSON.parse(readFileSync(`assets/maps/${name}.json`, 'utf8'));
const center = read('maroko-nowiny');
const rest = read('rybnik');
const city = withRailway(joinCity(withSkatepark(withPumptrack(center)), rest), read('rybnik-rails'));
const walls = createCityWalls(city);
const border = toPoints(city.wall);
const district = (name) => city.districts.find((d) => d.name === name);
const seeded = () => { let seed = 5; return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; };

test('szuflady znajdują to samo, co sprawdzanie wszystkiego po kolei', () => {
  const rng = seeded();
  const items = Array.from({ length: 300 }, () => { const [x, z] = [rng() * 400 - 200, rng() * 400 - 200]; return { minX: x, maxX: x + rng() * 60, minZ: z, maxZ: z + rng() * 60 }; });
  const grid = createGrid(items, (b) => b, 25);
  for (let i = 0; i < 50; i++) {
    const [x, z, far] = [rng() * 400 - 200, rng() * 400 - 200, rng() * 50];
    assert.deepEqual(grid.near(x, z, far), items.filter((b) => b.minX <= x + far && b.maxX >= x - far && b.minZ <= z + far && b.maxZ >= z - far));
  }
  assert.deepEqual(boxOf([1, 5, -2, 7]), { minX: -2, maxX: 1, minZ: 5, maxZ: 7 });
});

test('na mapie jest cały Rybnik: wszystkie dzielnice, domy, ulice, lasy i woda', () => {
  assert.equal(city.districts.length, 27);
  for (const { name, x, z } of city.districts) assert.ok(insidePolygon(x, z, border), name);
  assert.ok(city.buildings.length > 38000, `budynki: ${city.buildings.length}`);
  assert.ok(city.roads.length > 15000, `ulice: ${city.roads.length}`);
  assert.ok(city.trees.length / 2 > 50000, `drzewa: ${city.trees.length / 2}`);
  assert.ok(city.water.some((ring) => Math.abs(signedArea(toPoints(ring))) > 1e6), 'Zalew Rybnicki');
});

test('nowy mur obejmuje stary środek i całą resztę', () => {
  for (const [x, z] of toPoints(center.wall)) assert.ok(insidePolygon(x, z, border));
  for (const b of rest.buildings) {
    assert.ok(b.h >= 2);
    assert.ok(signedArea(toPoints(b.p)) > 0, 'ściany patrzą na zewnątrz');
    assert.ok(toPoints(b.p).every(([x, z]) => insidePolygon(x, z, border)));
  }
  for (const [x, z] of toPoints(rest.trees)) assert.ok(insidePolygon(x, z, border));
});

test('żaden budynek nie jest wstawiony dwa razy', () => {
  const seen = new Set(city.buildings.map((b) => b.p.join()));
  assert.equal(seen.size, city.buildings.length);
});

test('dom, ulica i drzewo trafiają do kwadratów i nic nie ginie', () => {
  const tiles = [...splitCity(city).values()];
  const count = (name) => tiles.reduce((sum, t) => sum + t[name].length, 0);
  assert.equal(count('buildings'), city.buildings.length);
  assert.equal(count('trees'), city.trees.length);
  assert.equal(count('parkings'), city.parkings.length);
  const meters = (roads) => roads.reduce((sum, { p }) => { for (let i = 2; i < p.length; i += 2) sum += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]); return sum; }, 0);
  assert.ok(Math.abs(meters(tiles.flatMap((t) => t.roads)) - meters(city.roads)) < 1);
});

test('puste pola i środek Zalewu też mają swoje kwadraty (dla odbić w wodzie)', () => {
  const keys = wholeCity(city);
  assert.equal(new Set(keys).size, keys.length);
  const tiles = splitCity(city, keys);
  assert.ok(!splitCity(city).has(tileKey(-1600, -4400)) && tiles.has(tileKey(-1600, -4400)), 'środek Zalewu');
  assert.ok(tiles.size < 6000, `${tiles.size} kwadratów`);
  for (const ring of city.water) for (let i = 0; i < ring.length; i += 2) assert.ok(tiles.has(tileKey(ring[i], ring[i + 1])));
});

test('ściany liczone po kawałku są takie same jak liczone naraz', () => {
  const full = createWalls(center);
  const small = createCityWalls(joinCity({ ...center }, null));
  const rng = seeded();
  for (let i = 0; i < 3000; i++) {
    const [x, z] = [rng() * 3900 - 1080, rng() * 2600 - 740];
    assert.equal(closeTo(x, z, small, 0.9), closeTo(x, z, full, 0.9), `${x}, ${z}`);
  }
  for (const x of [-TILE_SIZE, 0, TILE_SIZE]) { // także na samym styku kwadratów
    for (let z = -500; z < 900; z += 0.5) assert.equal(closeTo(x, z, small, 0.9), closeTo(x, z, full, 0.9));
  }
});

test('dawny mur zniknął: da się wyjechać z Nowin dalej w miasto', () => {
  const { edges } = carNetwork(city);
  const exits = new Map();
  for (const e of edges) exits.set(e.start, [...(exits.get(e.start) ?? []), e]);
  const closest = ({ x, z }) => edges.reduce((a, b) => (Math.hypot(b.from[0] - x, b.from[1] - z) < Math.hypot(a.from[0] - x, a.from[1] - z) ? b : a));
  const seen = new Set([closest(SPAWN).start]);
  for (const here of seen) for (const e of exits.get(here) ?? []) seen.add(e.end);
  // W ślepe uliczki auta nie wjeżdżają, więc wystarczy dojechać w pobliże środka dzielnicy.
  const places = [...seen].map((key) => key.split(',').map(Number));
  // Do Kamienia ulica prowadzi przez sąsiednią gminę, czyli za murem: tam jedzie się przez las albo teleportem.
  for (const { name, x, z } of city.districts.filter((d) => d.name !== 'KAMIEŃ')) {
    const far = Math.min(...places.map(([px, pz]) => Math.hypot(px - x, pz - z)));
    assert.ok(far < 700, `${name}: ${Math.round(far)} m`);
  }
});

test('w każdej dzielnicy da się stanąć po teleporcie i nie wychodzi się za mur', () => {
  for (const { name, x, z } of city.districts) {
    const spot = landing({ x, z }, city, walls);
    assert.ok(spot, name);
    const end = slide(spot, Math.sin(x) * 60, Math.cos(x) * 60, walls);
    assert.ok(insidePolygon(end.x, end.z, border));
    assert.ok(!city.find.buildings.near(end.x, end.z).some((b) => insidePolygon(end.x, end.z, toPoints(b.p))), `${name}: w budynku`);
  }
  assert.equal(landing({ x: 12000, z: 0 }, city, walls), null);
});

test('auta i ludzie są też w dalekiej dzielnicy, a ulica ma nazwę', () => {
  const there = district('CHWAŁOWICE');
  let life = createLife(city, SPAWN, seeded());
  for (let i = 0; i < 200; i++) life = stepLife(life, there, 1 / 20);
  assert.ok(life.cars.every((c) => Math.hypot(c.x - there.x, c.z - there.z) < 400));
  assert.ok(life.walkers.filter((w) => Math.hypot(w.x - there.x, w.z - there.z) < 200).length > 15);
  const [x, z] = life.cars[0].route.points[0];
  assert.equal(nearestStreet(x, z, city.find.roads.near(x, z, 25)), nearestStreet(x, z, city.roads));
});

test('domy i drzewa nie stoją na głównych torach ani na pumptracku', () => {
  const main = rails().tracks.filter((t) => t.main && !t.bridge && !t.tunnel).flatMap(({ points }) => points.map(([x, z]) => ({ x, z })));
  const borderOnly = createWalls({ wall: city.wall, buildings: [], trees: [] }); // tory wyjeżdżają z miasta przez mur
  const spots = [...main.filter(({ x, z }, i) => i % 3 === 0 && insidePolygon(x, z, border) && !closeTo(x, z, borderOnly, 9)), ...PATH];
  assert.ok(spots.length > 1500);
  for (const { x, z } of spots) {
    assert.ok(!closeTo(x, z, walls, 0.9), `${x}, ${z}`);
    assert.ok(!city.find.buildings.near(x, z).some((b) => insidePolygon(x, z, toPoints(b.p))));
  }
});

test('tor i rampa leżą daleko za nowym murem', () => {
  const west = Math.min(...border.map(([x]) => x));
  assert.ok(west - Math.max(...centerLine().map(([x]) => x)) > 600);
  assert.ok(west - (RAMP.x + RAMP.half) > 600);
});

test('bez pliku reszty miasta gra działa na samym środku', () => {
  const small = joinCity(center, null);
  assert.equal(small.wall, center.wall);
  assert.equal(small.buildings.length, center.buildings.length);
  assert.ok(landing(SPAWN, small, createCityWalls(small)));
});

test('opuszczony Praktiker stoi przy Żorskiej 16 i można pod niego podjechać', () => {
  const shops = city.buildings.filter((b) => b.closed);
  assert.equal(shops.length, 1);
  const [shop] = shops;
  assert.equal(shop.sign, 'OPUSZCZONY PRAKTIKER');
  assert.ok(Math.hypot(shop.p[0] - 2845, shop.p[1] - 777) < 100);
  const {x,z,heading}=shopArrival(shop);
  const spot=landing({x,z},city,walls);
  assert.ok(Math.hypot(spot.x-x,spot.z-z)<15 && z<740);
  const {at,length}=shopFrame(shop);
  const [a,b]=at(length/2,33);
  const end=slide({x,z},-57*Math.sin(heading),-57*Math.cos(heading),walls,.5);
  assert.ok(Math.hypot(end.x-a,end.z-b)<.1);
  for(let u=-44;u<=90;u++) assert.ok(!closeTo(...at(u,33),walls,.6));
});

test('przez Most Zakochanych i obie furtki boiska można przejechać, przez barierki nie',()=>{
  for(const [frame,extent,side] of [[bridge,13,1.6],[court,17,22]]){
    const [x,z]=worldPoint(frame,-extent,0),[a,b]=worldPoint(frame,extent,0);
    const end=slide({x,z},a-x,b-z,walls,.5);
    assert.ok(Math.hypot(end.x-a,end.z-b)<.1);
    for(const s of [-1,1])assert.ok(closeTo(...worldPoint(frame,0,s*side),walls,.4));
  }
  assert.ok(closeTo(...worldPoint(court,-15,6),walls,.4));
});

test('do Praktikera wchodzi się i wjeżdża tylko drzwiami, a w środku stoją regały', () => {
  const shop = city.buildings.find((b) => b.closed);
  const { ring, length, at } = shopFrame(shop);
  const inside = ({ x, z }) => insidePolygon(x, z, ring);
  const go = (from, to, radius) => { // prosto od punktu do punktu
    const [a, b] = [at(...from), at(...to)];
    return slide({ x: a[0], z: a[1] }, b[0] - a[0], b[1] - a[1], walls, radius);
  };
  for (const radius of [0.35, 0.5]) {
    const end = go([length / 2, -5], [length / 2, 50], radius); // środkową alejką do końca
    assert.ok(Math.hypot(end.x - at(length / 2, 50)[0], end.z - at(length / 2, 50)[1]) < 0.1);
    assert.ok(inside(end));
    const out = go([length / 2, 50], [length / 2, -5], radius);
    assert.ok(!inside(out), 'da się też wyjść');
  }
  for (let u = 2; u < length; u += 2) {
    if (Math.abs(u - length / 2) > DOOR.width / 2 + 1) assert.ok(!inside(go([u, -4], [u, 10], 0.35)), `przez ścianę ${u}`);
  }
  for (const { u, d, l } of [...SHELVES, ...COUNTERS]) {
    for (const way of [d, d + l]) assert.ok(insidePolygon(...at(u, way), ring), 'regał stoi w środku');
    assert.ok(closeTo(...at(u + 0.7, d + l / 2), walls, 0.5));
  }
});

test('okna i drzwi Praktikera nie nachodzą na siebie i wypełniają całą ścianę', () => {
  for (const [length, door] of [[80.4, [37.2, 43.2]], [58, null], [6, null]]) {
    const parts = wallParts(length, door);
    assert.equal(parts[0].from, 0);
    assert.equal(parts.at(-1).to, length);
    parts.forEach((p, i) => { assert.ok(p.to >= p.from); if (i) assert.equal(p.from, parts[i - 1].to); });
    assert.equal(parts.filter((p) => p.kind === 'door').length, door ? 1 : 0);
  }
  assert.ok(wallParts(80.4, [37.2, 43.2]).filter((p) => p.kind === 'window').length >= 8);
});
