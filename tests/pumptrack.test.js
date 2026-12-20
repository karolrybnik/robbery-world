import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PATH, PUMP, REACH, gripAt, groundAt, slopeAt, withPumptrack } from '../src/pumptrack.js';
import { MAX_LAUNCH, eyeOnHill, followHills, noseAngle } from '../src/hillJump.js';
import { closestOnSegment, createWalls, insidePolygon, toPoints } from '../src/marokoMap.js';
import { createScooter, scooterEye, stepScooter } from '../src/scooter.js';
import { stepTricks } from '../src/scooterTricks.js';

const raw = JSON.parse(readFileSync('assets/maps/maroko-nowiny.json', 'utf8'));
const map = withPumptrack(raw);
const walls = createWalls(map);
const DT = 1 / 60;
const NEVER = () => 0.999;
const apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const lengthOf = (path) => path.reduce((sum, p, i) => sum + apart(p, path[(i + 1) % path.length]), 0);

// Czy odcinek jest w okolicy pumptracku (dalekich nie liczymy dokładnie, bo mapa jest duża).
const near = (ax, az, bx, bz) => Math.max(ax, bx) > 1130 && Math.min(ax, bx) < 1270 && Math.max(az, bz) > -210 && Math.min(az, bz) < 25;

// Najmniejsza odległość trasy od linii [x, z, ...].
const gapTo = (flat) => {
  const points = toPoints(flat);
  let best = Infinity;
  if (!points.some(([x, z], i) => near(...(points[i - 1] ?? [x, z]), x, z))) return best;
  for (const { x, z } of PATH) {
    for (let i = 1; i < points.length; i++) {
      const c = closestOnSegment(x, z, ...points[i - 1], ...points[i]);
      best = Math.min(best, Math.hypot(x - c.x, z - c.z));
    }
  }
  return best;
};

// Kierowca: patrzy parę metrów przed siebie i trzyma podaną prędkość (m/s).
function lap(speed, seconds) {
  const [a, b] = PATH;
  let s = { ...createScooter({ x: a.x, z: a.z, heading: Math.atan2(a.x - b.x, a.z - b.z) }), mode: 'single', boost: 1 };
  let at = 0;
  let steps = 0;
  const seen = { off: 0, hop: 0, launch: 0 };
  for (let t = 0; t < seconds && steps < PATH.length; t += DT) {
    while (apart(s, PATH[(at + 1) % PATH.length]) <= apart(s, PATH[at])) { at = (at + 1) % PATH.length; steps++; }
    const goal = PATH[(at + 8) % PATH.length];
    const off = Math.atan2(s.x - goal.x, s.z - goal.z) - s.heading;
    const turn = Math.atan2(Math.sin(off), Math.cos(off));
    const rolling = stepTricks(s, {}, DT, NEVER);
    s = followHills(rolling, stepScooter(rolling, { forward: s.speed < speed, left: turn > 0.04, right: turn < -0.04 }, DT, walls, gripAt(s)), DT);
    seen.off = Math.max(seen.off, apart(s, PATH[at]));
    seen.hop = Math.max(seen.hop, s.hop);
    seen.launch = Math.max(seen.launch, s.hopSpeed);
  }
  return { ...seen, done: steps >= PATH.length, s };
}

test('pumptrack jest dużo większy niż prawdziwy i stoi w tym samym miejscu', () => {
  const box = (points) => [0, 1].map((k) => Math.max(...points.map((p) => p[k])) - Math.min(...points.map((p) => p[k])));
  const [big, real] = [toPoints(map.tracks[0]), raw.tracks.flatMap(toPoints)].map(box);
  assert.ok(big[0] * big[1] > 3 * real[0] * real[1], `${big} zamiast ${real}`);
  assert.ok(lengthOf(PATH) > 700, `długość ${lengthOf(PATH)}`);
  assert.ok(PATH.some(({ x, z }) => raw.tracks.flatMap(toPoints).some(([a, b]) => Math.hypot(a - x, b - z) < 3)));
});

test('na trasie i zboczach nie ma budynków, ulic, parkingów, drzew ani muru', () => {
  for (const b of map.buildings) assert.ok(gapTo([...b.p, b.p[0], b.p[1]]) > REACH, JSON.stringify(b.p));
  const entry = (r) => r.t === 'path' && toPoints(r.p).some(([x, z]) => Math.hypot(x - 1187, z + 2) < 4); // ścieżka, którą się tu wchodzi
  for (const r of map.roads) assert.ok(entry(r) || gapTo(r.p) > REACH + r.w / 2, `${r.t} ${r.p.slice(0, 4)}`);
  for (const p of map.parkings) assert.ok(gapTo([...p, p[0], p[1]]) > REACH);
  for (const [x, z] of toPoints(map.trees)) if (near(x, z, x, z)) assert.ok(PATH.every((p) => Math.hypot(p.x - x, p.z - z) > REACH));
  const removed = (raw.trees.length - map.trees.length) / 2;
  assert.ok(removed > 0 && removed < 60, `usunięte drzewa: ${removed}`);
  for (const { x, z } of PATH) assert.ok(insidePolygon(x, z, toPoints(map.wall)));
});

