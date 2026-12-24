import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { insidePolygon, signedArea, slide, toPoints } from '../src/marokoMap.js';
import { ALTAR, CHURCH, PEWS, PILLARS, churchEdges, floorCell, isChurch, miter, roofsNear, toChurch, toMap } from '../src/church.js';
import { bayOpening, isPlant, mallBays, placeKind } from '../src/mallPlan.js';
import { REACH, placeFar, plantShapes, standing } from '../src/skyline.js';
import { createCityWalls, joinCity } from '../src/rybnikCity.js';
import { withPumptrack } from '../src/pumptrack.js';
import { withRailway } from '../src/railway.js';
import { withSkatepark } from '../src/skatepark.js';

const read = (name) => JSON.parse(readFileSync(`assets/maps/${name}.json`, 'utf8'));
const city = withRailway(joinCity(withSkatepark(withPumptrack(read('maroko-nowiny'))), read('rybnik')), read('rybnik-rails'));
const named = (sign) => city.buildings.find((b) => b.sign === sign);
const church = named('BAZYLIKA');
const near = (a, b, by = 1e-6) => assert.ok(Math.abs(a - b) <= by, `${a} != ${b}`);

test('znane miejsca dostają własne modele, a zwykłe domy nie', () => {
  const kind = (b) => placeKind(b, toPoints(b.p));
  assert.equal(kind(church), 'basilica');
  assert.equal(kind(named('RATUSZ')), 'townHall');
  assert.equal(kind(named('DWORZEC PKP')), 'station');
  for (const sign of ['FOCUS PARK', 'RYBNIK PLAZA', 'HERMES']) assert.equal(kind(named(sign)), 'mall');
  assert.equal(city.buildings.filter((b) => kind(b) === 'plant').length, 6);
  const own = city.buildings.filter((b) => kind(b) && kind(b) !== 'hall').length;
  assert.ok(own > 11 && own < 40, `własnych modeli: ${own}`);
  const halls = city.buildings.filter((b) => kind(b) === 'hall');
  assert.ok(halls.length > 10 && halls.length < 60, `hal: ${halls.length}`);
  assert.equal(halls.filter((b) => b.h === 25).length, 3); // kotłownie elektrowni
  assert.equal(kind({ k: 'block', h: 30, p: [0, 0, 220, 0, 220, 13, 0, 13] }), null, 'długi blok to nie hala');
  assert.equal(kind({ k: 'house', h: 8, p: [0, 0, 9, 0, 9, 9, 0, 9] }), null);
  assert.equal(kind({ ...named('FOCUS PARK'), closed: 1 }), null);
});

test('przęsła galerii pokrywają całą ścianę bez dziur', () => {
  for (const length of [2, 5, 13, 48, 131]) {
    const bays = mallBays(length, 18);
    assert.equal(bays[0].from, 0);
    near(bays.at(-1).to, length);
    bays.slice(1).forEach((bay, i) => near(bay.from, bays[i].to));
  }
  for (const kind of ['shop', 'gate', 'glass', 'strip']) {
    for (const h of [3.5, 6.5, 25]) assert.ok(bayOpening(kind, h)[0] < bayOpening(kind, h)[1] && bayOpening(kind, h)[1] < h, `${kind} ${h}`);
  }
  assert.ok(mallBays(90, 25, true).every((bay) => ['strip', 'gate', 'panel'].includes(bay.kind)));
  assert.ok(mallBays(60, 18).some((bay) => bay.kind === 'glass'));
  assert.ok(mallBays(60, 7).every((bay) => bay.kind !== 'glass')); // niski market nie ma szklanego frontu
});

test('kościelny układ odniesienia działa w obie strony, a filary, ławki i ołtarz stoją w obrysie', () => {
  const [u, w] = toChurch(toMap(17, -4));
  near(u, 17);
  near(w, -4);
  const ring = toPoints(church.p);
  for (const thing of [...PILLARS, ...PEWS, ALTAR]) assert.ok(insidePolygon(...toMap(thing.u, thing.w), ring), JSON.stringify(thing));
});

test('w ścianie bazyliki jest jedna przerwa: na drzwi', () => {
  const ring = toPoints(church.p);
  const around = ring.reduce((sum, [x, z], i) => sum + Math.hypot(ring[(i + 1) % ring.length][0] - x, ring[(i + 1) % ring.length][1] - z), 0);
  const left = churchEdges(church).reduce((sum, [a, b]) => sum + Math.hypot(b[0] - a[0], b[1] - a[1]), 0);
  near(around - left, CHURCH.door.width, 0.8);
});

