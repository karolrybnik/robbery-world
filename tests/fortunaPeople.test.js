import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NPC, GUARD, createNpc, createStanding, updateNpc, hitNpc, scareNpc } from '../src/npc.js';
import { FORTUNA_LINES, SIDEWALK_LINES, nearestLine } from '../src/sidewalks.js';
import { CASINO, CASINO_GUESTS, CASINO_GUARDS, inFortuna } from '../src/fortuna.js';
import { crimeStars } from '../src/wanted.js';
import { WALL } from '../src/rooms.js';

const FLOOR = { minX: -200, maxX: 700, minY: -1, maxY: 0, minZ: -200, maxZ: 200 };
const DT = 1 / 30;
const FAR_AWAY = { x: 0, y: 0, z: 0 }; // gracz w naszym mieście

function seeded(seed = 1) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function run(npc, player, seconds, alert = false, rng = seeded()) {
  let n = npc;
  let damage = 0;
  let shots = 0;
  for (let t = 0; t < seconds; t += DT) {
    const r = updateNpc(n, player, DT, [FLOOR], rng, alert);
    n = r.npc;
    damage += r.damage;
    if (r.shot) shots++;
  }
  return { npc: n, damage, shots };
}

// --- przechodnie w Fortunie ---

test('przechodnie z Fortuny chodzą tylko po Fortunie, nawet długo i po skrętach', () => {
  const rng = seeded(5);
  for (let i = 0; i < 6; i++) {
    let n = createNpc('calm', rng, null, FORTUNA_LINES);
    assert.ok(inFortuna(n), 'pojawia się w Fortunie');
    for (let t = 0; t < 120; t += DT) {
      n = updateNpc(n, FAR_AWAY, DT, [FLOOR], rng).npc;
      assert.ok(inFortuna(n), `wyszedł z Fortuny do (${n.x.toFixed(1)}, ${n.z.toFixed(1)})`);
    }
  }
});

test('znokautowany przechodzień z Fortuny pojawia się znowu w Fortunie', () => {
  const rng = seeded(2);
  const n = hitNpc(createNpc('calm', rng, null, FORTUNA_LINES), 999, FAR_AWAY, [FLOOR]);
  assert.equal(n.mode, 'down');
  const back = run(n, FAR_AWAY, NPC.downTime + 1, false, rng).npc;
  assert.notEqual(back.mode, 'down');
  assert.ok(inFortuna(back));
});

test('najbliższy chodnik: w Fortunie ten z Fortuny, w naszym mieście nasz', () => {
  assert.equal(nearestLine(CASINO.x, -5).area, 'fortuna');
  assert.equal(nearestLine(30, -5).area, 'city');
  assert.ok(FORTUNA_LINES.every((l) => l.area === 'fortuna') && SIDEWALK_LINES.every((l) => l.area === 'city'));
});

// --- gracze w kasynie ---

const inCasino = (p, margin = WALL + NPC.radius) =>
  Math.abs(p.x - CASINO.x) < CASINO.w / 2 - margin && Math.abs(p.z - CASINO.z) < CASINO.d / 2 - margin;

test('wszyscy ludzie z kasyna stoją w środku i nie jeden na drugim', () => {
  const all = [...CASINO_GUESTS, ...CASINO_GUARDS];
  for (const s of all) assert.ok(inCasino(s), `(${s.x}, ${s.z}) poza kasynem`);
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      assert.ok(Math.hypot(all[i].x - all[j].x, all[i].z - all[j].z) > 1, 'stoją jeden w drugim');
    }
  }
  assert.ok(CASINO_GUESTS.length >= 15 && CASINO_GUARDS.length >= 4);
});

test('gracz w kasynie stoi na swoim miejscu i patrzy na automat albo stół', () => {
  const spot = CASINO_GUESTS[0];
  const r = run(createStanding('calm', spot, seeded()), FAR_AWAY, 5);
  assert.equal(r.npc.mode, 'stand');
  assert.equal(r.npc.moving, false);
  assert.deepEqual([r.npc.x, r.npc.z, r.npc.heading], [spot.x, spot.z, spot.heading]);
});

test('spłoszony gracz ucieka, a potem wraca na swoje miejsce', () => {
  const spot = CASINO_GUESTS[3];
  const player = { x: spot.x + 2, y: 0, z: spot.z };
  const scared = scareNpc(createStanding('calm', spot, seeded()));
  assert.equal(scared.mode, 'flee');
  const fled = run(scared, player, NPC.fleeTime - 0.5).npc;
  assert.ok(Math.hypot(fled.x - spot.x, fled.z - spot.z) > 5, 'uciekł');
  const back = run(fled, FAR_AWAY, 15).npc;
  assert.equal(back.mode, 'stand');
  assert.ok(Math.hypot(back.x - spot.x, back.z - spot.z) < 0.35, 'wrócił');
});

// --- ochrona ---

const post = CASINO_GUARDS[0];
const guard = () => createStanding('guard', post, seeded(), true);

test('ochroniarz spokojnie stoi, gdy nikt nie robi zamieszania', () => {
  const r = run(guard(), { x: post.x + 3, y: 0, z: post.z }, 3, false);
  assert.equal(r.npc.mode, 'stand');
  assert.equal(r.damage, 0);
});

test('przy alarmie ochroniarz celuje i strzela do gracza, który jest niedaleko', () => {
  const r = run(guard(), { x: post.x, y: 0, z: post.z - 10 }, 3, true);
  assert.equal(r.npc.mode, 'chase');
  assert.ok(r.shots > 0, 'strzela');
});

test('ochroniarz nie goni gracza daleko od kasyna i wraca na stanowisko', () => {
  const far = { x: post.x - GUARD.range - 10, y: 0, z: post.z };
  const r = run({ ...guard(), x: post.x - 8, mode: 'chase' }, far, 10, true);
  assert.equal(r.npc.mode, 'stand');
  assert.ok(Math.hypot(r.npc.x - post.x, r.npc.z - post.z) < 0.35);
});

test('pokonany ochroniarz już się nie pojawia: leży do końca gry, nawet przy alarmie', () => {
  const down = hitNpc(guard(), 999, { x: post.x, z: post.z + 1 }, [FLOOR]);
  assert.equal(down.mode, 'down');
  const later = run(down, { x: post.x, y: 0, z: post.z - 5 }, NPC.downTime * 10, true);
  assert.equal(later.npc.mode, 'down');
  assert.deepEqual([later.npc.x, later.npc.z], [down.x, down.z], 'nie przeniósł się na stanowisko');
  assert.equal(later.damage, 0);
  assert.equal(later.shots, 0);
});

test('bicie ochroniarza to przestępstwo (jak bicie policjanta)', () => {
  assert.ok(crimeStars(0, 'guard', false) >= 2);
});

test('inni ludzie dalej wracają po nokaucie (gracz w kasynie znowu staje przy stole)', () => {
  const spot = CASINO_GUESTS[0];
  const down = hitNpc(createStanding('calm', spot, seeded()), 999, FAR_AWAY, [FLOOR]);
  const back = run(down, FAR_AWAY, NPC.downTime + 1).npc;
  assert.equal(back.mode, 'stand');
  assert.deepEqual([back.x, back.z], [spot.x, spot.z]);
});
