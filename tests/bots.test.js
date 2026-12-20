import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BOTS, BOT_NAMES, createBots, nearPump, stepBots } from '../src/bots.js';
import { carNetwork, createLife, stepLife } from '../src/marokoLife.js';
import { SPAWN, createWalls, slide } from '../src/marokoMap.js';
import { nickProblem } from '../src/nick.js';
import { PATH, PUMP, withPumptrack } from '../src/pumptrack.js';
import { SCOOTER } from '../src/scooter.js';

const map = withPumptrack(JSON.parse(readFileSync('assets/maps/maroko-nowiny.json', 'utf8')));
const walls = createWalls(map);
const roads = carNetwork(map);
const dice = (seed = 5) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const DT = 1 / 30;
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const offPump = (s) => Math.min(...PATH.map((p) => far(p, s)));

test('jest 30 botów, każdy ma inne imię i inną hulajnogę, a jeden to Wimek', () => {
  const bots = createBots(dice());
  assert.equal(bots.length, 30);
  assert.equal(new Set(BOT_NAMES).size, 30);
  assert.equal(new Set(bots.map((b) => b.scooter.model)).size, 30);
  assert.ok(BOT_NAMES.includes('Wimek'));
  for (const name of BOT_NAMES) assert.equal(nickProblem(name), null, name);
});

test('w mieście boty jeżdżą ulicami razem z autami: nie wjeżdżają w ściany i nie stoją w korku', () => {
  const rng = dice();
  const player = { x: SPAWN.x, z: SPAWN.z };
  let life = createLife(map, player, rng);
  let bots = createBots(rng);
  const moved = bots.map(() => 0);
  for (let t = 0; t < 90; t += DT) {
    const before = bots;
    bots = stepBots(bots, { player, cars: life.cars, roads: life.roads, dt: DT, rng });
    const riders = bots.filter((b) => b.where).map((b) => b.scooter);
    life = stepLife(life, player, DT, riders);
    bots.forEach((b, i) => {
      if (!b.where) return;
      assert.equal(b.where, 'street');
      const step = far(b.scooter, before[i].scooter);
      if (before[i].where && step < 5) moved[i] += step;
      const free = slide(b.scooter, 0, 0, walls, SCOOTER.radius);
      assert.ok(far(free, b.scooter) < 0.3, `${b.nick} w ścianie: ${b.scooter.x}, ${b.scooter.z}`);
    });
  }
  assert.ok(bots.every((b) => b.where && far(b.scooter, player) <= BOTS.far + 5));
  assert.ok(Math.min(...moved) > 150, `najmniej przejechał ${Math.min(...moved)} m`);
  assert.ok(moved.reduce((a, b) => a + b) / moved.length > 350, `średnio ${moved.reduce((a, b) => a + b) / moved.length} m`);
});

test('przy pumptracku wszystkie boty jeżdżą po nim w kółko, skaczą i omijają gracza', () => {
  const rng = dice(9);
  const { x, z } = PATH[60];
  const player = { x, z }; // stoi na środku trasy
  assert.ok(nearPump(player) && !nearPump(SPAWN));
  let bots = createBots(rng);
  let hop = 0;
  let closest = Infinity;
  for (let t = 0; t < 60; t += DT) {
    bots = stepBots(bots, { player, cars: [], roads, dt: DT, rng });
    for (const { where, scooter } of bots) {
      if (!where) continue;
      assert.equal(where, 'pump');
      assert.ok(offPump(scooter) < PUMP.half, 'bot wypadł z trasy');
      hop = Math.max(hop, scooter.hop);
      closest = Math.min(closest, far(scooter, player));
    }
  }
  assert.ok(bots.every((b) => b.where === 'pump' && b.scooter.trip > 250));
  assert.ok(hop > 0.2, `najwyższy skok ${hop}`);
  assert.ok(closest > 0.9, `najbliżej gracza ${closest}`);
});

test('boty jadą za graczem: z miasta na pumptrack i z powrotem', () => {
  const rng = dice(3);
  let bots = createBots(rng);
  const visit = (player) => {
    for (let t = 0; t < 6; t += DT) bots = stepBots(bots, { player, cars: [], roads, dt: DT, rng });
    return bots.map((b) => b.where);
  };
  assert.ok(visit(SPAWN).every((w) => w === 'street'));
  assert.ok(visit(PATH[0]).every((w) => w === 'pump'));
  assert.ok(visit(SPAWN).every((w) => w === 'street'));
});
