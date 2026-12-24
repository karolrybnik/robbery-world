import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { groundAt, slopeAt } from '../src/pumptrack.js';
import { closeTo, insidePolygon, slide, toPoints } from '../src/marokoMap.js';
import { createCityWalls, joinCity } from '../src/rybnikCity.js';
import { decodeTerrain, setTerrain, terrainAt } from '../src/terrain.js';
import { worldPoint } from '../src/campus.js';
import {
  BLOCKS, FIELD, GATE, INNER, LANES, OUTER, STADIUM, STANDS, PROMENADE, aislesOf, alongStands, entries, isStadium, ovalAt, ovalDistance, ovalRing,
  standAt, standLevel, stadiumHeight, steps, toLocal, withStadium,
} from '../src/stadium.js';

const read = (name) => JSON.parse(readFileSync(new URL(`../assets/maps/${name}.json`, import.meta.url), 'utf8'));
const rest = read('rybnik');
const city = joinCity(read('maroko-nowiny'), withStadium(rest));
const walls = createCityWalls(city);
const packed = readFileSync(new URL('../assets/maps/rybnik-terrain.bin', import.meta.url));
setTerrain(await decodeTerrain(new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))));

const spot = (v, u) => worldPoint(STADIUM, v, u);
const length = (ring) => ring.reduce((sum, [x, z], i) => sum + Math.hypot(ring[(i + 1) % ring.length][0] - x, ring[(i + 1) % ring.length][1] - z), 0);

// Idzie po kolei przez punkty (v, u) i zwraca, ile metrów brakło do ostatniego.
function walk(points, radius = 0.4) {
  let [x, z] = spot(...points[0]);
  for (const point of points.slice(1)) {
    const [tx, tz] = spot(...point);
    for (let i = 0; i < 4000 && Math.hypot(tx - x, tz - z) > 0.05; i++) {
      const far = Math.hypot(tx - x, tz - z);
      const step = Math.min(0.15, far);
      ({ x, z } = slide({ x, z }, ((tx - x) / far) * step, ((tz - z) / far) * step, walls, radius));
    }
    if (Math.hypot(tx - x, tz - z) > 0.3) return Math.hypot(tx - x, tz - z);
  }
  return 0;
}

test('miejsca na stadionie przeliczają się w obie strony', () => {
  for (const [v, u] of [[0, 0], [40, -12], [-61, 77]]) {
    const back = toLocal(STADIUM, ...spot(v, u));
    assert.ok(Math.hypot(back[0] - v, back[1] - u) < 1e-9);
  }
  for (const d of [0, 5, 28]) for (let q = -40; q <= 266; q += 6) assert.ok(Math.abs(ovalDistance(OUTER, ...alongStands(q, d)) - d) < 1e-9);
});

test('tor ma ok. 358 metrów, a bieżnia 400', () => {
  assert.ok(Math.abs(length(ovalRing(INNER, 1, 400)) - 358) < 3); // mierzony metr od krawężnika
  assert.ok(Math.abs(length(ovalRing(LANES, 0.3, 400)) - 400) < 1);
});

test('tor i bieżnia leżą na równym terenie', () => {
  for (const [place, shape, wide, most] of [[STADIUM, INNER, 15, 0.8], [FIELD, LANES, 7, 0.8]]) {
    const level = terrainAt(place[0], place[1]);
    for (let t = 0; t < 4; t += 0.05) {
      for (let d = 0; d <= wide; d += 2.5) assert.ok(Math.abs(terrainAt(...worldPoint(place, ...ovalAt(shape, t, d))) - level) < most, `t ${t} d ${d}`);
    }
  }
});

test('trybuny wystają nad wał, a gracz stoi na ich poziomie', () => {
  const level = terrainAt(STADIUM[0], STADIUM[1]);
  for (const s of STANDS) {
    for (const q of steps(s.from + 0.5, s.to - 0.5, 4)) {
      for (const d of steps(s.near + 0.1, s.far - 0.1, 2)) {
        const [x, z] = spot(...alongStands(q, d));
        assert.ok(level + standLevel(d) > terrainAt(x, z), `${s.name}: teren przebija trybunę w q ${q}, d ${d}`);
        assert.ok(Math.abs(groundAt(x, z) - level - standLevel(d)) < 1e-6);
      }
    }
  }
  assert.equal(stadiumHeight(...spot(0, 0)), 0);
  assert.equal(stadiumHeight(0, 0), 0);
});

test('zejścia z trybun nie są strome i łączą się z ziemią bez uskoku', () => {
  for (const s of STANDS) {
    for (const back of [false, true]) {
      for (const q of entries(s, back)) {
        const inner = q === s.from ? 0.3 : q === s.to ? -0.3 : 0;
        const edge = back ? s.far : s.near;
        const heights = steps(edge - 3.5, edge + 3.5, 0.1).map((d) => groundAt(...spot(...alongStands(q + inner, d))));
        for (let i = 1; i < heights.length; i++) assert.ok(Math.abs(heights[i] - heights[i - 1]) < 0.12, `${s.name} q ${q} ${back ? 'tył' : 'przód'}`);
      }
    }
  }
});

