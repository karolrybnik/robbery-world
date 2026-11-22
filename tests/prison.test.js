import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PRISON, CELL_HOUSE, CELL_SPOT, CELL_YAW, prisonParts, inCell, createCellDoor, setCellDoor,
  SURRENDER, sentence, createSurrender, updateSurrender, lockUp, updateJail,
} from '../src/prison.js';
import { toSolid } from '../src/rooms.js';
import { FAR_LAND, HIGHWAY, BORDER_X } from '../src/fortuna.js';
import { walk } from './walk.js';

const FLOOR = { minX: -200, maxX: 700, minY: -1, maxY: 0, minZ: -200, maxZ: 200 };
const GATE = { x: PRISON.x, z: PRISON.z + PRISON.d / 2 }; // brama w murze
const ROAD = { x: PRISON.x, z: 0 }; // autostrada przed więzieniem
const DOOR = { x: CELL_HOUSE.x, z: CELL_HOUSE.z + CELL_HOUSE.d / 2 }; // drzwi budynku
const start = () => ({ x: CELL_SPOT.x, y: 0, z: CELL_SPOT.z, vy: 0, onGround: true });
const world = (door) => [FLOOR, ...prisonParts().map(toSolid), door.solid];
const route = [{ x: CELL_HOUSE.x, z: CELL_SPOT.z }, { x: CELL_HOUSE.x, z: DOOR.z + 1 }, GATE, ROAD];

// --- gdzie stoi ---

test('więzienie stoi za granicą, przy autostradzie, ale nie na niej', () => {
  assert.ok(PRISON.x - PRISON.w / 2 > BORDER_X + 20, 'daleko od przejścia granicznego');
  assert.ok(PRISON.z + PRISON.d / 2 < -HIGHWAY.width, 'obok drogi, a nie na niej');
  assert.ok(PRISON.z - PRISON.d / 2 > FAR_LAND.minZ, 'na pustkowiu (jest tam ziemia)');
  assert.ok(Math.abs(CELL_HOUSE.z - PRISON.z) + CELL_HOUSE.d / 2 < PRISON.d / 2, 'budynek w środku muru');
});

test('budzimy się w celi, twarzą do kraty', () => {
  assert.ok(inCell(CELL_SPOT));
  assert.ok(!inCell(GATE) && !inCell(DOOR));
  assert.equal(CELL_YAW, Math.PI, 'krata jest od strony +Z, a kamera przy yaw = π patrzy w +Z');
});

// --- krata ---

test('zamknięta krata: nie da się wyjść z celi', () => {
  const door = createCellDoor();
  setCellDoor(door, false);
  const end = walk(start(), route, world(door));
  assert.ok(inCell(end), 'dalej w celi');
});

test('otwarta krata: wychodzimy z celi, z budynku i przez bramę na autostradę', () => {
  const door = createCellDoor();
  setCellDoor(door, false);
  setCellDoor(door, true);
  const end = walk(start(), route, world(door));
  assert.ok(Math.hypot(end.x - ROAD.x, end.z - ROAD.z) < 0.5, `doszliśmy do drogi (${end.x.toFixed(1)}, ${end.z.toFixed(1)})`);
});

test('mur dookoła: bez bramy nie wyjdzie się z podwórka', () => {
  const door = createCellDoor();
  const yard = { x: PRISON.x + 10, y: 0, z: PRISON.z, vy: 0, onGround: true };
  const end = walk(yard, [{ x: PRISON.x + PRISON.w, z: PRISON.z }], world(door));
  assert.ok(end.x < PRISON.x + PRISON.w / 2);
});

// --- poddanie się ---

test('trzeba trzymać G przez chwilę, żeby się poddać', () => {
  let s = createSurrender();
  let done = false;
  for (let t = 0; t < SURRENDER.hold - 0.1; t += 0.1) ({ state: s, surrendered: done } = updateSurrender(s, true, 2, 0.1));
  assert.equal(done, false);
  assert.ok(s.held > 0);
  ({ surrendered: done } = updateSurrender(s, true, 2, 0.2));
  assert.equal(done, true);
});

test('puszczenie G zaczyna od nowa, a bez policji nie ma komu się poddać', () => {
  let s = updateSurrender(createSurrender(), true, 3, 1).state;
  s = updateSurrender(s, false, 3, 0.1).state;
  assert.equal(s.held, 0);
  const alone = updateSurrender(createSurrender(), true, 0, SURRENDER.hold * 2);
  assert.equal(alone.surrendered, false);
  assert.equal(alone.state.held, 0);
});

// --- kara ---

test('im więcej gwiazdek, tym dłużej siedzimy', () => {
  assert.ok(sentence(4) > sentence(1));
  assert.equal(sentence(3), 3 * SURRENDER.perStar);
});

test('po karze krata się otwiera (tylko raz)', () => {
  let jail = lockUp(1);
  let released = 0;
  for (let t = 0; t < SURRENDER.perStar + 2; t += 0.5) {
    const next = updateJail(jail, 0.5);
    jail = next.jail;
    if (next.released) released++;
  }
  assert.equal(released, 1);
  assert.equal(jail.left, 0);
});
