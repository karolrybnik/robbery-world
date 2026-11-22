import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  loopFor, loopLength, pointAt, nearestS, createTraffic, stepTraffic, stepTrafficCar, gapAhead,
  canSteal, stealableCar, driverSeat, chaseEye, TRAFFIC, STEAL, CAR, LANE, STREETS_X, STREETS_Z, CAR_TYPES, CHASE,
} from '../src/traffic.js';
import { stealScene, STEAL_TIME, doorSpot, driverFall } from '../src/stealScene.js';
import { ROADS, ROOMS, BUILDINGS, PARKED_CARS } from '../src/layout.js';
import { stepBike, BIKE } from '../src/bike.js';
import { toSolid } from '../src/rooms.js';
import { hitsAny } from '../src/player.js';

const FAR = { x: 9999, z: 9999 }; // gracz daleko od aut
const DT = 1 / 30;
const drive = (car, seconds, player = FAR, others = []) => {
  let c = car;
  for (let t = 0; t < seconds; t += DT) c = stepTrafficCar(c, player, others, DT);
  return c;
};
const ahead = (car, meters) => ({ x: car.x - Math.sin(car.heading) * meters, z: car.z - Math.cos(car.heading) * meters });

// --- trasy ---

test('ulice z trasami aut to te same ulice, co w mieście', () => {
  const xs = ROADS.filter((r) => r.axis === 'z').map((r) => r.at).sort((a, b) => a - b);
  const zs = ROADS.filter((r) => r.axis === 'x').map((r) => r.at).sort((a, b) => a - b);
  assert.deepEqual(STREETS_X, xs);
  assert.deepEqual(STREETS_Z, zs);
});

test('trasa to zamknięta pętla: po jednym okrążeniu auto jest tam, gdzie zaczęło', () => {
  const loop = loopFor({ x: -30, z: -3 });
  const a = pointAt(loop, 5);
  const b = pointAt(loop, 5 + loopLength(loop));
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 1e-6);
});

test('trasa jest gładka: bez skoków między kolejnymi punktami (też na zakrętach)', () => {
  const loop = loopFor({ x: 15, z: 3 });
  for (let s = 0; s < loopLength(loop); s += 0.25) {
    const a = pointAt(loop, s);
    const b = pointAt(loop, s + 0.25);
    assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 0.26, `skok przy s=${s}`);
  }
});

test('auto jedzie prawym pasem: kwartał zawsze po prawej, pas 3 m od środka ulicy', () => {
  const loop = loopFor({ x: -30, z: -3 }); // kwartał x -40..0, z -70..0
  const p = pointAt(loop, 10); // górny bok, jedzie w stronę +X
  assert.equal(p.z, -70 + LANE);
  const right = { x: Math.cos(p.heading), z: -Math.sin(p.heading) };
  assert.ok(right.z > 0.99, 'po prawej jest środek kwartału');
});

test('każde auto zaczyna blisko miejsca, gdzie stało, i na ulicy, a nie w budynku', () => {
  const walls = [...ROOMS, ...BUILDINGS].map((b) => toSolid({ ...b, y: 0, h: 5 }));
  for (const car of createTraffic()) {
    for (let s = 0; s < loopLength(car.loop); s += 2) {
      const p = pointAt(car.loop, s);
      assert.equal(hitsAny({ x: p.x, y: 0, z: p.z }, walls, 1), false, `trasa przez budynek (${p.x}, ${p.z})`);
    }
  }
  const cars = createTraffic();
  PARKED_CARS.forEach((spot, i) => assert.ok(Math.hypot(cars[i].x - spot.x, cars[i].z - spot.z) < 8));
});

test('najbliższe miejsce na trasie naprawdę jest najbliżej', () => {
  const loop = loopFor({ x: 15, z: 3 });
  const q = pointAt(loop, nearestS(loop, { x: 20, z: 3 }));
  assert.ok(Math.hypot(q.x - 20, q.z - 3) < 0.5);
});

// --- jazda ---

test('auto rusza i jedzie spokojnie (bez przekraczania prędkości)', () => {
  const [car] = createTraffic();
  const later = drive(car, 5);
  assert.ok(Math.abs(later.speed - TRAFFIC.speed) < 1e-6);
  assert.ok(later.s > car.s + 20);
});

test('gracz przed autem: auto hamuje i stoi, póki gracz nie zejdzie', () => {
  let car = drive(createTraffic()[0], 3);
  const player = ahead(car, 20);
  car = drive(car, 4, player);
  assert.equal(car.speed, 0);
  assert.ok(Math.hypot(player.x - car.x, player.z - car.z) >= TRAFFIC.stopDistance - 0.5, 'nie najechało na gracza');
  car = drive(car, 30, player);
  assert.equal(car.speed, 0, 'na gracza czeka zawsze');
  car = drive(car, 3);
  assert.ok(car.speed > 0, 'gracz zszedł: jedzie dalej');
});

test('gracz z boku (na chodniku) nie zatrzymuje auta', () => {
  const car = drive(createTraffic()[0], 3);
  const side = { x: car.x + Math.cos(car.heading) * 4, z: car.z - Math.sin(car.heading) * 4 };
  assert.equal(gapAhead(car, side), Infinity);
  assert.ok(drive(car, 2, side).speed > TRAFFIC.speed - 0.1);
});

