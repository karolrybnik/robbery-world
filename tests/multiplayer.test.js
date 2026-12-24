import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { nickKey, nickProblem } from '../src/nick.js';
import { DELAY, cleanState, mixStates, packState, sampleAt, unpackScooter } from '../src/netState.js';
import { FLOOD, MAX_PLAYERS, SILENCE, createRoom } from '../src/room.js';
import { joinGame, serverAddress } from '../src/online.js';
import { DEFAULT_OUTFIT } from '../src/outfit.js';
import { cleanSetup, factorySetup } from '../src/studio.js';
import { SCOOTERS } from '../src/scooterTypes.js';
import { createScooter } from '../src/scooter.js';

const me = (more = {}) => packState({ player: { x: 1, y: 0, z: 2, onGround: true }, yaw: 0, running: false, riding: false, scooter: null, ...more });

// Gracz podłączony prosto do pokoju, bez sieci. got = wiadomości od serwera.
function guest(room, nick, id = `sekret-${nick}`) {
  const got = [];
  const conn = { closed: false, send: (text) => got.push(JSON.parse(text)), close() { this.closed = true; } };
  const say = (message) => room.message(conn, JSON.stringify(message));
  say({ type: 'join', nick, id, outfit: DEFAULT_OUTFIT });
  return { conn, got, say, last: () => got.at(-1) };
}

test('nick: długość, znaki i brzydkie słowa', () => {
  for (const nick of ['Turbo', 'Żółw_7', 'abc', 'Szybki-Turbo', ' Turbo ']) assert.equal(nickProblem(nick), null, nick);
  for (const nick of ['', 'ab', 'a'.repeat(15), 'Jan Nowak', '<b>hej</b>', 'Аdmin', null, 7, 'KurwA', 'ch_u_j', 'sh1t']) assert.ok(nickProblem(nick), String(nick));
  assert.equal(nickKey(' TURBO'), nickKey('turbo'));
});

test('dwie osoby w grze nie mogą mieć tego samego nicku', () => {
  const room = createRoom();
  const a = guest(room, 'Turbo');
  assert.equal(a.last().type, 'welcome');
  const b = guest(room, 'TURBO', 'inny-sekret');
  assert.deepEqual([b.last().type, b.last().why], ['refused', 'taken']);
  assert.equal(room.size, 1);
  b.say({ type: 'join', nick: 'Kuba', id: 'inny-sekret' }); // może od razu spróbować innego
  assert.equal(b.last().type, 'welcome');
});

test('po wyjściu z gry nick jest od razu wolny', () => {
  const room = createRoom();
  const a = guest(room, 'Turbo');
  const b = guest(room, 'Kuba');
  room.leave(a.conn);
  assert.equal(b.last().type, 'out');
  assert.equal(guest(room, 'Turbo', 'ktos-nowy').last().type, 'welcome');
});

test('nick zwalnia się też, gdy gracz zniknął bez pożegnania', () => {
  let time = 0;
  const room = createRoom(() => time);
  const a = guest(room, 'Turbo');
  time = SILENCE - 1;
  assert.equal(guest(room, 'Turbo', 'ktos-nowy').last().type, 'refused');
  time = SILENCE + 1;
  assert.equal(guest(room, 'Turbo', 'ktos-nowy').last().type, 'welcome');
  assert.ok(a.conn.closed);
});

test('ten sam gracz po zerwaniu internetu wraca na swój nick', () => {
  const room = createRoom();
  const a = guest(room, 'Turbo', 'sekret-1234');
  assert.equal(guest(room, 'Turbo', 'sekret-1234').last().type, 'welcome');
  assert.ok(a.conn.closed);
  assert.equal(room.size, 1);
});

test('gracze widzą siebie nawzajem, ale nie swoje sekrety', () => {
  const room = createRoom();
  const a = guest(room, 'Turbo');
  a.say({ type: 'state', state: me() });
  const b = guest(room, 'Kuba');
  assert.equal(b.last().players[0].nick, 'Turbo');
  assert.equal(b.last().players[0].state.x, 1);
  assert.equal(a.last().player.nick, 'Kuba');
  b.say({ type: 'state', state: me({ yaw: 1 }) });
  assert.equal(a.last().state.yaw, 1);
  assert.ok(!JSON.stringify([a.got, b.got]).includes('sekret'));
});

