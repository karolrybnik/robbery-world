import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NPC, POLICE, SIDEWALK_LINES, createNpc, createPolice, hitNpc, updateNpc } from '../src/npc.js';
import { SETTINGS } from '../src/player.js';
import { PUNCH } from '../src/combat.js';

const FLOOR = { minX: -100, maxX: 100, minY: -1, maxY: 0, minZ: -100, maxZ: 100 };
const DT = 1 / 60;

function seeded(seed = 1) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function officer(x, z, extra = {}) {
  return { ...createPolice({ x, z }, seeded()), line: SIDEWALK_LINES[0], ...extra };
}

function simulate(npc, player, seconds, alert) {
  let n = npc;
  let damage = 0;
  const rng = seeded();
  for (let t = 0; t < seconds; t += DT) {
    const r = updateNpc(n, player, DT, [FLOOR], rng, alert);
    n = r.npc;
    damage += r.damage;
  }
  return { npc: n, damage };
}

test('policjant pojawia się we wskazanym miejscu i od razu goni', () => {
  const p = createPolice({ x: 20, z: 6.4 }, seeded());
  assert.equal(p.kind, 'police');
  assert.equal(p.x, 20);
  assert.equal(p.z, 6.4);
  assert.equal(p.mode, 'chase');
  assert.equal(p.health, POLICE.maxHealth);
});

test('poszukiwanego gracza policja goni nawet z bardzo daleka', () => {
  const { npc } = simulate(officer(0, 0), { x: 0, z: 60 }, 2, true);
  assert.equal(npc.mode, 'chase');
  assert.ok(npc.z > 9, `z = ${npc.z}`);
});

test('policjant biega szybciej, niż gracz chodzi, ale wolniej, niż biegnie', () => {
  assert.ok(POLICE.chaseSpeed > SETTINGS.walkSpeed);
  assert.ok(POLICE.chaseSpeed < SETTINGS.runSpeed);
  assert.ok(POLICE.chaseSpeed > NPC.chaseSpeed);
});

test('policjant bije mocniej niż agresywny przechodzień', () => {
  const { damage } = simulate(officer(0, 0), { x: 0, z: 1 }, 0.5, true);
  assert.equal(damage, POLICE.damage);
  assert.ok(POLICE.damage > NPC.damage);
});

test('gdy gracz nie jest poszukiwany, policjant przestaje gonić', () => {
  const { npc, damage } = simulate(officer(0, 0), { x: 0, z: 1 }, 1, false);
  assert.equal(npc.mode, 'walk');
  assert.equal(damage, 0);
});

test('spokojny i agresywny nie gonią z daleka tylko dlatego, że gracz jest poszukiwany', () => {
  const rng = seeded();
  const calm = { ...createNpc('calm', rng), x: 0, z: 0, target: { x: 0, z: -5 } };
  const angry = { ...createNpc('aggressive', rng), x: 0, z: 0, target: { x: 0, z: -5 } };
  assert.equal(simulate(calm, { x: 0, z: 60 }, 1, true).npc.mode, 'walk');
  assert.equal(simulate(angry, { x: 0, z: 60 }, 1, true).npc.mode, 'walk');
});

test('policjanta trzeba uderzyć 5 razy, żeby go znokautować', () => {
  let p = officer(0, -1);
  for (let i = 0; i < 4; i++) p = hitNpc(p, PUNCH.damage, { x: 0, z: 0 }, [FLOOR]);
  assert.equal(p.mode, 'chase');
  p = hitNpc(p, PUNCH.damage, { x: 0, z: 0 }, [FLOOR]);
  assert.equal(p.mode, 'down');
});
