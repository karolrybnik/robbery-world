import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FIT, fromBlock, homeAt, isOpenBlock, levelName, stairwells, toBlock, wayIn } from '../src/blockPlan.js';
import { aimed, createVisit, hintFor, inLift, levelOf, onRoof, press, stepVisit, worldOf } from '../src/blockInside.js';
import { BOARD, LIFT, buttons, createLift, sendLift, stepLift } from '../src/blockLift.js';
import { toPoints } from '../src/marokoMap.js';

const shape = JSON.parse(readFileSync('assets/interiors/blok.json', 'utf8'));
const DT = 1 / 60;
// Blok 40 × 12 m, 11 pięter, front na północ (z = 0), wnętrze w stronę +z.
const block = (change = {}) => ({ k: 'block', h: 33.5, p: [0, 0, 40, 0, 40, 12, 0, 12], f: [0, -1], ...change });
const wells = (b = block(), heightAt = () => 0) => stairwells(b, toPoints(b.p), null, 0, heightAt);
const idle = { keys: {}, yaw: 0, pitch: 0 };

function play(visit, seconds, input, stop = () => false) {
  const events = [];
  for (let t = 0; t < seconds; t += DT) {
    const step = stepVisit(visit, { ...idle, ...input, yaw: (input.yaw ?? 0) + visit.e.turn }, DT);
    visit = step.visit;
    if (step.event) events.push(step.event);
    if (step.out || stop(visit)) return { visit, out: step.out, events, t };
  }
  return { visit, out: null, events, t: seconds };
}
// Idzie w stronę punktu z układu modułu (x, głębokość).
function walkTo(visit, x, deep, seconds = 8, keys = {}) {
  const goal = { x: x * visit.e.wide * visit.e.side, z: -deep };
  let result = { visit, out: null };
  for (let t = 0; t < seconds; t += DT) {
    const [dx, dz] = [goal.x - result.visit.me.x, goal.z - result.visit.me.z];
    if (Math.hypot(dx, dz) < 0.12) return { ...result, there: true };
    result = stepVisit(result.visit, { keys: { forward: true, ...keys }, yaw: Math.atan2(-dx, -dz) + visit.e.turn, pitch: 0 }, DT);
    if (result.out) return result;
  }
  return { ...result, there: false };
}

test('układ klatki w kodzie zgadza się z plikiem z Blendera', () => {
  assert.deepEqual(FIT, { column: shape.column, floor: shape.floor, left: shape.left, right: shape.right, depth: shape.depth, flat: shape.flat });
});

test('długi blok ma dwie klatki, drzwi są w ścianie frontowej, a układ mieści się w środku', () => {
  const list = wells();
  assert.equal(list.length, 2);
  for (const e of list) {
    assert.ok(Math.abs(e.z) < 0.01 && e.out[1] < -0.99, 'front');
    assert.equal(e.last, e.floors);
    assert.ok(e.home && e.roof);
    for (const [x, z] of [[0, 0], [3, -4], [-2, 1]]) {
      const back = toBlock(e, fromBlock(e, { x, z }));
      assert.ok(Math.hypot(back.x - x, back.z - z) < 1e-9);
    }
    const deep = fromBlock(e, { x: 0, z: -3 });
    assert.ok(deep.z > 2.9 && deep.x > 0 && deep.x < 40);
  }
});

test('niskie, wąskie i specjalne budynki nie mają wnętrza', () => {
  assert.equal(wells(block({ h: 6 })).length, 0);
  assert.equal(wells(block({ p: [0, 0, 40, 0, 40, 4, 0, 4] })).length, 0);
  for (const name of ['closed', 'truck', 'church', 'design', 'photo']) assert.ok(!isOpenBlock(block({ [name]: true }), toPoints(block().p)));
});

test('na stoku parter jest nad ziemią, a na bardzo stromym nie ma wejścia', () => {
  const hill = wells(block(), (x, z) => z * 0.06);
  assert.ok(hill.length && hill.every((e) => e.y > 0.25 && e.tall < 1.02));
  assert.equal(wells(block(), (x, z) => z * 0.5).length, 0);
});

