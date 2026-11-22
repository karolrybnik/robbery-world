import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NPC, SIDEWALK_LINES, createNpc, updateNpc, pointOnLine, hitNpc } from '../src/npc.js';
import { ROOMS, BUILDINGS, CITY_HALF } from '../src/layout.js';

const FLOOR = { minX: -100, maxX: 100, minY: -1, maxY: 0, minZ: -100, maxZ: 100 };
const DT = 1 / 60;

// Przewidywalne "losowanie" do testów.
function seeded(seed = 1) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function npcAt(kind, x, z, extra = {}) {
  const line = SIDEWALK_LINES[0];
  return { ...createNpc(kind, seeded()), x, z, line, target: { x, z: z - 10 }, ...extra };
}

function simulate(npc, player, seconds, solids = [FLOOR], rng = seeded()) {
  let n = npc;
  let damage = 0;
  for (let t = 0; t < seconds; t += DT) {
    const r = updateNpc(n, player, DT, solids, rng);
    n = r.npc;
    damage += r.damage;
  }
  return { npc: n, damage };
}

test('linie chodników nie przechodzą przez żaden budynek', () => {
  for (const b of [...ROOMS, ...BUILDINGS]) {
    for (const line of SIDEWALK_LINES) {
      const across = line.axis === 'x' ? [b.z - b.d / 2, b.z + b.d / 2] : [b.x - b.w / 2, b.x + b.w / 2];
      const inside = line.at + NPC.radius > across[0] && line.at - NPC.radius < across[1];
      assert.ok(!inside, `linia ${line.axis}=${line.at} przechodzi przez ${b.sign ?? `blok (${b.x}, ${b.z})`}`);
    }
  }
});

test('punkty na chodniku są w środku miasta', () => {
  const rng = seeded(7);
  for (let i = 0; i < 200; i++) {
    const p = pointOnLine(SIDEWALK_LINES[i % SIDEWALK_LINES.length], rng);
    assert.ok(Math.abs(p.x) < CITY_HALF && Math.abs(p.z) < CITY_HALF);
  }
});

test('agresywni nie pojawiają się blisko startu gracza', () => {
  const rng = seeded(3);
  const start = { x: 0, z: 20 };
  for (let i = 0; i < 50; i++) {
    const n = createNpc('aggressive', rng, start);
    assert.ok(Math.hypot(n.x - start.x, n.z - start.z) >= 25);
  }
});

test('spokojny przechodzień idzie do celu', () => {
  const { npc } = simulate(npcAt('calm', 0, 0), { x: 50, z: 50 }, 2);
  assert.ok(npc.z < -2, `z = ${npc.z}`);
});

test('spokojny przechodzień nie goni i nie bije gracza, nawet tuż obok', () => {
  const { npc, damage } = simulate(npcAt('calm', 0, 0), { x: 0.5, z: 0 }, 3);
  assert.equal(npc.mode, 'walk');
  assert.equal(damage, 0);
});

test('agresywny nie bije bez powodu, nawet gdy gracz stoi tuż obok', () => {
  const { npc, damage } = simulate(npcAt('aggressive', 0, 0), { x: 0, z: 1 }, 3);
  assert.equal(npc.mode, 'walk');
  assert.equal(damage, 0);
});

test('uderzony agresywny goni gracza i oddaje', () => {
  const hit = hitNpc(npcAt('aggressive', 0, 0), 5, { x: 0, z: 8 }, [FLOOR]);
  assert.equal(hit.mode, 'chase');
  const { npc } = simulate(hit, { x: 0, z: 8 }, 0.5);
  assert.ok(npc.z > 1, 'powinien iść w stronę gracza');
});

test('agresywny bije raz na sekundę, gdy stoi przy graczu', () => {
  const player = { x: 0, z: 1 };
  const { damage } = simulate(npcAt('aggressive', 0, 0, { mode: 'chase' }), player, 2.5);
  assert.equal(damage, NPC.damage * 3); // ciosy w 0 s, 1 s i 2 s
});

test('agresywny przestaje gonić, gdy gracz ucieknie daleko', () => {
  const chasing = npcAt('aggressive', 0, 0, { mode: 'chase' });
  const { npc } = simulate(chasing, { x: 0, z: 40 }, 0.1);
  assert.equal(npc.mode, 'walk');
});

test('ściana zatrzymuje przechodnia, a on wybiera nowy cel', () => {
  const wall = { minX: -5, maxX: 5, minY: 0, maxY: 3, minZ: -2, maxZ: -1 };
  const start = npcAt('calm', 0, 0);
  const { npc } = simulate(start, { x: 50, z: 50 }, 3, [FLOOR, wall]);
  assert.ok(npc.z > -1 + NPC.radius - 1e-9 || npc.x > 5 || npc.x < -5, 'przeszedł przez ścianę');
  assert.notDeepEqual(npc.target, start.target);
});

test('po dojściu do celu przechodzień wybiera nowy cel na chodniku', () => {
  const start = npcAt('calm', 0, 0, { target: { x: 0, z: -0.5 } });
  const { npc } = simulate(start, { x: 50, z: 50 }, 1);
  const onSomeLine = SIDEWALK_LINES.some((l) =>
    l.axis === 'x' ? Math.abs(npc.target.z - l.at) < 1e-9 : Math.abs(npc.target.x - l.at) < 1e-9,
  );
  assert.ok(onSomeLine, JSON.stringify(npc.target));
});

// --- ciosy przez ściany ---
// Ściana grubości 0,3 m między przechodniem (z = 0,5) a graczem (z = -0,5): odległość 1 m, czyli w zasięgu pięści.
const THIN_WALL = { minX: -5, maxX: 5, minY: 0, maxY: 3, minZ: -0.15, maxZ: 0.15 };

test('chuligan nie bije przez ścianę, nawet gdy stoi tuż za nią', () => {
  const r = simulate(npcAt('aggressive', 0, 0.5, { mode: 'chase' }), { x: 0, z: -0.5 }, 3, [FLOOR, THIN_WALL]);
  assert.equal(r.damage, 0);
});

test('policjant nie bije przez ścianę', () => {
  const police = npcAt('police', 0, 0.5, { mode: 'chase' });
  let n = police;
  let damage = 0;
  const rng = seeded();
  for (let t = 0; t < 3; t += DT) {
    const r = updateNpc(n, { x: 0, z: -0.5 }, DT, [FLOOR, THIN_WALL], rng, true);
    n = r.npc;
    damage += r.damage;
  }
  assert.equal(damage, 0);
});

test('bez ściany ten sam chuligan z tej samej odległości bije', () => {
  const r = simulate(npcAt('aggressive', 0, 0.5, { mode: 'chase' }), { x: 0, z: -0.5 }, 3, [FLOOR]);
  assert.ok(r.damage > 0);
});