test('auto staje za innym autem, a gdy tamto stoi za długo, objeżdża je (nie stoi w nieskończoność)', () => {
  let car = drive(createTraffic()[0], 3);
  const blocker = ahead(car, 10);
  car = drive(car, 2, FAR, [blocker]);
  assert.equal(car.speed, 0);
  car = drive(car, TRAFFIC.patience + 1, FAR, [blocker]);
  assert.ok(car.speed > 0);
});

test('wszystkie auta naraz: żadne nie wjeżdża w drugie z tyłu', () => {
  let cars = createTraffic();
  for (let t = 0; t < 60; t += DT) {
    cars = stepTraffic(cars, FAR, [], DT);
    for (const a of cars) for (const b of cars) {
      if (a !== b && a.loop === b.loop) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 3, 'auta na jednej trasie się nie zderzają');
    }
  }
});

// --- kradzież ---

test('ukraść da się tylko stojące auto i tylko z bliska', () => {
  const car = createTraffic()[0];
  assert.ok(canSteal(car, ahead(car, 3)));
  assert.ok(!canSteal(car, ahead(car, STEAL.reach + 1)));
  assert.ok(!canSteal({ ...car, speed: 5 }, ahead(car, 3)));
  assert.ok(!canSteal({ ...car, mode: 'player' }, ahead(car, 3)), 'już nim jedziemy');
  assert.equal(stealableCar([car], FAR), null);
});

test('scenka kradzieży: drzwi się otwierają i zamykają, kierowca wylatuje i ucieka, kończymy na fotelu kierowcy', () => {
  const car = { x: 0, z: 0, heading: 0 };
  const from = { x: 0, y: 1.6, z: -3 };
  const start = stealScene(car, 0, from, 0);
  assert.deepEqual(start.eye, from);
  assert.equal(start.door, 0);
  const mid = stealScene(car, 1.5, from, 0);
  assert.ok(mid.door > 0.9, 'drzwi otwarte');
  assert.ok(Math.hypot(mid.eye.x - doorSpot(car).x, mid.eye.z - doorSpot(car).z) < 1e-6, 'stoimy przy drzwiach');
  assert.ok(Math.hypot(mid.driver.x - driverFall(car).x, mid.driver.z - driverFall(car).z) < 1e-6, 'kierowca leży obok auta');
  assert.ok(Math.abs(mid.driver.tilt) > 1.4);
  const end = stealScene(car, STEAL_TIME, from, 0);
  assert.equal(end.door, 0, 'drzwi zamknięte');
  assert.ok(end.done);
  const behind = chaseEye(car, 0);
  assert.ok(Math.hypot(end.eye.x - behind.x, end.eye.z - behind.z) < 1e-6, 'kamera kończy za autem (widok z jazdy)');
  assert.ok(Math.abs(end.yaw) < 1e-9 && Math.abs(end.pitch - CHASE.pitch) < 1e-9, 'patrzymy do przodu auta');
  const seat = driverSeat(car);
  assert.ok(end.driver.running && Math.hypot(end.driver.x, end.driver.z) > 3, 'kierowca ucieka');
  assert.ok(seat.x < 0, 'kierowca siedzi po lewej');
  assert.equal(stealScene(car, 1.5, from, 0, false).driver, null, 'puste auto: nikogo nie wyciągamy');
});

test('ukradzione auto jedzie szybciej niż motor, ale jest grubsze (nie wjedzie w drzwi)', () => {
  const floor = [{ minX: -500, maxX: 500, minY: -1, maxY: 0, minZ: -500, maxZ: 500 }];
  let car = { x: 0, z: 0, heading: 0, speed: 0 };
  let bike = { ...car };
  for (let t = 0; t < 8; t += DT) {
    car = stepBike(car, { forward: true }, DT, floor, CAR);
    bike = stepBike(bike, { forward: true }, DT, floor);
  }
  assert.equal(car.speed, CAR.maxSpeed);
  assert.ok(CAR.maxSpeed > BIKE.maxSpeed && CAR.radius * 2 > 2.4);
});

// --- wygląd i kamera ---

test('na ulicach jeżdżą różne rodzaje aut (każdy rodzaj co najmniej raz)', async () => {
  const types = createTraffic().map((c) => c.type);
  for (const type of CAR_TYPES) assert.ok(types.includes(type), `brak auta ${type}`);
  const { readFileSync } = await import('node:fs');
  const model = readFileSync(new URL('../src/carModel.js', import.meta.url), 'utf8');
  for (const type of CAR_TYPES) assert.ok(model.includes(`${type}:`), `carModel.js nie ma kształtu ${type}`);
});

test('w aucie kamera jest za autem i nad nim, a rozglądanie obraca ją dookoła auta', () => {
  const car = { x: 10, z: 10, heading: 0 }; // przód auta w stronę -Z
  const eye = chaseEye(car, 0);
  assert.ok(eye.z > car.z + CHASE.distance - 1e-9, 'z tyłu auta');
  assert.ok(eye.y > 2, 'nad dachem');
  const side = chaseEye(car, Math.PI / 2);
  assert.ok(side.x > car.x + 6 && Math.abs(side.z - car.z) < 1e-9, 'obrót myszką: kamera z boku');
  assert.ok(chaseEye(car, 0, 1.2).y >= 1, 'patrząc w górę kamera nie wchodzi pod ziemię');
});

test('stajemy przed jadącym autem: zatrzymuje się tak blisko, że od razu da się je ukraść', () => {
  let car = drive(createTraffic()[0], 3); // na prostym kawałku ulicy
  const player = ahead(car, 20);
  car = drive(car, 6, player);
  assert.equal(car.speed, 0);
  assert.ok(canSteal(car, player));
});
