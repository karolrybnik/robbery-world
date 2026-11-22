import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PUNCH, findPunchTarget } from '../src/combat.js';
import { NPC, SIDEWALK_LINES, createNpc, hitNpc, updateNpc } from '../src/npc.js';

const FLOOR = { minX: -100, maxX: 100, minY: -1, maxY: 0, minZ: -100, maxZ: 100 };
const PLAYER = { x: 0, z: 0 }; // patrzy prosto, czyli w stronę -Z (yaw = 0)
const DT = 1 / 60;

function seeded(seed = 1) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function npcAt(kind, x, z, extra = {}) {
  return { ...createNpc(kind, seeded()), x, z, line: SIDEWALK_LINES[0], target: { x, z }, ...extra };
}

function simulate(npc, player, seconds, rng = seeded()) {
  let n = npc;
  let damage = 0;
  for (let t = 0; t < seconds; t += DT) {
    const r = updateNpc(n, player, DT, [FLOOR], rng);
    n = r.npc;
    damage += r.damage;
  }
  return { npc: n, damage };
}

// --- kogo trafiamy ---

test('trafiamy przechodnia, który stoi blisko na wprost', () => {
  assert.equal(findPunchTarget([npcAt('calm', 0, -1.2)], PLAYER, 0), 0);
});

test('nie trafiamy kogoś za plecami', () => {
  assert.equal(findPunchTarget([npcAt('calm', 0, 1.2)], PLAYER, 0), -1);
});

test('nie trafiamy kogoś za daleko', () => {
  assert.equal(findPunchTarget([npcAt('calm', 0, -(PUNCH.reach + 0.5))], PLAYER, 0), -1);
});

test('nie trafiamy kogoś stojącego z boku', () => {
  assert.equal(findPunchTarget([npcAt('calm', 1.2, 0)], PLAYER, 0), -1);
});

test('po obróceniu się trafiamy tego z boku', () => {
  assert.equal(findPunchTarget([npcAt('calm', -1.2, 0)], PLAYER, Math.PI / 2), 0);
});

test('z kilku trafiamy najbliższego', () => {
  const npcs = [npcAt('calm', 0, -1.6), npcAt('calm', 0.2, -1)];
  assert.equal(findPunchTarget(npcs, PLAYER, 0), 1);
});

test('leżącego po nokaucie nie da się trafić', () => {
  assert.equal(findPunchTarget([npcAt('calm', 0, -1, { mode: 'down' })], PLAYER, 0), -1);
});

// --- co się dzieje po ciosie ---

test('cios zabiera zdrowie i odpycha przechodnia', () => {
  const n = hitNpc(npcAt('calm', 0, -1), PUNCH.damage, PLAYER, [FLOOR]);
  assert.equal(n.health, NPC.maxHealth - PUNCH.damage);
  assert.ok(n.z < -1.5, `z = ${n.z}`);
  assert.ok(n.hurt > 0);
});

test('ściana za przechodniem blokuje odrzut', () => {
  const wall = { minX: -5, maxX: 5, minY: 0, maxY: 3, minZ: -2, maxZ: -1.4 };
  const n = hitNpc(npcAt('calm', 0, -1), PUNCH.damage, PLAYER, [FLOOR, wall]);
  assert.equal(n.z, -1);
});

test('spokojny po ciosie ucieka', () => {
  const hit = hitNpc(npcAt('calm', 0, -1), PUNCH.damage, PLAYER, [FLOOR]);
  assert.equal(hit.mode, 'flee');
  const { npc, damage } = simulate(hit, PLAYER, 1);
  assert.ok(npc.z < hit.z - 2, 'powinien się oddalać');
  assert.equal(damage, 0);
});

test('spokojny po chwili przestaje uciekać i znów spaceruje', () => {
  const hit = hitNpc(npcAt('calm', 0, -1), PUNCH.damage, PLAYER, [FLOOR]);
  const { npc } = simulate(hit, PLAYER, NPC.fleeTime + 0.5);
  assert.equal(npc.mode, 'walk');
});

test('agresywny po ciosie goni', () => {
  const hit = hitNpc(npcAt('aggressive', 0, -1), PUNCH.damage, PLAYER, [FLOOR]);
  assert.equal(hit.mode, 'chase');
});

test('3 ciosy to nokaut', () => {
  let n = npcAt('aggressive', 0, -1);
  for (let i = 0; i < 3; i++) n = hitNpc(n, PUNCH.damage, PLAYER, [FLOOR]);
  assert.equal(n.mode, 'down');
});

test('leżący nie bije i się nie rusza', () => {
  const down = npcAt('aggressive', 0, -1, { mode: 'down', timer: NPC.downTime, health: 0 });
  const { npc, damage } = simulate(down, PLAYER, 2);
  assert.equal(damage, 0);
  assert.equal(npc.x, 0);
  assert.equal(npc.z, -1);
});

test('po nokaucie przechodzień pojawia się gdzie indziej, zdrowy i z dala od gracza', () => {
  const down = npcAt('aggressive', 0, -1, { mode: 'down', timer: NPC.downTime, health: 0 });
  const { npc } = simulate(down, PLAYER, NPC.downTime + 0.1);
  assert.equal(npc.mode, 'walk');
  assert.equal(npc.health, NPC.maxHealth);
  assert.equal(npc.kind, 'aggressive');
  assert.ok(Math.hypot(npc.x - PLAYER.x, npc.z - PLAYER.z) >= 25);
});