test('zepsute wiadomości nie psują gry, a brzydki napis na plecach znika', () => {
  const room = createRoom();
  const a = guest(room, 'Turbo');
  const b = guest(room, 'Kuba');
  const before = a.got.length;
  room.message(b.conn, 'to nie jest json');
  for (const message of [null, 5, { type: 'state' }, { type: 'state', state: { x: 'a' } }, { type: 'cos' }]) b.say(message);
  assert.equal(a.got.length, before);
  b.say({ type: 'outfit', outfit: { ...DEFAULT_OUTFIT, text: 'KURWA', top: 'zepsute' } });
  assert.equal(a.last().outfit.text, '');
  assert.equal(a.last().outfit.top, DEFAULT_OUTFIT.top);
});

test('kto zalewa serwer wiadomościami, zostaje rozłączony, a zwykła gra nie', () => {
  let time = 0;
  const room = createRoom(() => time);
  const a = guest(room, 'Turbo');
  for (let i = 0; i < 300; i++) {
    time += 0.1;
    a.say({ type: 'state', state: me() });
  }
  assert.equal(a.conn.closed, false);
  for (let i = 0; i <= FLOOD; i++) a.say({ type: 'state', state: me() });
  assert.equal(a.conn.closed, true);
  assert.equal(room.size, 0);
});

test('zerwane połączenie jednego gracza nie psuje gry innym', () => {
  const room = createRoom();
  const a = guest(room, 'Turbo');
  const b = guest(room, 'Kuba');
  const c = guest(room, 'Ola');
  a.conn.send = () => { throw new Error('zamknięte'); };
  b.say({ type: 'state', state: me() });
  assert.equal(c.last().type, 'state');
});

test('pokój ma limit graczy', () => {
  const room = createRoom();
  for (let i = 0; i < MAX_PLAYERS; i++) guest(room, `gracz${i}`);
  assert.equal(guest(room, 'ostatni').last().why, 'full');
});

test('stan jazdy przechodzi przez sieć, a dziwne dane odpadają', () => {
  const scooter = { ...createScooter(), speed: 10, trick: 'wheelie', tilt: 0.5 };
  const state = me({ riding: true, scooter });
  const back = cleanState(JSON.parse(JSON.stringify(state)));
  assert.deepEqual(back, state);
  assert.equal(unpackScooter(back.scooter).tilt, 0.5);
  assert.equal(cleanState({ ...state, scooter: null }), null, 'jedzie bez hulajnogi');
  assert.equal(cleanState({ ...state, scooter: { ...state.scooter, model: 'constructor' } }), null);
  assert.equal(cleanState({ ...state, x: 1e9 }), null);
  assert.equal(cleanState({ ...state, dodatek: 'x' }).dodatek, undefined);
});

test('ruch innych jest płynny, skręt idzie krótszą drogą, a daleki skok jest od razu', () => {
  const [a, b] = [me({ yaw: 3 }), me({ yaw: -3, player: { x: 3, y: 0, z: 2, onGround: true } })];
  const half = mixStates(a, b, 0.5);
  assert.equal(half.x, 2);
  assert.ok(Math.abs(Math.abs(half.yaw) - Math.PI) < 0.01);
  assert.equal(mixStates(a, { ...b, x: 500 }, 0.1).x, 500);

  const samples = [{ time: 0, state: a }, { time: 1, state: b }];
  assert.equal(sampleAt(samples, 0.5 + DELAY).x, 2);
  assert.equal(sampleAt(samples, 5).x, 3);
  assert.equal(samples.length, 1, 'stare próbki znikają');
  assert.equal(sampleAt([], 1), null);
});

test('adres serwera zależy od tego, gdzie działa gra', () => {
  assert.equal(serverAddress(new URL('http://localhost:8080/')), 'ws://localhost:8080/ws');
  assert.equal(serverAddress(new URL('https://przyklad.test/')), 'wss://przyklad.test/ws');
  assert.match(serverAddress(new URL('https://karolrybnik.github.io/robbery-world/')), /^wss:\/\/.+\/ws$/);
});

// Udawane gniazdo, które rozmawia prosto z pokojem.
const socketFor = (room, sockets = []) => class extends EventTarget {
  constructor() {
    super();
    sockets.push(this);
    this.conn = { send: (data) => this.emit('message', { data }), close: () => this.close() };
    queueMicrotask(() => this.emit('open'));
  }
  emit(type, more) { this.dispatchEvent(Object.assign(new Event(type), more)); }
  send(text) { room.message(this.conn, text); }
  close() { room.leave(this.conn); this.emit('close'); }
};

