import test from 'node:test';
import assert from 'node:assert/strict';
import { DRAG, LAKE, SWIM, depthAt, setWater, swim, wade } from '../src/lake.js';
import { createGrid, boxOf } from '../src/grid.js';
import { groundAt } from '../src/pumptrack.js';
import { floodDepth, noPowers } from '../src/powers.js';

const roads = [{ t: 'road', w: 6, p: [5000, 4900, 5000, 5300] }];
const pond = { water: [[4900, 5000, 5100, 5000, 5100, 5200, 4900, 5200]], find: { roads: createGrid(roads, (r) => boxOf(r.p), 100) } };

test('bez mapy i na lądzie jest sucho, a dno opada od brzegu', () => {
  setWater(null);
  assert.equal(depthAt(4950, 5100), 0);
  setWater(pond);
  assert.equal(depthAt(4890, 5100), 0);
  assert.ok(Math.abs(depthAt(4902, 5100) - 2 * LAKE.slope) < 1e-6);
  assert.equal(depthAt(4950, 5100), LAKE.deepest);
  let before = 0;
  for (let x = 4900.5; x < 4912; x += 0.5) {
    assert.ok(depthAt(x, 5100) >= before);
    before = depthAt(x, 5100);
  }
  setWater(null);
});

test('most zostaje nad wodą, a obok niego jest głęboko', () => {
  setWater(pond);
  for (const z of [5010, 5100, 5190]) assert.equal(depthAt(5002, z), 0);
  assert.ok(depthAt(5012, 5100) > 3);
  setWater(null);
});

test('hulajnoga staje na dnie, a nie na tafli', () => {
  const dry = groundAt(4950, 5100);
  setWater(pond);
  assert.ok(Math.abs(dry - groundAt(4950, 5100) - LAKE.deepest) < 1e-6);
  setWater(null);
});

test('woda wyraźnie hamuje, najmocniej szybką hulajnogę', () => {
  let fast = { speed: 25, heading: 0, hop: 0 };
  for (let i = 0; i < 60; i++) fast = wade(fast, fast, 3, 1 / 60);
  assert.ok(fast.speed < 3, `po sekundzie ${fast.speed}`);
  const shallow = wade({ speed: 5, heading: 0, hop: 0 }, { speed: 5, heading: 0, hop: 0 }, 0.2, 0.1);
  const deep = wade({ speed: 5, heading: 0, hop: 0 }, { speed: 5, heading: 0, hop: 0 }, 2, 0.1);
  assert.ok(deep.speed < shallow.speed && shallow.speed < 5);
  const turned = wade({ speed: 5, heading: 0, hop: 0 }, { speed: 5, heading: 0.1, hop: 0 }, 2, 0.1);
  assert.ok(Math.abs(turned.heading - 0.1 * DRAG.turn) < 1e-9);
});

test('na sucho nic się nie zmienia, w powietrzu nad wodą też', () => {
  const scooter = { speed: 9, heading: 1, hop: 0 };
  assert.equal(wade(scooter, scooter, 0, 0.1), scooter);
  assert.equal(wade(scooter, scooter, -2, 0.1), scooter);
  const player = { x: 0, z: 0, y: 6, vy: 1, onGround: false };
  assert.equal(swim(player, player, 4, false, 0.1), player);
});

test('pod wodą da się chodzić po dnie i wypłynąć, ale nie wyżej niż tafla', () => {
  let me = { x: 0, z: 0, y: 0, vy: 0, onGround: true };
  const walked = swim(me, { ...me, x: 1 }, 4, false, 0.1);
  assert.ok(Math.abs(walked.x - SWIM.walk) < 1e-9 && walked.onGround);
  for (let i = 0; i < 300; i++) me = swim(me, me, 4, true, 1 / 60);
  assert.ok(Math.abs(me.y - (4 - SWIM.eyes)) < 1e-6);
  for (let i = 0; i < 400; i++) me = swim(me, me, 4, false, 1 / 60);
  assert.ok(me.y === 0 && me.onGround);
});

test('powódź z panelu ma swoją głębokość', () => {
  assert.equal(floodDepth(noPowers()), 0);
  assert.ok(floodDepth({ ...noPowers(), flood: true }) > 0);
  assert.equal(floodDepth(noPowers(), { water: 8 }), 8);
});
