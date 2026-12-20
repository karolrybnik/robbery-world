import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runCommand } from '../src/commands.js';
import { SPAWN, closeTo, createWalls, insidePolygon, toPoints } from '../src/marokoMap.js';
import { PATH, withPumptrack } from '../src/pumptrack.js';
import { LENGTH, PLATFORM, STATIONS, nearestStation, railPoint, withRailway } from '../src/railway.js';
import { TRAIN, besideTrain, callTrain, carPoses, climbDown, climbOn, fromCar, stepOnTrain, stepTrain, toCar, trainBodies } from '../src/train.js';

const DT = 1 / 60;
const map = withRailway(withPumptrack(JSON.parse(readFileSync('assets/maps/maroko-nowiny.json', 'utf8'))));
const walls = createWalls(map);
const district = toPoints(map.wall);
const buildings = map.buildings.map((b) => toPoints(b.p));
const still = { keys: {}, yaw: 0 };
const press = (name, yaw) => ({ keys: { [name]: true }, yaw });

test('tor jest długi, leży w dzielnicy i nigdzie nie wjeżdża w budynek, mur ani drzewo', () => {
  assert.ok(LENGTH > 5500, `${LENGTH}`);
  for (let s = 0; s < LENGTH; s += 2) {
    for (const side of [-3, -1.5, 0, 1.5, 3]) {
      const { x, z } = railPoint(s, side);
      assert.ok(insidePolygon(x, z, district) && !closeTo(x, z, walls, 1), `${s} m, bok ${side}`);
    }
    const { x, z } = railPoint(s);
    assert.ok(!buildings.some((b) => insidePolygon(x, z, b)), `budynek: ${s}`);
    assert.ok(PATH.every((p) => Math.hypot(p.x - x, p.z - z) > 15), 'pumptrack jest obok');
  }
});

test('pięć stacji po kolei, każda z wolnym peronem, a jedna blisko startu gry', () => {
  assert.equal(STATIONS.length, 5);
  STATIONS.forEach((station, i) => {
    assert.ok(!i || station.s > STATIONS[i - 1].s + 500);
    assert.ok(station.s > PLATFORM.length / 2 && station.s < LENGTH - PLATFORM.length / 2, `${station.name} za blisko końca toru`);
    for (let k = -PLATFORM.length / 2; k <= PLATFORM.length / 2; k += 2) {
      for (const side of [PLATFORM.near, PLATFORM.far]) {
        const { x, z } = railPoint(station.s + k, side);
        assert.ok(!buildings.some((b) => insidePolygon(x, z, b)) && insidePolygon(x, z, district), `${station.name} ${k}`);
      }
    }
  });
  const near = nearestStation(SPAWN);
  assert.equal(STATIONS[near.index].name, 'PKP ORZEPOWICKA');
  assert.ok(near.distance < 260, `${near.distance}`);
});

test('wezwany pociąg przyjeżdża na każdą stację i czeka przy peronie', () => {
  STATIONS.forEach(({ name, s }, index) => {
    let train = callTrain(index);
    let time = 0;
    for (; !train.wait && time < 120; time += DT) train = stepTrain(train, DT);
    assert.ok(train.wait > 0 && train.next === index && time < 45, `${name}: ${time} s`);
    assert.ok(Math.abs(train.s - s) < 10, name);
  });
});

test('potem jeździ tam i z powrotem po wszystkich stacjach, bez szarpania', () => {
  let train = callTrain(1);
  const visited = [];
  for (let t = 0; t < 1800 && visited.length < 10; t += DT) {
    const before = train;
    train = stepTrain(train, DT);
    assert.ok(Math.abs(train.s - before.s) <= TRAIN.maxSpeed * DT + 0.06 && train.speed <= TRAIN.maxSpeed);
    assert.ok(train.speed - before.speed > -0.5, `szarpnął: ${before.speed} → ${train.speed} w ${train.s}`);
    if (train.wait && !before.wait) visited.push(train.next);
  }
  assert.deepEqual(visited, [1, 2, 3, 4, 3, 2, 1, 0, 1, 2]);
});

test('wagony trzymają się razem na całym torze', () => {
  for (let s = 40; s < LENGTH - 40; s += 7) {
    const cars = carPoses({ s });
    cars.slice(1).forEach((car, i) => {
      const far = Math.hypot(car.x - cars[i].x, car.z - cars[i].z);
      assert.ok(far > TRAIN.length - 2 && far < TRAIN.length + 1, `${s}: ${far}`);
    });
  }
  assert.equal(trainBodies(callTrain(1)).length, TRAIN.cars * 5);
});

test('F wchodzi na dach, pociąg wiezie gracza przez zakręty, a drugie F stawia go na ziemi obok', () => {
  let train = callTrain(1);
  let cars = carPoses(train);
  const beside = fromCar(cars[1], { side: 3, back: 2 });
  assert.ok(besideTrain(cars, beside) && !besideTrain(cars, fromCar(cars[1], { side: 8, back: 0 })));
  let player = climbOn({ ...beside, y: 0 }, cars);
  assert.equal(player.y, TRAIN.roof);
  const place = player.train;
  for (let t = 0; t < 200; t += DT) {
    train = stepTrain(train, DT);
    cars = carPoses(train);
    player = stepOnTrain(player, still, DT, cars).player;
    assert.ok(player.train && Math.abs(player.y - TRAIN.roof) < 1e-9, `spadł po ${t} s`);
  }
  assert.ok(Math.abs(player.train.side - place.side) < 1e-6 && Math.abs(player.train.back - place.back) < 1e-6, 'sam się nie przesuwa');
  const down = climbDown(player, cars);
  assert.ok(!down.train && down.y === 0 && Math.abs(toCar(cars[1], down).side) > TRAIN.width / 2 + 0.5);
});

test('po dachu można przejść na następny wagon, podskoczyć i spaść z boku', () => {
  const cars = carPoses({ s: 3000 });
  const { heading } = cars[1];
  let player = climbOn(cars[1], cars);
  const go = (input, seconds) => { for (let t = 0; t < seconds && player.train; t += DT) ({ player } = stepOnTrain(player, input, DT, cars)); };
  go(press('forward', heading), 4);
  assert.ok(player.train.index === 2 && player.y === TRAIN.roof, `wagon ${player.train.index}`);
  go(press('jump', heading), 0.1);
  assert.ok(player.y > TRAIN.roof && player.train);
  go(still, 1.5);
  assert.equal(player.y, TRAIN.roof);
  go(press('right', heading), 3);
  assert.ok(!player.train && player.y === 0, 'na ziemi pociąg już go nie wiezie');
});

test('Escooter Life ma swoją listę komend', () => {
  const list = [{ name: 'spawntrain', run: (game) => ({ ok: true, text: game.word }) }];
  assert.deepEqual(runCommand({ word: 'jedzie' }, 'SpawnTrain', list), { ok: true, text: 'jedzie' });
  assert.equal(runCommand({}, 'kasa 5', list).ok, false);
});
