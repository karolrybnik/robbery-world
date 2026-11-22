import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SETTINGS, createPlayer, stepPlayer } from '../src/player.js';
import { BUILDINGS, ROOMS } from '../src/layout.js';
import { toSolid } from '../src/rooms.js';
import {
  STAIRS, FLIGHT_RISE, STAIRWELL_SIZE, flightCount, stairwellOf, blockParts, stairwellWalls, stairParts, routeToRoof,
} from '../src/stairwell.js';
import { nearestRoadPoint, roadRoute } from '../src/roads.js';
import { walk } from './walk.js';

const FLOOR = { minX: -200, maxX: 200, minY: -1, maxY: 0, minZ: -200, maxZ: 200 };
const DT = 1 / 60;
const STAIR_BLOCKS = BUILDINGS.filter((b) => b.stairs);
const name = (b) => `blok (${b.x}, ${b.z})`;

function solidsOf(b) {
  return [FLOOR, ...[...blockParts(b), ...stairwellWalls(b), ...stairParts(b)].map(toSolid)];
}

test('na niski stopień wchodzi się samemu, bez skakania', () => {
  const step = { minX: -1, maxX: 1, minY: 0, maxY: 0.25, minZ: -3, maxZ: -1 };
  let p = { ...createPlayer({ x: 0, y: 0, z: 0 }), onGround: true };
  for (let t = 0; t < 0.6; t += DT) p = stepPlayer(p, { keys: { forward: true }, yaw: 0 }, DT, [FLOOR, step], p);
  assert.ok(p.z < -1.5, `nie wszedł: z = ${p.z}`);
  assert.equal(p.y, 0.25);
});

test('na wysoką skrzynkę nie wchodzi się bez skoku', () => {
  const box = { minX: -1, maxX: 1, minY: 0, maxY: 0.6, minZ: -3, maxZ: -1 };
  let p = { ...createPlayer({ x: 0, y: 0, z: 0 }), onGround: true };
  for (let t = 0; t < 0.6; t += DT) p = stepPlayer(p, { keys: { forward: true }, yaw: 0 }, DT, [FLOOR, box], p);
  assert.ok(p.z > -1 + SETTINGS.radius - 1e-9, `przeszedł przez skrzynkę: z = ${p.z}`);
  assert.equal(p.y, 0);
});

test('stopnie są na tyle niskie, że wchodzi się po nich samemu', () => {
  assert.ok(STAIRS.stepHeight <= SETTINGS.stepHeight);
});

test('są bloki z klatką schodową, a ich wysokość pasuje do liczby biegów schodów', () => {
  assert.ok(STAIR_BLOCKS.length >= 3);
  for (const b of STAIR_BLOCKS) {
    assert.ok(Math.abs(flightCount(b) * FLIGHT_RISE - b.h) < 1e-9, `${name(b)}: wysokość ${b.h}`);
  }
});

test('klatka i reszta bloku zajmują dokładnie cały blok', () => {
  for (const b of STAIR_BLOCKS) {
    const parts = [...blockParts(b), { ...stairwellOf(b), y: 0 }];
    const area = parts.reduce((sum, p) => sum + p.w * p.d, 0);
    assert.ok(Math.abs(area - b.w * b.d) < 1e-9, `${name(b)}: pole ${area}`);
    for (const p of parts) {
      assert.ok(p.x - p.w / 2 >= b.x - b.w / 2 - 1e-9 && p.x + p.w / 2 <= b.x + b.w / 2 + 1e-9, `${name(b)} wystaje w bok`);
      assert.ok(p.z - p.d / 2 >= b.z - b.d / 2 - 1e-9 && p.z + p.d / 2 <= b.z + b.d / 2 + 1e-9, `${name(b)} wystaje`);
    }
    assert.ok(b.w > STAIRWELL_SIZE.w + 2 && b.d > STAIRWELL_SIZE.d + 2, `${name(b)} za mały na klatkę`);
  }
});

test('przed drzwiami klatki jest wolne miejsce (żaden budynek nie zasłania wejścia)', () => {
  for (const b of STAIR_BLOCKS) {
    const door = routeToRoof(b)[0];
    for (const other of [...ROOMS, ...BUILDINGS]) {
      const inside = Math.abs(door.x - other.x) < other.w / 2 + 1 && Math.abs(door.z - other.z) < other.d / 2 + 1;
      assert.ok(!inside, `${name(b)}: wejście zasłania budynek (${other.x}, ${other.z})`);
    }
  }
});

test('po schodach każdego bloku da się wejść z ulicy na sam dach', () => {
  for (const b of STAIR_BLOCKS) {
    const route = routeToRoof(b);
    const start = { ...createPlayer({ ...route[0], y: 0 }), onGround: true };
    const p = walk(start, route.slice(1), solidsOf(b));
    assert.ok(Math.abs(p.y - b.h) < 1e-6, `${name(b)}: doszedł tylko na ${p.y.toFixed(2)} m z ${b.h} m`);
  }
});

test('z dachu da się zejść schodami z powrotem na ulicę', () => {
  const b = STAIR_BLOCKS[0];
  const route = routeToRoof(b);
  const solids = solidsOf(b);
  const top = walk({ ...createPlayer({ ...route[0], y: 0 }), onGround: true }, route.slice(1), solids);
  const p = walk(top, route.slice(0, -1).reverse(), solids);
  assert.equal(p.y, 0);
  assert.ok(Math.hypot(p.x - route[0].x, p.z - route[0].z) < 0.3);
});

test('radiowóz jedzie między równoległymi ulicami przez najbliższą przecznicę', () => {
  // z dalekiej północy na daleki zachód: przez ulicę z = -70, a nie przez środek miasta
  const route = roadRoute(nearestRoadPoint({ x: -40, z: -95 }), nearestRoadPoint({ x: -80, z: -90 }));
  assert.deepEqual(route, [{ x: -40, z: -70 }, { x: -80, z: -70 }, { x: -80, z: -90 }]);
});
