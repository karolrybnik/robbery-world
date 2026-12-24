// Obrót kół hulajnóg i crossów: tyle, ile naprawdę przejechały.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TURN_LIMIT, rolled, wheelTurn } from '../src/wheelSpin.js';

test('koło toczy się do przodu i robi pełny obrót na swoim obwodzie', () => {
  const [radius, step] = [0.12, 0.01];
  let turn = 0;
  const steps = Math.round((2 * Math.PI * radius) / step);
  for (let i = 0; i < steps; i++) turn += wheelTurn(step, radius);
  assert.ok(turn < 0, 'przód pojazdu jest w stronę -Z');
  assert.ok(Math.abs(Math.abs(turn) - 2 * Math.PI) < 0.1, `${turn}`);
  assert.ok(wheelTurn(-step, radius) > 0, 'przy cofaniu kręci się w drugą stronę');
});

test('przy dużej prędkości koło nie wygląda, jakby kręciło się do tyłu', () => {
  assert.ok(Math.abs(wheelTurn(3, 0.12)) <= TURN_LIMIT + 1e-9);
});

test('po przeniesieniu w inne miejsce koła się nie obracają', () => {
  const at = { x: 0, z: 0, heading: 0 };
  assert.equal(Math.abs(rolled(at, { ...at, z: -40 })), 0);
  assert.ok(rolled(at, { ...at, z: -0.2 }) > 0.19);
  assert.ok(rolled(at, { ...at, z: 0.2 }) < -0.19);
});
