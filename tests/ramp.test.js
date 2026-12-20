import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AIR, airKeys, stepAir } from '../src/airTricks.js';
import { trickKeys } from '../src/ecrossTricks.js';
import { eyeOnHill, followHills } from '../src/hillJump.js';
import { cleanState, mixStates, packState } from '../src/netState.js';
import { toPoints } from '../src/marokoMap.js';
import { groundAt } from '../src/pumptrack.js';
import { RAMP, RAMP_START, along, onRamp, profile, rampDone, rampSpeed, rampWalls } from '../src/ramp.js';
import { createScooter, scooterEye, stepScooter } from '../src/scooter.js';
import { SCOOTERS } from '../src/scooterTypes.js';
import { stepTricks, trickText } from '../src/scooterTricks.js';
import { centerLine } from '../src/track.js';

const DT = 1 / 60;
const NEVER = () => 0.999;
const walls = rampWalls();

// Jedna klatka tak jak w grze (escooterFlow.js).
function ride(s, keys, dt = DT, around = walls) {
  const rolling = stepTricks(s, { ...trickKeys(SCOOTERS[s.model], keys), ...airKeys(keys) }, dt, NEVER);
  return stepAir(rampSpeed(followHills(rolling, stepScooter(rolling, keys, dt, around), dt), keys, dt), airKeys(keys), dt);
}

// Cały przejazd rampy. keysAt(hulajnoga, sekundy w powietrzu) = dodatkowe klawisze.
function run(model, keysAt = () => ({}), { vesc = false, dt = DT } = {}) {
  let s = { ...createScooter({ ...RAMP_START, model }), vesc };
  const seen = { height: 0, air: 0, texts: new Set(), falls: 0, speed: 0 };
  for (let t = 0; t < 90 && !rampDone(s); t += dt) {
    s = ride(s, { forward: true, ...keysAt(s, seen.air) }, dt);
    if (s.hop > 2) seen.air += dt;
    seen.speed = Math.max(seen.speed, s.speed * s.boost);
    if (along(s.z) > RAMP.lip) seen.height = Math.max(seen.height, s.hop + groundAt(s.x, s.z));
    if (s.hop > 0 && !seen.from) seen.from = along(s.z);
    if (seen.air && s.hop === 0 && !seen.to) seen.to = along(s.z);
    if (s.trick === 'fall') seen.falls++;
    const text = trickText(s);
    if (text) seen.texts.add(text.title);
  }
  return { ...seen, s, done: rampDone(s) };
}

test('rampa stoi daleko od miasta i od toru, a ziemia na niej nie ma uskoków', () => {
  const map = JSON.parse(readFileSync('assets/maps/maroko-nowiny.json', 'utf8'));
  for (const [x, z] of [...toPoints(map.wall), ...centerLine()]) assert.ok(Math.hypot(x - RAMP.x, z - RAMP.z + RAMP.end / 2) > 1500);
  assert.ok(onRamp(RAMP_START.x, RAMP_START.z) && !onRamp(0, 0));
  assert.equal(groundAt(RAMP_START.x, RAMP_START.z), RAMP.tower);
  for (let s = 0; s < RAMP.end; s += 0.1) assert.ok(Math.abs(profile(s + 0.1) - profile(s)) < 0.1, `uskok w ${s}`);
});

test('każda hulajnoga, też najwolniejsza i z VESC, skacze wysoko i ląduje na zeskoku bez upadku', () => {
  for (const model of Object.keys(SCOOTERS)) {
    for (const options of [{}, { vesc: true }, { dt: 0.05 }]) {
      const { done, falls, height, air, to } = run(model, undefined, options);
      assert.ok(done && falls === 0, `${model}: nie dojechał`);
      assert.ok(height > 22 && height < 50 && air > 2.5 && air < 7, `${model}: ${height} m, ${air} s`);
      assert.ok(to > RAMP.knee && to < RAMP.end - 150, `${model} ląduje w ${to}`);
    }
  }
});

test('na rampie nie ma limitu prędkości: szybsza hulajnoga jedzie szybciej i leci dalej', () => {
  const [slow, fast, vesc] = [run('lightbeex'), run('thunder3'), run('thunder3', undefined, { vesc: true })];
  assert.ok(fast.speed > RAMP.speed * 1.5, `${fast.speed} m/s`);
  assert.ok(fast.to > slow.to + 100 && vesc.to > fast.to + 50, `${slow.to}, ${fast.to}, ${vesc.to}`);
});

test('z rampy da się zrobić potrójne salto i obrót, a po puszczeniu strzałki lądujemy kołami w dół', () => {
  const back = run('t10', (s, air) => ({ flipBack: s.hop > 1 && air < 2.2 }));
  assert.equal(back.falls, 0);
  assert.ok(back.texts.has('✅ BACKFLIP x3'), [...back.texts].join(', '));
  assert.ok([...back.texts].some((t) => t.includes('MEGA SKOK')));
  const mix = run('lightbeex', (s, air) => ({ flipFront: s.hop > 1 && air < 0.75, spinLeft: s.hop > 1 && air < 0.75 }));
  assert.equal(mix.falls, 0);
  assert.ok(mix.texts.has('✅ SALTO W PRZÓD + OBRÓT 360'), [...mix.texts].join(', '));
});