test('sąsiednie kawałki trasy na siebie nie wchodzą', () => {
  PATH.forEach((a, i) => PATH.forEach((b, j) => {
    const along = Math.min(Math.abs(i - j), PATH.length - Math.abs(i - j));
    if (along > 45) assert.ok(apart(a, b) > 2 * REACH, `${a.x},${a.z} i ${b.x},${b.z}`);
  }));
});

test('są górki, hopki i bandy, a ziemia nigdzie nie ma uskoku', () => {
  const tops = PATH.map(({ x, z }) => groundAt(x, z));
  assert.ok(Math.max(...tops) > 1.8 && Math.min(...tops) >= PUMP.base - 0.01);
  const peaks = tops.filter((y, i) => y > 0.8 && y > tops.at(i - 1) && y >= tops[(i + 1) % tops.length]).length;
  assert.ok(peaks > 25, `górek: ${peaks}`);
  for (let x = 1150; x < 1252; x += 0.7) {
    for (let z = -192; z < 4; z += 0.7) {
      const y = groundAt(x, z);
      for (const [dx, dz] of [[0.1, 0], [0, 0.1]]) assert.ok(Math.abs(groundAt(x + dx, z + dz) - y) < 0.2, `uskok przy ${x}, ${z}`);
    }
  }
  const p = PATH.reduce((a, b) => (Math.abs(b.bank) > Math.abs(a.bank) ? b : a));
  const way = -Math.sign(p.bank) * PUMP.half;
  assert.ok(groundAt(p.x - p.dz * way, p.z + p.dx * way) > groundAt(p.x + p.dz * way, p.z - p.dx * way) + 1, 'zewnętrzny brzeg jest wyżej');
  assert.ok(gripAt(p) > 1.5);
});

test('reszta mapy dalej jest płaska', () => {
  for (const [x, z] of [[0, 0], [-185, -98], [1100, -200], [1290, 0], [-9000, 300]]) {
    assert.deepEqual([groundAt(x, z), gripAt({ x, z })], [0, 1]);
    const s = { ...createScooter({ x, z }), speed: 20 };
    const after = followHills(s, { ...s, z: z - 0.3 }, DT);
    assert.deepEqual([after.hop, after.jump], [0, false]);
    assert.equal(slopeAt(s).pitch, 0);
  }
  assert.ok(Math.abs(noseAngle({ hop: 0.3, hopSpeed: 2 }, 0) - 0.12) < 1e-9, 'bunny hop na ulicy wygląda jak wcześniej');
});

test('całe okrążenie da się przejechać bez wypadania z trasy', () => {
  const slow = lap(6, 240);
  assert.ok(slow.done, 'nie dojechał do końca');
  assert.ok(slow.off < PUMP.half, `zjechał o ${slow.off} m`);
});

test('szybka jazda wyrzuca w powietrze, ale nie za wysoko, i zawsze się ląduje', () => {
  const fast = lap(9, 240);
  assert.ok(fast.done && fast.hop > 0.25, `skok ${fast.hop}`);
  // 300 km/h prosto przez najdłuższą prostą
  const p = PATH.find((a) => a.x === 1201 && a.z > -150) ?? PATH[60];
  let s = { ...createScooter({ x: p.x, z: p.z, heading: Math.atan2(-p.dx, -p.dz) }), speed: 80, vesc: true };
  let top = 0;
  for (let t = 0; t < 5; t += DT) {
    const rolling = stepTricks(s, {}, DT, NEVER);
    s = followHills(rolling, { ...rolling, x: s.x + p.dx * 80 * DT, z: s.z + p.dz * 80 * DT }, DT);
    top = Math.max(top, s.hop + groundAt(s.x, s.z));
    assert.ok(s.hopSpeed <= MAX_LAUNCH && s.hop >= 0);
  }
  assert.ok(top > 0.5 && top < 5, `najwyżej ${top}`);
  assert.deepEqual([s.hop, s.jump], [0, false]);
});

test('oczy kierowcy są nad górką i pochylają się razem z nią', () => {
  for (const { x, z, dx, dz } of PATH) {
    const s = createScooter({ x, z, heading: Math.atan2(-dx, -dz) });
    const eye = eyeOnHill(scooterEye(s), s);
    assert.ok(eye.y - groundAt(eye.x, eye.z) > 1.1);
    assert.ok(Math.abs(eye.pitch) < 0.5);
  }
});
