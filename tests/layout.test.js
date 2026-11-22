import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CITY_HALF, SIDEWALK_WIDTH, ROADS, ROOMS, BUILDINGS, GUN_SHOP } from '../src/layout.js';
import { DOOR } from '../src/rooms.js';

const ALL = [...ROOMS, ...BUILDINGS];
const name = (b) => b.sign ?? `blok (${b.x}, ${b.z})`;

function footprint(b) {
  return { minX: b.x - b.w / 2, maxX: b.x + b.w / 2, minZ: b.z - b.d / 2, maxZ: b.z + b.d / 2 };
}

function overlap(a, b) {
  return a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ;
}

function roadArea(road) {
  const half = SIDEWALK_WIDTH / 2;
  return road.axis === 'x'
    ? { minX: -CITY_HALF, maxX: CITY_HALF, minZ: road.at - half, maxZ: road.at + half }
    : { minX: road.at - half, maxX: road.at + half, minZ: -CITY_HALF, maxZ: CITY_HALF };
}

test('żadne dwa budynki na siebie nie nachodzą', () => {
  for (let i = 0; i < ALL.length; i++) {
    for (let j = i + 1; j < ALL.length; j++) {
      assert.ok(!overlap(footprint(ALL[i]), footprint(ALL[j])), `${name(ALL[i])} nachodzi na ${name(ALL[j])}`);
    }
  }
});

test('żaden budynek nie stoi na ulicy ani na chodniku', () => {
  for (const b of ALL) {
    for (const road of ROADS) {
      assert.ok(!overlap(footprint(b), roadArea(road)), `${name(b)} stoi na ulicy`);
    }
  }
});

test('wszystkie budynki są w środku miasta', () => {
  for (const b of ALL) {
    const f = footprint(b);
    assert.ok(f.minX >= -CITY_HALF && f.maxX <= CITY_HALF, `${name(b)} wystaje w bok`);
    assert.ok(f.minZ >= -CITY_HALF && f.maxZ <= CITY_HALF, `${name(b)} wystaje w przód/tył`);
  }
});

test('budynki z wejściem są dość szerokie i wysokie na drzwi i szyld', () => {
  for (const b of ROOMS) {
    assert.ok(b.w > DOOR.width + 2, `${name(b)} za wąski`);
    assert.ok(b.h >= DOOR.height + 2, `${name(b)} za niski na szyld`);
  }
});

test('sklep z bronią ma drzwi od strony głównej ulicy', () => {
  const doorZ = GUN_SHOP.z + GUN_SHOP.facing * (GUN_SHOP.d / 2);
  assert.equal(doorZ, SIDEWALK_WIDTH / 2);
});

test('w mieście stoi szpital (zwykły budynek z szyldem, bez wnętrza)', () => {
  const hospital = BUILDINGS.find((b) => b.sign === 'SZPITAL');
  assert.ok(hospital, 'brak szpitala');
  assert.ok(!ROOMS.includes(hospital), 'do szpitala nie da się wejść');
  assert.ok(Math.abs(hospital.x) < CITY_HALF && Math.abs(hospital.z) < CITY_HALF, 'w głównym mieście');
});

test('w mieście stoi wieżowiec: najwyższy budynek, podpisany na mapie', () => {
  const tower = BUILDINGS.find((b) => b.sign === 'WIEŻOWIEC');
  assert.ok(tower, 'brak wieżowca');
  for (const b of BUILDINGS) if (b !== tower) assert.ok(tower.h > b.h * 2, `wieżowiec ma być dużo wyższy niż ${name(b)}`);
  assert.ok(Math.abs(tower.x) < CITY_HALF && Math.abs(tower.z) < CITY_HALF, 'w głównym mieście');
});
