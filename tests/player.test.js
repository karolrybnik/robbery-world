import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SETTINGS,
  createPlayer,
  applyMouseLook,
  getMoveDirection,
  stepPlayer,
} from '../src/player.js';

const NO_KEYS = { forward: false, back: false, left: false, right: false, jump: false, run: false };
const keys = (pressed) => ({ ...NO_KEYS, ...pressed });
const input = (pressed = {}, yaw = 0) => ({ keys: keys(pressed), yaw });

// Podłoga 20 x 20, wierzch na wysokości 0.
const FLOOR = { minX: -10, maxX: 10, minY: -1, maxY: 0, minZ: -10, maxZ: 10 };
const SPAWN = { x: 0, y: 0, z: 0 };

function run(player, inp, seconds, solids) {
  let p = player;
  const dt = 1 / 60;
  for (let t = 0; t < seconds; t += dt) p = stepPlayer(p, inp, dt, solids, SPAWN);
  return p;
}

function standing(x = 0, z = 0) {
  return { ...createPlayer({ x, y: 0, z }), onGround: true };
}

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

test('bez klawiszy nie ma ruchu', () => {
  assert.deepEqual(getMoveDirection(NO_KEYS, 0), { x: 0, z: 0 });
});

test('W idzie do przodu (w stronę -Z), gdy patrzymy prosto', () => {
  const d = getMoveDirection(keys({ forward: true }), 0);
  close(d.x, 0);
  close(d.z, -1);
});

test('D idzie w prawo (+X)', () => {
  const d = getMoveDirection(keys({ right: true }), 0);
  close(d.x, 1);
  close(d.z, 0);
});

test('po obrocie w lewo o 90 stopni W idzie w stronę -X', () => {
  const d = getMoveDirection(keys({ forward: true }), Math.PI / 2);
  close(d.x, -1);
  close(d.z, 0);
});

test('po skosie nie idziemy szybciej', () => {
  const d = getMoveDirection(keys({ forward: true, right: true }), 0.7);
  close(Math.hypot(d.x, d.z), 1);
});

test('W i S naraz się znoszą', () => {
  assert.deepEqual(getMoveDirection(keys({ forward: true, back: true }), 0), { x: 0, z: 0 });
});

test('myszka w prawo obraca w prawo, a w górę/dół jest ograniczenie', () => {
  const right = applyMouseLook({ yaw: 0, pitch: 0 }, 100, 0);
  assert.ok(right.yaw < 0);
  const up = applyMouseLook({ yaw: 0, pitch: 0 }, 0, -100000);
  assert.ok(up.pitch > 0 && up.pitch < Math.PI / 2);
  const down = applyMouseLook({ yaw: 0, pitch: 0 }, 0, 100000);
  assert.ok(down.pitch < 0 && down.pitch > -Math.PI / 2);
});

test('chodzenie przez 1 sekundę przesuwa o walkSpeed metrów', () => {
  const p = run(standing(), input({ forward: true }), 1, [FLOOR]);
  assert.ok(Math.abs(p.z + SETTINGS.walkSpeed) < 0.2, `z = ${p.z}`);
  assert.equal(p.y, 0);
  assert.equal(p.onGround, true);
});

test('bieg jest szybszy niż chodzenie', () => {
  const walk = run(standing(), input({ forward: true }), 0.5, [FLOOR]);
  const sprint = run(standing(), input({ forward: true, run: true }), 0.5, [FLOOR]);
  assert.ok(sprint.z < walk.z);
});

test('bez podłogi gracz spada', () => {
  const p = run(createPlayer({ x: 0, y: 5, z: 0 }), input(), 0.5, []);
  assert.ok(p.y < 5);
  assert.equal(p.onGround, false);
});

test('gracz ląduje na podłodze i na niej stoi', () => {
  const p = run(createPlayer({ x: 0, y: 3, z: 0 }), input(), 2, [FLOOR]);
  assert.equal(p.y, 0);
  assert.equal(p.onGround, true);
});

test('skok unosi gracza i potem wraca na podłogę', () => {
  const dt = 1 / 60;
  let p = stepPlayer(standing(), input({ jump: true }), dt, [FLOOR], SPAWN);
  assert.ok(p.y > 0);
  p = run(p, input(), 2, [FLOOR]);
  assert.equal(p.y, 0);
});

test('w powietrzu nie da się skoczyć drugi raz', () => {
  const inAir = { ...createPlayer({ x: 0, y: 2, z: 0 }), vy: 0 };
  const p = stepPlayer(inAir, input({ jump: true }), 1 / 60, [FLOOR], SPAWN);
  assert.ok(p.vy < 0);
});

test('ściana zatrzymuje gracza', () => {
  const wall = { minX: -5, maxX: 5, minY: 0, maxY: 3, minZ: -3, maxZ: -2 };
  const p = run(standing(), input({ forward: true }), 2, [FLOOR, wall]);
  assert.ok(p.z >= -2 + SETTINGS.radius - 1e-9, `z = ${p.z}`);
});

test('da się wskoczyć na skrzynkę wysokości 0,6 m', () => {
  const box = { minX: -1, maxX: 1, minY: 0, maxY: 0.6, minZ: -3, maxZ: -1 };
  const solids = [FLOOR, box];
  // Jeden skok, chwila lotu do przodu, potem puszczamy klawisze.
  let p = stepPlayer(standing(0, -0.5), input({ forward: true, jump: true }), 1 / 60, solids, SPAWN);
  p = run(p, input({ forward: true }), 0.35, solids);
  p = run(p, input(), 1, solids);
  assert.equal(p.y, 0.6);
  assert.equal(p.onGround, true);
});

test('przy skoku uderzenie w sufit zatrzymuje gracza', () => {
  const ceiling = { minX: -5, maxX: 5, minY: 2, maxY: 3, minZ: -5, maxZ: 5 };
  let p = standing();
  let highest = 0;
  for (let i = 0; i < 60; i++) {
    p = stepPlayer(p, input({ jump: i === 0 }), 1 / 60, [FLOOR, ceiling], SPAWN);
    highest = Math.max(highest, p.y);
  }
  assert.ok(highest + SETTINGS.height <= 2 + 1e-9, `głowa na ${highest + SETTINGS.height}`);
});

test('po spadnięciu z platformy gracz wraca na start', () => {
  const p = run(createPlayer({ x: 50, y: 0, z: 50 }), input(), 5, [FLOOR]);
  assert.equal(p.x, SPAWN.x);
  assert.equal(p.z, SPAWN.z);
  assert.ok(p.y > SETTINGS.fallLimit);
});
