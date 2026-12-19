import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SPAWN } from '../src/marokoMap.js';
import {
  boundsOf, districtView, labelSpots, nearestStreet, pickLabels, streetLabel, toScreen, toWorld,
} from '../src/marokoStreets.js';

const map = JSON.parse(readFileSync('assets/maps/maroko-nowiny.json', 'utf8'));
const bounds = boundsOf(map.wall);
const widthOf = (text) => text.length * 7;

test('mapa zna najważniejsze ulice dzielnicy', () => {
  const names = new Set(map.roads.map((r) => r.n));
  for (const name of ['Budowlanych', 'Zebrzydowicka', 'Wawelska', 'Orzepowicka', 'Raciborska', 'Rondo Mazamet']) {
    assert.ok(names.has(name), `brak ${name}`);
  }
});

test('na starcie stoimy przy Orzepowickiej, a daleko od ulic nie ma nazwy', () => {
  assert.equal(nearestStreet(SPAWN.x, SPAWN.z, map.roads), 'Orzepowicka');
  assert.equal(nearestStreet(9999, 9999, map.roads), null);
  assert.equal(streetLabel('Budowlanych'), 'ul. Budowlanych');
  assert.equal(streetLabel('Rondo Mazamet'), 'Rondo Mazamet');
});

test('cała dzielnica mieści się na mapie, a piksele i metry przeliczają się w obie strony', () => {
  const view = districtView(bounds, 1200, 700);
  for (const [x, z] of [[bounds.minX, bounds.minZ], [bounds.maxX, bounds.maxZ]]) {
    const p = toScreen(view, x, z);
    assert.ok(p.x >= 0 && p.x <= 1200 && p.y >= 0 && p.y <= 700);
    const back = toWorld(view, p.x, p.y);
    assert.ok(Math.abs(back.x - x) < 1e-6 && Math.abs(back.z - z) < 1e-6);
  }
});

test('nazwy na mapie nie powtarzają się i nie są do góry nogami', () => {
  const labels = pickLabels(labelSpots(map.roads), districtView(bounds, 1200, 700), widthOf);
  assert.ok(labels.length >= 15, `tylko ${labels.length} nazw`);
  assert.equal(new Set(labels.map((l) => l.name)).size, labels.length);
  for (const l of labels) assert.ok(Math.abs(l.angle) <= Math.PI / 2 + 1e-9);
});

test('dwa napisy w tym samym miejscu: zostaje tylko dłuższa ulica', () => {
  const roads = [{ n: 'Krótka', p: [-5, 0, 5, 0] }, { n: 'Długa', p: [-50, 0, 50, 0] }];
  const labels = pickLabels(labelSpots(roads), { scale: 1, x: 0, z: 0, width: 400, height: 400 }, widthOf);
  assert.deepEqual(labels.map((l) => l.name), ['Długa']);
});
