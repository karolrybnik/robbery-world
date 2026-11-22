import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  LUCIA_HOME, TOWER_FRONT, GUARD_SPOT, KANTOR_LINES, createKantorMission, startKantorMission, stepKantorMission,
  kantorPlaying, luciaHelpsRob, kantorHint, kantorMarker, kantorLine,
} from '../src/missionKantor.js';
import { KANTOR_Y, ELEVATOR_STOPS, towerParts, TOWER } from '../src/tower.js';
import { inGarden, followStep, FOLLOW } from '../src/lucia.js';
import { toSolid } from '../src/rooms.js';
import { linesTime } from '../src/prologue.js';

const at = (x, z, y = 0) => ({ x, y, z });
const bikeAt = (x, z, heading = 0) => ({ x, z, heading, speed: 0 });
const HOME = bikeAt(LUCIA_HOME.x + 1, LUCIA_HOME.z);
const parts = towerParts();
const SOLIDS = [...parts.lobby, parts.middle, ...parts.kantor, parts.top].map(toSolid);

function step(m, world, dt = 0.1) {
  return stepKantorMission(m, { solids: SOLIDS, ...world }, dt);
}
function run(m, world, seconds, dt = 0.1) {
  let next = m;
  for (let t = 0; t < seconds; t += dt) next = step(next, typeof world === 'function' ? world(next) : world, dt);
  return next;
}

// Cała droga aż do kantoru: Lucia wsiada w ogrodzie, jedziemy pod wieżowiec, zsiadamy, wjeżdżamy windą.
function untilKantor() {
  let m = step(startKantorMission(), { player: at(HOME.x, HOME.z), bike: HOME, riding: true });
  const front = bikeAt(TOWER_FRONT.x, TOWER_FRONT.z - 3);
  m = step(m, { player: at(front.x, front.z), bike: front, riding: true });
  m = step(m, { player: at(front.x + 1.3, front.z), bike: front, riding: false });
  const top = ELEVATOR_STOPS.kantor;
  return step(m, { player: at(top.x, top.z, KANTOR_Y), bike: front, riding: false });
}

test('na początku Misja 2 nie trwa, a Start zaczyna od zabrania Lucii z ogrodu willi', () => {
  assert.equal(kantorPlaying(createKantorMission()), false);
  const m = startKantorMission();
  assert.equal(m.stage, 'pickup');
  assert.ok(inGarden(LUCIA_HOME));
  assert.equal(kantorMarker(m).name, 'Lucia');
  assert.match(kantorHint(m, { riding: false }), /Lucię/);
});

test('bez misji (albo przed kantorem) Lucia nie pomaga w napadzie, więc kantoru nie da się obrabować', () => {
  const top = at(ELEVATOR_STOPS.kantor.x, ELEVATOR_STOPS.kantor.z, KANTOR_Y);
  assert.equal(luciaHelpsRob(createKantorMission(), top), false);
  assert.equal(luciaHelpsRob(startKantorMission(), top), false);
});

test('Lucia siada za nami, a pod wieżowcem schodzi i idzie z nami', () => {
  let m = step(startKantorMission(), { player: at(HOME.x, HOME.z), bike: HOME, riding: true });
  assert.equal(m.stage, 'toTower');
  assert.equal(m.lucia.onBike, true);
  assert.equal(kantorLine(m).who, 'lucia');
  const front = bikeAt(TOWER_FRONT.x, TOWER_FRONT.z - 3);
  m = step(m, { player: at(front.x + 1.3, front.z), bike: front, riding: false });
  assert.equal(m.stage, 'follow');
  assert.equal(m.lucia.onBike, false);
  assert.equal(kantorMarker(m).name, 'Kantor');
});

test('gdy zsiądziemy daleko od wieżowca, Lucia czeka przy motorze', () => {
  let m = step(startKantorMission(), { player: at(HOME.x, HOME.z), bike: HOME, riding: true });
  m = step(m, { player: at(HOME.x + 1.3, HOME.z), bike: HOME, riding: false });
  assert.equal(m.stage, 'pickup');
});

