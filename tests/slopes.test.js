import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { makeTerrain, setTerrain } from '../src/terrain.js';
import { PACE, hillPace, pullOf, walkPace } from '../src/slopes.js';
import { createScooter, stepScooter } from '../src/scooter.js';
import { stepCar } from '../src/marokoLife.js';
import { createNetwork, poseAt, startRoute } from '../src/marokoRoutes.js';
import { noPowers, walkWith } from '../src/powers.js';

afterEach(() => setTerrain(null));

// Równa pochylnia: im bardziej na północ (-z), tym wyżej. grade = 0.1 to 10%.
function ramp(grade) {
  const [side, step] = [400, 2];
  const rows = Array.from({ length: side }, (_, j) => ({ start: 0, data: Array(side).fill(-(j - side / 2) * step * grade) }));
  setTerrain(makeTerrain({ x0: -side, z0: -side, width: side, height: side, step, scale: 1 }, rows));
}
const UP = 0; // przód w stronę -z
const DOWN = Math.PI;
const walls = new Map(); // pusta okolica
const keys = (more = {}) => ({ forward: false, back: false, left: false, right: false, ...more });

function ride(heading, speed, pressed, seconds, more = {}) {
  let scooter = { ...createScooter({ x: 0, z: 0, heading }), speed, ...more };
  for (let t = 0; t < seconds; t += 1 / 60) scooter = stepScooter(scooter, keys(pressed), 1 / 60, walls);
  return scooter;
}

test('na płaskim nic się nie zmienia, a bez modelu terenu nie ma nachylenia', () => {
  const pose = { x: 0, z: 0, heading: UP };
  assert.equal(pullOf(pose), 0);
  assert.equal(hillPace(pose, PACE.car), 1);
  assert.ok(Math.abs(walkPace(pose) - 1) < 1e-9);
  const flat = ride(UP, 6, {}, 2);
  assert.ok(Math.abs(flat.speed - (6 - 1.2 * 2)) < 0.05, `zwalnia jak dawniej: ${flat.speed}`);
});

test('hulajnoga puszczona z góry rozpędza się, a pod górę zwalnia szybciej niż na płaskim', () => {
  ramp(0.1);
  assert.ok(ride(DOWN, 5, {}, 3).speed > 6.5);
  assert.ok(ride(UP, 5, {}, 2).speed < 5 - 1.2 * 2 - 1);
  ramp(0.01); // prawie płasko: nadal zwalnia
  assert.ok(ride(DOWN, 5, {}, 3).speed < 4);
});

test('puszczona bez hamulca stacza się z postoju, a zatrzymana hamulcem stoi', () => {
  ramp(0.08);
  const back = ride(UP, 1, {}, 5);
  assert.ok(back.speed < 0 && back.speed >= -2.01, `stacza się tyłem powoli: ${back.speed}`);
  assert.ok(back.z > 0, 'zjechała w dół');
  const held = ride(DOWN, 4, { back: true }, 0.45);
  assert.equal(held.rolls, false);
  const parked = { ...held, speed: 0 };
  let still = parked;
  for (let i = 0; i < 180; i++) still = stepScooter(still, keys(), 1 / 60, walls);
  assert.equal(still.speed, 0);
  assert.deepEqual([still.x, still.z], [parked.x, parked.z]);
  assert.equal(ride(DOWN, 0, {}, 3).speed, 0, 'świeżo po wsiadaniu stoi');
});

test('na zwykłej, lekko pochyłej ulicy hulajnoga nie rusza sama', () => {
  ramp(0.02);
  assert.equal(ride(DOWN, 1, {}, 4).speed, 0);
});

test('zjazd nie przekracza najwyższej prędkości hulajnogi', () => {
  ramp(0.1);
  const top = ride(DOWN, 0, { forward: true }, 8).speed;
  assert.ok(top * 3.6 > 78 && top * 3.6 < 84.01, `${top * 3.6} km/h`);
});

test('auta, boty i ludzie pod górę poruszają się wolniej niż z góry', () => {
  ramp(0.1);
  const [up, down] = [UP, DOWN].map((heading) => ({ x: 0, z: 0, heading }));
  for (const strength of [PACE.car, PACE.bot]) assert.ok(hillPace(up, strength) < 0.9 && hillPace(down, strength) > 1.05);
  assert.ok(hillPace(up, PACE.bot) < hillPace(up, PACE.car), 'hulajnoga czuje górkę bardziej niż auto');
  assert.ok(walkPace(up) < 0.75);
  assert.ok(walkPace(down) > walkPace(up));
  ramp(0.03);
  assert.ok(walkPace(down) > 1, 'lekko z góry idzie się najszybciej');
});

test('auto na trasie rozpędza się pod górę wolniej niż w dół', () => {
  const map = { buildings: [], roads: [{ t: 'road', w: 7, p: [0, 300, 0, -300] }] };
  const network = createNetwork(map, { type: 'road', offset: () => 0, turnBack: true });
  const after = (north) => {
    ramp(0.1);
    const edge = network.near({ x: 0, z: 0 }, 400).find((e) => (e.to[1] < e.from[1]) === north);
    const route = startRoute(network, edge, () => 0.5);
    let car = { id: 1, route, ...poseAt(route, route.s, 1.3), speed: 0, waited: 0, pushing: 0 };
    for (let i = 0; i < 180; i++) car = stepCar(car, network, [], [car], 1 / 60, () => 0.5);
    return car.speed;
  };
  assert.ok(after(true) < after(false) - 1, `${after(true)} / ${after(false)}`);
});

test('gracz idzie pod górę wolniej, a w bok zbocza prawie jak po płaskim', () => {
  const walk = (yaw) => {
    let player = { x: 0, y: 0, z: 0, vy: 0, onGround: true };
    const input = { keys: keys({ forward: true }), yaw, pitch: 0 };
    for (let i = 0; i < 60; i++) player = walkWith(noPowers(), player, input, 1 / 60, walls);
    return Math.hypot(player.x, player.z);
  };
  const flat = walk(UP);
  ramp(0.1);
  assert.ok(walk(UP) < flat * 0.8);
  assert.ok(Math.abs(walk(Math.PI / 2) - flat) < flat * 0.02);
});