test('do otwartej bazyliki wchodzi się tylko drzwiami i dochodzi pod ołtarz', () => {
  const walk = (map, from, to) => {
    const [[x, z], [a, b]] = [toMap(...from), toMap(...to)];
    const end = slide({ x, z }, a - x, b - z, createCityWalls(map), 0.35);
    return toChurch([end.x, end.z]);
  };
  const joined = joinCity(city, { ...city, buildings: [], roads: [], paths: [] });
  for (const b of joined.buildings.filter(isChurch)) b.church = true; // tak samo i w tej samej chwili jak escooterFlow.js
  const door = CHURCH.door.w;
  assert.ok(walk(joined, [-12, door], [49, 0])[0] > 47, 'przez drzwi do ołtarza');
  assert.ok(walk(joined, [-12, door + 6], [20, door + 6])[0] < 3, 'ściana obok drzwi');
  assert.ok(walk(city, [-12, door], [49, 0])[0] < 3, 'w oryginalnej grafice drzwi są zamknięte');
});

test('deszcz sprawdza tylko pobliskie dachy', () => {
  const rings = [toPoints(church.p)];
  assert.equal(roofsNear(rings, { x: CHURCH.x - 15, z: CHURCH.z }).length, 1);
  assert.equal(roofsNear(rings, { x: CHURCH.x - 300, z: CHURCH.z }).length, 0);
});

test('posadzka wypełnia dokładnie obrys i nie wystaje spod murów', () => {
  const ring = toPoints(church.p).map(toChurch);
  let area = 0;
  for (let u = -1; u < 62; u += 2) for (let w = -20; w < 22; w += 2) area += Math.abs(signedArea(floorCell(ring, u, w, 2)));
  near(area, Math.abs(signedArea(ring)), 12);
  assert.deepEqual(floorCell([[0, 0], [1, 0], [1, 1], [0, 1]], 5, 5, 2), []);
});

test('tynk w rogu wypukłym jest skrócony, a we wklęsłym wydłużony', () => {
  near(miter([0, 0], [1, 0], [1, 1], 0.14), -0.14);
  near(miter([0, 0], [1, 0], [1, -1], 0.14), 0.14);
  near(miter([0, 0], [1, 0], [2, 0], 0.14), 0);
});

test('daleki komin jest bliżej i mniejszy, ale widać go pod tym samym kątem', () => {
  const eye = { x: 100, y: 20, z: -50 };
  const close = placeFar({ x: 300, y: 5, z: -50 }, eye);
  assert.equal(close.scale, 1);
  assert.equal(close.x, 300);
  for (const x of [900, 4000]) {
    const far = placeFar({ x, y: 5, z: 700 }, eye);
    const distance = Math.hypot(far.x - eye.x, far.z - eye.z);
    assert.ok(distance >= REACH && distance <= REACH + 50.001);
    near((300 * far.scale) / distance, 300 / Math.hypot(x - eye.x, 750), 1e-9); // 300-metrowy komin
    near(Math.atan2(far.x - eye.x, far.z - eye.z), Math.atan2(x - eye.x, 750));
  }
  assert.ok(placeFar({ x: 4000, y: 0, z: 0 }, eye).haze > placeFar({ x: 900, y: 0, z: 0 }, eye).haze);
});

test('fala po bombie zawala komin dopiero, gdy do niego dojdzie', () => {
  const spot = { x: 500, z: 0 };
  assert.equal(standing(spot, { x: 0, y: 0, z: 0, w: 1 }, 0), 1);
  assert.equal(standing(spot, { x: 0, y: 0, z: 400, w: 60 }, 1), 1);
  assert.ok(standing(spot, { x: 0, y: 0, z: 530, w: 60 }, 1) < 0.6);
  near(standing(spot, { x: 0, y: 0, z: 900, w: 60 }, 1), 0.04);
});

test('elektrownia ma dwie chłodnie i cztery kominy, najgrubszy jest najwyższy', () => {
  const rings = city.buildings.filter(isPlant).map((b) => {
    const xs = toPoints(b.p).map((p) => p[0]);
    return { x: xs[0], z: b.p[1], wide: Math.max(...xs) - Math.min(...xs) };
  });
  const shapes = plantShapes(rings);
  assert.equal(shapes.filter((s) => s.kind === 'cooling').length, 2);
  const chimneys = shapes.filter((s) => s.kind === 'chimney');
  assert.equal(chimneys.length, 4);
  assert.deepEqual(chimneys.map((s) => s.h), [...chimneys.map((s) => s.h)].sort((a, b) => b - a));
  assert.ok(chimneys[0].wide >= chimneys[3].wide);
});
