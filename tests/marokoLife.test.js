import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CARS, WALKERS, carNetwork, createLife, freeAhead, pushAway, stepCar, stepLife, stepWalkerNpc, walkNetwork } from '../src/marokoLife.js';
import { startRoute, poseAt } from '../src/marokoRoutes.js';
import { SPAWN, closestOnSegment, insidePolygon, toPoints } from '../src/marokoMap.js';
import { wreck } from '../src/carWreck.js';

const map = JSON.parse(readFileSync('assets/maps/maroko-nowiny.json', 'utf8'));
const dice = (seed = 5) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const strips = (type) => map.roads.filter((r) => r.t === type).flatMap((r) => {
  const p = toPoints(r.p);
  return p.slice(1).map((b, i) => ({ a: p[i], b, half: r.w / 2 }));
});
const offRoad = (list, { x, z }) => Math.min(...list.map(({ a, b, half }) => {
  const c = closestOnSegment(x, z, a[0], a[1], b[0], b[1]);
  return Math.hypot(x - c.x, z - c.z) - half;
}));

// Prosta ulica w kółko (kwadrat 100 x 100 m), żeby łatwo sprawdzać liczby.
const SQUARE = { buildings: [], roads: [{ t: 'road', w: 8, p: [0, 0, 100, 0, 100, 100, 0, 100, 0, 0] }] };
const east = (network) => network.edges.find((e) => e.dir[0] === 1 && e.from[1] === 0);
const carOn = (network, rng) => {
  const route = startRoute(network, east(network), rng);
  return { id: 0, route, ...poseAt(route, route.s, CARS.axle), speed: 8, waited: 0, pushing: 0 };
};

test('auto jedzie prawym pasem, a na rondzie tylko w jedną stronę', () => {
  const network = carNetwork(SQUARE);
  const car = carOn(network, dice());
  assert.ok(Math.abs(car.z - 2) < 0.01, 'jadąc na wschód prawa strona to południe (+z)');
  const pairs = new Set(carNetwork(map).edges.map((e) => `${e.start}|${e.end}`));
  for (const r of map.roads.filter((road) => road.o && road.t === 'road')) {
    const p = toPoints(r.p);
    for (let i = 1; i < p.length; i++) assert.ok(!pairs.has(`${p[i]}|${p[i - 1]}`), 'pod prąd nie wolno');
  }
});

test('z każdego odcinka da się jechać dalej, a auta nie zawracają w miejscu', () => {
  const network = carNetwork(map);
  assert.ok(network.edges.length > 1000);
  for (const e of network.edges) assert.ok(network.next(e).length > 0 && network.next(e).every((n) => n.end !== e.start));
});

test('auto hamuje i staje przed człowiekiem, nie dotykając go, a potem rusza', () => {
  const network = carNetwork(SQUARE);
  const rng = dice();
  let car = carOn(network, rng);
  const person = { x: 50, z: 2 };
  for (let t = 0; t < 12; t += 1 / 60) car = stepCar(car, network, [person], [], 1 / 60, rng);
  assert.ok(car.speed < 0.1, 'stoi');
  assert.ok(person.x - car.x > CARS.halfLength + 0.5, 'zderzak nie dotyka człowieka');
  for (let t = 0; t < 3; t += 1 / 60) car = stepCar(car, network, [], [], 1 / 60, rng);
  assert.ok(car.speed > 5, 'droga wolna, jedzie dalej');
  assert.equal(freeAhead(car, [{ x: car.x - 10, z: car.z }]), Infinity, 'za autem nic nie przeszkadza');
});

test('przez dwie minuty auta trzymają się jezdni, ludzie chodników, a nikt nie wchodzi w budynki', () => {
  let life = createLife(map, SPAWN, dice(11));
  assert.equal(life.cars.length, CARS.count);
  assert.equal(life.walkers.length, WALKERS.count);
  const [roads, paths] = [strips('road'), strips('path')];
  let moved = 0;
  for (let i = 0; i < 2400; i++) {
    const before = life;
    life = stepLife(life, SPAWN, 1 / 20);
    moved += life.cars.filter((c, k) => Math.hypot(c.x - before.cars[k].x, c.z - before.cars[k].z) > 0.05).length;
    if (i % 100) continue;
    for (const c of life.cars) {
      assert.ok(offRoad(roads, c) < 0.6, `auto poza jezdnią: ${c.x},${c.z}`);
      assert.ok(!map.buildings.some((b) => insidePolygon(c.x, c.z, toPoints(b.p))), 'auto w budynku');
    }
    for (const w of life.walkers) assert.ok(offRoad(paths, w) < 0.6, `przechodzień poza chodnikiem: ${w.x},${w.z}`);
  }
  assert.ok(moved / (2400 * CARS.count) > 0.6, `ruch się nie korkuje: ${(moved / (2400 * CARS.count)).toFixed(2)}`);
});

test('gdy gracz odjedzie daleko, auta i ludzie pojawiają się przy nim', () => {
  const far = { x: -500, z: 500 };
  let life = createLife(map, SPAWN, dice());
  for (let i = 0; i < 30; i++) life = stepLife(life, far, 1 / 60);
  for (const c of life.cars) assert.ok(Math.hypot(c.x - far.x, c.z - far.z) <= CARS.far + 1);
  for (const w of life.walkers) assert.ok(Math.hypot(w.x - far.x, w.z - far.z) <= WALKERS.far + 1);
});

