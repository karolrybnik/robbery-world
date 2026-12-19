import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { switchLife } from '../src/marokoSwitches.js';
import { CARS, createLife, stepLife } from '../src/marokoLife.js';
import { POLICE, addPatrols } from '../src/marokoPolice.js';
import { SPAWN } from '../src/marokoMap.js';

const map = JSON.parse(readFileSync('assets/maps/maroko-nowiny.json', 'utf8'));
const dice = (seed = 5) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const street = () => addPatrols(createLife(map, SPAWN, dice()), SPAWN);
const count = ({ cars, walkers }) => ({
  police: cars.filter((c) => c.police).length, cars: cars.filter((c) => !c.police).length, walkers: walkers.length,
});

for (const id of ['police', 'walkers', 'cars']) {
  test(`wyłącznik "${id}" usuwa tylko swoje, nic nie wraca samo, a włączenie przywraca komplet`, () => {
    const before = count(street());
    let life = switchLife(street(), id, false, SPAWN);
    assert.deepEqual(count(life), { ...before, [id]: 0 });
    for (let t = 0; t < 5; t += 0.1) life = stepLife(life, SPAWN, 0.1);
    assert.deepEqual(count(life), { ...before, [id]: 0 });
    assert.deepEqual(count(switchLife(life, id, true, SPAWN)), before);
  });
}

test('wszystko wyłączone: pusta ulica, a auta wracają daleko od gracza', () => {
  let life = street();
  for (const id of ['police', 'walkers', 'cars']) life = switchLife(life, id, false, SPAWN);
  assert.deepEqual(count(stepLife(life, SPAWN, 0.1)), { police: 0, walkers: 0, cars: 0 });
  for (const id of ['cars', 'police']) life = switchLife(life, id, true, SPAWN);
  assert.ok(life.cars.every((c) => Math.hypot(c.x - SPAWN.x, c.z - SPAWN.z) > CARS.near / 2));
  assert.equal(new Set(life.cars.map((c) => c.id)).size, life.cars.length, 'każde auto ma swój numer');
});

test('włączenie policji w czasie pościgu nie dubluje radiowozów', () => {
  const life = street();
  assert.equal(count(switchLife(life, 'police', true, SPAWN)).police, POLICE.count);
});
