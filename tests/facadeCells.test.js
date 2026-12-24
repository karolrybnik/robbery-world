import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BLIND, CELL, cellUV, openingOf, openingShader } from '../src/facadeCells.js';
import { facadePlan, guessModel } from '../src/districtPilot.js';

test('otwór mieści się w swoim polu, a ślepe ściany go nie mają', () => {
  for (let id = 0; id < 100; id++) {
    const hole = openingOf(id);
    if (id >= BLIND) { assert.equal(hole, null); continue; }
    assert.ok(hole.x > 0 && hole.x + hole.w < CELL && hole.y > 0 && hole.y + hole.h <= CELL, `${id}`);
    assert.ok(hole.deep > 0.05 && hole.deep < 0.3);
  }
  assert.match(openingShader, /id>69\.5/);
});

test('numer pokoju nie zmienia obrazka, tylko całkowitą część współrzędnej', () => {
  for (const id of [0, 37, 94, 99]) {
    const [plain, room] = [cellUV(id), cellUV(id, 12, 7)];
    for (const k of ['u', 'v']) for (const n of [0, 1]) assert.ok(Math.abs((room[k][n] % 1) - (plain[k][n] % 1)) < 1e-9);
    assert.equal(Math.floor(room.u[0]), 12);
    assert.equal(Math.floor(room.v[0]), 7);
    assert.equal(Math.floor(room.u[0]), Math.floor(room.u[1])); // jedno pole = jeden pokój
  }
});

test('dom bez pomiaru zachowuje swoją wysokość, a ręcznie zrobione budynki zostają bez zmian', () => {
  const p = [0, 0, 10, 0, 10, 8, 0, 8];
  for (const h of [4, 6.5, 9]) {
    const house = { k: 'house', h, p };
    assert.ok(Math.abs(facadePlan(house, guessModel(house)).h - h) < 0.01);
    const shop = { k: 'shop', h, p, sign: 'Sklep' };
    assert.equal(facadePlan(shop, guessModel(shop)).h, h);
  }
  for (const more of [{ photo: 'lili' }, { design: 'x' }, { osmWay: 1 }, { closed: true }, { t: [] }, { k: 'highrise' }, { k: 'plain', sign: 'Focus' }, { k: 'block', a: '#fff' }]) {
    assert.equal(guessModel({ k: 'house', h: 6, p, ...more }), null);
  }
});
