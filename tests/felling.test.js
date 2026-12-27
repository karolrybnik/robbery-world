// Burzenie domów bazooką: dziury, kawałki i dokąd spadają.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FELL, canFell, createNiches, fallOf, fallTime, hitsFor, innards, pileHeight, reachOf, rayHouse, ringMiddle, ringsNear, toRing } from '../src/fellPlan.js';
import { addTriangle, countOf, createSoup, middleOf, pour, punch, refine, triangleAt } from '../src/soup.js';
import { SHOP_ITEMS, WEAPONS } from '../src/weaponCatalog.js';
import { GUNS } from '../src/commands.js';
import { createCityWalls, joinCity } from '../src/rybnikCity.js';
import { wallDistance } from '../src/gunTargets.js';

const ring = [[0, 0], [20, 0], [20, 12], [0, 12]];
const plan = { ring, middle: ringMiddle(ring), h: 30, hit: { x: 10, z: 0 }, dir: { x: 0, y: 0, z: 1 }, groundUnder: () => 0 };
const house = { p: ring.flat(), h: 10, k: 'block' };
const wallSoup = () => { // ściana 12 x 9 m z dwóch trójkątów
  const soup = createSoup({ position: 3, normal: 3, uv: 2 });
  const corner = (x, y) => ({ position: [x, y, 0], normal: [0, 0, -1], uv: [x / 3, y / 3] });
  addTriangle(soup, [corner(0, 0), corner(12, 9), corner(12, 0)]);
  addTriangle(soup, [corner(0, 0), corner(0, 9), corner(12, 9)]);
  return soup;
};
const area = (soup) => {
  let sum = 0;
  for (let i = 0; i < countOf(soup); i++) {
    const [a, b, c] = triangleAt(soup, i).map((p) => p.position);
    const [u, v] = [b.map((n, k) => n - a[k]), c.map((n, k) => n - a[k])];
    sum += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
  }
  return sum;
};

test('drobniejsze trójkąty zajmują to samo miejsce i pamiętają obrazek', () => {
  const soup = refine(wallSoup(), () => 3);
  assert.ok(countOf(soup) > 20);
  assert.ok(Math.abs(area(soup) - 108) < 1e-6);
  for (let i = 0; i < countOf(soup); i++) for (const { position: [x, y], uv: [u, v] } of triangleAt(soup, i)) {
    assert.ok(Math.abs(u - x / 3) < 1e-9 && Math.abs(v - y / 3) < 1e-9);
  }
});

test('pocisk robi dziurę tam, gdzie trafił, a reszta ściany zostaje', () => {
  const soup = wallSoup();
  assert.ok(punch(soup, { x: 6, y: 5, z: 0, r: 2 }) > 10);
  assert.ok(area(soup) < 108 - 7 && area(soup) > 108 - 17, `zostało ${area(soup)}`);
  for (let i = 0; i < countOf(soup); i++) {
    const corners = triangleAt(soup, i);
    if (corners.every(({ position }) => position.every((n) => n === 0))) continue;
    const [x, y] = middleOf(corners);
    assert.ok(Math.hypot(x - 6, y - 5) > 1, 'środek dziury jest pusty');
  }
  const before = area(soup);
  assert.equal(punch(soup, { x: 60, y: 5, z: 0, r: 2 }), 0);
  assert.equal(area(soup), before);
});

test('dwie zupy można zlać w jedną', () => {
  const soup = pour(wallSoup(), wallSoup());
  assert.equal(countOf(soup), 4);
  assert.equal(soup.data.uv.length, 24);
});

test('dom składa się ze ścian, stropów i gruzu, a kawałków nie jest za dużo', () => {
  const { list, blockAt } = innards(ring, 30);
  const count = (tone) => list.filter((block) => block.tone === tone).length;
  assert.ok(count('wall') > 100 && count('slab') > 100 && count('bit') > 20 && count('rod') > 3);
  for (const { at, tone } of list) assert.ok(toRing(at[0], at[2], ring) < 0.01, `${tone} wystaje z domu`);
  const mall = innards([[0, 0], [180, 0], [180, 120], [0, 120]], 12);
  assert.ok(mall.list.filter((block) => block.tone === 'slab').length <= FELL.slabs * 1.2);
  // Elewacja leci ze ścianą za nią, a dach ze stropem.
  assert.deepEqual(blockAt(5, 4, -0.1).wall, [0, -1]);
  assert.equal(blockAt(5, 4, -0.1).tone, 'wall');
  assert.equal(blockAt(10, 30, 6, true).tone, 'slab');
  assert.equal(blockAt(-0.4, 30, 6, true).wall, null, 'okap kładzie się na płask');
  assert.equal(blockAt(5, 4, -0.1), blockAt(5.1, 4.2, -0.05), 'sąsiednie miejsca to ten sam kawałek');
  assert.ok(Math.abs(blockAt(5, 48, 5).at[1] - 48) < 2.7, 'wieża nad dachem spada ze swojej wysokości');
});

