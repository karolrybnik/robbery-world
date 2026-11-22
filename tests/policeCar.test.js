import { test } from 'node:test';
import assert from 'node:assert/strict';
import { POLICE_CAR, createPoliceCar, updatePoliceCar, chooseTarget, startHeading } from '../src/policeCar.js';
import { nearestRoadPoint, roadRoute } from '../src/roads.js';
import { policeCarCount } from '../src/wanted.js';
import { BIKE } from '../src/bike.js';
import { SETTINGS } from '../src/player.js';
import { ROADS, ROOMS, BUILDINGS, PARKED_CARS, carParts } from '../src/layout.js';
import { roomParts, toSolid } from '../src/rooms.js';

const FLOOR = { minX: -100, maxX: 100, minY: -1, maxY: 0, minZ: -100, maxZ: 100 };
const DT = 1 / 60;

// Plan miasta jako przeszkody (bez latarni i drzew, bo stoją na chodnikach).
const CITY = [
  FLOOR,
  ...BUILDINGS.map((b) => toSolid({ x: b.x, y: 0, z: b.z, w: b.w, h: b.h, d: b.d })),
  ...ROOMS.flatMap((r) => roomParts(r).map(toSolid)),
  ...PARKED_CARS.flatMap((c) => carParts(c).map(toSolid)),
];

// onBike = true: gracz na motorze, radiowóz goni i taranuje (nie zatrzymuje się).
function drive(car, player, seconds, solids = [FLOOR], onBike = true) {
  let c = car;
  let damage = 0;
  let deploys = 0;
  for (let t = 0; t < seconds; t += DT) {
    const r = updatePoliceCar(c, player, DT, solids, onBike);
    c = r.car;
    damage += r.damage;
    if (r.deploy) deploys++;
  }
  return { car: c, damage, deploys };
}

const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// --- trasy po ulicach ---

test('najbliższa ulica: punkt na środku ulicy', () => {
  const r = nearestRoadPoint({ x: 10, z: -3 });
  assert.equal(r.road.axis, 'x');
  assert.deepEqual(r.point, { x: 10, z: 0 });
});

test('ta sama ulica: jedziemy prosto do celu', () => {
  const route = roadRoute(nearestRoadPoint({ x: -50, z: 0 }), nearestRoadPoint({ x: 30, z: 1 }));
  assert.deepEqual(route, [{ x: 30, z: 0 }]);
});

test('z głównej ulicy w aleję: przez skrzyżowanie', () => {
  const route = roadRoute(nearestRoadPoint({ x: 60, z: 0 }), nearestRoadPoint({ x: 1, z: -50 }));
  assert.deepEqual(route, [{ x: 0, z: 0 }, { x: 0, z: -50 }]);
});

test('z jednej alei do drugiej: przez główną ulicę', () => {
  const route = roadRoute(nearestRoadPoint({ x: -40, z: 50 }), nearestRoadPoint({ x: 40, z: -50 }));
  assert.deepEqual(route, [{ x: -40, z: 0 }, { x: 40, z: 0 }, { x: 40, z: -50 }]);
});

test('z bliska radiowóz jedzie prosto na gracza', () => {
  const player = { x: 5, z: 5 };
  assert.deepEqual(chooseTarget(createPoliceCar({ x: 0, z: 0 }), player), player);
});

// --- jazda ---

test('więcej gwiazdek to więcej radiowozów (od 2 gwiazdek)', () => {
  assert.deepEqual([0, 1, 2, 3].map(policeCarCount), [0, 0, 1, 2]);
});

test('radiowóz jest szybszy od biegnącego gracza, ale wolniejszy od motoru', () => {
  assert.ok(POLICE_CAR.maxSpeed > SETTINGS.runSpeed);
  assert.ok(POLICE_CAR.maxSpeed < BIKE.maxSpeed);
});

test('radiowóz jest za szeroki, żeby wjechać w drzwi budynku', () => {
  assert.ok(POLICE_CAR.radius * 2 > 2.4);
});

