import { test } from 'node:test';
import { CASINO, GOLD_VAULT } from '../src/fortuna.js';
import assert from 'node:assert/strict';
import {
  HEIST, HEISTS, createHeists, heistNear, updateHeists, waitTime, heistProgress, addLoot, stashLoot, refill,
} from '../src/heist.js';
import { createWanted, raiseAlarm, WANTED } from '../src/wanted.js';
import { createInventory } from '../src/weapons.js';
import { BANK, JEWELER, SHOP, MUSEUM, ARMORED_VAN, BUILDINGS, carParts } from '../src/layout.js';
import { WALL, toSolid } from '../src/rooms.js';
import { PENTHOUSE } from '../src/hotel.js';
import { TOWER, KANTOR_Y } from '../src/tower.js';

const DT = 1 / 60;
const byId = (id) => HEISTS.find((h) => h.id === id);
const at = (heist) => ({ x: heist.spot.x, y: 0, z: heist.spot.z });

// Trzyma E (albo nie) przez podany czas. Zbiera, co się wydarzyło.
function hold(state, player, seconds, holding = true) {
  let s = state;
  const events = { started: [], finished: [], cancelled: [] };
  for (let t = 0; t < seconds - 1e-9; t += DT) {
    const r = updateHeists(s, player, holding, DT);
    s = r.state;
    for (const key of Object.keys(events)) if (r[key]) events[key].push(r[key].id);
  }
  return { state: s, events };
}

test('można obrabować 12 miejsc, a każde miejsce z budynkiem jest w środku tego budynku', () => {
  assert.deepEqual(HEISTS.map((h) => h.id), [
    'cafe', 'pizza', 'pharmacy', 'shop', 'jeweler', 'bank', 'casino', 'kantor', 'van', 'museum', 'hotel', 'gold',
  ]);
  assert.equal(new Set(HEISTS.map((h) => h.id)).size, HEISTS.length, 'każdy napad ma inne id');
  const places = [
    [byId('shop'), SHOP], [byId('jeweler'), JEWELER], [byId('bank'), BANK], [byId('casino'), CASINO], [byId('kantor'), TOWER],
    [byId('museum'), MUSEUM], [byId('hotel'), PENTHOUSE], [byId('gold'), GOLD_VAULT],
  ];
  for (const [heist, b] of places) {
    assert.ok(Math.abs(heist.spot.x - b.x) < b.w / 2 - WALL - 0.35, `${heist.name}: poza budynkiem`);
    assert.ok(Math.abs(heist.spot.z - b.z) < b.d / 2 - WALL - 0.35, `${heist.name}: poza budynkiem`);
  }
});

test('małe napady (kawiarnia, pizzeria, apteka) są szybkie i tanie, stoi się przed budynkiem na chodniku', () => {
  const walls = BUILDINGS.map((b) => toSolid({ ...b, y: 0 }));
  for (const id of ['cafe', 'pizza', 'pharmacy']) {
    const h = byId(id);
    assert.ok(h.reward < byId('bank').reward && h.time <= 4 && h.stars <= 2, id);
    const inside = walls.some((s) => h.spot.x > s.minX && h.spot.x < s.maxX && h.spot.z > s.minZ && h.spot.z < s.maxZ);
    assert.equal(inside, false, `${id}: miejsce nie może być w ścianie`);
  }
});

test('furgonetkę rabuje się od tyłu: miejsce jest tuż za autem, ale nie w nim', () => {
  const van = byId('van');
  const [body] = carParts(ARMORED_VAN).map(toSolid);
  assert.ok(van.spot.x > body.maxX && van.spot.x - body.maxX < 2.5);
  assert.ok(van.spot.z > body.minZ && van.spot.z < body.maxZ);
});

test('bank daje najwięcej, ale trwa najdłużej i włącza najwięcej gwiazdek', () => {
  const [shop, jeweler, bank] = ['shop', 'jeweler', 'bank'].map(byId);
  assert.ok(shop.reward < jeweler.reward && jeweler.reward < bank.reward);
  assert.ok(shop.time < jeweler.time && jeweler.time < bank.time);
  assert.ok(shop.stars < jeweler.stars && jeweler.stars < bank.stars);
  assert.ok(bank.stars <= WANTED.max);
});

test('napad działa tylko przy znaku $, a nie z daleka ani z piwnicy', () => {
  const bank = byId('bank');
  assert.equal(heistNear(at(bank)), bank);
  assert.equal(heistNear({ ...at(bank), x: bank.spot.x + 3 }), null);
  assert.equal(heistNear({ ...at(bank), y: -3.5 }), null);
});

