import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roomParts, toSolid, WALL } from '../src/rooms.js';
import { CASINO, VENT, VAULT } from '../src/fortuna.js';
import { VENT_AT, createVent, canKickVent, kickVent } from '../src/vent.js';
import { hitsAny, SETTINGS } from '../src/player.js';
import { HEISTS, heistNear } from '../src/heist.js';
import {
  WANTED, createWanted, crimeStars, raiseAlarm, policeCount, swatCount, isSwatLevel, policeCarCount,
} from '../src/wanted.js';
import { SWAT, POLICE, createPolice, updateNpc } from '../src/npc.js';
import { SWAT_GUN, POLICE_GUN } from '../src/policeGun.js';
import { walk } from './walk.js';

const FLOOR = { minX: -200, maxX: 700, minY: -1, maxY: 0, minZ: -200, maxZ: 200 };
const OUTSIDE = { x: VENT_AT.x, y: 0, z: VENT_AT.z - 1.5 }; // za kasynem, przed kratką
const kickTimes = (vent, n) => Array.from({ length: n }, () => kickVent(vent));

// --- otwór w ścianie ---

test('tylna ściana kasyna ma otwór na kratkę, a reszta ściany stoi', () => {
  const back = roomParts(CASINO).filter((p) => Math.abs(p.z - VENT_AT.z) < 1e-9 && p.y < CASINO.h);
  assert.equal(back.length, 3, 'lewo, prawo i nad otworem');
  const width = back.filter((p) => p.y === 0).reduce((sum, p) => sum + p.w, 0);
  assert.ok(Math.abs(width + VENT.w - CASINO.w) < 1e-9, 'ściana + otwór = cała szerokość');
  const above = back.find((p) => p.y > 0);
  assert.equal(above.y, VENT.h);
  assert.ok(Math.abs(above.y + above.h - CASINO.h) < 1e-9);
  assert.equal(hitsAny({ x: VENT_AT.x, y: 0, z: VENT_AT.z }, back.map(toSolid), 0.3), false, 'w otworze nie ma ściany');
});

test('otwór prowadzi prosto do skarbca i jest dość duży, żeby przejść', () => {
  assert.ok(Math.abs(VENT.lx - VAULT.lx) + VENT.w / 2 < VAULT.w / 2 - 0.5, 'otwór jest w tylnej ścianie skarbca');
  assert.ok(VENT.h > SETTINGS.height && VENT.w > SETTINGS.radius * 2 + 0.3);
});

test('budynki bez otworu mają tylną ścianę w jednym kawałku (jak wcześniej)', () => {
  const { backHole, ...plain } = CASINO;
  assert.ok(backHole);
  assert.equal(roomParts(plain).length, 7);
  assert.equal(roomParts(CASINO).length, 9);
});

// --- kopanie ---

test('kratkę trzeba kopnąć trzy razy, dopiero wtedy wylatuje', () => {
  const vent = createVent();
  assert.deepEqual(kickTimes(vent, VENT.kicks), [false, false, true]);
  assert.equal(vent.broken, true);
  assert.equal(kickVent(vent), false, 'wykopanej kratki nie da się kopnąć drugi raz');
});

test('kopnąć można tylko z bliska i tylko póki kratka trzyma', () => {
  const vent = createVent();
  assert.ok(canKickVent(vent, OUTSIDE));
  assert.ok(canKickVent(vent, { x: VENT_AT.x, y: 0, z: VENT_AT.z + 1.5 }), 'ze skarbca też');
  assert.ok(!canKickVent(vent, { x: VENT_AT.x, y: 0, z: VENT_AT.z - 5 }));
  assert.ok(!canKickVent(vent, { ...OUTSIDE, y: 4 }), 'nie z dachu');
  kickTimes(vent, VENT.kicks);
  assert.ok(!canKickVent(vent, OUTSIDE));
});

test('zamknięta kratka zatrzymuje gracza, a po wykopaniu przechodzi się do skarbca i do miejsca napadu', () => {
  const vent = createVent();
  const solids = [FLOOR, ...roomParts(CASINO).map(toSolid), vent.solid];
  const casino = HEISTS.find((h) => h.id === 'casino');
  const route = [{ x: VENT_AT.x, z: VENT_AT.z + 2 }, { x: casino.spot.x, z: casino.spot.z }];

  const blocked = walk({ ...OUTSIDE, vy: 0, onGround: true }, route, solids);
  assert.ok(blocked.z < VENT_AT.z - WALL / 2, 'kratka nie puszcza');

  kickTimes(vent, VENT.kicks);
  const inside = walk({ ...OUTSIDE, vy: 0, onGround: true }, route, solids);
  assert.equal(heistNear(inside), casino, 'doszedł do skarbca');
});

// --- 4 gwiazdki i SWAT ---

test('zwykłe przestępstwa dają najwyżej 3 gwiazdki, 4. daje tylko wielki alarm', () => {
  assert.equal(WANTED.max, 4);
  assert.equal(crimeStars(3, 'police', true), 3);
  assert.equal(crimeStars(3, 'calm', true), 3);
  assert.equal(raiseAlarm(createWanted(), VENT.stars).level, 4);
  assert.equal(crimeStars(4, 'calm', true), 4, 'przestępstwo nie zabiera gwiazdek');
  assert.equal(crimeStars(0, 'swat', false), 2, 'bicie antyterrorysty jak bicie policjanta');
});

test('SWAT pojawia się dopiero przy 4 gwiazdkach i przyjeżdża furgonetkami', () => {
  assert.deepEqual([0, 1, 2, 3, 4].map(swatCount), [0, 0, 0, 0, WANTED.swatSquad]);
  assert.deepEqual([0, 1, 2, 3, 4].map(isSwatLevel), [false, false, false, false, true]);
  assert.equal(policeCount(4), policeCount(3), 'policji na piechotę już nie przybywa');
  assert.ok(policeCarCount(4) > policeCarCount(3));
});

test('antyterrorysta jest twardszy, szybszy i strzela celniej niż policjant', () => {
  assert.ok(SWAT.maxHealth > POLICE.maxHealth && SWAT.chaseSpeed > POLICE.chaseSpeed);
  assert.ok(SWAT_GUN.accuracy > POLICE_GUN.accuracy && SWAT_GUN.range > POLICE_GUN.range);
  const swat = createPolice({ x: 0, z: 0 }, Math.random, true, 'swat');
  assert.equal(swat.kind, 'swat');
  assert.equal(swat.health, SWAT.maxHealth);
  const r = updateNpc(swat, { x: 0, y: 0, z: -20 }, 1 / 60, [FLOOR], () => 0, true);
  assert.equal(r.npc.aiming, true, 'celuje z 20 m (policjant już by nie strzelił)');
  assert.ok(r.damage > 0 && r.shot);
});
