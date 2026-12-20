import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWalls, closeTo, insidePolygon, toPoints } from '../src/marokoMap.js';
import { PATH, REACH } from '../src/pumptrack.js';
import { atDoor, exitFrom, outside } from '../src/studio.js';
import { CODE_LENGTH, ENTRY, FURNITURE, SPOTS, TRUCK, TRUCK_DOOR, codeFits, ladderEnd, roomWalls, spotNear, withTruck } from '../src/truck.js';
import { GROUPS, HEALTH, POWERS, fresh, heal, hurt, noPowers, powerLabel, pressPower, rideWalls, rideWith, walkWith } from '../src/powers.js';
import { createPlayer } from '../src/player.js';
import { createScooter } from '../src/scooter.js';
import { boxOf, createGrid } from '../src/grid.js';

const center = JSON.parse(readFileSync(new URL('../assets/maps/maroko-nowiny.json', import.meta.url)));
const keys = (more = {}) => ({ forward: false, back: false, left: false, right: false, jump: false, run: false, ...more });
const standing = () => ({ ...createPlayer({ x: 0, y: 0, z: 0 }), onGround: true });
const empty = { get() {} };

test('do drzwi pasuje dokładnie jeden kod (i test go nie zdradza)', () => {
  const good = Array.from({ length: 10000 }, (_, i) => String(i).padStart(CODE_LENGTH, '0')).filter(codeFits).length;
  assert.equal(good, 1);
  for (const bad of ['', '1', '12345', 'abcd']) assert.equal(codeFits(bad), false);
});

test('ciężarówka stoi zamiast jednego szarego klocka, obok pumptracka', () => {
  const map = withTruck(center);
  assert.equal(map.buildings.length, center.buildings.length);
  assert.equal(map.buildings.filter((b) => b.truck).length, 1);
  assert.ok(PATH.every((p) => Math.hypot(p.x - TRUCK.x, p.z - TRUCK.z) > REACH + TRUCK.length / 2));
  const ring = toPoints(map.buildings.find((b) => b.truck).p);
  const others = map.buildings.filter((b) => !b.truck);
  assert.ok(ring.every(([x, z]) => !others.some((b) => insidePolygon(x, z, toPoints(b.p)))));
});

test('do drzwi da się podejść i bezpiecznie wyjść', () => {
  const map = withTruck(center);
  const walls = createWalls(map);
  assert.ok(atDoor(outside(0.5, TRUCK_DOOR), TRUCK_DOOR));
  const exit = exitFrom(TRUCK_DOOR);
  assert.ok(!atDoor(exit, TRUCK_DOOR));
  for (const spot of [exit, outside(4, TRUCK_DOOR), outside(5, TRUCK_DOOR)]) assert.ok(!closeTo(spot.x, spot.z, walls, 0.4));
});

test('w środku wszędzie da się stanąć i do każdego miejsca podejść', () => {
  const walls = roomWalls();
  const inFurniture = ({ x, z }) => FURNITURE.some((p) => insidePolygon(x, z, toPoints(p)));
  for (const spot of [ENTRY, ladderEnd('up'), ladderEnd('down')]) assert.ok(!closeTo(spot.x, spot.z, walls, 0.4) && !inFurniture(spot));
  for (const spot of SPOTS) {
    const free = [];
    for (let x = -1.5; x <= 1.5; x += 0.25) for (let z = -1.5; z <= 1.5; z += 0.25) free.push({ x: spot.x + x, z: spot.z + z });
    assert.ok(free.some((p) => spotNear(p)?.id === spot.id && !closeTo(p.x, p.z, walls, 0.36) && !inFurniture(p)), spot.id);
  }
  assert.equal(spotNear({ x: -3.2, z: 20 }), null);
  for (const [x, z] of [[-3.2, -1.6], [-4.7, -1.9], [-4.7, 1.8], [-2.6, 0], [-5.6, -1.9]]) assert.equal(spotNear({ x, z })?.id, 'bike'); // do motocykla z każdej strony
});

