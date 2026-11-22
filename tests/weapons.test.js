import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  WEAPONS, START_AMMO, START_MONEY, createInventory, selectSlot, cycleWeapon, currentWeapon, hasAmmo, useAmmo, ammoOf,
} from '../src/weapons.js';
import { PUNCH, aimDirection, findPunchTarget, findShotTarget } from '../src/combat.js';
import { NPC, SIDEWALK_LINES, createNpc, scareNpc } from '../src/npc.js';
import { crimeStars } from '../src/wanted.js';

const EYE = { x: 0, y: 1.6, z: 0 };
const FORWARD = aimDirection(0, 0); // patrzymy prosto, w stronę -Z
const FLOOR = { minX: -100, maxX: 100, minY: -1, maxY: 0, minZ: -100, maxZ: 100 };

function npcAt(kind, x, z, extra = {}) {
  return { ...createNpc(kind, Math.random), x, z, line: SIDEWALK_LINES[0], target: { x, z }, ...extra };
}

// --- ekwipunek ---

test('na start w ekwipunku są pięści, nóż i pistolet', () => {
  assert.deepEqual(createInventory().owned, ['fists', 'knife', 'pistol']);
});

test('na start: pięści w ręce, 200 naboi do pistoletu i 200 $', () => {
  const inv = createInventory();
  assert.equal(inv.selected, 'fists');
  assert.equal(ammoOf(inv, 'pistol'), 200);
  assert.equal(START_AMMO, 200);
  assert.equal(inv.money, 200);
  assert.equal(START_MONEY, 200);
});

test('klawisze 1, 2, 3 wybierają broń, a inne nic nie zmieniają', () => {
  const inv = createInventory();
  assert.equal(selectSlot(inv, 1).selected, 'knife');
  assert.equal(selectSlot(inv, 2).selected, 'pistol');
  assert.equal(selectSlot(inv, 0).selected, 'fists');
  assert.equal(selectSlot(inv, 7).selected, 'fists');
});

test('kółko myszy przełącza broń w kółko, w obie strony', () => {
  const inv = createInventory();
  assert.equal(cycleWeapon(inv, 1).selected, 'knife');
  assert.equal(cycleWeapon(cycleWeapon(cycleWeapon(inv, 1), 1), 1).selected, 'fists');
  assert.equal(cycleWeapon(inv, -1).selected, 'pistol');
});

test('każdy strzał zużywa 1 nabój, a bez naboi nie da się strzelić', () => {
  let inv = { ...createInventory(), selected: 'pistol', ammo: { pistol: 2 } };
  inv = useAmmo(inv);
  assert.equal(ammoOf(inv, 'pistol'), 1);
  assert.equal(hasAmmo(inv), true);
  inv = useAmmo(inv);
  assert.equal(hasAmmo(inv), false);
  assert.equal(ammoOf(useAmmo(inv), 'pistol'), 0);
});

test('nóż bije mocniej niż pięść i ma dłuższy zasięg', () => {
  assert.ok(WEAPONS.knife.damage > WEAPONS.fists.damage);
  assert.ok(WEAPONS.knife.reach > WEAPONS.fists.reach);
  assert.equal(currentWeapon(selectSlot(createInventory(), 1)), WEAPONS.knife);
});

test('nożem sięgamy dalej niż pięścią', () => {
  const npc = [npcAt('calm', 0, -2)];
  assert.equal(findPunchTarget(npc, { x: 0, z: 0 }, 0, PUNCH), -1);
  assert.equal(findPunchTarget(npc, { x: 0, z: 0 }, 0, WEAPONS.knife), 0);
});

// --- strzelanie ---

test('celowanie: prosto, w bok i w górę', () => {
  const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);
  close(FORWARD.z, -1);
  close(aimDirection(Math.PI / 2, 0).x, -1);
  assert.ok(aimDirection(0, 0.5).y > 0);
});

test('strzał trafia przechodnia na wprost, nawet daleko', () => {
  const shot = findShotTarget([npcAt('calm', 0, -30)], EYE, FORWARD, WEAPONS.pistol.range, [FLOOR]);
  assert.equal(shot.index, 0);
  assert.ok(Math.abs(shot.distance - (30 - 0.35)) < 1e-6);
});

test('strzał obok przechodnia nie trafia', () => {
  const shot = findShotTarget([npcAt('calm', 2, -10)], EYE, FORWARD, WEAPONS.pistol.range, [FLOOR]);
  assert.equal(shot.index, -1);
});

test('ściana zatrzymuje pocisk', () => {
  const wall = { minX: -5, maxX: 5, minY: 0, maxY: 3, minZ: -6, maxZ: -5 };
  const shot = findShotTarget([npcAt('calm', 0, -10)], EYE, FORWARD, WEAPONS.pistol.range, [FLOOR, wall]);
  assert.equal(shot.index, -1);
  assert.ok(Math.abs(shot.distance - 5) < 1e-6);
});

test('pocisk ma ograniczony zasięg', () => {
  const far = WEAPONS.pistol.range + 10;
  const shot = findShotTarget([npcAt('calm', 0, -far)], EYE, FORWARD, WEAPONS.pistol.range, [FLOOR]);
  assert.equal(shot.index, -1);
  assert.equal(shot.distance, WEAPONS.pistol.range);
});

test('trafiamy bliższego z dwóch przechodniów w jednej linii', () => {
  const npcs = [npcAt('calm', 0, -20), npcAt('aggressive', 0, -8)];
  assert.equal(findShotTarget(npcs, EYE, FORWARD, 60, [FLOOR]).index, 1);
});

test('strzał w ziemię zatrzymuje się na ziemi', () => {
  const down = aimDirection(0, -Math.PI / 4);
  const shot = findShotTarget([], EYE, down, 60, [FLOOR]);
  assert.ok(Math.abs(shot.distance - 1.6 * Math.SQRT2) < 1e-6);
});

test('leżącego nie da się trafić z pistoletu', () => {
  const shot = findShotTarget([npcAt('calm', 0, -5, { mode: 'down' })], EYE, FORWARD, 60, [FLOOR]);
  assert.equal(shot.index, -1);
});

// --- skutki strzału ---

test('strzał w mieście daje co najmniej 1 gwiazdkę', () => {
  assert.equal(crimeStars(0, 'gunshot', false), 1);
  assert.equal(crimeStars(2, 'gunshot', false), 2);
});

test('huk strzału płoszy spokojnych, ale nie agresywnych ani policji', () => {
  assert.equal(scareNpc(npcAt('calm', 0, 0)).mode, 'flee');
  assert.equal(scareNpc(npcAt('calm', 0, 0)).timer, NPC.fleeTime);
  assert.equal(scareNpc(npcAt('aggressive', 0, 0)).mode, 'walk');
  assert.equal(scareNpc(npcAt('police', 0, 0, { mode: 'chase' })).mode, 'chase');
  assert.equal(scareNpc(npcAt('calm', 0, 0, { mode: 'down' })).mode, 'down');
});
