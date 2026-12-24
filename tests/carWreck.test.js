import test from 'node:test';
import assert from 'node:assert/strict';
import { WRECK, createTumble, liftOf, stepPiece, stepTumble, wreck } from '../src/carWreck.js';
import { KILLED, blastPush, gone, kill, rest, toss, whole } from '../src/knock.js';

const settle = (start, seconds = 12) => {
  const body = createTumble(start);
  let top = 0;
  for (let t = 0; t < seconds; t += 1 / 60) top = Math.max(top, stepTumble(body, 1 / 60).y);
  return { body, top };
};

test('auto po wybuchu podskakuje i spada, a nie robi pełnego salta', () => {
  for (const spin of [0, 0.3, 0.6, 0.99]) for (const side of [-1, 1]) {
    const { body, top } = settle({ up: WRECK.up, side, spin });
    assert.ok(top > 0.6 && top < 2.6, `wysokość ${top}`);
    assert.ok(Math.abs(body.roll) < Math.PI * 1.1, `obrót ${body.roll}`);
    assert.ok(body.still, `nie stoi: ${JSON.stringify(body)}`);
    assert.ok(Math.abs(body.y - liftOf(body.roll, body.pitch)) < 0.02);
  }
});

test('wrak nie wbija się w ziemię', () => {
  assert.equal(Math.abs(liftOf(0, 0)), 0);
  assert.ok(Math.abs(liftOf(Math.PI, 0) - 1.42) < 1e-9); // na dachu
  assert.ok(liftOf(Math.PI / 2, 0) > 0.8);
});

test('wrak nie odjeżdża i znika dopiero, gdy gracz jest daleko', () => {
  const car = wreck({ id: 3, x: 0, z: 0, speed: 9, down: 0 }, undefined, () => 0.5);
  assert.equal(car.speed, 0);
  assert.ok(car.down === WRECK.stay && toss(car).y === 0);
  assert.ok(!gone(car, 500));
  const old = rest(car, WRECK.stay + 5);
  assert.ok(old.down > 0, 'wrak nie wstaje');
  assert.ok(!gone(old, 20) && gone(old, 120));
  const fixed = whole(old);
  assert.ok(!fixed.wreck && !fixed.down && !fixed.hurt);
});

test('zabity nie wstaje i leży, dopóki gracz jest blisko', () => {
  const body = rest(kill({ id: 1, x: 0, z: 0 }, { x: 0, y: 0, z: 2, height: 0.7 }), KILLED.stay + 1);
  assert.ok(body.down > 0 && !gone(body, KILLED.leave - 1) && gone(body, KILLED.leave + 1));
  assert.ok(!gone({ id: 2, down: 0 }, 999)); // zdrowego nikt nie zabiera
});

test('wybuch odpycha od siebie, z bliska mocniej', () => {
  const [near, far] = [1, 4].map((x) => blastPush({ x, z: 0 }, { x: 0, z: 0 }, 5));
  assert.ok(near.x > far.x && far.x > 0 && near.y > far.y && near.z === 0);
});

test('odłamek spada, odbija się i zostaje na płask', () => {
  const piece = { x: 0, y: 1, z: 0, vx: 3, vy: 5, vz: 0, rx: 1, ry: 0, rz: 2, wx: 6, wz: -5, thick: 0.03, bounce: 0.3, still: false };
  for (let i = 0; i < 600; i++) stepPiece(piece, 1 / 60, () => 0);
  assert.ok(piece.still && Math.abs(piece.y - 0.03) < 1e-9 && piece.x > 1);
});
