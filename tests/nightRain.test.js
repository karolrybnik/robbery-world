import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DAYTIMES, soak } from '../src/daytime.js';
import { LAMPS, fillLamps, lampCorner, lampHeads } from '../src/lampLight.js';
import { createStreetSounds, streetVolumes } from '../src/streetSounds.js';

test('ulice mokną szybciej, niż schną, i nigdy nie wychodzą poza 0..1', () => {
  let wet = 0;
  for (let t = 0; t < 14; t += 0.1) wet = soak(wet, true, 0.1);
  assert.ok(wet > 0.98 && wet <= 1);
  for (let t = 0; t < 14; t += 0.1) wet = soak(wet, false, 0.1);
  assert.ok(wet > 0.6);
  for (let t = 0; t < 60; t += 0.1) wet = soak(wet, false, 0.1);
  assert.equal(wet, 0);
});

test('latarnie palą się po zmroku, a w dzień są zgaszone', () => {
  assert.equal(DAYTIMES[0].lamps, 0);
  assert.ok(DAYTIMES[1].lamps > 0 && DAYTIMES[1].lamps < DAYTIMES[2].lamps);
});

test('mapa światła ma jasną plamę przy końcówce latarni i zapisaną wysokość ziemi', () => {
  const [[x, z]] = lampHeads([[100, 40, 0]]);
  assert.ok(Math.abs(x - 100) < 1e-9 && Math.abs(z - 37.5) < 1e-9); // wysięgnik sięga nad ulicę
  const data = new Float32Array(LAMPS.size ** 2 * 2);
  const corner = lampCorner({ x: 90, z: 60 });
  fillLamps(data, corner, [[x, z]], () => 12);
  const at = (u, v) => (Math.floor((v - corner[1]) / LAMPS.step) * LAMPS.size + Math.floor((u - corner[0]) / LAMPS.step)) * 2;
  assert.ok(data[at(x, z)] > 0.7);
  assert.equal(data[at(x, z) + 1], 12);
  assert.ok(data[at(x + 9, z)] > 0 && data[at(x + 9, z)] < data[at(x, z)]);
  assert.equal(data[at(x + LAMPS.reach + 4, z)], 0);
  assert.equal(data[at(x + LAMPS.reach + 2, z) + 1], 12); // wysokość sięga dalej niż światło
});

test('nakładające się latarnie nie prześwietlają ściany, a dalekie nie psują mapy', () => {
  const data = new Float32Array(LAMPS.size ** 2 * 2);
  fillLamps(data, lampCorner({ x: 0, z: 0 }), [...Array.from({ length: 9 }, () => [5, 5]), [9000, 0], [760, 760]], () => 0);
  assert.ok(data.every((v) => v <= 1.4 + 1e-6));
});

const calm = { sky: 0, weather: 0 };
const life = { cars: [{ x: 5, z: 0, speed: 11 }], walkers: [{ x: 3, z: 0 }] };
test('auto obok słychać, daleko i w budynku nie; w deszczu ptaki cichną', () => {
  const here = { x: 0, z: 0 };
  assert.ok(streetVolumes(calm, life, here).traffic > 0.2);
  assert.equal(streetVolumes(calm, life, { x: 500, z: 0 }).traffic, 0);
  assert.deepEqual(streetVolumes(calm, life, here, true), { birds: 0, rain: 0, traffic: 0 });
  assert.ok(streetVolumes({ sky: 0, weather: 1 }, life, here).birds < streetVolumes(calm, life, here).birds / 3);
  assert.ok(streetVolumes({ sky: 0, weather: 3 }, life, here).rain > streetVolumes({ sky: 0, weather: 1 }, life, here).rain);
  assert.equal(streetVolumes({ ...calm, freeze: true }, life, here).traffic, 0);
});

test('głosy słychać tylko wtedy, gdy ktoś jest obok', () => {
  const played = [];
  const silent = () => ({ setVolume() {} });
  const sounds = createStreetSounds({ loop: silent, noise: silent, play: (name) => played.push(name) }, () => 0);
  sounds.update(calm, life, { x: 400, z: 0 }, 13);
  assert.deepEqual(played, []);
  sounds.update(calm, life, { x: 0, z: 0 }, 13);
  assert.deepEqual(played, ['voices']);
});
