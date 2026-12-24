import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GOODS, SHOPS, groundLevel, isCafe, shopAt, shopCount, shopIndex, shopKey, splitShops } from '../src/shopPlan.js';
import { CHAIRS, createPlaces } from '../src/busStops.js';
import { decodeTerrain, setTerrain, terrainAt } from '../src/terrain.js';

const json = (name) => JSON.parse(readFileSync(new URL(`../assets/maps/${name}`, import.meta.url)));
const streets = json('rybnik-streets.json');
const buildings = [...json('maroko-nowiny.json').buildings, ...json('rybnik.json').buildings];

test('ściana dzieli się na sklepy bez dziur i nakładania', () => {
  for (const [from, to] of [[0, 3], [0.4, 9.7], [2, 31]]) {
    const units = splitShops(from, to, 5);
    assert.equal(units[0].from, from);
    assert.ok(Math.abs(units.at(-1).to - to) < 1e-9);
    units.slice(1).forEach((unit, i) => assert.ok(Math.abs(unit.from - units[i].to) < 1e-9));
    assert.equal(units.length, shopCount(to - from));
    assert.ok(units.every((unit) => unit.door > 0 && unit.door < 1 && GOODS.includes(unit.goods)));
  }
});

test('sąsiednie sklepy mają różne szyldy, a wszystkie szyldy są w użyciu', () => {
  for (let i = 0; i < 80; i++) assert.notEqual(shopAt(i).name, shopAt(i + 1).name);
  assert.equal(new Set(SHOPS.map((_, i) => shopAt(i).name)).size, SHOPS.length);
  assert.equal(isCafe(SHOPS.findIndex((_, i) => shopAt(i).name === 'KAWIARNIA')), true);
});

test('dom ze sklepami stoi na poziomie chodnika przed sklepem', () => {
  const ring = [[0, 0], [10, 0], [10, 10], [0, 10]];
  const slope = (x) => x / 5; // ziemia rośnie o 2 metry
  assert.equal(groundLevel(ring, undefined, slope), 1);
  assert.equal(groundLevel(ring, [[1, 0]], slope), 1.95); // ściana z prawej strony stoi wyżej
  assert.equal(groundLevel(ring, [[3, 0]], slope), -0.05);
});

test('każda ściana ze sklepami należy do dokładnie jednego budynku, a jej próg nie wisi nad ziemią', async () => {
  const owners = new Map();
  for (const b of buildings) owners.set(shopKey(b), [...(owners.get(shopKey(b)) ?? []), b]);
  assert.ok(streets.shops.length > 150);
  const land = new Blob([readFileSync(new URL('../assets/maps/rybnik-terrain.bin', import.meta.url))]);
  setTerrain(await decodeTerrain(land.stream().pipeThrough(new DecompressionStream('gzip'))));
  assert.notEqual(terrainAt(1455, 440), 0);
  for (const [key, walls] of shopIndex(streets.shops)) {
    assert.equal(owners.get(key)?.length, 1, key);
    const [{ p }] = owners.get(key);
    const ring = Array.from({ length: p.length / 2 }, (_, i) => [p[2 * i], p[2 * i + 1]]);
    const base = groundLevel(ring, walls, terrainAt);
    for (const [edge] of walls) {
      assert.ok(ring[edge], `${key}: brak ściany ${edge}`);
      for (const [x, z] of [ring[edge], ring[(edge + 1) % ring.length]]) assert.ok(base - terrainAt(x, z) < 1.01, key);
    }
  }
});

test('przy stolikach siedzi się na krzesłach, twarzą do stolika', () => {
  const [table] = createPlaces({ cafe: [[100, 50, 0.7, 1]] }).all;
  assert.equal(table.spots.length, CHAIRS.length);
  assert.equal(table.bus, false);
  for (const { x, z, heading, pose } of table.spots) {
    assert.match(pose, /^sit/);
    const far = Math.hypot(100 - x, 50 - z);
    const facing = (-Math.sin(heading) * (100 - x) - Math.cos(heading) * (50 - z)) / far;
    assert.ok(facing > 0.99);
  }
  const places = createPlaces({ cafe: streets.items.cafe }).all.filter((p) => p.crowd > 0);
  assert.ok(places.length > 20);
});
