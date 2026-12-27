// Kominy i chłodnie elektrowni: trafienie z bazooki, kawałki, przewracanie się i gruz.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { hitsFor, toRing } from '../src/fellPlan.js';
import { isPlant } from '../src/mallPlan.js';
import { insidePolygon, toPoints } from '../src/marokoMap.js';
import { plantShapes } from '../src/skyline.js';
import { TOWER, radiusAt, rayTower, toppleOf, toppleTime, towerBlocks, trailOf, wayOf } from '../src/towerPlan.js';

const chimney = { shape: { kind: 'chimney', wide: 28, h: 300 }, spot: { x: 100, y: 5, z: -200 } };
const cooling = { shape: { kind: 'cooling', wide: 99, h: 120 }, spot: { x: 0, y: 0, z: 0 } };
const aim = (from, to) => {
  const d = to.map((v, i) => v - from[i]);
  const far = Math.hypot(...d);
  return [{ x: from[0], y: from[1], z: from[2] }, { x: d[0] / far, y: d[1] / far, z: d[2] / far }, 260];
};
const near = (a, b, e) => assert.ok(Math.abs(a - b) <= e, `${a} zamiast ${b}`);

test('rakieta trafia w beton komina na każdej wysokości, a nie w powietrze obok', () => {
  for (const up of [2, 60, 150]) {
    const hit = rayTower(...aim([100, 5 + up, -100], [100, 5 + up, -200]), chimney);
    near(hit, 100 - radiusAt(chimney.shape, up), 0.01);
  }
  assert.equal(rayTower(...aim([125, 100, -100], [125, 100, -200]), chimney), Infinity, 'obok');
  assert.equal(rayTower(...aim([100, 320, -100], [100, 320, -200]), chimney), Infinity, 'nad kominem');
  assert.equal(rayTower(...aim([100, 100, 100], [100, 100, -200]), chimney), Infinity, 'za daleko dla bazooki');
  assert.ok(rayTower(...aim([100, 7, -60], [100, 150, -200]), chimney) < 260, 'z ziemi w górę');
});

test('chłodnia jest najwęższa na trzech czwartych wysokości i tam też da się ją trafić', () => {
  const at = (y) => radiusAt(cooling.shape, y);
  assert.ok(at(0) > at(91) * 1.5 && at(120) > at(91));
  near(rayTower(...aim([0, 91, 150], [0, 91, 0]), cooling), 150 - at(91), 0.01);
  // Ściana z mapy zatrzymuje strzał przy ziemi (gunTargets.js, do 12 m), a beton jest kawałek dalej: skin to nadrabia.
  assert.ok(at(0) - at(12) < TOWER.skin);
});

test('kawałki wieży stoją pod jej powłoką, a każde miejsce ma swój kawałek', () => {
  for (const { shape } of [chimney, cooling]) {
    const { list, blockAt } = towerBlocks(shape);
    assert.ok(list.length > 300 && list.length < 2500, `${list.length} kawałków`);
    for (const { at, size, wall } of list) {
      const outer = Math.hypot(at[0], at[2]) + size[2] / 2;
      for (const y of [at[1] - size[1] / 2, at[1] + size[1] / 2]) assert.ok(Math.hypot(outer, size[0] / 2) < radiusAt(shape, y), 'beton wystaje na zewnątrz');
      near(Math.hypot(...wall), 1, 1e-9);
      assert.equal(blockAt(...at).at, at);
    }
    assert.ok(blockAt(0.1, shape.h + 5, 0.1) && blockAt(-3, -1, 2));
  }
});

// To samo, co robi karta graficzna (fellTilt i fellTurn w fellShader.js), gdy komin już leży.
const lay = ([x, y, z], way) => {
  const along = x * way.x + z * way.z;
  return [x + way.x * (y - along), -along, z + way.z * (y - along)];
};
const turned = (v, spin) => {
  const angle = Math.hypot(...spin);
  if (angle < 1e-6) return v;
  const a = spin.map((n) => n / angle);
  const dot = a[0] * v[0] + a[1] * v[1] + a[2] * v[2];
  const cross = [a[1] * v[2] - a[2] * v[1], a[2] * v[0] - a[0] * v[2], a[0] * v[1] - a[1] * v[0]];
  return v.map((n, i) => n * Math.cos(angle) + cross[i] * Math.sin(angle) + a[i] * dot * (1 - Math.cos(angle)));
};