test('Lucia jedzie z nami windą i w kantorze pilnuje windy, a my możemy rabować', () => {
  const m = untilKantor();
  assert.equal(m.stage, 'rob');
  assert.deepEqual({ x: m.lucia.x, y: m.lucia.y, z: m.lucia.z }, { x: GUARD_SPOT.x, y: KANTOR_Y, z: GUARD_SPOT.z });
  assert.match(kantorLine(m).text, /windy/);
  const top = at(ELEVATOR_STOPS.kantor.x, ELEVATOR_STOPS.kantor.z, KANTOR_Y);
  assert.equal(luciaHelpsRob(m, top), true);
  assert.equal(luciaHelpsRob(m, at(top.x, top.z, 0)), false, 'nie z parteru');
});

test('pilnując windy Lucia stoi w kantorze, a nie w ścianie', () => {
  const p = at(GUARD_SPOT.x, GUARD_SPOT.z, KANTOR_Y);
  assert.ok(Math.abs(p.x - TOWER.x) < TOWER.w / 2 - 0.5 && Math.abs(p.z - TOWER.z) < TOWER.d / 2 - 0.5);
  for (const s of SOLIDS) {
    const inside = p.x > s.minX && p.x < s.maxX && p.z > s.minZ && p.z < s.maxZ && p.y + 0.1 > s.minY && p.y + 0.1 < s.maxY;
    assert.ok(!inside);
  }
});

test('po napadzie uciekamy: Lucia idzie za nami do windy i na dół, wsiada na motor, w willi koniec misji', () => {
  let m = untilKantor();
  const top = at(ELEVATOR_STOPS.kantor.x, ELEVATOR_STOPS.kantor.z, KANTOR_Y);
  m = step(m, { player: top, bike: HOME, riding: false, robbed: true });
  assert.equal(m.stage, 'escape');
  assert.match(kantorLine(m).text, /Helikoptery/);
  const lobby = at(ELEVATOR_STOPS.lobby.x, ELEVATOR_STOPS.lobby.z);
  m = step(m, { player: lobby, bike: HOME, riding: false });
  assert.equal(m.lucia.y, 0, 'zjechała z nami windą');
  assert.ok(Math.hypot(m.lucia.x - lobby.x, m.lucia.z - lobby.z) <= FOLLOW.keep + 0.01);
  const bike = bikeAt(TOWER_FRONT.x, TOWER_FRONT.z);
  m = step(m, { player: at(bike.x, bike.z), bike, riding: false });
  m = { ...m, lucia: { ...m.lucia, x: bike.x + 1, z: bike.z } };
  m = step(m, { player: at(bike.x, bike.z), bike, riding: true });
  assert.equal(m.stage, 'escapeRide');
  assert.equal(m.lucia.onBike, true);
  const home = bikeAt(20, 25);
  m = step(m, { player: at(home.x, home.z), bike: home, riding: true });
  assert.equal(m.stage, 'home');
  m = run(m, { player: at(home.x, home.z), bike: home, riding: true }, linesTime(KANTOR_LINES.home) + 0.5);
  assert.equal(m.stage, 'done');
  assert.equal(kantorPlaying(m), false);
});

test('Lucia idzie za nami i nie przechodzi przez ściany', () => {
  const wall = { minX: -1, maxX: 1, minY: 0, maxY: 3, minZ: -5, maxZ: 5 };
  let lucia = { x: -4, y: 0, z: 0, heading: 0 };
  const player = { x: 4, y: 0, z: 0 };
  for (let t = 0; t < 3; t += 0.05) lucia = followStep(lucia, player, 0.05, [wall]);
  assert.ok(lucia.x < wall.minX, 'ściana ją zatrzymuje');
  let free = { x: -4, y: 0, z: 0, heading: 0 };
  for (let t = 0; t < 3; t += 0.05) free = followStep(free, player, 0.05, []);
  assert.ok(Math.abs(Math.hypot(free.x - player.x, free.z - player.z) - FOLLOW.keep) < 0.05, 'podchodzi blisko');
});
