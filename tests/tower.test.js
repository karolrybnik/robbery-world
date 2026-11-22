import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  TOWER, KANTOR_Y, KANTOR_FLOOR, TOP_FLOOR, LOBBY_H, ELEVATOR, ELEVATOR_STOPS, KANTOR_SPOT,
  towerParts, elevatorStopNear, startElevator, stepElevator,
} from '../src/tower.js';
import { toSolid } from '../src/rooms.js';
import { walk } from './walk.js';

const GROUND = { minX: -200, maxX: 200, minY: -1, maxY: 0, minZ: -200, maxZ: 200 };
const parts = towerParts();
const solids = [GROUND, ...parts.lobby, parts.middle, ...parts.kantor, parts.top].map((p) => (p.minX === undefined ? toSolid(p) : p));
const standAt = (spot) => ({ x: spot.x, y: spot.y ?? 0, z: spot.z, vy: 0, onGround: true });
const STREET = { x: TOWER.x, z: TOWER.z + TOWER.facing * (TOWER.d / 2 + 4) }; // chodnik przed drzwiami

test('kantor jest na przedostatnim piętrze wieżowca', () => {
  assert.equal(KANTOR_FLOOR, TOP_FLOOR - 1);
  assert.ok(KANTOR_Y > TOWER.h - 10 && KANTOR_Y < TOWER.h, 'wysoko, ale pod dachem');
  assert.equal(parts.top.y + parts.top.h, TOWER.h, 'dach na tej samej wysokości co wcześniej');
  assert.equal(parts.middle.y + parts.middle.h, KANTOR_Y, 'podłoga kantoru to wierzch środka budynku');
  assert.ok(parts.middle.y > LOBBY_H, 'środek budynku zaczyna się nad holem');
});

test('z ulicy da się wejść drzwiami do holu i dojść do windy', () => {
  const p = walk(standAt(STREET), [ELEVATOR_STOPS.lobby], solids);
  assert.equal(elevatorStopNear(p), 'lobby');
  assert.equal(p.y, 0);
});

test('winda jedzie z holu do kantoru i z powrotem, a po drodze liczy piętra', () => {
  let ride = startElevator(standAt(ELEVATOR_STOPS.lobby));
  assert.deepEqual([ride.from, ride.to], ['lobby', 'kantor']);
  const floors = new Set();
  let arrived = null;
  let darkWhenMoved = null;
  for (let t = 0; t < 30 && ride; t += 1 / 60) {
    const step = stepElevator(ride, 1 / 60);
    floors.add(step.floor);
    if (step.arrived) {
      arrived = step.arrived;
      darkWhenMoved = step.dark;
    }
    ride = step.ride;
  }
  assert.equal(ride, null, 'jazda się kończy');
  assert.equal(arrived, ELEVATOR_STOPS.kantor);
  assert.ok(darkWhenMoved > 0.9, 'gracz zmienia miejsce, kiedy ekran jest ciemny');
  assert.ok(floors.has(0) && floors.has(KANTOR_FLOOR) && floors.size > 10, 'widać kolejne piętra');
  assert.equal(startElevator(standAt(ELEVATOR_STOPS.kantor)).to, 'lobby');
});

test('winda działa tylko przy jej drzwiach i na właściwym piętrze', () => {
  assert.equal(startElevator(standAt(STREET)), null);
  const under = ELEVATOR_STOPS.kantor;
  assert.equal(elevatorStopNear({ x: under.x, y: 20, z: under.z }), null, 'nie w połowie wysokości');
  assert.equal(elevatorStopNear({ x: under.x + ELEVATOR.reach + 0.5, y: 0, z: under.z }), null);
});

test('w kantorze można dojść od windy do sejfu i nie da się wypaść z budynku', () => {
  const p = walk(standAt(ELEVATOR_STOPS.kantor), [KANTOR_SPOT], solids);
  assert.ok(Math.hypot(p.x - KANTOR_SPOT.x, p.z - KANTOR_SPOT.z) < 0.5, 'doszliśmy do sejfu');
  assert.ok(Math.abs(p.y - KANTOR_Y) < 0.01, 'dalej na 18. piętrze');
  const outside = { x: TOWER.x + TOWER.facing * 0, z: TOWER.z + TOWER.facing * (TOWER.d / 2 + 5) };
  const q = walk(p, [outside], solids);
  assert.ok(Math.abs(q.y - KANTOR_Y) < 0.01, 'ściana zatrzymuje, nie spadamy');
  assert.ok(Math.abs(q.z - TOWER.z) < TOWER.d / 2, 'zostajemy w środku');
});
