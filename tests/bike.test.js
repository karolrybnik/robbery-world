import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BIKE, createBike, stepBike, canMount, dismountSpot, riderEye, toggleRide } from '../src/bike.js';
import { createPlayer } from '../src/player.js';

const FLOOR = { minX: -100, maxX: 100, minY: -1, maxY: 0, minZ: -100, maxZ: 100 };
const NO_KEYS = { forward: false, back: false, left: false, right: false };
const keys = (pressed) => ({ ...NO_KEYS, ...pressed });

function ride(bike, pressed, seconds, solids = [FLOOR]) {
  let b = bike;
  for (let t = 0; t < seconds; t += 1 / 60) b = stepBike(b, keys(pressed), 1 / 60, solids);
  return b;
}

test('gaz rozpędza motor do przodu (w stronę -Z)', () => {
  const b = ride(createBike({ x: 0, z: 0 }), { forward: true }, 1);
  assert.ok(b.speed > 0);
  assert.ok(b.z < -1, `z = ${b.z}`);
  assert.ok(Math.abs(b.x) < 1e-9);
});

test('motor nie przekracza maksymalnej prędkości', () => {
  const b = ride(createBike({ x: 0, z: 0 }), { forward: true }, 10);
  assert.equal(b.speed, BIKE.maxSpeed);
});

test('bez gazu motor sam zwalnia i staje', () => {
  const fast = ride(createBike({ x: 0, z: 0 }), { forward: true }, 1);
  const stopped = ride(fast, {}, 10);
  assert.equal(stopped.speed, 0);
});

test('hamulec zatrzymuje szybciej niż samo puszczenie gazu', () => {
  const fast = ride(createBike({ x: 0, z: 0 }), { forward: true }, 2);
  const braking = ride(fast, { back: true }, 0.5);
  const rolling = ride(fast, {}, 0.5);
  assert.ok(braking.speed < rolling.speed);
});

test('S na stojącym motorze jedzie powoli do tyłu', () => {
  const b = ride(createBike({ x: 0, z: 0 }), { back: true }, 3);
  assert.equal(b.speed, -BIKE.maxReverse);
  assert.ok(b.z > 0);
});

test('stojący motor nie skręca', () => {
  const b = ride(createBike({ x: 0, z: 0 }), { left: true }, 1);
  assert.equal(b.heading, 0);
});

test('A w czasie jazdy skręca w lewo, D w prawo', () => {
  const moving = ride(createBike({ x: 0, z: 0 }), { forward: true }, 1);
  const left = ride(moving, { forward: true, left: true }, 0.5);
  const right = ride(moving, { forward: true, right: true }, 0.5);
  assert.ok(left.heading > moving.heading);
  assert.ok(right.heading < moving.heading);
  assert.ok(left.x < moving.x, 'skręt w lewo powinien zjechać na -X');
});

test('ściana zatrzymuje motor', () => {
  const wall = { minX: -5, maxX: 5, minY: 0, maxY: 3, minZ: -11, maxZ: -10 };
  const b = ride(createBike({ x: 0, z: 0 }), { forward: true }, 5, [FLOOR, wall]);
  assert.ok(b.z >= -10 + BIKE.radius - 1e-9, `z = ${b.z}`);
});

test('wsiąść można tylko stojąc blisko motoru', () => {
  const bike = createBike({ x: 0, z: 0 });
  assert.equal(canMount(createPlayer({ x: 1, y: 0, z: 1 }), bike), true);
  assert.equal(canMount(createPlayer({ x: 5, y: 0, z: 0 }), bike), false);
});

test('po zsiadaniu stajemy z prawej strony motoru', () => {
  const spot = dismountSpot(createBike({ x: 0, z: 0, heading: 0 }), [FLOOR]);
  assert.ok(spot.x > 1 && Math.abs(spot.z) < 1e-9, JSON.stringify(spot));
});

test('gdy z prawej jest ściana, zsiadamy z lewej', () => {
  const wall = { minX: 0.8, maxX: 2, minY: 0, maxY: 3, minZ: -2, maxZ: 2 };
  const spot = dismountSpot(createBike({ x: 0, z: 0, heading: 0 }), [FLOOR, wall]);
  assert.ok(spot.x < -1, JSON.stringify(spot));
});

test('gdy wszędzie są ściany, nie da się zsiąść', () => {
  const box = { minX: -3, maxX: 3, minY: 0, maxY: 3, minZ: -3, maxZ: 3 };
  const around = [
    { ...box, maxX: -0.7 }, { ...box, minX: 0.7 }, { ...box, minZ: 0.7 },
  ];
  assert.equal(dismountSpot(createBike({ x: 0, z: 0 }), [FLOOR, ...around]), null);
});

test('oczy kierowcy są na wysokości siedzenia, trochę za środkiem motoru', () => {
  const eye = riderEye(createBike({ x: 0, z: 0, heading: 0 }));
  assert.equal(eye.y, BIKE.eyeHeight);
  assert.ok(eye.z > 0);
});

test('F przy motorze: wsiadamy, a drugi raz F zsiadamy obok motoru', () => {
  const bike = { ...createBike({ x: 0, z: 0 }), speed: 5 };
  const player = { ...createPlayer({ x: 1, y: 0, z: 0 }), onGround: true };
  const on = toggleRide({ player, bike, riding: false }, []);
  assert.equal(on.riding, true);
  assert.equal(on.mounted, true);
  const off = toggleRide(on, []);
  assert.equal(off.riding, false);
  assert.equal(off.bike.speed, 0, 'motor staje');
  assert.ok(Math.hypot(off.player.x, off.player.z) > 1, 'stoimy obok motoru');
  const far = toggleRide({ player: { ...player, x: 10 }, bike, riding: false }, []);
  assert.equal(far.riding, false, 'za daleko, żeby wsiąść');
});
