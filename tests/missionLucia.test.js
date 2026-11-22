import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  LUCIA_SPOT, LUCIA_LINES, TALK_DISTANCE, SEAT_BEHIND, createLuciaMission, startLuciaMission, stepLuciaMission,
  luciaLine, luciaHint, inGarden, seatSpot, isPlaying,
} from '../src/missionLucia.js';
import { PRISON, prisonParts } from '../src/prison.js';
import { toSolid } from '../src/rooms.js';
import { GARDEN } from '../src/villa.js';
import { linesTime } from '../src/prologue.js';

const at = (x, z) => ({ x, y: 0, z });
const bikeAt = (x, z, heading = 0) => ({ x, z, heading, speed: 0 });
const FAR = at(0, 0); // w mieście, daleko od więzienia
const NEAR = at(LUCIA_SPOT.x, LUCIA_SPOT.z + 2);
const HOME = { x: (GARDEN.minX + GARDEN.maxX) / 2, z: GARDEN.minZ + 3 };

// Kilka klatek pod rząd w tym samym miejscu.
function run(m, world, seconds, dt = 0.1) {
  let next = m;
  const events = [];
  for (let t = 0; t < seconds; t += dt) {
    next = stepLuciaMission(next, world, dt);
    if (next.event) events.push(next.event);
  }
  return { m: next, events };
}

// Od startu do chwili, gdy Lucia czeka na motor.
function untilBoard() {
  const world = { player: NEAR, bike: bikeAt(0, 0), riding: false }; // przyszliśmy pieszo
  return run(startLuciaMission(), world, linesTime(LUCIA_LINES.meet) + 0.5).m;
}

test('na początku misja nie trwa, a Start zaczyna od jazdy pod więzienie', () => {
  assert.equal(createLuciaMission().stage, 'off');
  assert.equal(isPlaying(createLuciaMission()), false);
  const m = startLuciaMission();
  assert.equal(m.stage, 'toPrison');
  assert.match(luciaHint(m, { riding: false, bike: bikeAt(0, 0) }), /więzienie/);
});

test('Lucia czeka przed bramą więzienia, po stronie autostrady', () => {
  assert.equal(LUCIA_SPOT.x, PRISON.x);
  assert.ok(LUCIA_SPOT.z > PRISON.z + PRISON.d / 2, 'przed murem, nie w środku');
  assert.ok(LUCIA_SPOT.z < 0, 'między murem a autostradą (z = 0)');
});

test('daleko od Lucii nic się nie dzieje', () => {
  const { m, events } = run(startLuciaMission(), { player: FAR, bike: bikeAt(0, 0), riding: false }, 3);
  assert.equal(m.stage, 'toPrison');
  assert.deepEqual(events, []);
});

test('gdy podjedziemy pod więzienie, zaczyna się rozmowa z Lucią', () => {
  const m = stepLuciaMission(startLuciaMission(), { player: NEAR, bike: bikeAt(0, 0), riding: false }, 0.1);
  assert.ok(Math.hypot(NEAR.x - LUCIA_SPOT.x, NEAR.z - LUCIA_SPOT.z) <= TALK_DISTANCE);
  assert.equal(m.stage, 'meet');
  assert.equal(m.event, 'met');
  assert.equal(luciaLine(m).who, 'lucia');
});

test('rozmowa mówi o wyjściu z więzienia i o bracie, a potem Lucia czeka na motor', () => {
  const all = LUCIA_LINES.meet.map((l) => l.text).join(' ');
  assert.match(all, /bra(t|cie)/i);
  assert.match(all, /motor/i);
  assert.ok(LUCIA_LINES.meet.some((l) => l.who === 'ty') && LUCIA_LINES.meet.some((l) => l.who === 'lucia'));
  const m = untilBoard();
  assert.equal(m.stage, 'board');
  assert.equal(luciaLine(m), null);
});

test('pieszo Lucia nie wsiada: trzeba przyprowadzić motor', () => {
  const m = run(untilBoard(), { player: NEAR, bike: bikeAt(0, 0), riding: false }, 1).m;
  assert.equal(m.stage, 'board');
  assert.match(luciaHint(m, { riding: false, bike: bikeAt(0, 0) }), /motor/);
});

