import { test } from 'node:test';
import assert from 'node:assert/strict';
import { POLICE_CAR, createPoliceCar, updatePoliceCar, deploySpots } from '../src/policeCar.js';
import { POLICE_GUN } from '../src/policeGun.js';
import { NPC, SIDEWALK_LINES, createPolice, hitNpc, updateNpc } from '../src/npc.js';
import { hasLineOfSight } from '../src/combat.js';

const FLOOR = { minX: -100, maxX: 100, minY: -1, maxY: 0, minZ: -100, maxZ: 100 };
const DT = 1 / 60;
const always = (value) => () => value; // "losowanie", które zawsze daje to samo
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

function drive(car, player, seconds, onBike) {
  let c = car;
  let deploys = 0;
  for (let t = 0; t < seconds; t += DT) {
    const r = updatePoliceCar(c, player, DT, [FLOOR], onBike);
    c = r.car;
    if (r.deploy) deploys++;
  }
  return { car: c, deploys };
}

function armed(x, z, extra = {}) {
  return { ...createPolice({ x, z }, always(0.5), true), line: SIDEWALK_LINES[0], ...extra };
}

function simulate(npc, player, seconds, { solids = [FLOOR], rng = always(0), alert = true } = {}) {
  let n = npc;
  let damage = 0;
  let shots = 0;
  for (let t = 0; t < seconds; t += DT) {
    const r = updateNpc(n, player, DT, solids, rng, alert);
    n = r.npc;
    damage += r.damage;
    if (r.shot) shots++;
  }
  return { npc: n, damage, shots };
}

// --- radiowóz zatrzymuje się i policjanci wysiadają ---

test('przy pieszym graczu radiowóz staje i policjanci wysiadają (tylko raz)', () => {
  const player = { x: 0, z: -30 };
  const { car, deploys } = drive(createPoliceCar({ x: 0, z: 0 }), player, 6, false);
  assert.equal(deploys, 1);
  assert.equal(car.deployed, true);
  assert.equal(car.speed, 0);
  const d = distance(car, player);
  assert.ok(d < POLICE_CAR.deployDistance, `stanął za daleko: ${d}`);
  assert.ok(d > POLICE_CAR.ramDistance, `wjechał w gracza: ${d}`);
});

test('pusty radiowóz stoi w miejscu i nikogo nie taranuje', () => {
  const parked = { ...createPoliceCar({ x: 0, z: 0 }), deployed: true };
  const r = updatePoliceCar(parked, { x: 0, z: -1 }, DT, [FLOOR], true);
  assert.deepEqual(r, { car: parked, damage: 0, deploy: false });
});

test('gracza na motorze radiowóz dalej goni, policjanci nie wysiadają', () => {
  const { car, deploys } = drive(createPoliceCar({ x: 0, z: 0 }), { x: 0, z: -30 }, 6, true);
  assert.equal(deploys, 0);
  assert.equal(car.deployed, false);
});

test('policjanci wysiadają przy drzwiach po obu stronach auta, potem za autem', () => {
  const car = createPoliceCar({ x: 10, z: 5 }, 0); // przodem w stronę -Z
  const [right, left, behind] = deploySpots(car);
  const d = POLICE_CAR.doorDistance;
  assert.deepEqual(right, { x: 10 + d, z: 5 });
  assert.deepEqual(left, { x: 10 - d, z: 5 });
  assert.ok(behind.z > car.z + 3 && Math.abs(behind.x - car.x) < 1e-9);
});

// --- widzenie przez ściany ---

test('przez pustą ulicę widać, przez ścianę nie', () => {
  const a = { x: 0, y: 1.5, z: 0 };
  const b = { x: 0, y: 1.5, z: -10 };
  assert.equal(hasLineOfSight(a, b, [FLOOR]), true);
  const wall = { minX: -5, maxX: 5, minY: 0, maxY: 3, minZ: -5.2, maxZ: -4.8 };
  assert.equal(hasLineOfSight(a, b, [FLOOR, wall]), false);
});

// --- strzelanie ---

test('uzbrojony policjant staje, celuje i trafia gracza, którego widzi', () => {
  const r = updateNpc(armed(0, 0), { x: 0, z: -10 }, DT, [FLOOR], always(0), true);
  assert.equal(r.npc.aiming, true);
  assert.equal(r.npc.moving, false);
  assert.equal(r.damage, POLICE_GUN.damage);
  assert.equal(r.shot.from.y, POLICE_GUN.gunHeight);
  assert.deepEqual({ x: r.shot.to.x, z: r.shot.to.z }, { x: 0, z: -10 });
});

test('przy pudle pocisk leci obok gracza i nic mu nie robi', () => {
  const r = updateNpc(armed(0, 0), { x: 0, z: -10 }, DT, [FLOOR], always(0.99), true);
  assert.equal(r.damage, 0);
  assert.ok(r.shot);
  assert.ok(Math.abs(Math.abs(r.shot.to.x) - POLICE_GUN.missSpread) < 1e-9);
});

test('strzela co jakiś czas, a nie w każdej klatce', () => {
  const { shots, damage } = simulate(armed(0, 0), { x: 0, z: -10 }, 3);
  assert.equal(shots, 3); // od razu, po 1,2 s i po 2,4 s
  assert.equal(damage, 3 * POLICE_GUN.damage);
});

test('nie strzela przez ścianę, tylko idzie w stronę gracza', () => {
  const wall = { minX: -5, maxX: 5, minY: 0, maxY: 3, minZ: -5.2, maxZ: -4.8 };
  const start = armed(0, 0);
  const { npc, shots } = simulate(start, { x: 0, z: -10 }, 0.5, { solids: [FLOOR, wall] });
  assert.equal(shots, 0);
  assert.equal(npc.aiming, false);
  assert.ok(npc.z < start.z, 'powinien podejść bliżej');
});

test('z daleka najpierw podchodzi, a strzela dopiero z bliska', () => {
  const player = { x: 0, z: -30 };
  const near = simulate(armed(0, 0), player, 0.5);
  assert.equal(near.shots, 0);
  const later = simulate(armed(0, 0), player, 4);
  assert.ok(later.shots > 0);
  assert.ok(distance(later.npc, player) <= POLICE_GUN.range + 0.1);
});

test('policjant bez broni dalej tylko bije pałką', () => {
  const unarmed = { ...armed(0, 0), armed: false };
  const { shots } = simulate(unarmed, { x: 0, z: -10 }, 1);
  assert.equal(shots, 0);
});

test('gdy gracz nie jest poszukiwany, uzbrojony policjant nie strzela', () => {
  const { shots, damage } = simulate(armed(0, 0), { x: 0, z: -10 }, 2, { alert: false });
  assert.equal(shots, 0);
  assert.equal(damage, 0);
});

test('znokautowany uzbrojony policjant po wstaniu dalej ma broń', () => {
  const down = hitNpc(armed(0, 0), 1000, { x: 0, z: 1 }, [FLOOR]);
  assert.equal(down.mode, 'down');
  const { npc } = simulate(down, { x: 0, z: -10 }, NPC.downTime + 0.1, { alert: false });
  assert.notEqual(npc.mode, 'down');
  assert.equal(npc.armed, true);
});