test('środkiem każdej ulicy da się przejechać obok zaparkowanych aut', () => {
  for (const car of PARKED_CARS) {
    for (const part of carParts(car)) {
      const s = toSolid(part);
      for (const road of ROADS) {
        const [min, max] = road.axis === 'x' ? [s.minZ, s.maxZ] : [s.minX, s.maxX];
        const blocks = road.at + POLICE_CAR.radius > min && road.at - POLICE_CAR.radius < max;
        const along = road.axis === 'x' ? [s.minX, s.maxX] : [s.minZ, s.maxZ];
        const onThisRoad = Math.abs((along[0] + along[1]) / 2) <= 70;
        assert.ok(!(blocks && onThisRoad), `auto (${car.x}, ${car.z}) blokuje ulicę ${road.axis}=${road.at}`);
      }
    }
  }
});

test('radiowóz rusza i jedzie w stronę gracza', () => {
  const { car } = drive(createPoliceCar({ x: 0, z: 0 }), { x: 0, z: -60 }, 2);
  assert.ok(car.z < -10, `z = ${car.z}`);
  assert.ok(car.speed > 10);
});

test('radiowóz taranuje gracza, ale nie częściej niż co 1,5 sekundy', () => {
  const { damage } = drive(createPoliceCar({ x: 0, z: 30 }), { x: 0, z: 0 }, 4);
  assert.ok(damage >= POLICE_CAR.ramDamage, 'powinien uderzyć');
  assert.ok(damage <= POLICE_CAR.ramDamage * 3, `za dużo uderzeń: ${damage}`);
});

test('radiowóz nie przejeżdża przez ścianę i po utknięciu cofa', () => {
  const wall = { minX: -10, maxX: 10, minY: 0, maxY: 3, minZ: -12, maxZ: -10 };
  const { car } = drive(createPoliceCar({ x: 0, z: 0 }), { x: 0, z: -14 }, 3, [FLOOR, wall]);
  assert.ok(car.z > -10 + POLICE_CAR.radius - 1e-9, `z = ${car.z}`);
});

test('na starcie radiowóz stoi przodem wzdłuż ulicy, w stronę trasy', () => {
  // z końca głównej ulicy do gracza na zachodzie: przodem na zachód (-X)
  const heading = startHeading({ x: 65, z: 0 }, { x: -60, z: 0 });
  assert.ok(Math.abs(heading - Math.PI / 2) < 1e-9, `heading = ${heading}`);
});

test('radiowóz dojeżdża przez miasto do gracza z każdego miejsca startu', () => {
  const starts = [{ x: 20, z: 0 }, { x: -65, z: 0 }, { x: 65, z: 0 }, { x: 0, z: -65 }, { x: 0, z: 65 }];
  const players = [{ x: 40, z: -50 }, { x: -40, z: 55 }, { x: -60, z: -6 }, { x: 6, z: 30 }];
  for (const start of starts) {
    for (const player of players) {
      const { car } = drive(createPoliceCar(start, startHeading(start, player)), player, 25, CITY);
      assert.ok(distance(car, player) < 8, `z (${start.x}, ${start.z}) do (${player.x}, ${player.z}): został ${distance(car, player).toFixed(1)} m`);
    }
  }
});

test('radiowóz dojeżdża też do nowych dzielnic na krańcach miasta', () => {
  const starts = [{ x: 20, z: 0 }, { x: -105, z: 0 }, { x: 105, z: 0 }, { x: 0, z: -105 }, { x: 0, z: 105 }];
  const players = [{ x: -95, z: -76 }, { x: 95, z: 76 }, { x: 86, z: -30 }, { x: -50, z: 64 }];
  for (const start of starts) {
    for (const player of players) {
      const { car } = drive(createPoliceCar(start, startHeading(start, player)), player, 35, CITY);
      assert.ok(distance(car, player) < 8, `z (${start.x}, ${start.z}) do (${player.x}, ${player.z}): został ${distance(car, player).toFixed(1)} m`);
    }
  }
});
