import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roadside } from '../src/roadside.js';

const tile = { x: 125, z: 125 };
const street = (more = {}) => ({ t: 'road', w: 6, n: 'Prosta', p: [10, 100, 240, 100], ...more });
const middle = ({ a, b }) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

test('krawężnik biegnie po obu stronach jezdni, tuż za jej brzegiem', () => {
  const { kerbs } = roadside([street()], tile);
  assert.equal(kerbs.length, 2 * 115);
  for (const kerb of kerbs) assert.ok(Math.abs(Math.abs(kerb.a[1] - 100) - 3.065) < 1e-6);
});

test('na skrzyżowaniu, przejściu i wjeździe na parking krawężnika nie ma', () => {
  const parking = [[40, 103], [60, 103], [60, 120], [40, 120]];
  const { kerbs } = roadside([street(), street({ n: 'Boczna', p: [150, 100, 150, 200] }), { t: 'path', w: 2, p: [200, 90, 200, 110] }], tile, { holes: [parking] });
  const south = kerbs.filter((k) => k.a[1] > 100 && k.b[1] > 100 && Math.abs(k.a[1] - k.b[1]) < 1e-6).map(middle);
  assert.ok(!south.some(([x]) => x > 147 && x < 153), 'skrzyżowanie');
  assert.ok(!south.some(([x]) => x > 199.2 && x < 200.8), 'przejście');
  assert.ok(!south.some(([x]) => x > 41 && x < 59), 'parking');
  assert.ok(south.some(([x]) => x > 100 && x < 140), 'dalej krawężnik jest');
});

test('chodnik biegnący wzdłuż ulicy i dalsza część tej samej ulicy nie przerywają krawężnika', () => {
  const whole = roadside([street()], tile).kerbs.length;
  const parted = roadside([street({ p: [10, 100, 120, 100] }), street({ p: [120, 100, 240, 100] }), { t: 'path', w: 2, p: [10, 104, 240, 104] }], tile);
  assert.ok(Math.abs(parted.kerbs.length - whole) <= 2);
});

test('przy podjeździe krawężnik jest obniżony', () => {
  const drive = [[80, 102], [84, 102], [84, 115], [80, 115]];
  const { kerbs } = roadside([street()], tile, { drives: [drive] });
  const low = kerbs.filter((k) => k.low).map(middle);
  assert.ok(low.length >= 1 && low.every(([x, z]) => x > 79 && x < 85 && z > 100));
});

test('studzienki i łaty leżą na jezdni, a po powrocie są w tym samym miejscu', () => {
  const roads = [street(), street({ n: 'Druga', p: [10, 200, 240, 205] })];
  const first = roadside(roads, tile);
  assert.deepEqual(roadside(roads, tile), first);
  assert.ok(first.covers.length > 0 && first.patches.length > 0 && first.drains.length > 0 && first.weeds.length > 0);
  for (const { x, z } of [...first.covers, ...first.patches].filter((c) => c.z < 150)) assert.ok(Math.abs(z - 100) < 3 && x > 10 && x < 240);
});

test('ulica należy do jednego kwadratu, więc nic nie jest narysowane dwa razy', () => {
  assert.equal(roadside([street()], { x: 375, z: 125 }).kerbs.length, 0);
});
