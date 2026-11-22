import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPlayer } from '../src/player.js';
import { toSolid } from '../src/rooms.js';
import { CITY_HALF, SIDEWALK_WIDTH, ROADS, ROOMS, BUILDINGS, POLICE_STATION } from '../src/layout.js';
import {
  VILLA, BASEMENT, BOOKCASE, STAIR_HOLE, GARDEN, POOL, local, villaShell, partitionParts, basementStairs,
  basementParts, hedgeParts, poolRim, cutHole, routeToBase, BED, bedSpawn,
} from '../src/villa.js';
import { insideAt } from '../src/rooms.js';
import { stepPlayer } from '../src/player.js';
import { FURNITURE, BASE_ITEMS } from '../src/villaFurniture.js';
import {
  SECRET_DOOR, createSecretDoor, canUseSecretDoor, toggleSecretDoor, updateSecretDoor,
} from '../src/secretDoor.js';
import { NPC, SIDEWALK_LINES, createPolice, updateNpc } from '../src/npc.js';
import { walk } from './walk.js';

const DT = 1 / 60;
const GROUND = { x: 0, y: -1, z: 0, w: 260, h: 1, d: 260 };
const SPAWN = { x: 0, z: 20 };

function villaSolids(door) {
  const specs = [
    ...cutHole(GROUND, STAIR_HOLE),
    ...villaShell(), ...partitionParts(), ...basementStairs(), ...basementParts(), ...hedgeParts(), ...poolRim(),
    ...[...FURNITURE, ...BASE_ITEMS].filter((item) => item.solid).map(local),
  ];
  return [...specs.map(toSolid), door.solid];
}

function openDoor() {
  const door = createSecretDoor(BOOKCASE.closed, BOOKCASE.open);
  toggleSecretDoor(door, { x: 0, y: 0, z: 0 });
  for (let t = 0; t < SECRET_DOOR.openTime + 0.1; t += DT) updateSecretDoor(door, DT, null);
  return door;
}

const start = (at) => ({ ...createPlayer({ ...at, y: 0 }), onGround: true });

function rect(b) {
  return { minX: b.x - b.w / 2, maxX: b.x + b.w / 2, minZ: b.z - b.d / 2, maxZ: b.z + b.d / 2 };
}
const overlap = (a, b) => a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ;

// --- miejsce willi w mieście ---

test('willa stoi niedaleko miejsca startu', () => {
  const door = routeToBase()[2];
  assert.ok(Math.hypot(door.x - SPAWN.x, door.z - SPAWN.z) < 30);
});

test('ogród willi nie zajmuje ulic, chodników ani innych budynków', () => {
  const garden = { minX: GARDEN.minX - 0.3, maxX: GARDEN.maxX + 0.3, minZ: GARDEN.minZ - 0.3, maxZ: GARDEN.maxZ + 0.3 };
  for (const road of ROADS) {
    const half = SIDEWALK_WIDTH / 2;
    const area = road.axis === 'x'
      ? { minX: -CITY_HALF, maxX: CITY_HALF, minZ: road.at - half, maxZ: road.at + half }
      : { minX: road.at - half, maxX: road.at + half, minZ: -CITY_HALF, maxZ: CITY_HALF };
    assert.ok(!overlap(garden, area), `ogród wchodzi na ulicę ${road.axis}=${road.at}`);
  }
  for (const b of [...ROOMS, ...BUILDINGS]) assert.ok(!overlap(garden, rect(b)), `ogród nachodzi na (${b.x}, ${b.z})`);
  const v = rect(VILLA);
  assert.ok(v.minX > GARDEN.minX && v.maxX < GARDEN.maxX && v.minZ > GARDEN.minZ && v.maxZ < GARDEN.maxZ);
  assert.ok(rect(POLICE_STATION).maxZ <= GARDEN.minZ, 'komisariat stoi za ogrodem');
});

test('przechodnie chodzą chodnikiem obok ogrodu, a nie przez niego', () => {
  for (const line of SIDEWALK_LINES) {
    const [from, to] = line.axis === 'x' ? [GARDEN.minZ, GARDEN.maxZ] : [GARDEN.minX, GARDEN.maxX];
    assert.ok(line.at + NPC.radius < from - 0.3 || line.at - NPC.radius > to + 0.3, `linia ${line.axis}=${line.at}`);
  }
});

test('basen jest w ogrodzie, przed willą', () => {
  assert.ok(POOL.minX > GARDEN.minX && POOL.maxX < GARDEN.maxX && POOL.maxZ < rect(VILLA).minZ);
});

// --- piwnica ---

test('dziura na schody jest w środku willi, a ziemia dookoła zostaje', () => {
  const v = rect(VILLA);
  assert.ok(STAIR_HOLE.minX > v.minX && STAIR_HOLE.maxX < v.maxX && STAIR_HOLE.minZ > v.minZ && STAIR_HOLE.maxZ < v.maxZ);
  const parts = cutHole(GROUND, STAIR_HOLE);
  const area = parts.reduce((sum, p) => sum + p.w * p.d, 0);
  const holeArea = (STAIR_HOLE.maxX - STAIR_HOLE.minX) * (STAIR_HOLE.maxZ - STAIR_HOLE.minZ);
  assert.ok(Math.abs(area - (GROUND.w * GROUND.d - holeArea)) < 1e-6);
  const e = 1e-9; // zaokrąglenia liczb
  const shrink = (r) => ({ minX: r.minX + e, maxX: r.maxX - e, minZ: r.minZ + e, maxZ: r.maxZ - e });
  for (const p of parts) assert.ok(!overlap(shrink(rect(p)), STAIR_HOLE), 'ziemia zasłania dziurę');
});