test('przeglądarka: wejście, zajęty nick, ruch i powrót po zerwaniu', async () => {
  mock.timers.enable({ apis: ['setInterval', 'setTimeout'] });
  const room = createRoom();
  const sockets = [];
  const Socket = socketFor(room, sockets);
  const join = (nick) => joinGame({ address: 'ws://test', nick, outfit: DEFAULT_OUTFIT, Socket });
  const turbo = await join('Turbo');
  await assert.rejects(join('turbo'), { why: 'taken' });
  const kuba = await join('Kuba');
  assert.equal(turbo.players.size, 1);

  kuba.publish(me());
  mock.timers.tick(100);
  assert.equal([...turbo.players.values()][0].samples[0].state.x, 1);

  sockets.at(-1).close(); // Kubie zerwało internet
  assert.equal(kuba.connected, false);
  assert.equal(turbo.players.size, 0);
  mock.timers.tick(3000);
  await new Promise(setImmediate);
  assert.equal(kuba.connected, true);
  assert.equal(turbo.players.size, 1);
  mock.timers.reset();
});

test('przeróbki ze studia: zostaje tylko to, co da się wybrać', () => {
  for (const { look } of Object.values(SCOOTERS)) {
    const stock = factorySetup(look);
    const mine = { ...stock, body: 0x123456, stickTop: 'fire', ledStem: 0x22d3ee, ledDeck: null, vesc: true };
    assert.deepEqual(cleanSetup(look, JSON.parse(JSON.stringify(mine))), mine);
    assert.deepEqual(cleanSetup(look, { body: 'red', accent: null, stickTop: 'zla', ledStem: -1, vesc: 'tak', obce: 1 }), stock);
    assert.deepEqual(cleanSetup(look, null), stock);
  }
});

test('inni widzą hulajnogę ze studia: od razu, gdy wejdą później i po zerwaniu internetu', async () => {
  mock.timers.enable({ apis: ['setInterval', 'setTimeout'] });
  const room = createRoom();
  const sockets = [];
  const Socket = socketFor(room, sockets);
  const join = (nick) => joinGame({ address: 'ws://test', nick, outfit: DEFAULT_OUTFIT, Socket });
  const seenBy = (online) => [...online.players.values()].find(({ nick }) => nick === 'Turbo').setups.t10;
  const turbo = await join('Turbo');
  const kuba = await join('Kuba');
  const setup = { ...factorySetup(SCOOTERS.t10.look), stickStem: 'wolf' };
  for (let i = 0; i < 500; i++) turbo.setSetup('t10', { ...setup, body: i }); // przeciąganie po kolorach nie zalewa serwera
  turbo.setSetup('nie-ma-takiej', setup);
  mock.timers.tick(300);
  assert.equal(turbo.connected, true);
  assert.deepEqual(seenBy(kuba), { ...setup, body: 499 });
  assert.deepEqual(seenBy(await join('Ola')), { ...setup, body: 499 });

  sockets[0].close();
  mock.timers.tick(3000);
  await new Promise(setImmediate);
  mock.timers.tick(300);
  assert.deepEqual(seenBy(kuba), { ...setup, body: 499 });
  mock.timers.reset();
});

test('menu: okienko z nickiem jest, a guzik Graj jest ukryty', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const part of ['class="menu-nick hidden"', 'id="nick"', 'nick-enter', 'nick-alone', 'nick-note', 'id="online"', 'class="menu-play hidden"']) assert.ok(html.includes(part), part);
});

test('każdy plik, który zwalnia pamięć, importuje freeMemory (inaczej gra staje, gdy ktoś wychodzi)', () => {
  const folder = new URL('../src/', import.meta.url);
  const users = readdirSync(folder).filter((name) => name.endsWith('.js') && name !== 'freeMemory.js')
    .map((name) => ({ name, code: readFileSync(new URL(name, folder), 'utf8') })).filter(({ code }) => code.includes('freeMemory('));
  assert.ok(users.some(({ name }) => name === 'multiplayer.js'));
  for (const { name, code } of users) assert.match(code, /import \{ freeMemory \} from '\.\/freeMemory\.js'/, name);
});
