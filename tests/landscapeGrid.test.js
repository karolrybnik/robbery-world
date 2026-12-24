import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TILE_SIZE } from '../src/rybnikCity.js';
import { LAND, SPAN, cornerOf, decodeLand, encodeLand, isOpen, pixelAt } from '../src/landscapeGrid.js';

test('każde miejsce miasta ma swój piksel, także po ujemnej stronie, a powtórka jest dopiero po 2 km', () => {
  assert.equal(SPAN, 2000);
  assert.equal(pixelAt(0, 0), 0);
  assert.equal(pixelAt(-0.5, 0), 4 * (SPAN - 1));
  assert.equal(pixelAt(12.7, 3.2), 4 * (12 + 3 * SPAN));
  assert.equal(pixelAt(-2117.2, 685.8), pixelAt(-2117.2 + SPAN, 685.8 - SPAN));
  assert.notEqual(pixelAt(-900, 0), pixelAt(900, 0)); // oba widać naraz z gry
});

test('kwadrat miasta zajmuje na mapie jeden cały prostokąt bez przecinania brzegu', () => {
  for (const [i, j] of [[0, 0], [-1, -1], [-9, 3], [7, -17]]) {
    const corner = cornerOf({ x: (i + 0.5) * TILE_SIZE, z: (j + 0.5) * TILE_SIZE });
    assert.equal(corner.x % TILE_SIZE, 0);
    assert.equal(corner.y % TILE_SIZE, 0);
    assert.equal(4 * (corner.x + corner.y * SPAN), pixelAt(i * TILE_SIZE, j * TILE_SIZE));
    assert.ok(corner.x + TILE_SIZE <= SPAN && corner.y + TILE_SIZE <= SPAN);
  }
});

test('wysokość ziemi mieści się w jednym kanale z dokładnością do 0,3 m', () => {
  for (const height of [-38.6, -17.4, 0, 19.7, 82.6]) {
    const value = encodeLand(height);
    assert.ok(Number.isInteger(value) && value >= 1 && value <= 255);
    assert.ok(Math.abs(decodeLand(value) - height) <= LAND.step / 2 + 1e-9);
  }
  assert.equal(encodeLand(-500), 1); // 0 oznacza kwadrat, którego jeszcze nie ma
});

test('kępy trawy rosną tylko na narysowanym, wolnym terenie', () => {
  const data = new Uint8Array(SPAN * SPAN * 4);
  assert.equal(isOpen(data, 100, 100), false, 'jeszcze nienarysowane');
  for (let x = 90; x <= 110; x++) for (let z = 90; z <= 110; z++) data[pixelAt(x, z) + 3] = 80;
  assert.equal(isOpen(data, 100, 100), true);
  data[pixelAt(102, 100) + 2] = 255; // droga 2 m obok
  assert.equal(isOpen(data, 100, 100), false);
});
