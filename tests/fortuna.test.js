import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  FORTUNA, FORTUNA_WEST, FORTUNA_EAST, FAR_LAND, HIGHWAY, FORTUNA_ROADS, FORTUNA_BUILDINGS, CASINO, VAULT, GOLD_VAULT,
  GATE_WIDTH, BORDER_X, inFortuna,
} from '../src/fortuna.js';
import { BANK, SIDEWALK_WIDTH, CITY_HALF } from '../src/layout.js';
import { HEISTS, heistNear } from '../src/heist.js';
import { bedSpawn } from '../src/villa.js';
import { createNpc, pointOnLine, SIDEWALK_LINES } from '../src/npc.js';
import { nearestRoadPoint, roadRoute } from '../src/roads.js';
import { SPAWNS, pickSpawn, createPoliceCar, startHeading, updatePoliceCar } from '../src/policeCar.js';
import { DOOR, WALL } from '../src/rooms.js';

const ALL = [CASINO, ...FORTUNA_BUILDINGS];
const name = (b) => b.sign ?? `blok (${b.x}, ${b.z})`;
const footprint = (b) => ({ minX: b.x - b.w / 2, maxX: b.x + b.w / 2, minZ: b.z - b.d / 2, maxZ: b.z + b.d / 2 });
const overlap = (a, b) => a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ;
function roadArea(road) {
  const half = SIDEWALK_WIDTH / 2;
  return road.axis === 'x'
    ? { minX: road.from, maxX: road.to, minZ: road.at - half, maxZ: road.at + half }
    : { minX: road.at - half, maxX: road.at + half, minZ: road.from, maxZ: road.to };
}

function seeded(seed = 1) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// --- położenie ---

test('Fortuna leży daleko, daleko za granicą naszego miasta', () => {
  assert.ok(FORTUNA_WEST - BORDER_X >= 200, 'między murami co najmniej 200 m pustkowia');
  assert.ok(!inFortuna({ x: CITY_HALF, z: 0 }));
  assert.ok(inFortuna({ x: FORTUNA.x, z: FORTUNA.z }));
});

test('autostrada łączy bramę w granicy z Fortuną, a brama jest szersza niż jezdnia', () => {
  assert.ok(HIGHWAY.from <= BORDER_X && HIGHWAY.to >= FORTUNA_WEST);
  assert.equal(HIGHWAY.at, 0, 'autostrada jest przedłużeniem głównej ulicy');
  assert.ok(GATE_WIDTH > HIGHWAY.width + 2);
});

test('Fortuna i pustkowie mieszczą się w murze dookoła', () => {
  assert.ok(FAR_LAND.minX <= BORDER_X && FAR_LAND.maxX > FORTUNA_EAST);
  assert.ok(FAR_LAND.minZ < -FORTUNA.half && FAR_LAND.maxZ > FORTUNA.half);
});

// --- nikt się tu nie pojawia ---

test('gracz budzi się (także po pobiciu) w naszym mieście, nie w Fortunie', () => {
  const spawn = bedSpawn();
  assert.ok(!inFortuna(spawn));
  assert.ok(Math.abs(spawn.x) < CITY_HALF && Math.abs(spawn.z) < CITY_HALF);
});

test('przechodnie z naszego miasta nie pojawiają się w Fortunie ani za granicą', () => {
  const rng = seeded(3);
  for (let i = 0; i < 500; i++) {
    for (const kind of ['calm', 'aggressive']) {
      const npc = createNpc(kind, rng);
      assert.ok(Math.abs(npc.x) < CITY_HALF && Math.abs(npc.z) < CITY_HALF, `${kind} w (${npc.x}, ${npc.z})`);
    }
  }
  for (const line of SIDEWALK_LINES) {
    for (const r of [0, 0.5, 0.999]) assert.ok(!inFortuna(pointOnLine(line, () => r)));
  }
});

// --- budynki ---

test('budynki Fortuny nie nachodzą na siebie, na ulice ani na mur', () => {
  for (let i = 0; i < ALL.length; i++) {
    const f = footprint(ALL[i]);
    assert.ok(f.minX > FORTUNA_WEST + 1 && f.maxX < FORTUNA_EAST - 1, `${name(ALL[i])} wystaje za mur`);
    assert.ok(f.minZ > -FORTUNA.half + 1 && f.maxZ < FORTUNA.half - 1, `${name(ALL[i])} wystaje za mur`);
    for (const road of FORTUNA_ROADS) assert.ok(!overlap(f, roadArea(road)), `${name(ALL[i])} stoi na ulicy`);
    for (let j = i + 1; j < ALL.length; j++) {
      assert.ok(!overlap(f, footprint(ALL[j])), `${name(ALL[i])} nachodzi na ${name(ALL[j])}`);
    }
  }
});

