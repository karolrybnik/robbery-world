import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { WORLD, PLACES, mapItems, mapView, toMap } from '../src/worldMap.js';
import { BANK, CITY_HALF } from '../src/layout.js';
import { CASINO, FORTUNA_EAST } from '../src/fortuna.js';
import { PRISON } from '../src/prison.js';

test('mapa obejmuje cały świat: miasto, pustkowie, więzienie i Fortunę', () => {
  assert.ok(WORLD.minX < -CITY_HALF && WORLD.maxX > FORTUNA_EAST);
  for (const p of PLACES) {
    assert.ok(p.x > WORLD.minX && p.x < WORLD.maxX && p.z > WORLD.minZ && p.z < WORLD.maxZ, `${p.name} poza mapą`);
  }
});

test('na mapie są najważniejsze miejsca z podpisami', () => {
  const names = PLACES.map((p) => p.name);
  for (const name of ['BANK', 'JUBILER', 'BROŃ', 'POLICJA', 'SZPITAL', 'BAZA', 'KASYNO', 'WIĘZIENIE']) {
    assert.ok(names.includes(name), `brak ${name}`);
  }
  const casino = PLACES.find((p) => p.name === 'KASYNO');
  assert.deepEqual([casino.x, casino.z, casino.kind], [CASINO.x, CASINO.z, 'heist']);
  assert.ok(PLACES.every((p) => p.kind), 'każde miejsce ma swój kolor');
});

test('na mapie są ulice (też autostrada) i budynki', () => {
  const items = mapItems();
  assert.ok(items.roads.some((r) => r.w > 300), 'długa autostrada do Fortuny');
  assert.ok(items.buildings.some((b) => b.x === BANK.x && b.z === BANK.z));
  assert.ok(items.walls.some((w) => w.x === PRISON.x && w.z === PRISON.z), 'mur więzienia');
});

test('cały świat mieści się w obrazku i nie jest rozciągnięty', () => {
  for (const [w, h] of [[1200, 700], [800, 900], [400, 300]]) {
    const view = mapView(w, h);
    const a = toMap(view, WORLD.minX, WORLD.minZ);
    const b = toMap(view, WORLD.maxX, WORLD.maxZ);
    assert.ok(a.x >= 0 && a.y >= 0 && b.x <= w && b.y <= h, `${w}x${h}`);
    const width = b.x - a.x;
    const height = b.y - a.y;
    assert.ok(Math.abs(width / height - (WORLD.maxX - WORLD.minX) / (WORLD.maxZ - WORLD.minZ)) < 1e-9, 'te same proporcje co świat');
  }
});

test('północ jest u góry, a wschód po prawej', () => {
  const view = mapView(1000, 500);
  const city = toMap(view, 0, 0);
  assert.ok(toMap(view, 0, -50).y < city.y, 'północ (-Z) wyżej');
  assert.ok(toMap(view, CASINO.x, 0).x > city.x, 'Fortuna na wschodzie, po prawej');
});

test('klawisz M otwiera mapę, a w oknie mapy jest zakładka Misje', () => {
  const input = readFileSync(new URL('../src/input.js', import.meta.url), 'utf8');
  assert.match(input, /KeyM'\) state\.mapPressed = true/);
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /data-page="map"/);
  assert.match(html, /data-page="missions"/);
});

test('w zakładce Misje są Misje 1-3, każda z przyciskiem Start', async () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const missions = html.match(/<div class="missions-page[\s\S]*?<div class="commands-page/)[0];
  const titles = [...missions.matchAll(/class="mission-title">([^<]+)</g)].map((m) => m[1]);
  assert.deepEqual(titles, ['Spotkanie z Lucią', 'Napad na kantor', 'Daj Lucii broń']);
  const ids = [...missions.matchAll(/data-mission="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(ids, ['lucia', 'kantor', 'weapon']);
  assert.equal([...missions.matchAll(/class="mission-start"/g)].length, 3, 'przyciski Start');
});