test('stopnie do piwnicy są na tyle niskie, że schodzi się bez skakania', () => {
  const steps = basementStairs();
  const tops = steps.map((s) => s.y + s.h);
  assert.ok(Math.abs(tops[0] - -0.25) < 1e-9);
  tops.slice(1).forEach((top, i) => assert.ok(Math.abs(tops[i] - top - 0.25) < 1e-9));
  assert.ok(Math.abs(tops[tops.length - 1] - 0.25 - BASEMENT.floor) < 1e-9);
});

test('w piwnicy leżą schowane pieniądze', () => {
  const money = BASE_ITEMS.filter((item) => item.look === 'money');
  assert.ok(money.length >= 3);
  for (const m of money) assert.ok(m.y >= BASEMENT.floor && m.y + m.h <= BASEMENT.ceiling);
});

// --- tajne przejście ---

test('gdy regał stoi na miejscu, do tajnego pokoju nie da się wejść', () => {
  const door = createSecretDoor(BOOKCASE.closed, BOOKCASE.open);
  const route = routeToBase();
  const p = walk(start(route[0]), route.slice(1), villaSolids(door));
  assert.equal(p.y, 0, 'gracz nie powinien zejść do piwnicy');
});

test('po przesunięciu regału przechodzi się od furtki aż do tajnej bazy', () => {
  const door = openDoor();
  const route = routeToBase();
  const p = walk(start(route[0]), route.slice(1), villaSolids(door));
  assert.equal(p.y, BASEMENT.floor);
  const end = route[route.length - 1];
  assert.ok(Math.hypot(p.x - end.x, p.z - end.z) < 0.3);
});

test('z tajnej bazy da się wrócić schodami na górę', () => {
  const door = openDoor();
  const route = routeToBase();
  const solids = villaSolids(door);
  const base = walk(start(route[0]), route.slice(1), solids);
  const p = walk(base, route.slice(3, -1).reverse(), solids);
  assert.equal(p.y, 0);
});

test('regał przesuwa się w ciągu sekundy i przesuwa też swoją przeszkodę', () => {
  const door = createSecretDoor(BOOKCASE.closed, BOOKCASE.open);
  const before = { ...door.solid };
  toggleSecretDoor(door, { x: 0, y: 0, z: 0 });
  updateSecretDoor(door, SECRET_DOOR.openTime / 2, null);
  assert.ok(door.progress > 0.4 && door.progress < 0.6);
  updateSecretDoor(door, SECRET_DOOR.openTime, null);
  assert.equal(door.progress, 1);
  assert.notDeepEqual(door.solid, before);
  assert.deepEqual(door.solid, toSolid(BOOKCASE.open));
});

test('regał działa tylko z bliska i nie z piwnicy', () => {
  const door = createSecretDoor(BOOKCASE.closed, BOOKCASE.open);
  const c = BOOKCASE.closed;
  assert.equal(canUseSecretDoor(door, { x: c.x - 1, y: 0, z: c.z }), true);
  assert.equal(canUseSecretDoor(door, { x: c.x - 5, y: 0, z: c.z }), false);
  assert.equal(canUseSecretDoor(door, { x: c.x, y: BASEMENT.floor, z: c.z }), false);
});

test('regał nie zamyka się na graczu stojącym w przejściu', () => {
  const door = openDoor();
  const c = BOOKCASE.closed;
  const player = { x: c.x, y: 0, z: c.z };
  toggleSecretDoor(door, player);
  assert.equal(door.opening, true, 'nie powinien się zamknąć');
});

// --- policja ---

test('policjant nie bije przez sufit gracza schowanego w piwnicy', () => {
  const at = local({ lx: 0, lz: 0, w: 0, h: 0, d: 0 });
  const officer = { ...createPolice({ x: at.x, z: at.z + 0.5 }, () => 0.5), line: SIDEWALK_LINES[0] };
  const player = { x: at.x, y: BASEMENT.floor, z: at.z };
  let damage = 0;
  let n = officer;
  for (let t = 0; t < 3; t += DT) {
    const r = updateNpc(n, player, DT, [], () => 0.5, true);
    n = r.npc;
    damage += r.damage;
  }
  assert.equal(damage, 0);
});

// --- budzenie się w łóżku ---

test('gra zaczyna się na łóżku w sypialni willi', () => {
  const bed = local(BED);
  const at = bedSpawn();
  assert.ok(Math.abs(at.x - bed.x) < 0.01 && Math.abs(at.z - bed.z) < 0.01);
  assert.equal(at.y, BED.h, 'stoimy na łóżku, a nie w nim');
  assert.ok(FURNITURE.some((item) => item.lx === BED.lx && item.lz === BED.lz && item.solid), 'łóżko jest twarde');
});

test('na łóżku się nie zapadamy, a z łóżka da się zejść i wyjść z willi', () => {
  const solids = villaSolids(createSecretDoor(BOOKCASE.closed, BOOKCASE.open));
  let p = createPlayer(bedSpawn());
  for (let t = 0; t < 1; t += DT) p = stepPlayer(p, { keys: {}, yaw: 0 }, DT, solids, bedSpawn());
  assert.ok(p.onGround);
  assert.ok(Math.abs(p.y - BED.h) < 0.01, `gracz powinien stać na łóżku, a jest na wysokości ${p.y}`);
  const out = insideAt(VILLA, 0, VILLA.d / 2 + 2);
  p = walk(p, [insideAt(VILLA, BED.lx, -2), insideAt(VILLA, 0, 0), insideAt(VILLA, 0, 6), out], solids);
  assert.equal(p.y, 0);
  assert.ok(Math.hypot(p.x - out.x, p.z - out.z) < 0.5, 'gracz powinien wyjść przed willę');
});
