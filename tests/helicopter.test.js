import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HELI, HELI_BASE, createHelis, callHelis, stepHelis, nearestHeli } from '../src/helicopter.js';
import { WANTED, createWanted, raiseAlarm, updateWanted } from '../src/wanted.js';
import { BIKE } from '../src/bike.js';

const player = { x: -55, y: 0, z: 30 };

function fly(state, who, level, seconds, dt = 1 / 30, t0 = 0) {
  let s = state;
  for (let t = 0; t < seconds; t += dt) s = stepHelis(s, typeof who === 'function' ? who(t) : who, level, dt, t0 + t);
  return s;
}

test('bez alarmu nie ma helikopterów', () => {
  const s = createHelis();
  assert.equal(s.list.length, 0);
  assert.equal(nearestHeli(s, player), Infinity);
  assert.deepEqual(stepHelis(s, player, 3, 0.1, 0), s);
});

test('po alarmie startują z komisariatu i dolatują nad gracza', () => {
  const s = callHelis(createHelis());
  assert.equal(s.list.length, HELI.count);
  assert.ok(Math.hypot(s.list[0].x - HELI_BASE.x, s.list[0].z - HELI_BASE.z) < 10, 'start z komisariatu');
  const there = fly(s, player, 3, 15);
  for (const h of there.list) {
    assert.ok(Math.hypot(h.x - player.x, h.z - player.z) <= HELI.circle + 1, 'krąży nad graczem');
    assert.ok(Math.abs(h.y - HELI.height) < 1, 'wysoko nad ziemią');
  }
  assert.ok(nearestHeli(there, player) < WANTED.escapeDistance, 'policja nas widzi');
});

test('nad graczem w wieżowcu lecą wyżej niż dach budynku', () => {
  const high = { ...player, y: 54 };
  const s = fly(callHelis(createHelis()), high, 3, 20);
  for (const h of s.list) assert.ok(h.y > 70);
});

test('drugi alarm nie dokłada helikopterów', () => {
  const s = callHelis(callHelis(createHelis()));
  assert.equal(s.list.length, HELI.count);
});

test('dopóki helikopter krąży nad nami, gwiazdki nie znikają', () => {
  let heli = fly(callHelis(createHelis()), player, 3, 15);
  let wanted = raiseAlarm(createWanted(), 3);
  for (let t = 0; t < WANTED.escapeTime * 2; t += 0.1) {
    heli = stepHelis(heli, player, wanted.level, 0.1, 15 + t);
    wanted = updateWanted(wanted, nearestHeli(heli, player), 0.1);
  }
  assert.equal(wanted.level, 3);
});

test('motorem nie da się uciec, szybkim autem już tak', () => {
  assert.ok(HELI.speed > BIKE.maxSpeed);
  assert.ok(HELI.speed < 26, 'auto jedzie najwyżej 26 m/s');
});

test('gdy policja nas zgubi, helikoptery odlatują w górę i znikają', () => {
  let s = fly(callHelis(createHelis()), player, 3, 15);
  const y = s.list[0].y;
  s = stepHelis(s, player, 0, 1, 15);
  assert.ok(s.list[0].y > y, 'lecą w górę');
  assert.equal(nearestHeli(s, player), Infinity, 'już nas nie szukają');
  s = fly(s, player, 0, HELI.leaveTime + 1);
  assert.equal(s.list.length, 0);
});
