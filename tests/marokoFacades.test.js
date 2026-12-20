import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PHOTOS, facadePieces, frontEdge, lengthOf } from '../src/marokoFacades.js';
import { gableRoof, splitAtRidge, wallsUnderRoof, widen } from '../src/marokoRoofs.js';
import { knownLook } from '../tools/marokoColors.js';
import { signedArea, toPoints } from '../src/marokoMap.js';

const map = JSON.parse(readFileSync('assets/maps/maroko-nowiny.json', 'utf8'));
const box = (w, d) => [[0, 0], [w, 0], [w, d], [0, d]];
const width = (parts) => parts.reduce((sum, p) => sum + lengthOf([p.a, p.b]) * (p.y[1] - p.y[0]), 0);

test('bloki mają na mapie swoje prawdziwe kolory', () => {
  const at = (x, z) => map.buildings.find((b) => {
    const ring = toPoints(b.p);
    const middle = [0, 1].map((k) => ring.reduce((sum, p) => sum + p[k], 0) / ring.length);
    return Math.hypot(middle[0] - x, middle[1] - z) < 8;
  });
  const budowlanych43 = at(1, -219);
  assert.equal(budowlanych43.a, '#97c653', 'Budowlanych 43 ma zielone pasy');
  assert.equal(budowlanych43.h, 33.5, 'i 11 pięter');
  assert.equal(at(-600, 415).c, '#8acf8a', 'Chabrowa 12 jest zielona');
  for (const b of map.buildings) for (const color of [b.c, b.a]) if (color) assert.match(color, /^#[0-9a-f]{6}$/);
});

test('nazwa koloru z mapy zamienia się na kolor, a nieznany budynek nie dostaje zmyślonego', () => {
  assert.equal(knownLook({ 'building:colour': 'yellow' }, [0, 0]).wall, '#f2d25c');
  assert.equal(knownLook({ 'building:colour': '#d1a988' }, [0, 0]).wall, '#d1a988');
  assert.equal(knownLook({}, [9999, 0]).wall, undefined);
});

test('kawałki ścian zakrywają każdy budynek dokładnie raz, bez dziur', () => {
  for (const b of map.buildings) {
    const ring = toPoints(b.p);
    const around = ring.reduce((sum, a, i) => sum + lengthOf([a, ring[(i + 1) % ring.length]]), 0);
    assert.ok(Math.abs(width(facadePieces(b, ring)) - around * b.h) < 0.01 * around * b.h);
  }
});

test('blok ma balkony, okna, gładkie boki i kolorowe pasy', () => {
  const parts = facadePieces({ k: 'block', h: 33.5, a: '#97c653' }, box(60, 12));
  assert.ok(parts.some((p) => p.name === 'blok_balkon'));
  assert.ok(parts.some((p) => p.accent) && parts.some((p) => !p.accent));
  assert.equal(parts.filter((p) => p.v[0] === p.v[1]).length, 2, 'dwa boki bez okien');
  assert.ok(facadePieces({ k: 'block', h: 33.5 }, box(60, 12)).every((p) => !p.accent), 'bez drugiego koloru nie ma pasów');
});

test('dom ma drzwi tylko w jednym miejscu na ścianie, a spadzisty dach sięga nad cały dom', () => {
  const ring = [[0, 0], [12, 0], [12, 8.5], [0, 8]];
  const doors = facadePieces({ k: 'house', h: 6.5 }, ring).filter((p) => p.name === 'dom' && p.v[0] < 0.5);
  assert.equal(doors.length, 1);
  assert.equal(doors[0].y[0], 0, 'drzwi są na parterze');
  const roof = gableRoof(ring, signedArea(ring));
  assert.ok(roof.rise > 2 && roof.rise <= 3.5);
  assert.equal(gableRoof([[0, 0], [20, 0], [20, 4], [4, 4], [4, 20], [0, 20]], 144), null, 'kształt L ma płaski dach');
});

test('dach domu z wcięciem idzie po kształcie domu: nic nie wisi w powietrzu i nie ma dziur', () => {
  const notched = [[0, 0], [12, 0], [12, 10], [5, 10], [5, 7], [0, 7]]; // brakuje rogu, jak na zdjęciu z gry
  const roof = gableRoof(notched, signedArea(notched));
  const walls = wallsUnderRoof(roof, notched);
  const onEdge = ([x, z]) => notched.some((a, i) => {
    const b = notched[(i + 1) % notched.length];
    return Math.abs(lengthOf([a, [x, z]]) + lengthOf([[x, z], b]) - lengthOf([a, b])) < 1e-6;
  });
  for (const { a, b, tops } of walls) {
    assert.ok(onEdge(a) && onEdge(b), 'ściana pod dachem stoi na ścianie domu');
    assert.ok(Math.abs(tops[0] - roof.heightAt(a)) < 1e-9 && Math.abs(tops[1] - roof.heightAt(b)) < 1e-9, 'i sięga do dachu');
  }
  assert.ok(Math.abs(signedArea(widen(notched, 0.45)) - (signedArea(notched) + 44 * 0.45 + 4 * 0.45 ** 2)) < 0.01, 'okap wystaje 45 cm dookoła');
  const parts = splitAtRidge(roof, [[0, 0], [12, 0], [12, 10]]);
  const area = parts.reduce((sum, { points }) => sum + Math.abs(signedArea(points)), 0);
  assert.equal(parts.length, 2);
  assert.ok(Math.abs(area - 60) < 1e-6, 'po cięciu nic nie znika');
});

test('Orzepowicka: Lidl ma wejście od parkingu, a za nim stoi niski kolorowy żłobek, niższy niż szkoła', () => {
  const find = (sign) => map.buildings.find((b) => b.sign === sign && b.p[1] < 400); // na Smolnej (z > 400) jest drugi Lidl
  const [lidl, nursery, school] = ['LIDL', 'ŻŁOBEK', 'SZKOŁA'].map(find);
  const [a, b] = frontEdge(lidl, toPoints(lidl.p));
  assert.ok(b[0] - a[0] > 10, 'szyld Lidla patrzy na północ, na parking');
  const windows = facadePieces(lidl, toPoints(lidl.p)).filter((p) => p.name === 'sklep');
  assert.ok(windows.length > 0 && windows.every((p) => p.b[0] > p.a[0]), 'witryny tylko od północy');
  assert.equal(nursery.k, 'stripes');
  assert.ok(nursery.h < 5 && school.h > 8);
  assert.equal(new Set(facadePieces(nursery, toPoints(nursery.p)).map((p) => p.color)).size, 4, 'cztery kolory pasów');
});

test('wysoka galeria ma witrynę tylko na dole, a wyżej gładką ścianę', () => {
  const mall = { k: 'shop', h: 20 };
  const pieces = facadePieces(mall, [[0, 0], [60, 0], [60, 40], [0, 40]]);
  const windows = pieces.filter((p) => p.name === 'sklep');
  assert.ok(windows.length > 0 && windows.every((p) => p.y[0] === 0 && p.y[1] === 8));
  assert.ok(pieces.some((p) => p.name !== 'sklep' && p.y[0] === 8 && p.y[1] === 20));
});

test('wieżowiec z Dworku: ściany bez dziur, z przodu okna i jasne prostokąty, po bokach balkony', () => {
  const block = map.buildings.find((b) => b.sign === 'DWOREK 5');
  const ring = toPoints(block.p);
  const pieces = facadePieces(block, ring);
  const area = pieces.reduce((sum, p) => sum + Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]) * (p.y[1] - p.y[0]), 0);
  const whole = ring.reduce((sum, a, i) => sum + Math.hypot(ring[(i + 1) % ring.length][0] - a[0], ring[(i + 1) % ring.length][1] - a[1]), 0) * block.h;
  assert.ok(Math.abs(area - whole) < 0.5);
  assert.ok(pieces.some((p) => p.accent) && pieces.some((p) => p.name === 'blok_balkon'));
});

