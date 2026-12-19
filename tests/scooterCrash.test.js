import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CRASH, crashed, hitCar, hitWall, whiteness } from '../src/scooterCrash.js';
import { SCOOTER, createScooter, stepScooter } from '../src/scooter.js';
import { createWalls } from '../src/marokoMap.js';
import { pushAlong } from '../src/marokoLife.js';

const GAS = { forward: true, back: false, left: false, right: false };
const at = (kmh, heading = 0, mode = 'single') => ({ ...createScooter({ x: 0, z: 0, heading }), speed: kmh / 3.6, mode, boost: 1 });
const yard = createWalls({ wall: [-20, -20, 20, -20, 20, 20, -20, 20], trees: [], buildings: [] });

// Jedzie do ściany. Zwraca, czy była wywrotka.
function rideIntoWall(scooter, keys, dt, seconds = 8) {
  for (let t = 0; t < seconds; t += dt) {
    const next = stepScooter(scooter, keys, dt, yard);
    if (hitWall(scooter, next)) return true;
    scooter = next;
  }
  return false;
}

test('uderzenie w ścianę przewraca przy każdej liczbie klatek, w obu trybach', () => {
  for (const dt of [1 / 240, 1 / 144, 1 / 60, 1 / 30, 1 / 20]) {
    for (const kmh of [25, 50]) assert.ok(rideIntoWall(at(kmh), GAS, dt), `${kmh} km/h, dt ${dt}`);
    assert.ok(rideIntoWall({ ...at(84, 0, 'dual'), boost: 1.7 }, GAS, dt));
  }
});

test('powolne dotknięcie ściany, otarcie bokiem i hamowanie nie przewracają', () => {
  assert.ok(!hitWall(at(10), { ...at(0) }));
  assert.ok(!rideIntoWall(at(14), { ...GAS, forward: false }, 1 / 60), 'dotacza się powoli');
  assert.ok(!rideIntoWall({ ...at(40, Math.PI / 2 - 0.3), x: 15, z: -18 }, { ...GAS, forward: false }, 1 / 60, 2), 'ociera się o ścianę');
  const open = new Map();
  const before = at(50);
  assert.ok(!hitWall(before, stepScooter(before, { ...GAS, forward: false, back: true }, 0.05, open)));
});

test('wjazd w auto: w stojące, z przodu i w bok przewraca', () => {
  const parked = { x: 0, z: -2.5, heading: 0, speed: 0 };
  assert.ok(hitCar(at(30), parked, { x: 0, z: 0.2 }), 'w tył stojącego');
  assert.ok(hitCar(at(20), { ...parked, heading: Math.PI, speed: 8 }, { x: 0, z: 0.2 }), 'czołowo');
  assert.ok(hitCar(at(30), { x: 0, z: -1.3, heading: Math.PI / 2, speed: 8 }, { x: 0, z: 0.1 }), 'w bok');
});

test('auto jadące tak samo szybko, otarcie o bok i mała prędkość nie przewracają', () => {
  const ahead = { x: 0, z: -2.5, heading: 0, speed: 8 };
  assert.ok(!hitCar(at(32), ahead, { x: 0, z: 0.2 }), 'jedzie prawie tak samo');
  assert.ok(!hitCar(at(12), { ...ahead, speed: 0 }, { x: 0, z: 0.2 }), 'za wolno');
  assert.ok(!hitCar(at(40), { x: -1.3, z: 0, heading: 0, speed: 3 }, { x: 0.05, z: 0.2 }), 'jedzie obok auta');
  assert.ok(!hitCar({ ...at(40), trick: 'fall' }, { ...ahead, speed: 0 }, { x: 0, z: 0.2 }), 'już leży');
});

test('po zderzeniu leży i stoi w miejscu, a biały ekran znika', () => {
  const down = crashed({ ...at(50), best: 4, trick: 'wheelie', tilt: 0.5 });
  assert.deepEqual([down.trick, down.speed, down.best, down.x], ['fall', 0, 4, 0]);
  assert.equal(whiteness(0), 1);
  assert.equal(whiteness(CRASH.white), 1);
  assert.ok(whiteness(CRASH.white + CRASH.fade / 2) < 0.6);
  assert.equal(whiteness(CRASH.white + CRASH.fade), 0);
  assert.equal(whiteness(Infinity), 0);
});

test('Thunder 3 przy 200 km/h nie przelatuje przez ścianę ani auto, nawet gdy gra się tnie', () => {
  const thunder = { ...createScooter({ x: 0, z: 0, heading: 0, model: 'thunder3' }), speed: 200 / 3.6 };
  for (const dt of [1 / 144, 1 / 60, 1 / 20]) {
    assert.ok(rideIntoWall(thunder, GAS, dt), `ściana, dt ${dt}`);
    const car = { x: 0, z: -12, heading: Math.PI / 2, speed: 8 }; // przejeżdża w poprzek
    let s = thunder;
    let hit = false;
    for (let t = 0; t < 0.5 && !hit; t += dt) {
      const next = stepScooter(s, GAS, dt, new Map());
      const bump = pushAlong({ cars: [car], walkers: [] }, s, next, SCOOTER.radius);
      hit = bump.car === car && hitCar(next, car, s) && next.z + bump.dz > car.z;
      s = next;
    }
    assert.ok(hit, `auto, dt ${dt}`);
  }
});