test('gdy podjedziemy motorem, Lucia siada za nami (my prowadzimy)', () => {
  const bike = bikeAt(LUCIA_SPOT.x + 1, LUCIA_SPOT.z, Math.PI / 2);
  const m = stepLuciaMission(untilBoard(), { player: at(bike.x, bike.z), bike, riding: true }, 0.1);
  assert.equal(m.stage, 'ride');
  assert.equal(m.event, 'boarded');
  assert.equal(m.lucia.onBike, true);
  const seat = seatSpot(bike);
  assert.ok(Math.abs(Math.hypot(seat.x - bike.x, seat.z - bike.z) - SEAT_BEHIND) < 1e-9);
  // Motor jedzie w stronę (-sin, -cos), więc Lucia jest po przeciwnej stronie (za nami).
  const forward = { x: -Math.sin(bike.heading), z: -Math.cos(bike.heading) };
  assert.ok((m.lucia.x - bike.x) * forward.x + (m.lucia.z - bike.z) * forward.z < 0, 'Lucia za kierowcą');
  assert.equal(m.lucia.heading, bike.heading);
});

test('w czasie jazdy Lucia jedzie razem z motorem', () => {
  const bike = bikeAt(LUCIA_SPOT.x, LUCIA_SPOT.z);
  let m = stepLuciaMission(untilBoard(), { player: at(bike.x, bike.z), bike, riding: true }, 0.1);
  const moved = bikeAt(50, 0, 1);
  m = stepLuciaMission(m, { player: at(50, 0), bike: moved, riding: true }, 0.1);
  assert.deepEqual({ x: m.lucia.x, z: m.lucia.z }, { x: seatSpot(moved).x, z: seatSpot(moved).z });
  assert.match(luciaHint(m, { riding: true, bike: moved }), /willi/);
});

test('gdy zsiądziemy w drodze, Lucia staje obok i czeka, aż znowu wsiądziemy', () => {
  const bike = bikeAt(LUCIA_SPOT.x, LUCIA_SPOT.z);
  let m = stepLuciaMission(untilBoard(), { player: at(bike.x, bike.z), bike, riding: true }, 0.1);
  m = stepLuciaMission(m, { player: at(bike.x + 1.3, bike.z), bike, riding: false }, 0.1);
  assert.equal(m.stage, 'board');
  assert.equal(m.lucia.onBike, false);
  assert.ok(Math.hypot(m.lucia.x - bike.x, m.lucia.z - bike.z) < 2, 'stoi przy motorze');
  m = stepLuciaMission(m, { player: at(bike.x, bike.z), bike, riding: true }, 0.1);
  assert.equal(m.stage, 'ride');
});

test('w ogrodzie willi jest rozmowa na koniec i misja jest ukończona', () => {
  assert.ok(inGarden(HOME));
  assert.ok(!inGarden(LUCIA_SPOT));
  const start = bikeAt(LUCIA_SPOT.x, LUCIA_SPOT.z);
  let m = stepLuciaMission(untilBoard(), { player: at(start.x, start.z), bike: start, riding: true }, 0.1);
  const home = bikeAt(HOME.x, HOME.z);
  m = stepLuciaMission(m, { player: at(home.x, home.z), bike: home, riding: true }, 0.1);
  assert.equal(m.stage, 'home');
  assert.equal(m.lucia.onBike, false, 'Lucia schodzi z motoru');
  assert.equal(luciaLine(m).who, 'lucia');
  const { m: end, events } = run(m, { player: at(home.x, home.z), bike: home, riding: true }, linesTime(LUCIA_LINES.home) + 0.5);
  assert.equal(end.stage, 'done');
  assert.deepEqual(events, ['done']);
  assert.equal(isPlaying(end), false);
});

test('ukończoną misję można zagrać jeszcze raz', () => {
  assert.equal(startLuciaMission().stage, 'toPrison');
  assert.equal(stepLuciaMission({ ...createLuciaMission(), stage: 'done' }, { player: NEAR, bike: bikeAt(0, 0), riding: false }, 1).stage, 'done');
});

test('Lucia nie stoi w murze więzienia', () => {
  for (const s of prisonParts().map(toSolid)) {
    const inside = LUCIA_SPOT.x > s.minX && LUCIA_SPOT.x < s.maxX && LUCIA_SPOT.z > s.minZ && LUCIA_SPOT.z < s.maxZ && s.minY < 1;
    assert.ok(!inside);
  }
});
