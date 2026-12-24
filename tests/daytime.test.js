import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DAYTIMES, sunHeight } from '../src/daytime.js';
import { POWERS } from '../src/powers.js';

test('każde ustawienie nieba z panelu ma swoją porę dnia', () => {
  const sky = POWERS.find((p) => p.id === 'sky');
  assert.equal(DAYTIMES.length, sky.options.length);
});

test('o zachodzie słońce stoi nisko, a w dzień i księżyc w nocy wysoko', () => {
  const [day, dusk, night] = DAYTIMES.map(sunHeight);
  assert.ok(day > 30 && night > 30);
  assert.ok(dusk > 8 && dusk < 20, `${dusk}`);
});

test('dzień niczego nie zmienia, a noc jest najciemniejsza', () => {
  const [day, dusk, night] = DAYTIMES;
  assert.deepEqual([day.sunLight, day.skyLight, day.haze, day.sunColor, day.skyColor], [1, 1, null, null, null]);
  assert.ok(night.sunLight < dusk.sunLight && night.skyLight < dusk.skyLight);
  assert.ok(Math.max(...night.glow) < 0.15, 'szyby w nocy nie odbijają dziennego nieba');
});
