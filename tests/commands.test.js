import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { COMMANDS, runCommand, plain, weaponNamed, placeNamed, PLACE_NAMES, GUNS } from '../src/commands.js';
import { createInventory, WEAPONS } from '../src/weapons.js';
import { createWanted } from '../src/wanted.js';
import { createNpc } from '../src/npc.js';
import { SETTINGS } from '../src/player.js';
import { ROOMS, BUILDINGS } from '../src/layout.js';
import { FORTUNA_BUILDINGS, CASINO } from '../src/fortuna.js';
import { VILLA } from '../src/villa.js';
import { toSolid } from '../src/rooms.js';
import { hitsAny } from '../src/player.js';

const START = { ...SETTINGS };
afterEach(() => Object.assign(SETTINGS, START)); // komendy zmieniają ustawienia gracza

// Udawana gra (tylko w testach): zapisuje, co komendy w niej zmieniły.
function fakeGame() {
  const person = (x, z) => ({ state: { ...createNpc('calm', () => 0.5), x, z, mode: 'walk' } });
  const game = {
    player: { x: 0, y: 0, z: 0 }, inventory: createInventory(), wanted: createWanted(), health: 50,
    bike: { x: 50, z: 50, heading: 0, speed: 0 }, input: { yaw: 0 }, spawn: { x: 13, y: 0.45, z: 40 },
    cheats: { god: false, noPolice: false, timeScale: 1 }, solids: [], night: false, prisoned: 0, repaired: 0, intro: 0,
    crowd: { people: [person(5, 0), person(10, 10), person(200, 0)] },
    traffic: { frozen: false, brought: null, bringCar(spot) { this.brought = spot; return true; } },
    vent: { repair() { game.repaired++; } },
    prologue: { start() { game.intro++; } },
    helis: { called: 0, call() { this.called++; } },
    missions: {
      count: 3, playing: null, done: [],
      jumpTo(n) { this.playing = n; return `Misja testowa ${n}`; },
      skip() { if (!this.playing) return null; this.done.push(this.playing); this.playing = null; return 'Misja testowa'; },
    },
    heal() { this.health = 100; },
    setWanted(w) { this.wanted = w; },
    moveTo(spot) { this.player = { ...this.player, x: spot.x, z: spot.z }; },
    toPrison() { this.prisoned++; },
    setNight(on) { this.night = on; },
  };
  return game;
}
const run = (game, line) => runCommand(game, line);

test('jest co najmniej 30 komend, każda z nazwą i opisem, bez powtórek', () => {
  assert.ok(COMMANDS.length >= 30, `${COMMANDS.length} komend`);
  assert.equal(new Set(COMMANDS.map((c) => c.name)).size, COMMANDS.length);
  for (const c of COMMANDS) {
    assert.match(c.name, /^[a-z]+$/, 'nazwa małymi literami, bez polskich znaków');
    assert.ok(c.help.length > 5);
  }
});

test('każda komenda działa bez błędu na udawanej grze (też bez liczby albo ze złą liczbą)', () => {
  for (const c of COMMANDS) {
    for (const args of ['', 'abc', '3']) {
      const result = run(fakeGame(), `${c.name} ${args}`);
      assert.equal(typeof result.text, 'string', c.name);
    }
  }
});

test('wielkie litery, polskie znaki i ukośnik na początku nie przeszkadzają', () => {
  assert.equal(plain('WIĘZIENIE Łóżko'), 'wiezienie lozko');
  const game = fakeGame();
  assert.ok(run(game, '/KASA 777').ok);
  assert.equal(game.inventory.money, 777);
  assert.ok(run(game, 'Nieśmiertelność').ok);
  assert.equal(game.cheats.god, true);
});

test('zła komenda albo pusta linijka: grzeczna podpowiedź, nic się nie psuje', () => {
  const game = fakeGame();
  assert.equal(run(game, 'latanie').ok, false);
  assert.match(run(game, 'latanie').text, /pomoc/);
  assert.equal(run(game, '   ').ok, false);
  assert.match(run(game, 'pomoc').text, /kasa/);
});

test('pieniądze, łup i bronie', () => {
  const game = fakeGame();
  run(game, 'kasa 100');
  run(game, 'dodajkase 50');
  assert.equal(game.inventory.money, 150);
  assert.equal(run(game, 'kasa sto').ok, false);
  run(game, 'lup 9000');
  assert.equal(game.inventory.loot, 9000);
  assert.ok(run(game, 'bron zloty pistolet').ok);
  assert.equal(game.inventory.selected, 'goldPistol');
  assert.ok(game.inventory.ammo.goldPistol > 0, 'nowa broń palna ma naboje');
  assert.equal(weaponNamed('MINIGUN'), 'minigun');
  assert.equal(run(game, 'bron laser').ok, false);
  run(game, 'wszystkiebronie');
  assert.equal(game.inventory.owned.length, Object.keys(WEAPONS).length);
  assert.equal(new Set(game.inventory.owned).size, game.inventory.owned.length, 'bez podwójnych broni');
  run(game, 'naboje 42');
  assert.ok(GUNS.every((id) => game.inventory.ammo[id] === 42));
});

