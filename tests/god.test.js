// Testy trybu Boga: 450 opcji, włączanie i wyłączanie, szukanie, latanie i miejsca z mapy.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GOD_GROUPS, GOD_OPTIONS, PLACES, findPlace, flyGod, isPicked, lookSpot, noGod, pickGod, searchGod, throwSpeed } from '../src/god.js';
import { KNOCK, knock, rest, toss } from '../src/knock.js';

test('Bóg ma 450 opcji i każda robi co innego', () => {
  assert.equal(GOD_OPTIONS.length, 450);
  assert.equal(new Set(GOD_OPTIONS.map((o) => o.name)).size, 450);
  assert.equal(new Set(GOD_OPTIONS.map((o) => `${o.field ?? o.act} ${JSON.stringify(o.value)}`)).size, 450);
  assert.ok(GOD_GROUPS[0].options.some((o) => o.act === 'repair'));
});

test('każda opcja ma swoją funkcję albo zmienia prawdziwe ustawienie', () => {
  const flow = readFileSync(new URL('../src/godFlow.js', import.meta.url), 'utf8');
  const usual = noGod();
  for (const option of GOD_OPTIONS) {
    if (option.act) assert.match(flow, new RegExp(`\\n {4}${option.act}: \\(`), option.name);
    else {
      assert.ok(option.field in usual, option.name);
      assert.notEqual(option.value, usual[option.field], option.name); // klik zawsze coś zmienia
    }
  }
});

test('drugie kliknięcie wyłącza, a inna opcja z działu zastępuje poprzednią', () => {
  const [red, orange] = GOD_OPTIONS.filter((o) => o.field === 'sky');
  const state = pickGod(noGod(), red);
  assert.ok(isPicked(state, red));
  assert.equal(pickGod(state, orange).sky, orange.value);
  assert.deepEqual(pickGod(state, red), noGod());
});

test('szukanie nie patrzy na wielkość liter', () => {
  assert.equal(searchGod('PIZZA').length, 2); // deszcz i olbrzym
  assert.equal(searchGod('niebo czerwony').length, 1);
  assert.equal(searchGod('nie ma takiej opcji').length, 0);
});

test('każde miejsce jest na prawdziwej mapie', () => {
  const load = (name) => JSON.parse(readFileSync(new URL(`../assets/maps/${name}.json`, import.meta.url), 'utf8'));
  const [center, suburbs] = [load('maroko-nowiny'), load('rybnik')];
  const map = { buildings: [...center.buildings, ...suburbs.buildings], roads: [...center.roads, ...suburbs.roads] };
  for (const name of PLACES) {
    const spot = findPlace(map, name);
    assert.ok(Number.isFinite(spot?.x) && Number.isFinite(spot?.z), name);
  }
  assert.equal(findPlace(map, 'Narnia'), null);
});

test('Bóg lata, ale nie spada na ziemię ani nie ucieka w kosmos', () => {
  let god = { x: 0, y: 90, z: 0 };
  god = flyGod(god, { x: 1, z: 0 }, { jump: true }, 40, 0.5);
  assert.deepEqual([god.x, god.y > 90, god.onGround], [20, true, false]);
  for (let i = 0; i < 100; i++) god = flyGod(god, { x: 0, z: 0 }, { run: true }, 40, 0.5);
  assert.ok(god.y > 5);
  for (let i = 0; i < 100; i++) god = flyGod(god, { x: 0, z: 0 }, { jump: true }, 40, 0.5);
  assert.ok(god.y < 400);
  const under = lookSpot({ x: 5, y: 100, z: 5 }, 0, -Math.PI / 4); // 45 stopni w dół, na północ
  assert.ok(Math.abs(under.x - 5) < 1e-6 && Math.abs(under.z + 95) < 1e-6);
});

test('wyrzuceni lecą tak wysoko, jak napisano, i spadają, zanim wstaną', () => {
  for (const metres of [5, 40]) {
    let one = knock({ x: 0, z: 0 }, 'car', throwSpeed(metres));
    let best = 0;
    for (let i = 0; i < (KNOCK.car - 0.1) * 60; i++) {
      one = rest(one, 1 / 60);
      best = Math.max(best, toss(one).y);
    }
    assert.ok(Math.abs(best - metres) < 0.2, `${metres} m`);
    assert.equal(toss(one).y, 0);
  }
});
