import test from 'node:test';
import assert from 'node:assert/strict';
import { LINKS, createRagdoll, hitJoints, stepRagdoll } from '../src/ragdoll.js';

const at = (x, y, z = 0) => ({ x, y, z });
export const STANDING = {
  pelvis: at(0, 0.95), chest: at(0, 1.3), neck: at(0, 1.48), head: at(0, 1.75), hipL: at(-0.1, 0.92), hipR: at(0.1, 0.92),
  kneeL: at(-0.1, 0.5, -0.02), kneeR: at(0.1, 0.5, -0.02), footL: at(-0.1, 0.09), footR: at(0.1, 0.09), toeL: at(-0.1, 0.03, -0.14), toeR: at(0.1, 0.03, -0.14),
  armL: at(-0.18, 1.42), armR: at(0.18, 1.42), elbowL: at(-0.24, 1.14), elbowR: at(0.24, 1.14), handL: at(-0.26, 0.9), handR: at(0.26, 0.9),
};
const flat = () => 0;
const calm = () => 0.5;
const fall = (push, seconds, ground = flat, blocked = null) => {
  const body = createRagdoll(structuredClone(STANDING), push, undefined, calm);
  for (let t = 0; t < seconds; t += 1 / 60) stepRagdoll(body, 1 / 60, ground, blocked);
  return body;
};
const long = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

test('trafiony pada w stronę, w którą leciał pocisk, i leży na ziemi', () => {
  const { points } = fall({ x: 0, y: 0.5, z: 4, height: 0.7 }, 5);
  assert.ok(points.head.y < 0.45 && points.chest.y < 0.45, `głowa ${points.head.y}`);
  assert.ok(points.chest.z > 0.3, `klatka ${points.chest.z}`);
  for (const [name, p] of Object.entries(points)) assert.ok(p.y > 0 && p.y < 0.8, `${name} ${p.y}`);
});

test('kości mają stałą długość, a ciało po chwili zasypia', () => {
  const body = fall({ x: 6, y: 2, z: 0, height: 0.7 }, 8);
  assert.ok(body.asleep);
  for (const [a, b, k] of LINKS) {
    if (k < 1) continue;
    const [was, now] = [long(STANDING[a], STANDING[b]), long(body.points[a], body.points[b])];
    assert.ok(Math.abs(now - was) < 0.05 + was * 0.12, `${a}-${b}: ${was.toFixed(2)} i ${now.toFixed(2)}`);
  }
});

test('strzał w nogi podcina, a w głowę odrzuca głowę', () => {
  assert.ok(hitJoints(0.2).kneeL > hitJoints(0.2).pelvis);
  assert.ok(hitJoints(0.95).head > hitJoints(0.95).chest);
  const legs = fall({ x: 0, y: 0, z: -5, height: 0.2 }, 0.4).points; // od tyłu kolana się uginają
  assert.ok(legs.kneeL.z < legs.head.z - 0.2);
});

test('wybuch wyrzuca całe ciało, ziemia na zboczu też je zatrzymuje', () => {
  const thrown = fall({ x: 5, y: 7, z: 0 }, 0.5).points;
  assert.ok(thrown.pelvis.y > 2 && thrown.pelvis.x > 1.5);
  const slope = (x) => x * 0.3;
  const { points } = fall({ x: 3, y: 1, z: 0, height: 0.7 }, 6, slope);
  for (const p of Object.values(points)) assert.ok(p.y > slope(p.x), 'pod ziemią');
});

test('ściana zatrzymuje ciało', () => {
  const wall = (x1, z1, x2) => x1 <= 1 && x2 > 1;
  const { points } = fall({ x: 14, y: 2, z: 0 }, 4, flat, wall);
  assert.ok(Object.values(points).every((p) => p.x < 1.3), JSON.stringify(points.pelvis));
});
