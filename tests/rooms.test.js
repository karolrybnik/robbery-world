import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roomParts, toSolid, insideAt, DOOR, WALL } from '../src/rooms.js';
import { createPlayer, stepPlayer, SETTINGS } from '../src/player.js';

const FLOOR = { minX: -50, maxX: 50, minY: -1, maxY: 0, minZ: -50, maxZ: 50 };
const SPAWN = { x: 0, y: 0, z: 0 };

function walk(start, keys, seconds, solids, yaw = 0) {
  let p = { ...createPlayer(start), onGround: true };
  const input = { keys: { forward: false, back: false, left: false, right: false, jump: false, run: false, ...keys }, yaw };
  for (let t = 0; t < seconds; t += 1 / 60) p = stepPlayer(p, input, 1 / 60, solids, SPAWN);
  return p;
}

const room = { x: 0, z: 0, w: 10, d: 8, h: 4, facing: 1 }; // drzwi od strony +Z
const solids = () => [FLOOR, ...roomParts(room).map(toSolid)];

test('toSolid liczy granice klocka', () => {
  assert.deepEqual(toSolid({ x: 1, y: 2, z: 3, w: 4, h: 5, d: 6 }), {
    minX: -1, maxX: 3, minY: 2, maxY: 7, minZ: 0, maxZ: 6,
  });
});

test('budynek ma 7 części: 4 ściany (przód w 3 kawałkach) i dach', () => {
  const parts = roomParts(room);
  assert.equal(parts.length, 7);
  const roof = parts.find((p) => p.y === room.h);
  assert.ok(roof, 'brak dachu');
});

test('w drzwiach jest wolne przejście szerokości DOOR.width', () => {
  const front = roomParts(room).filter((p) => p.y === 0 && p.d === WALL && p.z > 0);
  assert.equal(front.length, 2);
  const [left, right] = front.sort((a, b) => a.x - b.x);
  const gap = right.x - right.w / 2 - (left.x + left.w / 2);
  assert.ok(Math.abs(gap - DOOR.width) < 1e-9, `przerwa = ${gap}`);
  assert.ok(gap > SETTINGS.radius * 2, 'gracz się nie zmieści');
});

test('gracz wchodzi do środka przez drzwi', () => {
  const p = walk({ x: 0, y: 0, z: 8 }, { forward: true }, 3, solids());
  const inner = room.d / 2 - WALL;
  assert.ok(p.z < inner && p.z > -inner, `z = ${p.z}`);
});

test('ściana obok drzwi zatrzymuje gracza', () => {
  const p = walk({ x: 3.5, y: 0, z: 8 }, { forward: true }, 3, solids());
  assert.ok(p.z >= room.d / 2 + SETTINGS.radius - 1e-9, `z = ${p.z}`);
});

test('z budynku z drzwiami na północ też da się wyjść drzwiami', () => {
  const north = { ...room, facing: -1 };
  const s = [FLOOR, ...roomParts(north).map(toSolid)];
  const p = walk({ x: 0, y: 0, z: 0 }, { forward: true }, 3, s); // yaw 0 = idziemy na -Z
  assert.ok(p.z < -north.d / 2, `z = ${p.z}`);
});

test('insideAt: dodatnie lz jest zawsze bliżej drzwi', () => {
  assert.deepEqual(insideAt({ x: 5, z: 10, facing: 1 }, 1, 2), { x: 6, z: 12 });
  assert.deepEqual(insideAt({ x: 5, z: 10, facing: -1 }, 1, 2), { x: 6, z: 8 });
});