test('przewrócony komin leży w pasie gruzu, na ziemi i na płask, a z dołu zostaje kikut', () => {
  const way = { x: 0.6, z: -0.8 };
  const plan = { shape: chimney.shape, way, floorUnder: (x) => x * 0.01 };
  const trail = trailOf({ ...chimney, spot: { x: 0, y: 0, z: 0 } }, way);
  const { list } = towerBlocks(chimney.shape);
  let [stump, flat] = [0, 0];
  for (const { at, wall } of list) {
    const { shift, spin } = toppleOf(at, wall, plan);
    assert.ok([...shift, ...spin].every(Number.isFinite));
    if (shift[3] > 100) { // nigdy nie spada
      assert.ok(at[1] < TOWER.stump * 1.5);
      stump++;
      continue;
    }
    const [x, , z] = lay(at, way);
    const [px, pz] = [x + shift[0], z + shift[2]];
    assert.ok(toRing(px, pz, trail) < TOWER.reach, 'gruz leży tylko tam, gdzie przygniata');
    const high = shift[1] - px * 0.01;
    assert.ok(high > 0.2 && high < 2.4, `leży na ${high} m`);
    assert.ok(shift[3] >= 0 && shift[3] < 0.3);
    if (Math.abs(turned(lay([wall[0], 0, wall[1]], way), spin)[1]) > 0.85) flat++;
  }
  const fallen = list.length - stump;
  assert.ok(stump > 5 && stump < 40, `kikut z ${stump} kawałków`);
  assert.ok(flat > fallen * 0.95, `${flat} z ${fallen} leży na płask`);
});

test('komin pada tam, gdzie jest pusto, i nigdy na gracza', () => {
  const block = (x, z) => ({ p: [x - 10, z - 10, x + 10, z - 10, x + 10, z + 10, x - 10, z + 10] });
  for (let i = 0; i < 12; i++) {
    const turn = (i / 6) * Math.PI;
    const player = { x: 100 + Math.sin(turn) * 120, z: -200 + Math.cos(turn) * 120 };
    const way = wayOf(chimney, player, []);
    near(Math.hypot(way.x, way.z), 1, 1e-9);
    assert.ok(Math.abs(way.x * Math.sin(turn) + way.z * Math.cos(turn)) < 0.15, 'bokiem do gracza');
    // Z obu boków stoją domy, więc wybiera inny kierunek.
    const row = [1, -1].flatMap((side) => Array.from({ length: 9 }, (_, k) => block(100 + side * Math.cos(turn) * (40 + k * 30), -200 - side * Math.sin(turn) * (40 + k * 30))));
    const free = wayOf(chimney, player, row);
    const trail = trailOf(chimney, free);
    assert.ok(row.filter((b) => toPoints(b.p).some(([x, z]) => insidePolygon(x, z, trail))).length <= 1);
    assert.ok(!insidePolygon(player.x, player.z, trail), 'na gracza');
  }
  assert.ok(toppleTime(300) > toppleTime(90) && toppleTime(300) < 11);
});

test('zburzony komin dalej jest kominem, więc nie rysuje się w jego miejscu zwykły blok', () => {
  const map = JSON.parse(readFileSync('assets/maps/rybnik.json', 'utf8'));
  const plants = map.buildings.filter(isPlant);
  assert.equal(plants.length, 6);
  assert.ok(isPlant({ ...plants[0], whole: 60, h: 4.4, felled: true }));
  const rings = plants.map((b) => {
    const [xs, zs] = [0, 1].map((k) => toPoints(b.p).map((p) => p[k]));
    return { b, x: (Math.max(...xs) + Math.min(...xs)) / 2, z: (Math.max(...zs) + Math.min(...zs)) / 2, wide: Math.max(...xs) - Math.min(...xs) };
  });
  for (const shape of plantShapes(rings)) {
    assert.ok(shape.b, 'kształt pamięta swój budynek');
    assert.equal(hitsFor(shape.h), 3);
    const wall = Math.max(...toPoints(shape.b.p).map(([x, z]) => Math.hypot(x - shape.x, z - shape.z)));
    near(wall, radiusAt(shape, 0), 1.2); // model stoi tam, gdzie zatrzymuje ściana z mapy
  }
});
