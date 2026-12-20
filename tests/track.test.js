import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CORNERS, START, TRACK, centerLine, distanceToLine, trackTrees, trackWalls } from '../src/track.js';
import { createScooter, stepScooter } from '../src/scooter.js';
import { insidePolygon, toPoints } from '../src/marokoMap.js';

const line = centerLine();
const walls = trackWalls();
const next = (i) => line[(i + 1) % line.length];

test('między zakrętami są długie proste, a łuki są gładkie i na siebie nie wchodzą', () => {
  const straights = line.flatMap((p, i) => (p[2] === next(i)[2] ? [] : [Math.hypot(next(i)[0] - p[0], next(i)[1] - p[1])]));
  assert.equal(straights.length, CORNERS.length);
  assert.ok(Math.min(...straights) > 200, `najkrótsza prosta: ${Math.min(...straights)}`);
  for (let i = 0; i < line.length; i++) {
    const [a, b, c] = [line[i], next(i), next(i + 1)];
    const turn = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]);
    assert.ok(Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) < 0.12, `załamanie przy ${i}`);
  }
});

test('tor leży poza miastem, a start jest na jego środku', () => {
  const map = JSON.parse(readFileSync('assets/maps/maroko-nowiny.json', 'utf8'));
  for (const [x, z] of line) assert.ok(!insidePolygon(x, z, toPoints(map.wall)) && Math.abs(x) < 20000 && Math.abs(z) < 20000);
  assert.ok(Math.min(...toPoints(map.wall).map((p) => p[0])) - Math.max(...line.map((p) => p[0])) > 600, 'z toru nie widać miasta');
  assert.ok(distanceToLine(START.x, START.z, line) < 0.01);
});

test('drzewa nie stoją na torze', () => {
  const trees = toPoints(trackTrees(line));
  assert.ok(trees.length > 100);
  for (const [x, z] of trees) assert.ok(distanceToLine(x, z, line) > TRACK.width / 2 + 1);
});

// Prosty kierowca: patrzy 25 m przed siebie i nie puszcza gazu.
test('całe okrążenie da się przejechać Joyorem na pełnym gazie (84 km/h) bez dotknięcia bariery', () => {
  let s = { ...createScooter(START), heading: START.heading };
  const passed = new Set();
  for (let t = 0; t < 400 && passed.size < CORNERS.length; t += 1 / 60) {
    const i = line.reduce((best, p, k) => (Math.hypot(p[0] - s.x, p[1] - s.z) < Math.hypot(line[best][0] - s.x, line[best][1] - s.z) ? k : best), 0);
    const look = { x: s.x - Math.sin(s.heading) * 25, z: s.z - Math.cos(s.heading) * 25 };
    let best = null;
    line.forEach(([ax, az], k) => {
      const dx = next(k)[0] - ax;
      const dz = next(k)[1] - az;
      const along = ((look.x - ax) * dx + (look.z - az) * dz) / (dx * dx + dz * dz);
      const u = Math.max(0, Math.min(1, along));
      const gap = Math.hypot(look.x - ax - dx * u, look.z - az - dz * u);
      if (!best || gap < best.gap) best = { gap, x: ax + dx * u, z: az + dz * u };
    });
    const wanted = Math.atan2(-(best.x - s.x), -(best.z - s.z));
    const off = Math.atan2(Math.sin(wanted - s.heading), Math.cos(wanted - s.heading));
    s = stepScooter(s, { forward: true, back: false, left: off > 0.02, right: off < -0.02 }, 1 / 60, walls);
    if (Math.hypot(line[i][0] - s.x, line[i][1] - s.z) < 15) passed.add(line[i][2]);
    assert.ok(distanceToLine(s.x, s.z, line) < TRACK.width / 2 - 0.5, `zjechał z toru po ${t.toFixed(0)} s`);
  }
  assert.equal(passed.size, CORNERS.length);
});

test('bariery zatrzymują nawet 300 km/h', () => {
  for (let k = 0; k < 12; k++) {
    let s = { ...createScooter({ ...START, model: 'thunder3' }), vesc: true, heading: (k * Math.PI) / 6 };
    for (let i = 0; i < 400; i++) s = stepScooter(s, { forward: true, back: false, left: false, right: false }, 0.05, walls);
    assert.ok(distanceToLine(s.x, s.z, line) < TRACK.width / 2);
  }
});
