import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createSignals, lensesOf, lightOf, redAhead } from '../src/trafficLights.js';
import { CARS, carNetwork, createLife, stepLife } from '../src/marokoLife.js';
import { startRoute, poseAt } from '../src/marokoRoutes.js';
import { approaches } from '../tools/trafficSignals.js';

const { items } = JSON.parse(readFileSync(new URL('../assets/maps/rybnik-streets.json', import.meta.url)));

test('ulice poprzeczne nigdy nie jadą naraz, a między nimi jest chwila czerwonego dla wszystkich', () => {
  let pause = 0;
  for (let t = 0; t < 72; t += 0.1) {
    const both = [lightOf(0, t), lightOf(1, t)];
    assert.ok(both.some((light) => light === 'red' || light === 'ready'), `${t}: ${both}`);
    if (both.every((light) => light === 'red' || light === 'ready')) pause += 0.1;
  }
  assert.ok(pause > 5);
  assert.deepEqual(lensesOf('ready'), [true, true, false]);
  assert.deepEqual(lensesOf('green'), [false, false, true]);
});

test('czerwone zatrzymuje tylko auto, które jedzie w tę stronę i jeszcze nie minęło linii', () => {
  const signals = createSignals([[0, 5, 0, 0, 0, 0, 8]]); // jazda w stronę +x, linia w (0, 0)
  const car = (x, z, heading, speed = 8) => ({ x, z, heading, speed });
  const east = -Math.PI / 2;
  assert.equal(redAhead(car(-12, 2, east), signals, 20, 9), 12);
  assert.equal(redAhead(car(-12, 2, east), signals, 1, 9), Infinity); // zielone
  assert.equal(redAhead(car(3, 2, east), signals, 20, 9), Infinity); // już na skrzyżowaniu
  assert.equal(redAhead(car(12, -2, -east), signals, 20, 9), Infinity); // z naprzeciwka
  assert.equal(redAhead(car(-12, 9, east), signals, 20, 9), Infinity); // inna ulica obok
  assert.equal(redAhead(car(-4, 2, east, 13), signals, 13, 9), Infinity); // żółte tuż przed nosem: już nie zahamuje
  assert.equal(redAhead(car(-25, 2, east, 13), signals, 13, 9), 25); // żółte z daleka: staje
});

test('auto czeka przed linią na czerwonym i rusza na zielonym', () => {
  const map = { roads: [{ t: 'road', w: 7, p: [-200, 0, 200, 0, 200, 200, -200, 200, -200, 0] }], buildings: [] };
  const rng = () => 0.4;
  const life = createLife(map, { x: 0, z: 100 }, rng, { signal: [[0, 5, 0, 1, 0, 0, 7]] }); // grupa 1 zaczyna od czerwonego
  const edge = carNetwork(map).edges.find((e) => e.from[0] === -200 && e.from[1] === 0 && e.to[0] === 200);
  const route = { ...startRoute(life.roads, life.roads.edges.find((e) => e.start === edge.start && e.end === edge.end), rng), s: 150 };
  let now = { ...life, walkers: [], cars: [{ id: 0, route, ...poseAt(route, 150, CARS.axle), speed: 8, waited: 0, pushing: 0 }] };
  const run = (seconds) => { for (let t = 0; t < seconds; t += 1 / 60) now = stepLife(now, { x: 0, z: 100 }, 1 / 60); };
  run(15);
  assert.ok(now.cars[0].speed < 0.2, `${now.cars[0].speed}`);
  assert.ok(now.cars[0].x < -CARS.halfLength && now.cars[0].x > -6, `${now.cars[0].x}`);
  run(9);
  assert.ok(now.cars[0].x > 5, `${now.cars[0].x}`);
});

test('na skrzyżowaniu z jednego punktu powstają wszystkie wjazdy, a pod prąd nic', () => {
  const road = (x, z, u, v, o = 0) => ({ ends: [x, z, u, v], a: Math.atan2(v - z, u - x), d: Math.hypot(u - x, v - z), r: { w: 7, o } });
  const list = approaches([[0, 0]], [road(-50, 0, 0, 0), road(0, 0, 50, 0), road(0, -50, 0, 0), road(0, 0, 0, 50, 1)]);
  assert.equal(list.length, 3); // ulica wychodząca jednokierunkowa nie ma wjazdu
  assert.deepEqual(list.map((p) => p.group), [0, 0, 1]);
  assert.ok(list.every((p) => Math.abs(Math.hypot(p.x, p.z) - 7) < 1e-9));
});

test('sygnalizatory w danych mają obie grupy i linię zatrzymania blisko słupka', () => {
  assert.ok(items.signal.length > 50);
  for (const group of [0, 1]) assert.ok(items.signal.some((row) => row[3] === group));
  for (const [x, z, , , lineX, lineZ, w] of items.signal) assert.ok(Math.hypot(x - lineX, z - lineZ) < w / 2 + 6);
});
