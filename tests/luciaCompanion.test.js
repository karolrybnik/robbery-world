import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  HEIST_BONUS, LUCIA_GUN, createCompanion, canTalk, talkOptions, chooseTalk, stepCompanion, luciaHelps, heistBonus,
  pickTarget, luciaShot,
} from '../src/luciaCompanion.js';
import { BOARD_DISTANCE } from '../src/lucia.js';

const at = (x, z, y = 0) => ({ x, y, z });
const bikeAt = (x, z, heading = 0) => ({ x, z, heading, speed: 0 });
const person = (kind, x, z, mode = 'chase') => ({ state: { kind, x, z, mode } });
const step = (c, world, dt = 0.1) => stepCompanion(c, { solids: [], ...world }, dt);

test('O działa tylko blisko Lucii i pieszo', () => {
  const c = createCompanion(at(0, 0));
  assert.equal(canTalk(c, at(1, 0), false), true);
  assert.equal(canTalk(c, at(10, 0), false), false, 'za daleko');
  assert.equal(canTalk(c, at(1, 0), true), false, 'na motorze nie');
  assert.equal(canTalk(null, at(1, 0), false), false, 'przed Misją 1 nie ma Lucii');
});

test('w rozmowie są "Chodź za mną", "Chodź zrobić napad", "Zostań tutaj" i "Nic"', () => {
  const texts = talkOptions(createCompanion(at(0, 0))).map((o) => o.text);
  assert.deepEqual(texts, ['Chodź za mną', 'Chodź zrobić napad', 'Zostań tutaj', 'Nic, na razie']);
});

test('na napad Lucia idzie dopiero z bronią (po Misji 3)', () => {
  const unarmed = createCompanion(at(0, 0));
  assert.ok(talkOptions(unarmed).find((o) => o.id === 'heist').locked);
  assert.equal(chooseTalk(unarmed, 'heist').companion.mode, 'stay');
  const armed = createCompanion(at(0, 0), true);
  assert.equal(talkOptions(armed).find((o) => o.id === 'heist').locked, null);
  const { companion, reply } = chooseTalk(armed, 'heist');
  assert.equal(companion.mode, 'heist');
  assert.ok(reply.length > 0, 'Lucia odpowiada');
  assert.equal(chooseTalk(companion, 'stay').companion.mode, 'stay');
  assert.equal(chooseTalk(companion, 'close').companion.mode, 'heist', '"Nic" niczego nie zmienia');
});

test('"Chodź za mną": idzie za nami, wsiada na motor i schodzi, gdy zsiądziemy', () => {
  let c = chooseTalk(createCompanion(at(0, 0)), 'follow').companion;
  const bike = bikeAt(20, 0);
  for (let i = 0; i < 40; i++) c = step(c, { player: at(8, 0), bike, riding: false });
  assert.ok(c.x > 5, 'przyszła do nas');
  const near = bikeAt(c.x + BOARD_DISTANCE - 0.5, 0);
  c = step(c, { player: at(near.x, 0), bike: near, riding: true });
  assert.equal(c.onBike, true);
  c = step(c, { player: at(near.x, 0), bike: near, riding: true });
  assert.ok(Math.hypot(c.x - near.x, c.z - near.z) < 1.2, 'siedzi na motorze');
  c = step(c, { player: at(near.x + 1.3, 0), bike: near, riding: false });
  assert.equal(c.onBike, false);
});

test('"Zostań tutaj": Lucia stoi, nawet gdy odjeżdżamy', () => {
  let c = createCompanion(at(0, 0));
  const bike = bikeAt(1, 0);
  c = step(c, { player: at(1, 0), bike, riding: true });
  assert.equal(c.onBike, false);
  c = step(c, { player: at(9, 0), bike, riding: false });
  assert.deepEqual([c.x, c.z], [0, 0]);
});

test('napad z Lucią daje więcej kasy, ale tylko gdy jest blisko i ma broń', () => {
  const c = chooseTalk(createCompanion(at(0, 0), true), 'heist').companion;
  assert.equal(luciaHelps(c, at(5, 0)), true);
  assert.equal(heistBonus(c, at(5, 0)), HEIST_BONUS);
  assert.equal(heistBonus(c, at(50, 0)), 1, 'za daleko');
  assert.equal(heistBonus(c, at(5, 0, 54)), 1, 'inne piętro');
  assert.equal(heistBonus({ ...c, mode: 'follow' }, at(5, 0)), 1, 'nie na napadzie');
  assert.equal(heistBonus(null, at(5, 0)), 1);
});

test('Lucia na napadzie strzela do najbliższej policji, ale tylko gdy jest alarm', () => {
  const c = chooseTalk(createCompanion(at(0, 0), true), 'heist').companion;
  const people = [person('calm', 2, 0), person('police', 10, 0), person('swat', 6, 0), person('police', 3, 0, 'down')];
  assert.equal(pickTarget(c, people, 0, []), null, 'bez gwiazdek nie strzela');
  const target = pickTarget(c, people, 2, []);
  assert.equal(target.state.kind, 'swat', 'najbliższy stojący, nie przechodzień');
  assert.equal(pickTarget(c, [person('police', LUCIA_GUN.range + 5, 0)], 2, []), null, 'za daleko');
  const wall = { minX: 3, maxX: 4, minY: 0, maxY: 5, minZ: -5, maxZ: 5 };
  assert.equal(pickTarget(c, [person('police', 8, 0)], 2, [wall]), null, 'przez ścianę nie');
  const shot = luciaShot(c, target);
  assert.equal(shot.reload, LUCIA_GUN.gap);
  assert.equal(pickTarget(shot, people, 2, []), null, 'ładuje broń');
  assert.equal(pickTarget({ ...c, armed: false }, people, 2, []), null, 'bez broni nie');
});

test('klawisz O otwiera rozmowę z Lucią (okienko jest w index.html)', async () => {
  const { readFileSync } = await import('node:fs');
  const input = readFileSync(new URL('../src/input.js', import.meta.url), 'utf8');
  assert.match(input, /KeyO'\) state\.talkPressed = true/);
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /id="lucia-talk"/);
});