test('lądowanie na głowie kończy się upadkiem', () => {
  const landing = { ...createScooter({ x: 0, z: 0 }), speed: 10, hop: 0 };
  assert.equal(stepAir({ ...landing, flip: Math.PI }, airKeys({}), DT).trick, 'fall');
  assert.equal(stepAir({ ...landing, spin: Math.PI * 0.5 }, airKeys({}), DT).trick, 'fall');
  const good = stepAir({ ...landing, flip: Math.PI * 2 - 0.5 }, airKeys({}), DT);
  assert.deepEqual([good.trick, good.flip, good.cheer], ['none', 0, 'BACKFLIP']);
  assert.equal(trickText(stepAir(good, airKeys({}), AIR.cheer + 1)), null, 'napis znika');
});

test('w zwykłym świecie strzałki tylko lekko przechylają: bez obrotu, bez wyższego skoku i bez upadku', () => {
  const jump = (model, keys) => {
    let s = { ...createScooter({ x: 100, z: 100, model }), speed: 8 };
    const seen = { top: 0, lean: 0, step: 0 };
    for (let t = 0; t < 1.5; t += DT) { // strzałka trzymana cały czas, też przy lądowaniu
      const next = ride(s, { forward: true, jump: t < 0.1, ...keys }, DT, new Map());
      seen.top = Math.max(seen.top, next.hop);
      seen.lean = Math.max(seen.lean, Math.abs(next.flip), Math.abs(next.spin));
      seen.step = Math.max(seen.step, Math.abs(next.flip - s.flip), Math.abs(next.spin - s.spin));
      assert.notEqual(next.trick, 'fall');
      s = next;
    }
    return { ...seen, s };
  };
  for (const model of ['t10', 'lightbeex']) {
    const plain = jump(model, {});
    for (const key of ['flipBack', 'flipFront', 'spinLeft', 'spinRight']) {
      const { top, lean, step, s } = jump(model, { [key]: true });
      assert.ok(lean > 0.2 && lean <= AIR.lean + 1e-9, `${model} ${key}: ${lean}`);
      assert.ok(Math.abs(top - plain.top) < 1e-9 && step < 0.13, `${top}, ${step}`);
      assert.deepEqual([s.flip, s.spin, s.cheer], [0, 0, '']);
    }
  }
  let long = { ...createScooter({ x: 100, z: 100 }), hop: 50 };
  for (let t = 0; t < 3; t += DT) long = stepAir(long, airKeys({ flipBack: true }), DT);
  assert.ok(long.flip <= AIR.lean + 1e-9, 'nawet bardzo długie trzymanie nie robi obrotu');
});

test('stanie w powietrzu: R w każdym skoku, a po lądowaniu wracamy na podest', () => {
  for (const model of ['t10', 'x1']) {
    const { texts, s, falls } = run(model, (now) => ({ stand: now.hop > 1 }));
    assert.ok([...texts].some((t) => t.includes('STANIE W POWIETRZU')), model);
    assert.deepEqual([falls, s.stand, s.noHands], [0, 0, 0]);
  }
});

test('koło w górze przy wybiciu nie kończy się upadkiem w powietrzu', () => {
  const s = { ...createScooter({ x: 0, z: 0 }), trick: 'wheelie', tilt: 0.6, hop: 3, jump: true, hopSpeed: 5 };
  const air = stepAir(s, airKeys({}), DT);
  assert.deepEqual([air.trick, air.tilt], ['none', 0]);
  assert.ok(air.flip > 0.4 && air.flip <= 0.6);
});

test('w widoku z oczu głowa kręci się razem z hulajnogą', () => {
  const s = { ...createScooter({ x: 0, z: 0, heading: 1 }), hop: 10 };
  const eye = (flip, spin = 0) => { const now = { ...s, flip, spin }; return eyeOnHill(scooterEye(now), now); };
  assert.ok(eye(Math.PI).y < 10 + AIR.pivot && eye(0).y > 10 + AIR.pivot, 'do góry nogami oczy są niżej');
  assert.ok(Math.abs(eye(Math.PI * 2).y - eye(0).y) < 1e-9 && Math.abs(eye(0, Math.PI * 2).x - eye(0).x) < 1e-9);
});

test('inni gracze widzą salto, a stara wersja gry bez salt dalej działa', () => {
  const scooter = { ...createScooter({ x: 1, z: 2 }), hop: 3, flip: 2, spin: -1 };
  const state = packState({ player: { x: 1, y: 0, z: 2, onGround: true }, yaw: 0, running: false, riding: true, scooter });
  assert.deepEqual([cleanState(state).scooter.flip, cleanState(state).scooter.spin], [2, -1]);
  const { flip, spin, ...old } = state.scooter;
  assert.equal(cleanState({ ...state, scooter: old }).scooter.flip, 0);
  assert.equal(mixStates({ ...state, scooter: old }, { ...state, scooter: old }, 0.5).scooter.flip, 0);
});