test('dom ze spadzistym dachem ma ostatnie piętro zamiast dachu', () => {
  const [e] = wells(block({ k: 'house', h: 12 }));
  assert.equal(e.roof, false);
  assert.equal(e.last, e.floors - 1);
  assert.equal(levelName(e, e.last), '3');
  assert.equal(homeAt(e, e.last), null);
});

test('drzwi z dokładnego modelu mają pierwszeństwo', () => {
  const b = block();
  const way = wayIn(b, toPoints(b.p), { p: b.p, h: 30, ways: [[3], [9]], front: 1 });
  assert.deepEqual(way.doors, [3, 9]);
  assert.equal(way.floors, 10);
});

test('winda: jedzie na dach, niesie gracza, a za drzwiami jest wyjście na dach', () => {
  let visit = createVisit(wells()[0], shape);
  assert.match(hintFor(walkTo(visit, 0, 2.6).visit, idle), /przywołaj/);
  visit = press(walkTo(visit, 0, 2.6).visit, idle, false);
  visit = play(visit, 2, {}).visit;
  assert.ok(visit.lift.open > 0.9);
  let walk = walkTo(visit, 0, 4.2);
  assert.ok(walk.there && inLift(walk.visit));
  visit = press(walk.visit, idle, false);
  const ride = play(visit, 30, {}, (v) => v.lift.goal === null && v.lift.open === 1);
  visit = ride.visit;
  assert.deepEqual(ride.events, ['start', 'ding']);
  assert.ok(ride.t > 8 && ride.t < 18, `${ride.t}`);
  assert.equal(levelOf(visit), visit.e.last);
  assert.ok(Math.abs(visit.me.y - visit.e.last * visit.rise) < 0.03);
  visit = walkTo(visit, 0, 2.5).visit;
  walk = walkTo(visit, 3, 2.4);
  assert.ok(walk.there && onRoof(walk.visit), 'na dachu');
  assert.ok(Math.abs(worldOf(walk.visit).y - 33.5) < 0.05);
});

test('schodami da się wejść z parteru na dach i zejść z powrotem', () => {
  let visit = createVisit(wells(block({ h: 12 }))[0], shape);
  for (let level = 0; level < visit.e.last; level++) {
    for (const [x, deep] of [[-2.2, 0.95], [-2.26, 4.2], [-3.75, 4.2], [-3.75, 0.95]]) {
      const walk = walkTo(visit, x, deep);
      assert.ok(walk.there, `poziom ${level}, ${x}, ${deep}: ${JSON.stringify(walk.visit.me)}`);
      visit = walk.visit;
    }
    assert.ok(Math.abs(visit.me.y - (level + 1) * visit.rise) < 0.03, `${visit.me.y}`);
  }
  for (const [x, deep] of [[-3.75, 4.2], [-2.26, 4.2], [-2.26, 0.95]]) visit = walkTo(visit, x, deep).visit;
  visit = play(visit, 0.5, {}).visit;
  assert.ok(Math.abs(visit.me.y - (visit.e.last - 1) * visit.rise) < 0.03, `${JSON.stringify(visit.me)} ${visit.rise}`);
});

test('wyjście drzwiami stawia przed budynkiem', () => {
  const visit = createVisit(wells()[0], shape);
  const { out } = walkTo(visit, 0, -2);
  assert.ok(out && out.y === 0);
  assert.ok(out.z < -1.2 && Math.abs(out.x - visit.e.x) < 0.8);
});

test('z dachu nie spada się przypadkiem, ale murek da się przeskoczyć', () => {
  const e = wells()[0];
  const visit = createVisit(e, shape);
  const top = e.last * visit.rise;
  visit.me = { ...visit.me, x: 4 * e.side, y: top, z: -2 };
  const still = play(visit, 4, { keys: { forward: true }, yaw: Math.PI });
  assert.equal(still.out, null);
  assert.ok(onRoof(still.visit) && still.visit.me.y > top - 0.05);
  const jump = play(still.visit, 3, { keys: { forward: true, run: true, jump: true }, yaw: Math.PI });
  assert.ok(jump.out?.fell);
  assert.ok(jump.out.z < -0.4 && jump.out.worldY > 30);
});