// Obrócony dom 20 x 10 m i cztery rogi każdego kawałka betonu, który nie jest gruzem.
const [sin, cos] = [Math.sin(0.3), Math.cos(0.3)];
const turned = (x, z) => [x * cos - z * sin, x * sin + z * cos];
const slanted = [turned(0, 0), turned(20, 0), turned(20, 10), turned(0, 10)];
const cornersOf = ({ at, size, turn }) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => {
  const [x, z] = [(i * size[0]) / 2, (j * size[2]) / 2];
  return [at[0] + x * Math.cos(turn) + z * Math.sin(turn), at[2] - x * Math.sin(turn) + z * Math.cos(turn)];
});
const outermost = (list) => Math.max(...list.flatMap(cornersOf).map(([x, z]) => toRing(x, z, slanted)));
// Prostokąt elewacji na ścianie z = 0: od s0 do s1 metrów wzdłuż, deep metrów w głąb domu, na wysokości od y0 do y1 nad poziomem 5.
const lookAt = (niches, [s0, s1], [y0, y1], deep, way = 1) => {
  const [a, b] = [turned(s0, deep), turned(s1, deep)];
  const [p, q, r, s] = [[a, y0], [b, y0], [b, y1], [a, y1]].map(([[x, z], y]) => [x, y + 5, z]);
  const position = [9, 9, 9, ...p, ...q, ...r, ...p, ...r, ...s]; // pierwszy punkt nie należy do ściany
  for (const t of [3, 12]) niches.face(position, t, 5, way * sin, -way * cos);
};

test('beton nie wystaje przez elewację, także gdy dom stoi ukosem', () => {
  const { list } = innards(slanted, 30);
  const solid = (tone) => list.filter((block) => block.tone === tone);
  assert.ok(solid('wall').length > 100 && solid('slab').length > 100);
  assert.ok(outermost(solid('wall')) < -0.04, `${outermost(solid('wall'))}`);
  assert.ok(outermost(solid('slab')) < 0.01, `${outermost(solid('slab'))}`);
});

test('beton chowa się za wnęką balkonu, a reszta ściany stoi jak dotąd', () => {
  const niches = createNiches(slanted, 12);
  lookAt(niches, [4, 6.6], [3.2, 5.8], 1.15);
  const { list, blockAt } = innards(slanted, 12, niches.deep);
  const middle = [...turned(5.3, 1.15)];
  const wall = blockAt(turned(5.3, 0)[0], 4.5, turned(5.3, 0)[1]);
  assert.equal(wall.tone, 'wall');
  assert.ok(outermost([wall]) < -1.19, `${outermost([wall])}`);
  const moved = list.filter((block) => block.tone === 'wall' && !innards(slanted, 12).list.some(({ at }) => at.every((v, n) => Math.abs(v - block.at[n]) < 1e-9)));
  assert.ok(moved.length >= 1 && moved.length <= 4, `${moved.length}`); // tylko pola, w których jest wnęka
  for (const tone of ['slab', 'bit', 'rod']) for (const { at } of list.filter((block) => block.tone === tone)) assert.ok(toRing(at[0], at[2], slanted) < -1.15, tone);
  assert.ok(outermost(list.filter(({ tone }) => tone === 'slab')) < -1.14);
  assert.ok(blockAt(middle[0], 4.5, middle[1])); // tył wnęki ma z czym spaść
});

