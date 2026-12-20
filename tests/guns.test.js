import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWalls } from '../src/marokoMap.js';
import { TARGETS, createDamage, findHit, listTargets, wallDistance } from '../src/gunTargets.js';
import { KNOCK, knock, knockBot, rest, restBot, toss } from '../src/knock.js';
import { createBots } from '../src/bots.js';
import { LIMITS, NUKE, TOGETHER, USUAL, cleanNuke, nukeDoom, nukeLasts, nukeSize, nukeSpread } from '../src/nuke.js';
import { SHOT, createRoom } from '../src/room.js';
import { joinGame } from '../src/online.js';
import { packState } from '../src/netState.js';
import { DEFAULT_OUTFIT } from '../src/outfit.js';

const eye = { x: 0, y: 1.6, z: 0 };
const north = { x: 0, y: 0, z: -1 };
const none = { get() {} };
const at = (kind, x, z, more = {}) => ({ kind, id: 1, x, z, y: 0, ...more });

test('strzał trafia najbliższy cel, a ściana go zatrzymuje', () => {
  const targets = [at('walker', 0, -20), at('bot', 0.3, -10), at('car', 8, -5)];
  assert.equal(findHit(targets, eye, north, 50, none).target, targets[1]);
  assert.equal(findHit(targets, eye, north, 5, none).target, null);
  assert.equal(findHit(targets, eye, north, 50, none, 12).target, targets[0]); // widok z tyłu: nie trafiamy za plecami
  const walls = createWalls({ wall: [-3, -6, 3, -6, 3, -7, -3, -7], buildings: [], trees: [] });
  const stopped = findHit(targets, eye, north, 50, walls);
  assert.equal(stopped.target, null);
  assert.ok(Math.abs(stopped.distance - 6) < 1e-9);
});

test('liczy się też wysokość: nad głową i w ziemię', () => {
  assert.equal(findHit([at('walker', 0, -10)], eye, { x: 0, y: 0.3, z: -0.95 }, 50, none).target, null);
  assert.ok(findHit([at('player', 0, -10, { y: 12 })], { ...eye, y: 13 }, north, 50, none).target);
  assert.ok(Math.abs(wallDistance(eye, { x: 0, y: -0.8, z: -0.6 }, 50, none) - 2) < 1e-9);
});

test('cele: bez leżących i bez botów, które jeszcze nie mają miejsca', () => {
  const bots = createBots(() => 0.5).map((b, i) => ({ ...b, where: i < 3 ? 'street' : null, down: i === 0 ? 2 : 0 }));
  const life = { walkers: [{ id: 0, x: 1, z: 1 }, { id: 1, x: 1, z: 1, down: 3 }], cars: [{ id: 0, x: 5, z: 5 }] };
  const kinds = listTargets({ life, bots, units: [{ id: 35, x: 0, z: 0 }], players: [{ id: 4, x: 0, z: 0, y: 0 }] }).map((t) => t.kind);
  assert.deepEqual(kinds, ['walker', 'car', 'bot', 'bot', 'police', 'player']);
});

test('obrażenia się sumują, a innych graczy liczy ich własna gra', () => {
  const hit = createDamage();
  assert.equal(hit(at('car', 0, 0), TARGETS.car.life - 1), false);
  assert.equal(hit(at('car', 0, 0), 1), true);
  assert.equal(hit(at('car', 0, 0), 1), false); // od nowa
  assert.equal(hit(at('player', 0, 0), 9999), false);
});

test('przewrócony leży, potem wstaje, a auto wylatuje i spada', () => {
  let car = knock({ x: 0, z: 0, speed: 9 }, 'car');
  assert.equal(toss(car).y, 0);
  car = rest(car, 0.9);
  assert.ok(toss(car).y > 3);
  car = rest(car, KNOCK.car);
  assert.deepEqual([car.down, toss(car).y], [0, 0]);
  let bot = knockBot(createBots()[0]);
  bot = restBot(bot, 1);
  assert.equal(bot.scooter.trick, 'fall');
  bot = restBot(bot, KNOCK.bot);
  assert.equal(bot.scooter.trick, 'none');
});

