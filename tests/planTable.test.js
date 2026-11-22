import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASEMENT, PLAN_TABLE, local, nearPlanTable } from '../src/villa.js';
import { BASE_ITEMS } from '../src/villaFurniture.js';
import { createWanted, raiseAlarm, addCrime, WANTED } from '../src/wanted.js';

const table = local(PLAN_TABLE);
const next = (y) => ({ x: table.x, y, z: table.z + table.d / 2 + 0.5 }); // pół metra od krawędzi stołu

test('stół z planem stoi w piwnicy i jest twardy (nie da się przez niego przejść)', () => {
  const item = BASE_ITEMS.find((i) => i.lx === PLAN_TABLE.lx && i.lz === PLAN_TABLE.lz && i.w === PLAN_TABLE.w);
  assert.ok(item, 'brak stołu w wyposażeniu bazy');
  assert.equal(item.y, BASEMENT.floor);
  assert.equal(item.solid, true);
});

test('stołu można użyć tylko stojąc obok niego w tajnej bazie', () => {
  assert.equal(nearPlanTable(next(BASEMENT.floor)), true);
  assert.equal(nearPlanTable(next(0)), false, 'na parterze willi stołu nie ma');
  assert.equal(nearPlanTable({ x: table.x + 5, y: BASEMENT.floor, z: table.z }), false, 'za daleko');
});

test('po zgubieniu policji nowe przestępstwo znowu daje gwiazdki', () => {
  const chased = raiseAlarm(createWanted(), WANTED.max);
  assert.equal(chased.level, WANTED.max);
  const reset = createWanted(); // to robi kliknięcie przy stole
  assert.equal(reset.level, 0);
  assert.equal(addCrime(reset, 'gunshot', false).level, 1);
});
