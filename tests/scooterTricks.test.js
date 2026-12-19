import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createScooter, scooterEye, stepScooter } from '../src/scooter.js';
import { FALL_TIME, STOPPIE, WHEELIE, WHEEL_RADIUS, WHEEL_Z, lying, rideKeys, stepTricks, tiltPoint, trickText } from '../src/scooterTricks.js';

const DT = 1 / 60;
const NEVER = () => 0.999; // los: nigdy nie ma wobblingu
const ALWAYS = () => 0; // los: wobbling zawsze
const at = (speed) => ({ ...createScooter({ x: 0, z: 0, heading: 0 }), speed });
const start = (speed = 12) => stepTricks(at(speed), { wheelie: true }, DT, NEVER);

// controls może być funkcją stanu (np. gracz, który balansuje).
function play(s, seconds, controls = {}, rng = NEVER) {
  for (let t = 0; t < seconds; t += DT) s = stepTricks(s, typeof controls === 'function' ? controls(s) : controls, DT, rng);
  return s;
}
const balance = (s) => ({ raise: s.tilt + s.tiltSpeed * 0.5 < 0.5, lower: s.tilt + s.tiltSpeed * 0.5 > 0.6 });

test('Ctrl podrywa przednie koło, ale nie na postoju', () => {
  assert.equal(start(1).trick, 'none');
  const up = play(start(), 0.8);
  assert.equal(up.trick, 'wheelie');
  assert.ok(up.tilt > WHEELIE.low && up.tilt < WHEELIE.high, `wysokość ${up.tilt}`);
});

test('bez klikania koło samo opada, a z klikaniem da się jechać na kole długo', () => {
  assert.equal(play(start(), 6).trick, 'none');
  const long = play(start(), 20, balance);
  assert.equal(long.trick, 'wheelie');
  assert.ok(long.best > 19);
});

test('za wysoko = upadek, potem sam wstaje; lewy klik ratuje', () => {
  let s = start();
  while (s.trick === 'wheelie' && s.tilt < WHEELIE.high) s = stepTricks(s, { raise: true }, DT, NEVER);
  assert.match(trickText(s).warning, /ZA WYSOKO/);
  assert.notEqual(play(s, 0.8, { lower: true }).trick, 'fall');
  const fallen = play(s, 1, { raise: true });
  assert.equal(fallen.trick, 'fall');
  assert.ok(lying(fallen) > 0.9 && scooterEye(fallen).y < 0.5, 'leży');
  assert.deepEqual(rideKeys(fallen, { forward: true }), { forward: false, back: false, left: false, right: false });
  const up = play(fallen, FALL_TIME);
  assert.deepEqual([up.trick, up.speed, up.tilt, lying(up)], ['none', 0, 0, 0]);
  assert.ok(up.best > 0, 'rekord zostaje');
});

test('za nisko jest szansa na wobbling: bez gazu mija, z gazem kończy się upadkiem', () => {
  assert.equal(play(start(), 6, {}, NEVER).wobble, 0);
  let s = start();
  while (s.wobble === 0 && s.trick === 'wheelie') s = stepTricks(s, {}, DT, ALWAYS);
  assert.ok(s.wobble > 0);
  assert.match(trickText(s).warning, /WOBBLING/);
  const landed = { ...s, trick: 'none', tilt: 0, tiltSpeed: 0 };
  assert.equal(play(landed, 1.5).wobble, 0);
  assert.equal(play(landed, 1.5).trick, 'none');
  assert.equal(play(landed, 3.5, { gas: true }).trick, 'fall');
});

test('stoppie: tył idzie w górę, hulajnoga hamuje do zera i wraca na oba koła', () => {
  let s = at(15);
  let lowest = 0;
  const keys = { forward: true, run: true, back: false, left: false, right: false };
  for (let t = 0; t < 2.2; t += DT) {
    s = stepTricks(s, { stoppie: true, gas: true }, DT, NEVER);
    s = stepScooter(s, rideKeys(s, keys), DT, new Map());
    lowest = Math.min(lowest, s.tilt);
    if (s.trick === 'none') break;
  }
  assert.ok(Math.abs(lowest - STOPPIE.tilt) < 0.01);
  assert.ok(s.speed < 1 && s.trick === 'none' && s.tilt === 0);
  assert.equal(stepTricks({ ...s, speed: 10 }, { stoppie: true }, DT).trick, 'none', 'nowe stoppie dopiero po puszczeniu klawiszy');
  assert.equal(stepTricks(at(2), { stoppie: true }, DT).trick, 'none', 'za wolno');
});

test('jedna ręka i noga za ramę działają tylko w czasie wheelie', () => {
  const both = { oneHand: true, leg: true };
  assert.equal(play(at(10), 1, both).hand, 0);
  const s = play(start(), 1, (now) => ({ ...balance(now), ...both }));
  assert.deepEqual([s.hand, s.leg], [1, 1]);
  assert.match(trickText(s).title, /ONE HAND \+ NOGA ZA RAMĘ/);
  const back = play(s, 1, balance);
  assert.deepEqual([back.hand, back.leg], [0, 0]);
});

test('koło, na którym jedziemy, zostaje na ziemi', () => {
  for (const [tilt, z] of [[0.6, WHEEL_Z], [-0.5, -WHEEL_Z]]) {
    const axle = tiltPoint(WHEEL_RADIUS, z, tilt);
    assert.ok(Math.abs(axle.y - WHEEL_RADIUS) < 1e-9 && Math.abs(axle.z - z) < 1e-9);
    assert.ok(tiltPoint(WHEEL_RADIUS, -z, tilt).y > 0.4, 'drugie koło jest w górze');
  }
  const flat = tiltPoint(1, 0.2, 0);
  assert.ok(Math.abs(flat.y - 1) < 1e-9 && Math.abs(flat.z - 0.2) < 1e-9);
});
