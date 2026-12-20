import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createScooter, scooterEye } from '../src/scooter.js';
import { SCOOTERS } from '../src/scooterTypes.js';
import { WHEELIE, noTrick, stepTricks, trickText } from '../src/scooterTricks.js';
import { BOUNCE, STAND, bounces, scraping, seatGap, trickKeys } from '../src/ecrossTricks.js';
import { scooterSound } from '../src/scooterSounds.js';

const DT = 1 / 60;
const NEVER = () => 0.999; // bez wobblingu
const ALL = { leg: true, noHands: true, stand: true, clock: true, jump: true };
const at = (speed = 12, model = 'lightbeex') => ({ ...createScooter({ x: 0, z: 0, heading: 0, model }), speed });
const balance = (s) => ({ raise: s.tilt + s.tiltSpeed * 0.5 < 0.5, lower: s.tilt + s.tiltSpeed * 0.5 > 0.6 });

function play(s, seconds, controls = {}) {
  for (let t = 0; t < seconds; t += DT) s = stepTricks(s, typeof controls === 'function' ? controls(s) : controls, DT, NEVER);
  return s;
}
const wheelie = (model) => play(stepTricks(at(12, model), { wheelie: true }, DT, NEVER), 1, balance);

test('na e-crossie nie ma nogi za ramę, a na hulajnodze nie ma tricków e-crossa', () => {
  assert.ok(!('leg' in trickKeys(SCOOTERS.lightbeex, ALL)));
  assert.deepEqual(trickKeys(SCOOTERS.t10, ALL), { leg: true, hop: true });
  const scooter = play(wheelie('t10'), 1, (s) => ({ ...balance(s), ...trickKeys(SCOOTERS.t10, ALL) }));
  assert.deepEqual([scooter.leg, scooter.bounce, scooter.noHands, scooter.stand, scooter.clock, scooter.hop], [1, 0, 0, 0, 0, 0]);
});

test('podskakiwanie: w czasie jazdy i na jednym kole, oczy idą w górę i w dół, a na postoju nic', () => {
  let s = at();
  const heights = [];
  for (let t = 0; t < 3; t += DT) {
    s = stepTricks(s, { bounce: true }, DT, NEVER);
    if (t > 1) heights.push(scooterEye(s).y - scooterEye(at()).y);
  }
  assert.ok(Math.max(...heights) > BOUNCE.height * 0.95 && Math.min(...heights) < 0.02);
  assert.equal(bounces(s), Math.floor(3 * BOUNCE.rate));
  assert.match(trickText(s).title, /^PODSKOKI x5$/);
  assert.equal(seatGap(play(s, 1)), 0);
  assert.equal(play(at(0), 1, { bounce: true }).bounce, 0);
  const up = play(wheelie(), 10, (now) => ({ ...balance(now), bounce: true }));
  assert.equal(up.trick, 'wheelie', 'da się podskakiwać i utrzymać koło');
  assert.match(trickText(up).title, /WHEELIE .* \+ PODSKOKI/);
});

test('bez rąk i stanie na siedzeniu: tylko w czasie wheelie, trudniejsze, ale do utrzymania', () => {
  const keys = { noHands: true, stand: true };
  assert.deepEqual([play(at(), 1, keys).noHands, play(at(), 1, keys).stand], [0, 0]);
  const s = play(wheelie(), 12, (now) => ({ ...balance(now), ...keys }));
  assert.deepEqual([s.trick, s.noHands, s.stand], ['wheelie', 1, 1]);
  assert.match(trickText(s).title, /BEZ RĄK \+ STANIE NA SIEDZENIU/);
  assert.ok(scooterEye({ ...at(), stand: 1 }).y - scooterEye(at()).y > STAND.height - 0.01);
  const start = { ...wheelie(), tilt: 0.65, tiltSpeed: 0 };
  assert.ok(play(start, 0.8, keys).tilt > play(start, 0.8).tilt, 'szybciej ucieka od równowagi');
});

test("12 o'clock: motocykl staje prawie w pionie, lecą iskry, a po puszczeniu wraca bez upadku", () => {
  for (const model of ['lightbeex', 'x1', 'in10']) {
    const s = play(wheelie(model), 4, { clock: true });
    assert.equal(s.trick, 'wheelie');
    assert.ok(s.tilt > WHEELIE.fall && scraping(s), `${s.tilt}`);
    assert.equal(trickText(s).warning, '');
    assert.match(trickText(s).title, /12 O'CLOCK/);
    const back = play(s, 1.1);
    assert.equal(back.trick, 'wheelie');
    assert.ok(back.tilt < WHEELIE.high && back.clock === 0 && !scraping(back), `${back.tilt}`);
    assert.equal(play(s, 2, { clock: true, raise: true }).trick, 'fall', 'za wysoko przewraca');
  }
  assert.ok(scooterSound('lightbeex', { speed: 10, scrape: true }).rub.volume > 0);
});

test('bunny hop: skok i lądowanie, z podskakiwania wyższy, a trzymana spacja nie skacze w kółko', () => {
  const jump = (s) => {
    let [top, time] = [0, 0];
    do {
      s = stepTricks(s, { hop: true }, DT, NEVER);
      top = Math.max(top, s.hop);
      time += DT;
    } while (s.hop > 0 && time < 5);
    return { s, top, time };
  };
  const low = jump(at());
  assert.ok(low.top > 0.4 && low.top < 0.7 && low.time < 1, `${low.top}`);
  assert.ok(jump(play(at(), 1, { bounce: true })).top > low.top * 1.6);
  assert.equal(play(low.s, 1, { hop: true }).hop, 0);
  assert.ok(stepTricks(play(low.s, 0.1), { hop: true }, DT).hop > 0, 'po puszczeniu można skoczyć znowu');
  assert.equal(play(at(1), 0.1, { hop: true }).hop, 0, 'za wolno');
  const air = stepTricks(at(), { hop: true }, DT);
  assert.equal(stepTricks(air, { wheelie: true }, DT).trick, 'none');
  assert.ok(scooterEye(air).y > scooterEye(at()).y);
});

test('upadek kończy wszystkie tricki', () => {
  const s = play({ ...wheelie(), bounce: 1, stand: 1, noHands: 1 }, 2, { raise: true });
  assert.equal(s.trick, 'fall');
  for (const key of ['bounce', 'stand', 'noHands', 'clock', 'hop']) assert.equal(s[key], noTrick()[key]);
});
