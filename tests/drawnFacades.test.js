import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LOOKS, bandPattern, blankBelow, entrancePattern, inBand, lookOf, painterOf, patchesOf, sectionsOf, sideLength, streetHouse } from '../src/drawnFacades.js';
import { doorColumns, facadePlan, guessModel } from '../src/districtPilot.js';
import { isOpenBlock } from '../src/blockPlan.js';
import { withPassage } from '../src/orzepowickaPassage.js';

const box = (x, z, w, d) => [x, z, x + w, z, x + w, z + d, x, z + d];
const ringOf = (p) => Array.from({ length: p.length / 2 }, (_, i) => [p[2 * i], p[2 * i + 1]]);
const tower = { k: 'house', h: 6.5, p: box(50, -335, 20, 13) };

test('wygląd wybiera zmierzona wysokość, więc wieżowiec opisany w mapie jako dom też jest wieżowcem', () => {
  assert.equal(lookOf(tower), null);
  assert.equal(lookOf(tower, 37), LOOKS.tower);
  assert.equal(lookOf({ ...tower, k: 'block', h: 33.5 }), LOOKS.tower);
  assert.equal(lookOf({ k: 'block', h: 33.5, p: box(-58, -232, 56, 13) }), LOOKS.slab);
  assert.equal(lookOf({ k: 'block', h: 12.5, c: '#d8b3a4', p: box(450, 169, 33, 11) }), LOOKS.low);
  for (const more of [{ k: 'shop' }, { design: true }, { photo: 'lili' }, { p: box(4000, 0, 20, 13) }]) assert.equal(lookOf({ ...tower, ...more }, 37), null);
});

test('zmierzony wieżowiec ma płaski dach i da się do niego wejść', () => {
  const plan = facadePlan(tower, { p: tower.p, h: 37 });
  assert.equal(plan.pitched, false);
  assert.equal(plan.floors, 12);
  assert.ok(facadePlan(tower, { p: tower.p, h: 8 }).pitched);
  assert.ok(!isOpenBlock(tower, ringOf(tower.p)));
  assert.ok(isOpenBlock(tower, ringOf(tower.p), 37));
});

test('pokolorowany blok ze wzorem dostaje nową elewację, a bez wzoru zostaje po staremu', () => {
  assert.ok(guessModel({ k: 'block', h: 33.5, a: '#97c653', p: box(-58, -232, 56, 13) }));
  assert.equal(guessModel({ k: 'block', h: 33.5, a: '#97c653', p: box(4000, 0, 56, 13) }), null);
});

test('układ wypełnia całą ścianę bez dziur, a na długiej się powtarza', () => {
  for (const { side } of Object.values(LOOKS)) for (const w of [14, 20.2, 57]) {
    const list = sectionsOf(side, w);
    assert.equal(list[0].from, 0);
    assert.ok(Math.abs(list.at(-1).to - w) < 1e-6);
    list.slice(1).forEach((s, i) => assert.ok(Math.abs(s.from - list[i].to) < 1e-9));
  }
  const loggias = (w) => sectionsOf(LOOKS.tower.side, w).filter(({ kind }) => kind === 'L').length;
  assert.equal(loggias(20), 3);
  assert.equal(loggias(43), 6);
});

test('ściana z wejściem: nad drzwiami okna klatki, loggie po bokach', () => {
  const doors = doorColumns({ ways: [[3, 4]] }, 7);
  const list = sectionsOf(entrancePattern(7, doors, 2.9), 20.3);
  const over = list.find(({ from, to }) => from < 3.5 * 2.9 && to > 3.5 * 2.9);
  assert.equal(over.kind, 'W');
  assert.ok(Math.abs(over.from - 8.7) < 0.01 && Math.abs(over.to - 11.6) < 0.01);
  assert.ok(list.filter(({ kind }) => kind === 'L').length >= 3);
  assert.deepEqual(doorColumns({}, 18), [4, 13]);
  assert.deepEqual(doorColumns({}, 7), [3]);
});

test('ściana pocięta na kawałki liczy się jako jedna, a szczyty wieżowca zostają gładkie', () => {
  const cut = [[0, 0], [20, 0], [20, 13], [12, 13], [5, 13], [0, 13]];
  assert.ok(Math.abs(sideLength(cut, 3) - 20) < 1e-9);
  assert.ok(Math.abs(sideLength(cut, 1) - 13) < 1e-9);
  const ring = ringOf(tower.p);
  const limit = blankBelow(LOOKS.tower, ring, [ring[0], ring[1]]);
  assert.ok(sideLength(ring, 0) > limit && sideLength(ring, 1) < limit);
});

test('kolorowe prostokąty są zawsze te same i zajmują część ściany', () => {
  const cells = patchesOf(77, 18, 11);
  assert.deepEqual([...cells], [...patchesOf(77, 18, 11)]);
  assert.ok(cells.size > 18 * 11 * 0.12 && cells.size < 18 * 11 * 0.7, `${cells.size}`);
  const paint = painterOf(LOOKS.slab, { a: '#97c653' }, { seed: 5, floors: 11, color: '#b3b5b4' }, 56);
  const used = new Set();
  for (let s = 1; s < 56; s += 3) for (let j = 0; j < 11; j++) used.add(paint.at(s, j));
  assert.deepEqual([...used].sort(), ['#97c653', '#b3b5b4']);
});

test('blok z wpisanym wyglądem: osiem długich loggii, a ściana z wejściami ma okna i kolorowy pas przy drzwiach', () => {
  assert.equal(lookOf({ ...tower, look: 'estate' }, 34), LOOKS.estate);
  const side = sectionsOf(LOOKS.estate.side, 56.2);
  assert.deepEqual(['L', 'W'].map((kind) => side.filter((s) => s.kind === kind).length), [8, 2]);
  const list = sectionsOf(bandPattern(18, [4, 13], 3.08), 55.4);
  assert.equal(list.filter(({ kind }) => kind === 'W').length, 18);
  assert.equal(list.filter(({ kind }) => kind === '|').length, 4); // rura na każdej granicy kolorów
  assert.ok(Math.abs(list.at(-1).to - 55.4) < 1e-6);
  const colored = list.filter(({ accent }) => accent);
  assert.equal(colored.length, 10);
  assert.ok(colored[0].from > 6 && colored[0].from < 6.3);
  assert.ok(inBand([4], 2) && inBand([4], 6) && !inBand([4], 7) && !inBand([], 0));
});

test('na prawdziwej mapie są wszystkie wzory i domy przy Zebrzydowickiej', () => {
  const { buildings } = withPassage(JSON.parse(readFileSync(new URL('../assets/maps/maroko-nowiny.json', import.meta.url), 'utf8')));
  for (const look of Object.values(LOOKS)) assert.ok(buildings.some((b) => lookOf(b) === look));
  const row = buildings.filter((b) => streetHouse(b, 1));
  assert.ok(row.length >= 12 && row.length < 40, `${row.length}`);
});
