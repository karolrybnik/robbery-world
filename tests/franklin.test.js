import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FRANKLIN, FRANKLIN_TALK, createFranklin, callFranklin, stepFranklin, franklinHere } from '../src/franklin.js';
import { heistBonus, talkOptions, chooseTalk, HEIST_BONUS } from '../src/luciaCompanion.js';

const FLOOR = { minX: -500, maxX: 500, minY: -1, maxY: 0, minZ: -500, maxZ: 500 };
const at = (x, z, y = 0) => ({ x, y, z });
const world = (player) => ({ player, bike: { x: 50, z: 50, heading: 0, speed: 0 }, riding: false, solids: [FLOOR] });

function arrive(player) {
  let f = callFranklin(createFranklin(), player, [FLOOR]).franklin;
  for (let t = 0; t < FRANKLIN.maxDrive + 1 && f.stage === 'driving'; t += 0.1) f = stepFranklin(f, world(player), 0.1);
  return f;
}

test('Franklin na telefon przyjeżdża autem z daleka i parkuje obok nas', () => {
  const player = at(0, 0);
  const { franklin, reply } = callFranklin(createFranklin(), player, [FLOOR]);
  assert.equal(franklin.stage, 'driving');
  assert.match(reply, /Franklin/);
  assert.ok(Math.hypot(franklin.car.x, franklin.car.z) > 20, 'auto startuje daleko');
  const f = arrive(player);
  assert.equal(f.stage, 'here');
  assert.ok(Math.hypot(f.car.x, f.car.z) <= FRANKLIN.stopDistance + 0.5, 'zaparkował blisko');
  assert.ok(Math.hypot(f.buddy.x, f.buddy.z) < 10, 'wysiadł obok nas');
});

test('po przyjeździe Franklin ma broń i od razu idzie z nami na napad (więcej łupu)', () => {
  const f = arrive(at(0, 0));
  const buddy = franklinHere(f);
  assert.equal(buddy.armed, true);
  assert.equal(buddy.mode, 'heist');
  assert.equal(heistBonus(buddy, at(1, 1)), HEIST_BONUS);
  assert.equal(heistBonus(franklinHere(createFranklin()), at(1, 1)), 1, 'bez Franklina bez premii');
});

test('rozmowa z Franklinem ma jego własne odpowiedzi', () => {
  const buddy = franklinHere(arrive(at(0, 0)));
  assert.deepEqual(talkOptions(buddy, FRANKLIN_TALK).map((o) => o.locked), [null, null, null, null]);
  const { companion, reply } = chooseTalk(buddy, 'stay', FRANKLIN_TALK);
  assert.equal(companion.mode, 'stay');
  assert.equal(reply, FRANKLIN_TALK.stay.reply);
});

test('drugi telefon, gdy jedzie albo stoi obok, niczego nie psuje', () => {
  const driving = callFranklin(createFranklin(), at(0, 0), [FLOOR]).franklin;
  assert.equal(callFranklin(driving, at(0, 0), [FLOOR]).franklin, driving);
  const here = arrive(at(0, 0));
  assert.equal(callFranklin(here, at(1, 1), [FLOOR]).franklin, here);
  assert.equal(callFranklin(createFranklin(), at(0, 0, 54), [FLOOR]).franklin.stage, 'home', 'na 18. piętro nie podjedzie');
});

test('gdy dookoła są ściany, Franklin mówi, żeby wyjść na ulicę', () => {
  const box = { minX: -60, maxX: 60, minY: 0, maxY: 5, minZ: -60, maxZ: 60 };
  const hole = { ...FLOOR };
  const solids = [hole, { ...box, maxX: -1 }, { ...box, minX: 1 }, { ...box, minX: -1, maxX: 1, maxZ: -1 }, { ...box, minX: -1, maxX: 1, minZ: 1 }];
  const result = callFranklin(createFranklin(), at(0, 0), solids);
  assert.equal(result.franklin.stage, 'home');
  assert.match(result.reply, /ulic/);
});