test('panel ma NUKE ALL i co najmniej 25 innych rzeczy, każda inna', () => {
  assert.ok(POWERS.length >= 26);
  assert.equal(new Set(POWERS.map((p) => p.id)).size, POWERS.length);
  for (const id of ['nuke', 'god', 'reset']) assert.ok(POWERS.some((p) => p.id === id), id);
  const flow = readFileSync(new URL('../src/powersFlow.js', import.meta.url), 'utf8');
  for (const { id, kind } of POWERS) if (kind === 'button') assert.match(flow, new RegExp(`\\n {4}${id}: \\(\\) =>`), id);
});

test('przełączniki i wybory', () => {
  let state = noPowers();
  const ghost = POWERS.find((p) => p.id === 'ghost');
  const sky = POWERS.find((p) => p.id === 'sky');
  state = pressPower(state, ghost);
  assert.equal(state.ghost, true);
  assert.match(powerLabel(state, ghost), /WŁ\.$/);
  for (let i = 0; i < 3; i++) state = pressPower(state, sky);
  assert.equal(state.sky, 0); // w kółko
  assert.deepEqual(pressPower(state, POWERS[0]), state);
});

test('moce pieszo: szybciej, wyżej i przez ściany', () => {
  const run = (power, pressed, steps = 30) => {
    let player = standing();
    let top = 0;
    for (let i = 0; i < steps; i++) {
      player = walkWith({ ...noPowers(), ...power }, player, { keys: keys(pressed), yaw: 0 }, 1 / 60, walls);
      top = Math.max(top, player.y);
    }
    return { ...player, top };
  };
  const walls = createWalls({ wall: [-5, -1, 5, -1, 5, 5, -5, 5], buildings: [], trees: [] });
  assert.ok(run({}, { forward: true }).z > -1);
  assert.ok(run({ ghost: true }, { forward: true }).z < -2);
  assert.ok(run({ run: true, ghost: true }, { forward: true }).z < run({ ghost: true }, { forward: true }).z * 2);
  const normal = run({}, { jump: true }).top;
  assert.ok(run({ jump: true }, { jump: true }, 60).top > normal * 3);
  assert.ok(run({ moon: true }, { jump: true }, 90).top > normal * 2);
});

test('latająca hulajnoga: w górę, nad dachem, na dach i z powrotem na ziemię', () => {
  const house = { p: [-5, -5, 5, -5, 5, 5, -5, 5], h: 10 };
  const map = { find: { buildings: createGrid([house], (b) => boxOf(b.p), 50) } };
  const state = { ...noPowers(), fly: true };
  const fly = (scooter, pressed, seconds) => {
    let s = scooter;
    for (let i = 0; i < seconds * 60; i++) s = rideWith(state, s, s, keys(pressed), 1 / 60, empty, map);
    return s;
  };
  const start = { ...createScooter({ x: 20, z: 0 }), hop: 0, hopSpeed: 0 };
  assert.equal(fly(start, {}, 1).hop, 0);
  const high = fly(start, { jump: true }, 3);
  assert.ok(high.hop > 15 && high.hop < 30);
  assert.equal(fly({ ...high, x: 0 }, {}, 10).hop, house.h); // stoi na dachu
  assert.equal(fly(high, {}, 10).hop, 0);
  const walls = createWalls({ wall: house.p, buildings: [], trees: [] });
  assert.equal(rideWalls(state, { x: 0, z: 0, hop: 2 }, walls, map), walls);
  assert.notEqual(rideWalls(state, { x: 0, z: 0, hop: 20 }, walls, map), walls);
  assert.equal(rideWalls(noPowers(), { x: 0, z: 0, hop: 20 }, walls, map), walls);
});

test('zdrowie: po kilku trafieniach upadek, potem chwila spokoju', () => {
  let body = hurt(fresh(), 60);
  assert.equal(body.down, false);
  body = hurt(body, 60);
  assert.equal(body.down, true);
  assert.equal(hurt(body, 100).down, false); // jeszcze chroniony
  body = heal(body, HEALTH.safe);
  assert.equal(hurt(body, 100).down, true);
});
