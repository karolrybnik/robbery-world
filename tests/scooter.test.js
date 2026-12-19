import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SPAWN, createWalls, insidePolygon, toPoints } from '../src/marokoMap.js';
import { MODES, SCOOTER, createScooter, switchMode, stepScooter, readout, canMountScooter, stepOff, scooterEye, speedFeel } from '../src/scooter.js';

const map = JSON.parse(readFileSync('assets/maps/maroko-nowiny.json', 'utf8'));
const walls = createWalls(map);
const EMPTY = new Map(); // pusty plac bez ścian
const NO_KEYS = { forward: false, back: false, left: false, right: false };
const GAS = { ...NO_KEYS, forward: true };

function ride(scooter, keys, seconds, where = EMPTY, dt = 1 / 60) {
  let s = scooter;
  for (let i = 0; i < Math.round(seconds / dt); i++) s = stepScooter(s, keys, dt, where);
  return s;
}

test('rozpędza się do 84 km/h na liczniku i nigdy szybciej', () => {
  const start = createScooter({ x: 0, z: 0, heading: 0 });
  assert.equal(readout(start).speed, 0);
  const early = readout(ride(start, GAS, 3)).speed;
  assert.ok(early > 40 && early < 75, `po 3 s: ${early}`);
  assert.equal(readout(ride(start, GAS, 8)).speed, 84);
  assert.equal(readout(ride(start, GAS, 60)).speed, 84);
});

test('licznik pokazuje 84 i drogę do tego, a świat ucieka szybciej (boost)', () => {
  const fast = { ...createScooter({ x: 0, z: 0, heading: 0 }), speed: SCOOTER.maxSpeed };
  const after = ride(fast, GAS, 10);
  const meters = Math.hypot(after.x, after.z);
  assert.ok(Math.abs((meters / 10) * 3.6 - 84 * MODES.dual.boost) < 0.1);
  assert.ok(Math.abs(after.trip - meters / MODES.dual.boost) < 0.01);
  assert.equal(readout(after).trip, '0.2');
});

test('im szybciej, tym szerszy widok i mocniejsze drżenie, a na postoju nic się nie zmienia', () => {
  assert.equal(speedFeel(0, 1.234).fov, SCOOTER.fov);
  assert.ok(Math.abs(speedFeel(0, 1.234).shake) === 0);
  assert.equal(speedFeel(SCOOTER.maxSpeed, 0).fov, MODES.dual.fastFov);
  assert.ok(speedFeel(10, 0).fov < speedFeel(20, 0).fov);
  for (let t = 0; t < 5; t += 0.01) assert.ok(Math.abs(speedFeel(99, t).shake) <= MODES.dual.shake);
});

test('hamulec zatrzymuje szybciej niż samo puszczenie gazu', () => {
  const fast = { ...createScooter({ x: 0, z: 0, heading: 0 }), speed: 15 };
  assert.ok(ride(fast, { ...NO_KEYS, back: true }, 1).speed < ride(fast, NO_KEYS, 1).speed);
  assert.equal(readout(ride(fast, NO_KEYS, 20)).speed, 0);
});

test('im szybciej, tym szerszy zakręt, a hulajnoga pochyla się do środka', () => {
  const turn = (speed) => ride({ ...createScooter({ x: 0, z: 0, heading: 0 }), speed }, { ...GAS, left: true }, 0.5);
  const slow = turn(4);
  const fast = turn(22);
  assert.ok(slow.heading > fast.heading && fast.heading > 0);
  assert.ok(fast.lean > 0.1);
  assert.ok(scooterEye({ ...createScooter({ x: 0, z: 0, heading: 0 }), lean: 0.3 }).x < 0, 'oczy idą w lewo');
});

test('uderzenie w ścianę zatrzymuje, licznik spada, a za mur nie da się wyjechać', () => {
  const yard = createWalls({ wall: [-50, -50, 50, -50, 50, 50, -50, 50], trees: [], buildings: [] });
  const s = ride({ ...createScooter({ x: 0, z: 0, heading: 0 }), speed: 23 }, GAS, 5, yard, 0.05);
  assert.ok(s.z >= -50 + SCOOTER.radius - 0.01);
  assert.ok(readout(s).speed < 3, `licznik: ${readout(s).speed}`);
});

test('jazda po dzielnicy w każdą stronę kończy się w środku muru i poza budynkami', () => {
  const border = toPoints(map.wall);
  for (let k = 0; k < 16; k++) {
    const s = ride({ ...createScooter(), heading: (k * Math.PI) / 8 }, GAS, 60, walls, 0.05);
    assert.ok(insidePolygon(s.x, s.z, border));
    assert.ok(!map.buildings.some((b) => insidePolygon(s.x, s.z, toPoints(b.p))));
  }
});

test('na starcie hulajnoga stoi pod ręką: można wsiąść i zsiąść', () => {
  const scooter = createScooter();
  assert.ok(canMountScooter({ ...SPAWN, onGround: true }, scooter));
  assert.ok(!canMountScooter({ x: SPAWN.x + 10, z: SPAWN.z, onGround: true }, scooter));
  const off = stepOff(scooter, walls);
  const distance = Math.hypot(off.x - scooter.x, off.z - scooter.z);
  assert.ok(distance > 0.5 && distance < 1.2);
});

test('M zmienia Dual na Single i z powrotem: Single jest spokojniejszy i jedzie najwyżej 50', () => {
  const dual = createScooter({ x: 0, z: 0, heading: 0 });
  const single = { ...switchMode(dual), boost: MODES.single.boost };
  assert.equal(dual.mode, 'dual');
  assert.equal(single.mode, 'single');
  assert.equal(switchMode(single).mode, 'dual');
  assert.ok(ride(single, GAS, 4).speed < ride(dual, GAS, 4).speed);
  assert.equal(readout(ride(single, GAS, 30)).speed, 50);
  const fast = ride({ ...single, speed: MODES.single.maxSpeed }, GAS, 10);
  assert.ok(Math.abs((Math.hypot(fast.x, fast.z) / 10) * 3.6 - 50) < 0.1, 'Single jedzie dokładnie tyle, co na liczniku');
  assert.ok(Math.abs(speedFeel(SCOOTER.maxSpeed, 1, 'single').fov - SCOOTER.fov) < 1e-9);
});

test('zmiana trybu w czasie jazdy nie szarpie: zwalnia płynnie z 84 do 50', () => {
  const fast = { ...createScooter({ x: 0, z: 0, heading: 0 }), speed: SCOOTER.maxSpeed };
  const next = stepScooter(switchMode(fast), GAS, 1 / 60, EMPTY);
  assert.equal(readout(next).speed, 84);
  assert.ok(next.boost < MODES.dual.boost && next.boost > 1.6);
  const second = readout(ride(next, GAS, 1)).speed;
  assert.ok(second > 55 && second < 75, `po sekundzie: ${second}`);
  assert.equal(readout(ride(next, GAS, 5)).speed, 50);
  assert.ok(Math.abs(ride(next, GAS, 5).boost - MODES.single.boost) < 0.01);
});