test('trzymanie E przez cały czas napadu daje łup, a miejsce czeka na nowe pieniądze', () => {
  const shop = byId('shop');
  const { state, events } = hold(createHeists(), at(shop), shop.time + 0.1);
  assert.deepEqual(events.started, ['shop']);
  assert.deepEqual(events.finished, ['shop']);
  assert.equal(state.active, null);
  assert.ok(waitTime(state, shop) > HEIST.cooldown - 1);
});

test('pasek napadu rośnie od 0 do pełna', () => {
  const jeweler = byId('jeweler');
  const half = hold(createHeists(), at(jeweler), jeweler.time / 2).state;
  const progress = heistProgress(half);
  assert.equal(progress.name, 'Jubiler');
  assert.ok(progress.value > 0.45 && progress.value < 0.55);
  assert.equal(heistProgress(createHeists()), null);
});

test('puszczenie E przerywa napad i trzeba zacząć od nowa', () => {
  const bank = byId('bank');
  const half = hold(createHeists(), at(bank), 4).state;
  const { state, events } = hold(half, at(bank), 0.1, false);
  assert.deepEqual(events.cancelled, ['bank']);
  assert.equal(state.active, null);
  assert.equal(state.progress, 0);
  assert.equal(waitTime(state, bank), 0, 'po przerwanym napadzie można spróbować jeszcze raz');
});

test('odejście od znaku $ przerywa napad', () => {
  const bank = byId('bank');
  const half = hold(createHeists(), at(bank), 2).state;
  const away = { ...at(bank), x: bank.spot.x + 5 };
  const { events } = hold(half, away, 0.1);
  assert.deepEqual(events.cancelled, ['bank']);
});

test('obrabowane miejsce można obrabować znowu dopiero po przerwie', () => {
  const shop = byId('shop');
  const robbed = hold(createHeists(), at(shop), shop.time + 0.1).state;
  const tooSoon = hold(robbed, at(shop), 1);
  assert.deepEqual(tooSoon.events.started, []);
  const later = hold(robbed, at(shop), HEIST.cooldown + 0.5, false).state;
  assert.equal(waitTime(later, shop), 0);
  assert.deepEqual(hold(later, at(shop), 0.1).events.started, ['shop']);
});

test('alarm od razu daje gwiazdki, ale ich nie zmniejsza', () => {
  assert.equal(raiseAlarm(createWanted(), 3).level, 3);
  const two = raiseAlarm(createWanted(), 2);
  assert.equal(raiseAlarm(two, 1), two);
  assert.equal(raiseAlarm(createWanted(), 99).level, WANTED.max);
});

test('misja od nowa: obrabowane miejsce od razu znowu ma pieniądze', () => {
  const kantor = HEISTS.find((h) => h.id === 'kantor');
  const state = { ...createHeists(), cooldowns: { kantor: 100, bank: 50 } };
  const fresh = refill(state, 'kantor');
  assert.equal(waitTime(fresh, kantor), 0);
  assert.equal(fresh.cooldowns.bank, 50, 'inne miejsca dalej czekają');
});

test('łup trafia do torby, a w bazie zamienia się w pieniądze', () => {
  let inv = createInventory();
  assert.equal(inv.loot, 0);
  inv = addLoot(addLoot(inv, 300), 1500);
  assert.equal(inv.loot, 1800);
  assert.equal(inv.money, 200, 'łup to jeszcze nie pieniądze');
  const { inventory, amount } = stashLoot(inv);
  assert.equal(amount, 1800);
  assert.equal(inventory.loot, 0);
  assert.equal(inventory.money, 2000);
});

test('kantor jest wysoko w wieżowcu: napad działa tylko na jego piętrze', () => {
  const kantor = byId('kantor');
  assert.equal(kantor.spot.y, KANTOR_Y);
  assert.ok(kantor.helicopters, 'po alarmie w kantorze lecą helikoptery');
  assert.equal(heistNear({ x: kantor.spot.x, y: KANTOR_Y, z: kantor.spot.z }), kantor);
  assert.equal(heistNear({ x: kantor.spot.x, y: 0, z: kantor.spot.z }), null, 'nie z holu na parterze');
  assert.equal(heistNear(at(byId('bank'))), byId('bank'), 'zwykłe napady dalej działają na parterze');
});