test('przez bramę da się wjechać na tor i objechać całe kółko', () => {
  const gate = ovalAt(OUTER, (GATE.from + GATE.to) / 2);
  const outside = ovalAt(OUTER, (GATE.from + GATE.to) / 2, 12);
  const lap = steps(3.9, 7.9, 0.1).map((t) => ovalAt(OUTER, t % 4, -6));
  assert.equal(walk([[80, -56], outside, gate, ...lap], 0.6), 0);
});

test('bandy nie da się przejść poza bramą', () => {
  for (let t = 0.05; t < 4; t += 0.2) {
    if (t > GATE.from - 0.03 && t < GATE.to + 0.03) continue;
    assert.ok(walk([ovalAt(OUTER, t, -2), ovalAt(OUTER, t, 2)]) > 1, `t ${t}`);
  }
});

test('na każdą trybunę wchodzi się schodami, a z łuku wychodzi na promenadę', () => {
  for (const s of STANDS) {
    for (const q of aislesOf(s).slice(1, -1)) {
      assert.equal(walk([alongStands(q, s.near - 3), alongStands(q, s.far - 0.8)]), 0, `${s.name} q ${q}`);
      const out = walk([alongStands(q, s.far - 1), alongStands(q, s.far + 2.4)]);
      if (entries(s, true).includes(q)) assert.equal(out, 0);
      else assert.ok(out > 1);
    }
    const seat = (aislesOf(s)[0] + aislesOf(s)[1]) / 2;
    assert.ok(walk([alongStands(seat, s.near - 2), alongStands(seat, s.near + 2)]) > 1, 'przed rzędami jest barierka');
  }
});

test('trybuny i budynki nie wchodzą na siebie ani na domy z mapy', () => {
  const houses = city.buildings.map((b) => toPoints(b.p));
  const near = houses.filter(([[x, z]]) => Math.hypot(x - STADIUM[0], z - STADIUM[1]) < 220);
  assert.ok(near.length > 3);
  for (const s of STANDS) {
    for (const q of steps(s.from, s.to, 3)) {
      for (const d of steps(s.near, s.far, 2)) {
        const [v, u] = alongStands(q, d);
        assert.ok(!near.some((ring) => insidePolygon(...spot(v, u), ring)), `dom pod trybuną ${s.name}`);
        assert.ok(!BLOCKS.some((b) => v > b.v[0] && v < b.v[1] && u > b.u[0] && u < b.u[1]), `${s.name} w budynku`);
      }
    }
  }
});

test('ulice z mapy nie przechodzą przez tor, trybuny ani budynki stadionu', () => {
  for (const road of city.roads.filter(({ t }) => t !== 'path')) {
    const points = toPoints(road.p);
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1], points[i]];
      if (Math.hypot(a[0] - STADIUM[0], a[1] - STADIUM[1]) > 400) continue;
      for (const k of steps(0, 1, 1 / Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) + 1))) {
        const [v, u] = toLocal(STADIUM, a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k);
        assert.ok(ovalDistance(OUTER, v, u) > 1 && !standAt(v, u), `ulica w v ${v}, u ${u}`);
        assert.ok(!BLOCKS.some((b) => v > b.v[0] && v < b.v[1] && u > b.u[0] && u < b.u[1]), `ulica przez budynek w v ${v}, u ${u}`);
      }
    }
  }
});

test('stare bloki znikają z mapy, a numery (i kolory) innych domów się nie zmieniają', () => {
  assert.equal(rest.buildings.filter(isStadium).length, 3);
  assert.equal(city.buildings.filter(isStadium).length, 0);
  const before = joinCity(read('maroko-nowiny'), { ...rest, buildings: rest.buildings.map((b) => ({ ...b, p: [...b.p] })) }).buildings;
  assert.deepEqual(city.buildings.map((b) => [b.i, b.p[0]]), before.map((b) => [b.i, b.p[0]]));
  assert.ok(city.buildings.at(-1).i >= city.buildings.length);
});

test('na torze i bieżni nie rosną drzewa ani wysoka trawa', () => {
  for (const [x, z] of toPoints(city.trees)) {
    assert.ok(ovalDistance(OUTER, ...toLocal(STADIUM, x, z)) > 28, 'drzewo na stadionie');
    assert.ok(ovalDistance(LANES, ...toLocal(FIELD, x, z)) > 8, 'drzewo na bieżni');
  }
  assert.ok(city.trees.length > rest.trees.length);
  const [stadium, field] = city.paved.map(toPoints);
  assert.ok(insidePolygon(STADIUM[0], STADIUM[1], stadium));
  assert.ok(insidePolygon(FIELD[0], FIELD[1], field));
  for (const [q0, q1, d0, d1] of PROMENADE) {
    const middle = spot(...alongStands((q0 + q1) / 2, (d0 + d1) / 2));
    assert.ok(city.paved.some((ring) => insidePolygon(...middle, toPoints(ring))));
  }
  assert.equal(joinCity(read('maroko-nowiny'), null).paved, undefined);
});

test('hulajnoga pochyla się na stoku trybuny', () => {
  const s = STANDS.find(({ name }) => name === 'wschodnia');
  const [v, u] = alongStands(aislesOf(s)[3], s.near + 6);
  const [x, z] = spot(v, u);
  const up = slopeAt({ x, z, heading: -STADIUM[2] - Math.PI / 2 }); // przodem na wschód, czyli pod górę
  assert.ok(Math.abs(up.pitch - Math.atan(0.365)) < 0.01);
  assert.ok(!closeTo(x, z, walls, 0.6));
});
