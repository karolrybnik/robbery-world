import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HALL_DOOR, freeSpot, landing } from '../src/hall18.js';
import { SPAWN, closeTo, closestOnSegment, createWalls, insidePolygon, slide, stepWalker, toPoints } from '../src/marokoMap.js';
import { STAIRS_AT } from '../src/orzepowicka18.js';
import { createPlayer } from '../src/player.js';
import { withPumptrack } from '../src/pumptrack.js';
import { createFleet, groupModels } from '../src/scooterFleet.js';
import { SCOOTERS } from '../src/scooterTypes.js';
import { DOOR, atDoor, exitFrom, outside } from '../src/studio.js';

const map = withPumptrack(JSON.parse(readFileSync('assets/maps/maroko-nowiny.json', 'utf8')));
const walls = createWalls(map);
const keys = { forward: true, back: false, left: false, right: false, jump: false, run: false };
const block = toPoints(map.buildings.find((b) => b.design === 'orzepowicka18').p);

test('drzwi 18A są na ścianie bloku, tam gdzie narysowana klatka, i blisko startu', () => {
  const [a, b] = [block[3], block[0]]; // ściana od ulicy
  const c = closestOnSegment(HALL_DOOR.x, HALL_DOOR.z, ...a, ...b);
  assert.ok(Math.hypot(c.x - HALL_DOOR.x, c.z - HALL_DOOR.z) < 0.1);
  const length = Math.hypot(a[0] - b[0], a[1] - b[1]);
  const along = Math.hypot(HALL_DOOR.x - a[0], HALL_DOOR.z - a[1]);
  assert.ok(Math.abs(along - (STAIRS_AT * length - 0.4)) < 0.1, `${along}`);
  assert.ok(Math.hypot(HALL_DOOR.x - SPAWN.x, HALL_DOOR.z - SPAWN.z) < 8);
});

test('idąc prosto w drzwi, wchodzi się do klatki (a nie do studia), a po wyjściu nie wchodzi się z powrotem', () => {
  const start = outside(5, HALL_DOOR);
  let player = { ...createPlayer({ ...start, y: 0 }), onGround: true };
  const yaw = exitFrom(HALL_DOOR).yaw - Math.PI;
  for (let i = 0; i < 180 && !atDoor(player, HALL_DOOR); i++) player = stepWalker(player, { keys, yaw, pitch: 0 }, 1 / 60, walls);
  assert.ok(atDoor(player, HALL_DOOR) && !atDoor(player));
  assert.ok(!atDoor(DOOR, HALL_DOOR) && !atDoor(SPAWN, HALL_DOOR) && !atDoor(exitFrom(HALL_DOOR), HALL_DOOR));
});

test('kliknięcie w wolne miejsce zostaje, a w dach albo drzewo przesuwa się obok', () => {
  const road = { x: SPAWN.x, z: SPAWN.z };
  assert.deepEqual(freeSpot(road, map, walls), road);
  for (const [x, z] of [[-168, -110], ...toPoints(map.trees).slice(0, 5), ...map.buildings.filter((_, i) => i % 150 === 0).map((b) => b.p)]) {
    const spot = landing({ x, z }, map, walls);
    assert.ok(spot, `${x}, ${z}`);
    assert.ok(!closeTo(spot.x, spot.z, walls, 1) && Math.hypot(spot.x - x, spot.z - z) <= 60);
    assert.ok(!map.buildings.some((b) => insidePolygon(spot.x, spot.z, toPoints(b.p))));
    const ahead = slide(spot, -Math.sin(spot.heading) * 5, -Math.cos(spot.heading) * 5, walls);
    assert.ok(Math.hypot(ahead.x - spot.x, ahead.z - spot.z) > 2, 'nie stoi przodem do ściany');
  }
});

test('poza dzielnicą nie ma teleportu', () => {
  for (const point of [{ x: 9000, z: 0 }, { x: -1089, z: 1938 }, { x: -4000, z: 3000 }]) assert.equal(landing(point, map, walls), null);
});

test('do wyboru są wszystkie e-crossy i hulajnogi, każdy pojazd raz', () => {
  const { ecross, scooter } = groupModels(createFleet().map((s) => s.model));
  assert.equal(ecross.length, 3);
  assert.deepEqual([...ecross, ...scooter].sort(), Object.keys(SCOOTERS).sort());
  assert.ok(ecross.every((m) => SCOOTERS[m].ecross) && !scooter.some((m) => SCOOTERS[m].ecross));
});
