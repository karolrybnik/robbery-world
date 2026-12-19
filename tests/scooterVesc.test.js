import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { VESC, createScooter, readout, stepScooter, switchMode, topSpeed } from '../src/scooter.js';
import { SCOOTERS } from '../src/scooterTypes.js';
import { hitWall } from '../src/scooterCrash.js';
import { createWalls, insidePolygon, toPoints } from '../src/marokoMap.js';

const KEYS = { forward: false, back: false, left: false, right: false };
const GAS = { ...KEYS, forward: true };
const BACK = { ...KEYS, back: true };
const EMPTY = new Map();
const at = (model, vesc) => ({ ...createScooter({ x: 0, z: 0, heading: 0, model }), vesc });
function ride(s, keys, seconds, walls = EMPTY, dt = 1 / 60) {
  for (let i = 0; i < Math.round(seconds / dt); i++) s = stepScooter(s, keys, dt, walls);
  return s;
}

test('VESC: każda hulajnoga jest parę razy szybsza, ale żadna nie przekracza limitu', () => {
  for (const [model, { top, name }] of Object.entries(SCOOTERS)) {
    const speed = readout(ride(at(model, true), GAS, 60)).speed;
    assert.equal(speed, Math.min(VESC.limit, top * VESC.power), name);
    assert.equal(speed, topSpeed({ model, vesc: true }), name);
    assert.ok(speed > top);
    assert.equal(topSpeed({ model }), top);
    assert.ok(ride(at(model, true), GAS, 1).speed > ride(at(model, false), GAS, 1).speed * 1.4, `${name}: mocniej rusza`);
  }
});

test('VESC działa też w trybie Single', () => {
  assert.equal(readout(ride(switchMode(at('t10', true)), GAS, 60)).speed, 150);
});

test('z VESC jedzie tyłem: najpierw hamuje, potem rusza do tyłu. Bez VESC tylko się odpycha', () => {
  const back = ride(at('t10', true), BACK, 10);
  assert.equal(readout(back).speed, VESC.reverse);
  assert.ok(back.speed < 0 && back.z > 20, 'przód patrzy w -Z, więc tyłem jedzie w +Z');
  assert.ok(ride({ ...at('t10', true), speed: 10 }, BACK, 0.2).speed > 0, 'w czasie jazdy S to dalej hamulec');
  assert.ok(Math.abs(ride(at('t10', false), BACK, 10).speed) <= 1);
  assert.ok(ride(back, GAS, 3).speed > 0, 'W znowu jedzie do przodu');
});

test('z VESC hamowanie nie jest uznawane za zderzenie, a ściana tak', () => {
  for (let kmh = 16; kmh <= 300; kmh += 1) {
    const fast = { ...at('t10', true), speed: kmh / 3.6 };
    assert.ok(!hitWall(fast, stepScooter(fast, BACK, 0.05, EMPTY)), `${kmh} km/h`);
  }
  const yard = createWalls({ wall: [-50, -50, 50, -50, 50, 50, -50, 50], trees: [], buildings: [] });
  let s = { ...at('thunder3', true), speed: 300 / 3.6 };
  let crash = false;
  for (let i = 0; i < 40; i++) {
    const next = stepScooter(s, GAS, 0.05, yard);
    crash ||= hitWall(s, next);
    s = next;
  }
  assert.ok(crash && s.z > -50);
});

test('nawet 300 km/h nie przebija murów ani budynków', () => {
  const map = JSON.parse(readFileSync('assets/maps/maroko-nowiny.json', 'utf8'));
  const walls = createWalls(map);
  for (let k = 0; k < 16; k++) {
    const s = ride({ ...createScooter({ model: 'thunder3' }), vesc: true, heading: (k * Math.PI) / 8 }, GAS, 30, walls, 0.05);
    assert.ok(insidePolygon(s.x, s.z, toPoints(map.wall)));
    assert.ok(!map.buildings.some((b) => insidePolygon(s.x, s.z, toPoints(b.p))));
  }
});
