import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  BOLLARDS, DECK, ENTRIES, GAS, GUARD, LANE, LIFT, MIRROR, PLANTERS, RACK, STATION, YARDS, deckLevel, edgeOf, entryHeight, passageWalls, playFence, stairsOf, toWall,
  wallPoint, withPassage,
} from '../src/orzepowickaPassage.js';
import { closestOnSegment, insidePolygon, slide, toPoints } from '../src/marokoMap.js';
import { createCityWalls, joinCity, splitCity } from '../src/rybnikCity.js';
import { decodeTerrain, setTerrain, terrainAt } from '../src/terrain.js';
import { groundAt } from '../src/pumptrack.js';
import { groundLevel } from '../src/shopPlan.js';
import { facadePlan, pilotIndex, pilotModel } from '../src/districtPilot.js';
import { stairwells } from '../src/blockPlan.js';
import { placeKind } from '../src/mallPlan.js';

const read = (name) => JSON.parse(readFileSync(new URL(`../assets/maps/${name}.json`, import.meta.url), 'utf8'));
const before = read('maroko-nowiny');
const copy = JSON.stringify(before);
const map = withPassage(before);
const packed = readFileSync(new URL('../assets/maps/rybnik-terrain.bin', import.meta.url));
setTerrain(await decodeTerrain(new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))));
const walls = createCityWalls(joinCity(map, null));
const pilot = pilotIndex(read('rybnik-pilot'));

const named = (key, value) => map.buildings.filter((b) => b[key] === value);
const [block20] = named('dress', 'block20');
const [block22] = named('dress', 'block22');
const lane = toPoints(LANE.p);
const toLane = (x, z) => Math.min(...lane.slice(1).map((b, i) => {
  const c = closestOnSegment(x, z, ...lane[i], ...b);
  return Math.hypot(c.x - x, c.z - z);
}));

// Idzie po kolei przez punkty [x, z] i zwraca, ile metrów brakło do tego, do którego nie doszedł.
function walk(points, radius = 0.35) {
  let [x, z] = points[0];
  for (const [tx, tz] of points.slice(1)) {
    for (let i = 0; i < 3000 && Math.hypot(tx - x, tz - z) > 0.05; i++) {
      const far = Math.hypot(tx - x, tz - z);
      const step = Math.min(0.1, far);
      ({ x, z } = slide({ x, z }, ((tx - x) / far) * step, ((tz - z) / far) * step, walls, radius));
    }
    if (Math.hypot(tx - x, tz - z) > 0.3) return Math.hypot(tx - x, tz - z);
  }
  return 0;
}

test('zmienia pięć budynków, a reszta mapy zostaje taka sama i w tej samej kolejności', () => {
  assert.equal(JSON.stringify(before), copy, 'plik mapy nie może się zmienić');
  assert.equal(map.buildings.length, before.buildings.length);
  const changed = map.buildings.filter((b, i) => b !== before.buildings[i]);
  assert.equal(changed.length, 5);
  assert.equal(named('look', 'estate').length, 3);
  const kinds = changed.map((b) => placeKind(b, toPoints(b.p))).filter(Boolean).sort();
  assert.deepEqual(kinds, ['cottage', 'substation']);
  assert.equal(named('place', 'cottage')[0].sign, 'ŻABKA'); // sklep z mapy nie znika
});

test('stacja stoi przy szczycie bloku 22 i nie wchodzi w inne domy', () => {
  const [station] = named('place', 'substation');
  assert.deepEqual(station.p, STATION);
  const ring = toPoints(block22.p);
  const c = closestOnSegment(STATION[0], STATION[1], ...ring[2], ...ring[3]);
  assert.ok(Math.hypot(c.x - STATION[0], c.z - STATION[1]) < 0.15);
  for (const b of map.buildings) if (b !== station) for (const [x, z] of [[-100.4, -158.6], [-93.1, -157.1], [-97, -160]]) assert.ok(!insidePolygon(x, z, toPoints(b.p)));
});

test('droga z kostki zastępuje kawałek asfaltu, a dalej prowadzi stara', () => {
  assert.equal(map.roads.length, before.roads.length + 1);
  const at = map.roads.indexOf(LANE);
  assert.ok(at >= 0);
  assert.deepEqual(map.roads[at + 1].p.slice(0, 2), LANE.p.slice(-2));
  assert.equal(map.squares.length, before.squares.length + YARDS.length);
  for (const [x, z] of lane) assert.ok(!map.buildings.some((b) => insidePolygon(x, z, toPoints(b.p))), `${x},${z}`);
  // Po pocięciu miasta na kwadraty to nadal te same place, bo po tym poznaje je rysowanie.
  const tiles = [...splitCity(joinCity(map, null)).values()];
  for (const yard of YARDS) assert.equal(tiles.filter(({ squares }) => squares.includes(yard)).length, 1);
  assert.ok(tiles.some(({ roads }) => roads.some((road) => road.paved)));
});