test('kamienice z Rynku mają na froncie całe zdjęcie: raz, od brzegu do brzegu i nie w lustrze', () => {
  const houses = map.buildings.filter((b) => b.photo);
  assert.deepEqual(houses.map((b) => b.photo).sort(), Object.keys(PHOTOS).sort());
  for (const b of houses) {
    const parts = facadePieces(b, toPoints(b.p)).filter((p) => p.name === 'rynek');
    const [left, right] = PHOTOS[b.photo].x.map((x) => x / 2048);
    const us = parts.flatMap((p) => p.u);
    assert.ok(Math.abs(Math.min(...us) - left) < 0.01 && Math.abs(Math.max(...us) - right) < 0.01, b.photo);
    for (const p of parts) assert.ok(p.u[0] < p.u[1], 'zdjęcie nie jest odbite w lustrze');
    assert.ok(parts.every((p) => p.y[0] === 0 && p.y[1] === b.h));
  }
});

test('dach może opadać w stronę ulicy, nawet gdy dom jest głęboki', () => {
  const deep = box(10, 20);
  assert.ok(Math.abs(gableRoof(deep, 200).side[1]) < 0.01, 'zwykle kalenica biegnie wzdłuż dłuższego boku');
  assert.ok(Math.abs(gableRoof(deep, 200, [0, -1]).side[1]) > 0.99, 'a tu dach opada do ulicy');
});

test('Orzepowicka 18: od ulicy układ jak na prawdziwym bloku, symetryczny, a od podwórka balkony', () => {
  const block = map.buildings.find((b) => b.design);
  assert.deepEqual(knownLook({ 'addr:street': 'Orzepowicka', 'addr:housenumber': '18' }, [0, 0]).design, block.design);
  const ring = toPoints(block.p);
  const front = frontEdge(block, ring);
  const onFront = (p) => [p.a, p.b].every((q) => Math.abs((q[0] - front[0][0]) * (front[1][1] - front[0][1]) - (q[1] - front[0][1]) * (front[1][0] - front[0][0])) < 0.01);
  const parts = facadePieces(block, ring);
  const street = parts.filter(onFront);
  const floor = (n) => street.filter((p) => Math.abs(p.y[0] - (n * block.h) / 11) < 0.01);
  assert.equal(floor(1).length, 18, 'na zwykłym piętrze 18 okien');
  assert.equal(floor(3).length, 22, 'a tam, gdzie są wąskie, 22');
  assert.equal(floor(0).filter((p) => p.u[0] === p.u[1]).length, 2, 'dwa wejścia zamiast okien');
  assert.ok(floor(8).filter((p) => p.color === '#dcae35').length >= 16, 'ósme piętro jest żółte');
  assert.ok(parts.some((p) => p.name === 'blok_balkon') && !street.some((p) => p.name === 'blok_balkon'));
});