test('za wnękę nie liczy się płaska ściana, wnętrze domu ani to, co stoi na dachu', () => {
  const niches = createNiches(slanted, 12);
  lookAt(niches, [4, 6.6], [3.2, 5.8], 0); // zwykła ściana
  lookAt(niches, [4, 6.6], [3.2, 5.8], -0.3); // balustrada przed ścianą
  lookAt(niches, [4, 6.6], [3.2, 5.8], 5); // głęboko w środku
  lookAt(niches, [4, 6.6], [3.2, 5.8], 1, -1); // patrzy do środka domu
  lookAt(niches, [4, 6.6], [12.1, 14], 1); // nadbudówka na dachu
  lookAt(niches, [22, 24], [3.2, 5.8], 1); // obok domu
  assert.equal(niches.deep.size, 0);
});

test('wszystko spada na ziemię, nic się w nią nie zapada, a gruz leży blisko domu', () => {
  for (const { at, wall } of innards(ring, 30).list) {
    const { shift, spin } = fallOf(at, wall, plan);
    const rest = at[1] - shift[1];
    assert.ok(rest >= 0.05 && rest < pileHeight(30) + 0.3, `kawałek leży na ${rest} m`);
    assert.ok(toRing(at[0] + shift[0], at[2] + shift[2], ring) < 12);
    assert.ok(shift[3] >= 0 && shift[3] < 0.6);
    assert.ok([...shift, ...spin].every(Number.isFinite));
    assert.ok(Math.sqrt((2 * Math.max(0, shift[1])) / FELL.pull) + shift[3] < fallTime(30));
  }
});

test('im większy dom, tym więcej trafień i wyższa sterta', () => {
  assert.deepEqual([4, 15, 35].map(hitsFor), [1, 2, 3]);
  assert.ok(pileHeight(35) > pileHeight(6) && pileHeight(35) < 5);
  assert.ok(reachOf(6) < 5 && reachOf(37) > 8 && reachOf(80) < 10, 'z bloku gruz sypie się dalej niż z domku');
});

test('budynki z wnętrzami z misji zostają całe', () => {
  assert.ok(canFell(house));
  for (const special of [{ closed: true }, { truck: true }, { church: true }, { design: 'orzepowicka18' }, { felled: true }]) assert.ok(!canFell({ ...house, ...special }));
});

test('rakieta trafia w ścianę na każdej wysokości, w dach z góry i przelatuje nad domem', () => {
  const sizeOf = (b) => ({ base: 2, h: b.h });
  const shoot = (from, to) => {
    const d = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
    const length = Math.hypot(...d);
    return rayHouse({ x: from[0], y: from[1], z: from[2] }, { x: d[0] / length, y: d[1] / length, z: d[2] / length }, 200, [house], sizeOf);
  };
  assert.ok(Math.abs(shoot([10, 4, -30], [10, 4, 0]).distance - 30) < 1e-6);
  assert.ok(shoot([10, 11, -30], [10, 11, 0]));
  assert.equal(shoot([10, 13, -30], [10, 13, 0]), null);
  assert.ok(shoot([10, 40, -10], [10, 12, 6]));
  assert.equal(shoot([10, 4, 6], [10, 4, -30]), null, 'strzał z okna nie trafia we własny dom');
});

test('sąsiedzi to domy stojące tuż obok', () => {
  const near = { p: [20, 0, 40, 0, 40, 12, 20, 12], h: 10, k: 'block' };
  const map = joinCity({ buildings: [house, near, { p: [90, 0, 99, 0, 99, 9], h: 5, k: 'house' }], roads: [], parkings: [], squares: [], trees: [], wall: [] }, null);
  assert.equal(ringsNear(map, map.buildings[0]).length, 1);
});

test('po zburzeniu pocisk leci nad gruzem', () => {
  const map = joinCity({ buildings: [{ ...house, p: [10000, 9000, 10020, 9000, 10020, 9012, 10000, 9012] }], roads: [], parkings: [], squares: [], trees: [], wall: [] }, null);
  const walls = createCityWalls(map);
  const shot = () => wallDistance({ x: 10010, y: 5, z: 8980 }, { x: 0, y: 0, z: 1 }, 100, walls);
  assert.ok(Math.abs(shot() - 20) < 1e-6);
  Object.assign(map.buildings[0], { felled: true, h: 1.5 });
  walls.forget(map.buildings[0]);
  assert.ok(shot() > 60);
});

test('bazooka wisi w ciężarówce, ale nie ma jej w sklepie zwykłej gry', () => {
  assert.ok(WEAPONS.bazooka.rocket);
  assert.ok(GUNS.includes('bazooka'), 'lista broni w ciężarówce to GUNS');
  assert.ok(!SHOP_ITEMS.includes('bazooka'));
});