// Dwóch graczy w pokoju, bez sieci.
function room() {
  const game = createRoom(() => 0);
  const join = (nick, x) => {
    const got = [];
    const conn = { send: (text) => got.push(JSON.parse(text)), close() {} };
    const say = (message) => game.message(conn, JSON.stringify(message));
    say({ type: 'join', nick, id: `sekret-${nick}`, outfit: DEFAULT_OUTFIT });
    say({ type: 'state', state: packState({ player: { x, y: 0, z: 0, onGround: true }, yaw: 0, running: false, riding: false, scooter: null }) });
    return { got, say, of: (type) => got.filter((m) => m.type === type) };
  };
  return { join };
}

test('serwer: trafienie dostaje tylko trafiony, z bliska i bez oszukiwania', () => {
  const { join } = room();
  const [a, b, c] = [join('Turbo', 0), join('Kuba', 50), join('Daleko', SHOT.far + 60)];
  a.say({ type: 'hit', n: 2, damage: 5000 });
  assert.deepEqual(b.of('hit'), [{ type: 'hit', nick: 'Turbo', damage: SHOT.most }]);
  a.say({ type: 'hit', n: 3, damage: 20 });
  a.say({ type: 'hit', n: 1, damage: 20 });
  a.say({ type: 'hit', n: 2, damage: -20 });
  a.say({ type: 'hit', n: 2, damage: 'dużo' });
  a.say({ type: 'hit' });
  assert.deepEqual([a.of('hit').length, b.of('hit').length, c.of('hit').length], [0, 1, 0]);
});

test('serwer: bomby nie docierają do innych graczy', () => {
  const { join } = room();
  const [a, b] = [join('Turbo', 0), join('Kuba', 50)];
  a.say({ type: 'nuke', power: 80, count: 7 });
  assert.deepEqual([a.of('nuke'), b.of('nuke')], [[], []]);
});

test('mocna bomba wyrzuca ludzi i auta wysoko, ale spadają, zanim wstaną', () => {
  for (const kind of ['car', 'walker']) {
    let one = knock({ x: 0, z: 0 }, kind, 28);
    one = rest(one, 2.8);
    assert.ok(toss(one).y > 35);
    one = rest(one, 3);
    assert.ok(one.down > 0);
    assert.equal(toss(one).y, 0);
  }
  assert.equal(toss(rest(knock({ x: 0, z: 0 }, 'walker'), 1)).y, 0); // zwykle człowiek tylko się przewraca
});

test('moc i ilość bomb: moc 5 to zwykły rozmiar, a złe liczby są poprawiane', () => {
  assert.deepEqual([nukeSize(USUAL.power), nukeSpread(USUAL.power)], [1, 1]);
  assert.ok(nukeSize(1) < 1 && nukeSize(100) > 4 && nukeSpread(100) < nukeSize(100));
  assert.ok(nukeSize(LIMITS.power) > nukeSize(1000) && nukeSize(1000) > nukeSize(100) && nukeSize(LIMITS.power) < 20);
  assert.deepEqual([nukeDoom(5), nukeDoom(100), nukeDoom(1e9)], [0, 0, 1]); // miasto burzą tylko bardzo mocne
  assert.ok(nukeDoom(1000) > 0);
  assert.equal(nukeLasts(20), NUKE.lasts);
  assert.ok((nukeLasts(LIMITS.count) + NUKE.drop) / NUKE.gap <= TOGETHER + 0.01); // nigdy za dużo grzybów naraz
  assert.deepEqual(cleanNuke({ power: 100, count: 3 }), { power: 100, count: 3 });
  assert.deepEqual(cleanNuke({ power: 1e12, count: 1e9 }), LIMITS);
  assert.deepEqual(cleanNuke({ power: -4, count: 0 }), { power: 1, count: 1 });
  for (const bad of [undefined, {}, { power: 'dużo', count: null }, { power: NaN, count: Infinity }]) assert.deepEqual(cleanNuke(bad), USUAL);
});