test('zdrowie, nieśmiertelność i policja', () => {
  const game = fakeGame();
  run(game, 'ulecz');
  assert.equal(game.health, 100);
  run(game, 'niesmiertelnosc');
  run(game, 'niesmiertelnosc');
  assert.equal(game.cheats.god, false, 'drugi raz wyłącza');
  run(game, 'gwiazdki 3');
  assert.equal(game.wanted.level, 3);
  run(game, 'gwiazdki 99');
  assert.equal(game.wanted.level, 4, 'nie więcej niż 4');
  run(game, 'bezpolicji');
  assert.equal(game.cheats.noPolice, true);
  assert.equal(game.wanted.level, 0);
  run(game, 'alarm');
  assert.equal(game.wanted.level, 4);
  run(game, 'wiezienie');
  assert.equal(game.prisoned, 1);
  run(game, 'gwiazdki 0');
  run(game, 'helikoptery');
  assert.equal(game.helis.called, 1, 'helikoptery startują');
  assert.equal(game.wanted.level, 3, 'helikoptery latają tylko przy gwiazdkach');
});

test('teleport do każdego miejsca z mapy: stajemy przed wejściem, a nie w ścianie budynku', () => {
  const walls = [...ROOMS, ...BUILDINGS, VILLA, CASINO, ...FORTUNA_BUILDINGS].map((b) => toSolid({ ...b, y: 0, h: 5 }));
  for (const name of PLACE_NAMES) {
    const game = fakeGame();
    assert.ok(run(game, `tp ${name}`).ok, name);
    if (name !== 'lozko') assert.equal(hitsAny({ ...game.player, y: 0 }, walls, 0.4), false, `${name}: w ścianie`);
  }
  const game = fakeGame();
  run(game, 'tp łóżko');
  assert.deepEqual([game.player.x, game.player.z], [game.spawn.x, game.spawn.z]);
  assert.equal(placeNamed('mars', game), null);
  run(game, 'tpxz 12 -30');
  assert.deepEqual([game.player.x, game.player.z], [12, -30]);
  assert.match(run(game, 'pozycja').text, /x 12\.0, z -30\.0/);
});

test('motor i auto przyjeżdżają obok nas, ruch aut da się zatrzymać', () => {
  const game = fakeGame();
  run(game, 'motor');
  assert.ok(Math.hypot(game.bike.x, game.bike.z) < 3);
  run(game, 'auto');
  assert.ok(Math.hypot(game.traffic.brought.x, game.traffic.brought.z) < 4);
  run(game, 'ruch');
  assert.equal(game.traffic.frozen, true);
});

test('szybkość, skok, księżyc i czas, a reset wszystko przywraca', () => {
  const game = fakeGame();
  run(game, 'szybkosc 2');
  assert.equal(SETTINGS.walkSpeed, START.walkSpeed * 2);
  run(game, 'skok 3');
  assert.equal(SETTINGS.jumpSpeed, START.jumpSpeed * 3);
  run(game, 'ksiezyc');
  assert.ok(SETTINGS.gravity < START.gravity);
  run(game, 'czas 0.3');
  assert.equal(game.cheats.timeScale, 0.3);
  run(game, 'szybkosc 1000');
  assert.equal(SETTINGS.walkSpeed, START.walkSpeed * 5, 'nie szybciej niż ×5');
  run(game, 'noc');
  assert.equal(game.night, true);
  run(game, 'reset');
  assert.deepEqual({ ...SETTINGS }, START);
  assert.deepEqual(game.cheats, { god: false, noPolice: false, timeScale: 1 });
  assert.equal(game.night, false);
});

test('nokaut i strach działają tylko na ludzi blisko', () => {
  const game = fakeGame();
  assert.match(run(game, 'strach').text, /2 osób/);
  run(game, 'nokaut');
  assert.deepEqual(game.crowd.people.map((p) => p.state.mode === 'down'), [true, true, false]);
});

test('intro i kratka', () => {
  const game = fakeGame();
  run(game, 'intro');
  run(game, 'kratka');
  assert.deepEqual([game.intro, game.repaired], [1, 1]);
});

test('po Graj są dwa tryby (Fabuła i Sandbox), jest okienko komend, a ~ je otwiera', async () => {
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /data-mode="story"[^>]*>📖 Fabuła/);
  assert.match(html, /data-mode="sandbox"[^>]*>🧪 Sandbox/);
  assert.match(html, /<div id="console"/);
  assert.match(html, /data-page="commands"/);
  const input = readFileSync(new URL('../src/input.js', import.meta.url), 'utf8');
  assert.match(input, /Backquote'\) state\.consolePressed = true/);
});

test('misja <nr> zaczyna misję od razu, a pominmisje kończy tę, która trwa', () => {
  const game = fakeGame();
  assert.equal(run(game, 'pominmisje').ok, false, 'żadna misja nie trwa');
  assert.equal(run(game, 'misja 9').ok, true, 'za duży numer = ostatnia misja');
  assert.equal(game.missions.playing, 3);
  assert.ok(run(game, 'misja 2').ok);
  assert.equal(game.missions.playing, 2);
  assert.equal(run(game, 'misja abc').ok, false);
  assert.ok(run(game, 'pominmisje').ok);
  assert.deepEqual(game.missions.done, [2]);
});