test('na jezdni nic nie stoi i przejedzie nią nawet szeroki pojazd', () => {
  for (const [x, z] of [...BOLLARDS, ...PLANTERS, ...GUARD, GAS, MIRROR, [RACK.x, RACK.z], ...playFence().flat()]) {
    assert.ok(toLane(x, z) > LANE.w / 2 + 0.05, `${x},${z}: ${toLane(x, z)}`);
    assert.ok(!map.buildings.some((b) => insidePolygon(x, z, toPoints(b.p))), `${x},${z} w budynku`);
  }
  assert.equal(walk(lane.slice(1), 1.1), 0);
  assert.equal(walk(lane.slice(1).reverse(), 1.1), 0);
});

test('chodnikiem dojdziemy do schodów, a schodami do drzwi', () => {
  for (const { s } of ENTRIES) {
    const { run } = stairsOf({ s });
    assert.equal(walk([wallPoint(s, 6), wallPoint(s, DECK.deep + run + 0.6), wallPoint(s, 0.6)]), 0);
    assert.ok(walk([wallPoint(s + 2.5, 4), wallPoint(s + 0.8, 0.8)]) > 0, 'przez balustradę się nie przejdzie');
  }
  assert.equal(walk([wallPoint(13.85, 0.9), wallPoint(8.2, 0.9)]), 0); // wzdłuż długiego podestu
});

test('podest jest na wysokości parteru, a schody schodzą równo do ziemi', () => {
  for (const { s, deck: [from, to] } of ENTRIES) {
    for (const at of [from + 0.1, s, to - 0.1]) assert.ok(Math.abs(groundAt(...wallPoint(at, 0.8)) - deckLevel()) < 1e-6);
    const { run, count } = stairsOf({ s });
    assert.ok(count >= 4 && count <= 12, `${count}`);
    let last = deckLevel();
    for (let d = DECK.deep; d < DECK.deep + run + 0.5; d += 0.1) {
      const y = groundAt(...wallPoint(s, d));
      assert.ok(y <= last + 0.03 && last - y < 0.14, `d ${d.toFixed(1)}: ${last} -> ${y}`);
      last = y;
    }
    const [x, z] = wallPoint(s, DECK.deep + run + 0.5);
    assert.equal(groundAt(x, z), terrainAt(x, z));
  }
  for (const [x, z] of [...lane, wallPoint(20, 1), wallPoint(3, 1), wallPoint(13, -2), [900, 40]]) assert.equal(entryHeight(x, z), 0);
  const back = toWall(...wallPoint(7.5, 2.25));
  assert.ok(Math.abs(back.s - 7.5) < 1e-3 && Math.abs(back.d - 2.25) < 1e-3);
});

test('do obu bloków nadal da się wejść, a wychodząc z bloku 20 stoimy na podeście', () => {
  const wells = (b) => {
    const ring = toPoints(b.p);
    const base = groundLevel(ring, undefined, terrainAt, b.lift);
    return stairwells(b, ring, pilotModel(pilot, b), base, terrainAt);
  };
  assert.equal(wells(block22).length, 2);
  const doors = wells(block20);
  assert.equal(doors.length, 2);
  for (const { x, z, y, out } of doors) {
    const { s } = toWall(x, z);
    assert.ok(ENTRIES.some((e) => Math.abs(e.s - s) < 0.1), `${s}`);
    assert.ok(Math.abs(y - deckLevel()) < 0.06);
    assert.ok(Math.abs(groundAt(x + out[0] * 1.45, z + out[1] * 1.45) - deckLevel()) < 0.02);
  }
});

test('podniesiony parter nie podnosi dachu', () => {
  const model = pilotModel(pilot, block20);
  const { h, floors } = facadePlan(block20, model);
  assert.ok(Math.abs(h + LIFT - model.h) < 1e-9);
  assert.equal(floors, 11);
  const [old] = before.buildings.filter((b) => b.p === block20.p);
  assert.ok(Math.abs(block20.h + LIFT - old.h) < 1e-9); // tak samo w prostej grafice
  assert.equal(groundLevel([[0, 0], [1, 0]], undefined, () => 2, 0.5), 2.5);
  assert.equal(groundLevel([[0, 0], [1, 0]], undefined, () => 2), 2);
});

test('ściany do zderzeń: krótkie kawałki tylko przy przejeździe', () => {
  for (const { p } of passageWalls()) {
    assert.ok(p.length === 4 || p.length === 8);
    for (const [x, z] of toPoints(p)) assert.ok(x > -147 && x < -58 && z > -172 && z < -135, `${x},${z}`);
  }
  for (const side of [1, -1]) for (const [x, z] of edgeOf(side, 2)) assert.ok(toLane(x, z) < 2.01);
});
