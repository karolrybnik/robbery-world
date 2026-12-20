import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DOOR, INTRO, PAINTS, PALETTE, STICKERS, TABS, atDoor, exitSpot, facingDoor, fromCss, factorySetup, introAt, labelColor, outside, partOf, toCss } from '../src/studio.js';
import { SPAWN, closestOnSegment, createWalls, insidePolygon, stepWalker, toPoints } from '../src/marokoMap.js';
import { createPlayer } from '../src/player.js';
import { createFleet } from '../src/scooterFleet.js';
import { SCOOTERS } from '../src/scooterTypes.js';

const map = JSON.parse(readFileSync('assets/maps/maroko-nowiny.json', 'utf8'));
const walls = createWalls(map);
const keys = { forward: true, back: false, left: false, right: false, jump: false, run: false };

test('drzwi są na ścianie bloku Orzepowicka 18, a żadna hulajnoga ich nie zastawia', () => {
  const block = toPoints(map.buildings.find((b) => b.a === '#ead26a' && insidePolygon(outside(-1).x, outside(-1).z, toPoints(b.p))).p);
  const gap = Math.min(...block.map((a, i) => {
    const c = closestOnSegment(DOOR.x, DOOR.z, ...a, ...block[(i + 1) % block.length]);
    return Math.hypot(c.x - DOOR.x, c.z - DOOR.z);
  }));
  assert.ok(gap < 0.1, `${gap} m od ściany`);
  for (const s of createFleet()) assert.ok(Math.abs((s.x - DOOR.x) * DOOR.out[1] - (s.z - DOOR.z) * DOOR.out[0]) > 0.9, s.model);
});

test('idąc prosto w drzwi, wchodzi się do studia, a po wyjściu nie wchodzi się od razu z powrotem', () => {
  let player = { ...createPlayer({ ...outside(5), y: 0 }), onGround: true };
  assert.ok(!atDoor(player));
  for (let i = 0; i < 180 && !atDoor(player); i++) player = stepWalker(player, { keys, yaw: facingDoor, pitch: 0 }, 1 / 60, walls);
  assert.ok(atDoor(player));
  assert.ok(!atDoor(exitSpot));
  assert.ok(!atDoor(SPAWN));
  player = { ...createPlayer({ ...exitSpot, y: 0 }), onGround: true };
  for (let i = 0; i < 60; i++) {
    player = stepWalker(player, { keys, yaw: exitSpot.yaw, pitch: 0 }, 1 / 60, walls);
    assert.ok(!atDoor(player));
  }
});

test('animacja: najpierw drzwi, potem ciemno i napis, na końcu widać studio', () => {
  assert.deepEqual(introAt(0), { walk: 0, black: 0, title: 0, inside: false, done: false });
  const middle = introAt(2);
  assert.deepEqual([middle.black, middle.title, middle.inside, middle.done], [1, 1, true, false]);
  const end = introAt(INTRO.light[1]);
  assert.deepEqual([end.black, end.title, end.inside, end.done], [0, 0, true, true]);
  for (let t = 0; t < 4; t += 0.01) if (introAt(t).inside !== introAt(t + 0.01).inside) assert.ok(introAt(t).black > 0.9, 'podmiana widoku w ciemności');
});

test('hulajnoga ma trzy kolory, e-cross sześć, i każdy pojazd ma je na start z fabryki', () => {
  for (const type of Object.values(SCOOTERS)) {
    const paints = PAINTS.filter((p) => partOf(p, type));
    assert.equal(paints.length, type.ecross ? 6 : 3, type.name);
    for (const { id } of paints) assert.equal(typeof factorySetup(type.look)[id], 'number', `${type.name}: ${id}`);
  }
  for (const color of [...PALETTE, 0x0000ff, 0]) assert.equal(fromCss(toCss(color)), color);
  assert.equal(new Set(PALETTE).size, PALETTE.length);
});

test('napis na kolumnie jest czytelny na jasnym i ciemnym kolorze', () => {
  for (const light of [0xf1f5f9, 0xfacc15, 0x22d3ee]) assert.equal(labelColor(light), 0x111111);
  for (const dark of [0x1c1c1f, 0x2563eb, 0]) assert.equal(labelColor(dark), 0xffffff);
});

test('naklejki i LED-y: ten sam zestaw dla każdej hulajnogi, a z fabryki nie ma naklejek ani VESC', () => {
  assert.equal(new Set(STICKERS.map((s) => s.id)).size, STICKERS.length);
  const places = TABS.flatMap((tab) => tab.places.map((place) => ({ ...place, kind: tab.kind })));
  assert.equal(new Set(places.map((p) => p.id)).size, places.length);
  assert.equal(places.filter((p) => p.kind === 'sticker').length, 3);
  assert.equal(places.filter((p) => p.kind === 'led').length, 4);
  for (const type of Object.values(SCOOTERS)) {
    const { look } = type;
    const own = places.filter((p) => partOf(p, type));
    const setup = factorySetup(look);
    assert.equal(setup.vesc, false);
    assert.deepEqual(Object.keys(setup).sort(), [...own.map((p) => p.id), 'vesc'].sort(), 'każde miejsce ma swoje ustawienie');
    for (const { id, kind } of places) if (kind === 'sticker') assert.equal(setup[id], null);
    assert.equal(setup.ledDeck, look.light ?? null);
  }
});