test('do otwartego mieszkania da się wejść, a zamknięte nie puszcza', () => {
  const e = wells()[0];
  const levels = Array.from({ length: e.floors }, (_, i) => i);
  const [open, locked] = [levels.find((l) => homeAt(e, l)), levels.find((l) => !homeAt(e, l))];
  assert.ok(levels.filter((l) => homeAt(e, l)).length >= levels.length / 2);
  for (const [level, there] of [[open, true], [locked, false]]) {
    const visit = createVisit(e, shape);
    visit.me = { ...visit.me, x: 0.2 * e.side, y: level * visit.rise + 0.01, z: -2.38 };
    assert.equal(walkTo(visit, 2.3, 2.38, 4).there, there, `poziom ${level}`);
  }
});

test('w każdym mieszkaniu jest wolne przejście pod oba okna', () => {
  for (const name of ['prl', 'nowe', 'remont', 'biuro']) {
    const free = (x, y) => !shape.solids[name].some(([a, b, c, d, low, high]) => low < 1.7 && high > 0.05 && x > a - 0.35 && x < b + 0.35 && y > c - 0.35 && y < d + 0.35);
    const seen = new Set(['23,24']);
    const line = [[23, 24]];
    while (line.length) {
      const [i, j] = line.pop();
      for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
        if (seen.has(`${a},${b}`) || a < 16 || a > 76 || b < 2 || b > 50 || !free(a / 10, b / 10)) continue;
        seen.add(`${a},${b}`);
        line.push([a, b]);
      }
    }
    assert.ok(seen.size > 250, `${name}: ${seen.size}`);
    assert.ok([...seen].some((k) => Number(k.split(',')[0]) > 58), `${name}: drugie okno`);
  }
});

test('tablica w windzie: każdy poziom ma guzik i da się w niego wycelować', () => {
  for (const last of [3, 6, 11, 18]) {
    const list = buttons(last);
    assert.equal(list.length, last + 1);
    for (const b of list) assert.ok(b.x - b.size / 2 >= -0.001 && b.x + b.size / 2 <= BOARD.w + 0.001 && b.y + b.size / 2 <= BOARD.h);
  }
  for (const e of wells()) {
    const visit = createVisit(e, shape);
    visit.me = { ...visit.me, x: 0, z: -4 };
    const back = -(shape.lift.y[1] - 0.03);
    for (const b of buttons(e.last)) {
      const [dx, dy, dz] = [BOARD.x * e.side * e.wide - BOARD.w / 2 + b.x, BOARD.y + b.y - 1.6 - visit.me.y, back + 4];
      const look = { yaw: Math.atan2(-dx, -dz) + e.turn, pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
      assert.equal(aimed(visit, look), b.level);
      assert.equal(press(visit, look, true).lift.goal ?? 0, b.level);
    }
    assert.equal(aimed(visit, { yaw: e.turn + Math.PI, pitch: 0 }), null);
  }
});

test('pusta winda podjeżdża szybko, drzwi nie zamykają się na kimś, a hamowanie trafia w piętro', () => {
  let lift = sendLift(createLift(0, 3), 11, false);
  assert.ok(33 - lift.y <= LIFT.near);
  lift = { ...createLift(2, 3), open: 1, goal: 5 };
  for (let i = 0; i < 120; i++) lift = stepLift(lift, DT, true).lift;
  assert.equal(lift.open, 1);
  let fastest = 0;
  for (let i = 0; i < 900 && lift.goal !== null; i++) {
    const before = lift.y;
    lift = stepLift(lift, DT).lift;
    fastest = Math.max(fastest, (lift.y - before) / DT);
  }
  assert.equal(lift.y, 15);
  assert.ok(fastest <= LIFT.speed + 0.01);
});