test('gracz nie przejdzie przez auto ani przez człowieka', () => {
  const life = { cars: [{ x: 0, z: 0, heading: 0.5 }], walkers: [{ x: 20, z: 0 }] };
  const car = pushAway(life, { x: 0.3, z: 0.1 }, 0.4);
  assert.equal(car.car, life.cars[0]);
  const moved = { x: 0.3 + car.dx, z: 0.1 + car.dz };
  const again = pushAway(life, moved, 0.39);
  assert.ok(Math.hypot(again.dx, again.dz) < 1e-9, 'po odsunięciu już nie stoi w aucie');
  const person = pushAway(life, { x: 20.2, z: 0 }, 0.4);
  assert.ok(Math.abs(20.2 + person.dx - 20.75) < 1e-9 && !person.car);
  assert.deepEqual(pushAway(life, { x: 10, z: 10 }, 0.4), { dx: 0, dz: 0, car: null });
});

test('auta i ludzie nie przeskakują, a auta na siebie nie wjeżdżają', () => {
  for (const [seed, at] of [[3, SPAWN], [7, { x: 450, z: 200 }]]) {
    let life = createLife(map, at, dice(seed));
    let crashes = 0;
    for (let i = 0; i < 3600; i++) {
      const before = life;
      life = stepLife(life, at, 1 / 30);
      life.cars.forEach((c, k) => {
        const old = before.cars[k];
        if (Math.hypot(old.x - at.x, old.z - at.z) > CARS.far) return; // to auto właśnie pojawiło się gdzie indziej
        assert.ok(Math.hypot(c.x - old.x, c.z - old.z) < 1, `przeskok auta w chwili ${i}`);
        if (i % 10 === 0) crashes += life.cars.slice(0, k).filter((o) => Math.hypot(o.x - c.x, o.z - c.z) < 1.8).length;
      });
      life.walkers.forEach((w, k) => {
        const old = before.walkers[k];
        if (Math.hypot(old.x - at.x, old.z - at.z) <= WALKERS.far) assert.ok(Math.hypot(w.x - old.x, w.z - old.z) < 0.5, 'przeskok przechodnia');
      });
    }
    assert.ok(crashes / 360 < 0.1, `auta w sobie: średnio ${(crashes / 360).toFixed(2)} par`);
  }
});

test('przechodzień omija stojącego gracza i idzie dalej, a przed jadącym autem czeka', () => {
  const network = walkNetwork({ buildings: [], roads: [{ ...SQUARE.roads[0], t: 'path', w: 2 }] });
  const route = startRoute(network, east(network), dice());
  const start = { id: 0, route, ...poseAt(route, route.s, 0.3), pace: 1.4, shift: 0, moving: true, step: 0 };
  const player = { x: 15, z: 0.5 };
  let walker = start;
  let closest = Infinity;
  for (let t = 0; t < 20; t += 1 / 60) {
    walker = stepWalkerNpc(walker, network, player, [], 1 / 60, dice());
    closest = Math.min(closest, Math.hypot(walker.x - player.x, walker.z - player.z));
  }
  assert.ok(walker.x > 20, 'poszedł dalej');
  assert.ok(closest > 0.7, `nie wszedł w gracza: ${closest.toFixed(2)}`);
  assert.ok(Math.abs(walker.shift) < 0.01, 'wrócił na środek chodnika');
  const car = { x: start.x + 3, z: start.z, speed: 8 };
  assert.equal(stepWalkerNpc(start, network, { x: 500, z: 500 }, [car], 1 / 60, dice()).moving, false);
});

test('starsi ludzie chodzą wolniej, a po ponownym pojawieniu się zostają sobą', () => {
  const paceOf = (id) => (id === 0 ? 0.5 : 1);
  let life = createLife(map, SPAWN, dice(3), null, paceOf);
  assert.ok(life.walkers[0].pace <= 0.85 && life.walkers[1].pace >= 1.1);
  life = stepLife(life, { x: SPAWN.x + 600, z: SPAWN.z }, 1 / 30);
  assert.deepEqual(life.walkers.map((w) => w.id), life.walkers.map((_, i) => i));
  assert.ok(life.walkers[0].pace <= 0.85 && life.walkers[1].pace >= 1.1);
});

test('wrak radiowozu trafionego w pościgu (bez trasy) nie psuje ruchu: auta przed nim stają', () => {
  const network = carNetwork(SQUARE);
  const wreckAt = (x, id) => ({ ...wreck({ id, x, z: 2, heading: -Math.PI / 2, speed: 20 }, undefined, () => 0.5), police: true, extra: true });
  for (const id of [-1, 1000]) { // numer wraku nie ma znaczenia, zawsze zostaje na miejscu
    let car = carOn(network, dice());
    const unit = wreckAt(car.x + 30, id);
    for (let t = 0; t < 8; t += 1 / 30) car = stepCar(car, network, [], [car, unit], 1 / 30, dice());
    const left = unit.x - car.x;
    assert.ok(car.speed < 0.3 && left > 4 && left < 12, `stoi ${left.toFixed(1)} m przed wrakiem`);
  }
  let life = createLife(map, SPAWN, dice(3));
  const near = life.cars.find((c) => !c.bus);
  life.cars.push({ ...wreckAt(0, 9000), x: near.x + 2, z: near.z + 2 });
  for (let i = 0; i < 90; i++) life = stepLife(life, SPAWN, 1 / 30);
  assert.ok(life.cars.every((c) => Number.isFinite(c.x) && Number.isFinite(c.z)));
});