test('kasyno jest ogromne (dużo większe od banku), a wejście ma od strony głównej ulicy', () => {
  assert.ok(CASINO.w * CASINO.d > 5 * BANK.w * BANK.d);
  assert.ok(CASINO.h > BANK.h);
  const front = CASINO.z + CASINO.facing * (CASINO.d / 2);
  assert.ok(Math.abs(front - (-SIDEWALK_WIDTH / 2)) < 8, 'drzwi kasyna wychodzą prosto na chodnik');
  assert.ok(CASINO.facing === 1 && CASINO.z < 0, 'kasyno stoi na północ od ulicy, drzwiami do niej');
  assert.ok(CASINO.signSize.w > 6, 'kasyno ma większy szyld niż zwykłe sklepy');
});

// --- napad ---

const casinoHeist = HEISTS.find((h) => h.id === 'casino');

test('napad na kasyno daje więcej niż każdy napad w naszym mieście i trwa dłużej', () => {
  for (const h of HEISTS.filter((x) => !inFortuna(x.spot))) {
    assert.ok(casinoHeist.reward > h.reward && casinoHeist.time > h.time, h.id);
    assert.ok(casinoHeist.stars >= h.stars);
  }
});

test('Fortuna jest większa: ma nowe ulice, hotel z apartamentem i złoty skarbiec', () => {
  assert.ok(FORTUNA.half >= 100);
  assert.ok(FORTUNA_ROADS.length >= 5);
  const fortunaHeists = HEISTS.filter((h) => inFortuna(h.spot)).map((h) => h.id);
  assert.deepEqual(fortunaHeists.sort(), ['casino', 'gold', 'hotel']);
  const gold = HEISTS.find((h) => h.id === 'gold');
  for (const h of HEISTS.filter((x) => x !== gold)) assert.ok(gold.reward > h.reward && gold.time > h.time, 'skarbiec: największy łup, najdłużej');
  assert.equal(gold.stars, 4, 'od razu SWAT');
  assert.ok(Math.abs(gold.spot.x - GOLD_VAULT.x) < GOLD_VAULT.w / 2 && Math.abs(gold.spot.z - GOLD_VAULT.z) < GOLD_VAULT.d / 2);
});

test('miejsce napadu jest w skarbcu, a do skarbca wchodzi się drzwiami', () => {
  const lx = casinoHeist.spot.x - CASINO.x;
  const lz = (casinoHeist.spot.z - CASINO.z) * CASINO.facing;
  const back = -(CASINO.d / 2 - WALL / 2);
  assert.ok(Math.abs(lx) < VAULT.w / 2 - 1, 'w środku skarbca, z dala od ścian');
  assert.ok(lz > back + 1.6 && lz < back + VAULT.depth - 1, 'między złotem a drzwiami skarbca');
  assert.ok(VAULT.w > DOOR.width + 2);
  assert.equal(heistNear({ ...casinoHeist.spot, y: 0 }), casinoHeist);
});

// --- policja ---

test('radiowóz znajdzie drogę z naszego miasta pod kasyno i z powrotem', () => {
  const door = { x: CASINO.x, z: CASINO.z + CASINO.d / 2 + 2 };
  const there = roadRoute(nearestRoadPoint({ x: -40, z: 60 }), nearestRoadPoint(door));
  assert.deepEqual(there.at(-1), { x: CASINO.x, z: 0 });
  assert.ok(there.some((p) => p.z === 0 && p.x > BORDER_X), 'jedzie autostradą');

  const back = roadRoute(nearestRoadPoint({ x: FORTUNA.x + 35, z: 50 }), nearestRoadPoint({ x: 60, z: 72 }));
  assert.deepEqual(back.at(-1), { x: 60, z: 70 });
  // każdy odcinek trasy biegnie wzdłuż ulicy (prosto w osi X albo Z)
  const points = [{ x: FORTUNA.x + 35, z: 50 }, ...back];
  for (let i = 1; i < points.length; i++) {
    assert.ok(points[i].x === points[i - 1].x || points[i].z === points[i - 1].z, `krzywy odcinek ${i}`);
  }
});

test('gdy gracz jest w Fortunie, radiowóz przyjeżdża z Fortuny, a w naszym mieście spod komisariatu', () => {
  const inCasino = { x: CASINO.x, z: CASINO.z };
  assert.ok(inFortuna(pickSpawn([], inCasino)));
  assert.deepEqual(pickSpawn([], { x: -50, z: -50 }), SPAWNS[0]);
  assert.ok(SPAWNS.every((s) => nearestRoadPoint(s).distance < 1e-9), 'radiowozy pojawiają się na ulicach');
});

test('radiowóz naprawdę dojeżdża z naszego miasta pod kasyno', () => {
  const ground = { minX: -200, maxX: 600, minY: -1, maxY: 0, minZ: -200, maxZ: 200 };
  const player = { x: CASINO.x, y: 0, z: CASINO.z + CASINO.d / 2 + 3 };
  let car = createPoliceCar(SPAWNS[0], startHeading(SPAWNS[0], player));
  for (let t = 0; t < 60; t += 1 / 30) car = updatePoliceCar(car, player, 1 / 30, [ground], true).car;
  assert.ok(Math.hypot(car.x - player.x, car.z - player.z) < 10, `radiowóz stanął w (${car.x}, ${car.z})`);
});
