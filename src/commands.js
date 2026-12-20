// Komendy w trybie sandbox (klawisz ~): wpisujemy np. "kasa 5000" albo "tp kasyno".
// Każda komenda zmienia grę przez obiekt game (z main.js). Tu nie ma grafiki, łatwo to testować.
import { WEAPONS } from './weaponCatalog.js';
import { SETTINGS } from './player.js';
import { PLACES } from './worldMap.js';
import { createWanted, raiseAlarm, WANTED } from './wanted.js';
import { hitNpc, scareNpc } from './npc.js';

const DEFAULTS = { walkSpeed: SETTINGS.walkSpeed, runSpeed: SETTINGS.runSpeed, jumpSpeed: SETTINGS.jumpSpeed, gravity: SETTINGS.gravity };
export const GUNS = Object.keys(WEAPONS).filter((id) => WEAPONS[id].kind === 'gun');

// Małe litery bez polskich znaków: "WIĘZIENIE" → "wiezienie".
export function plain(text) {
  return String(text).toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[̀-ͯ]/g, '');
}

// Liczba z tekstu albo null (zła liczba).
function number(text, min, max) {
  const value = Number(String(text ?? '').replace(',', '.'));
  if (text === undefined || !Number.isFinite(value)) return null;
  return Math.min(max, Math.max(min, value));
}

const ok = (text) => ({ ok: true, text });
const fail = (text) => ({ ok: false, text });

// Miejsca do teleportu: z mapy (bank, kasyno, wiezienie...) i łóżko.
export function placeNamed(name, game) {
  const wanted = plain(name);
  if (wanted === 'lozko' || wanted === 'start') return game.spawn;
  const place = PLACES.find((p) => plain(p.name) === wanted);
  return place ? place.front : null; // przed wejściem, a nie w ścianie
}
export const PLACE_NAMES = ['lozko', ...PLACES.map((p) => plain(p.name))];

// Broń po nazwie z gry ("rewolwer", "zloty pistolet") albo po skrócie (revolver).
export function weaponNamed(name) {
  const wanted = plain(name).replace(/\s+/g, '');
  return Object.keys(WEAPONS).find((id) => plain(id) === wanted || plain(WEAPONS[id].name).replace(/\s+/g, '') === wanted) ?? null;
}

function giveWeapons(inventory, ids, ammo = 500) {
  const owned = [...inventory.owned, ...ids.filter((id) => !inventory.owned.includes(id))];
  const extra = Object.fromEntries(ids.filter((id) => WEAPONS[id].kind === 'gun').map((id) => [id, Math.max(ammo, inventory.ammo[id] ?? 0)]));
  return { ...inventory, owned, ammo: { ...inventory.ammo, ...extra }, selected: ids[ids.length - 1] };
}

function near(game, radius) {
  const p = game.player;
  return game.crowd.people.filter((person) => person.state.mode !== 'down' && Math.hypot(person.state.x - p.x, person.state.z - p.z) < radius);
}

// Punkt obok gracza (z prawej strony, tak jak patrzy).
function besideMe(game, distance) {
  const yaw = game.input.yaw;
  return { x: game.player.x + Math.cos(yaw) * distance, z: game.player.z - Math.sin(yaw) * distance, heading: yaw };
}

function setLight(game, night) {
  game.setNight(night);
  return ok(night ? 'Zrobiła się noc 🌙' : 'Jest dzień ☀️');
}

// Lista komend: name, args (podpowiedź), help (co robi), run(game, args) → { ok, text }.
export const COMMANDS = [
  { name: 'pomoc', args: '', help: 'Lista wszystkich komend', run: () => ok(COMMANDS.map((c) => c.name).join(', ')) },
  { name: 'wyczysc', args: '', help: 'Czyści okienko komend', run: () => ok('') },
  // pieniądze i bronie
  { name: 'kasa', args: '<ile>', help: 'Ustawia, ile masz pieniędzy', run(game, [a]) {
    const money = number(a, 0, 1e9);
    if (money === null) return fail('Napisz liczbę, np. kasa 5000');
    game.inventory = { ...game.inventory, money };
    return ok(`Masz ${money} $`);
  } },
  { name: 'dodajkase', args: '<ile>', help: 'Dodaje pieniądze', run(game, [a]) {
    const add = number(a, 0, 1e9);
    if (add === null) return fail('Napisz liczbę, np. dodajkase 1000');
    game.inventory = { ...game.inventory, money: game.inventory.money + add };
    return ok(`+${add} $ (masz ${game.inventory.money} $)`);
  } },
  { name: 'lup', args: '<ile>', help: 'Wkłada łup do torby (w bazie zamieni się w pieniądze)', run(game, [a]) {
    const loot = number(a, 0, 1e9);
    if (loot === null) return fail('Napisz liczbę, np. lup 20000');
    game.inventory = { ...game.inventory, loot };
    return ok(`W torbie jest ${loot} $ łupu`);
  } },
  { name: 'bron', args: '<nazwa>', help: 'Daje broń, np. bron minigun albo bron rewolwer', run(game, args) {
    const id = weaponNamed(args.join(' '));
    if (!id) return fail(`Nie ma takiej broni. Są: ${Object.keys(WEAPONS).join(', ')}`);
    game.inventory = giveWeapons(game.inventory, [id]);
    return ok(`Masz: ${WEAPONS[id].name}`);
  } },
  { name: 'wszystkiebronie', args: '', help: 'Daje wszystkie bronie z naboami', run(game) {
    game.inventory = { ...giveWeapons(game.inventory, Object.keys(WEAPONS)), selected: 'pistol' };
    return ok(`Masz wszystkie bronie (${Object.keys(WEAPONS).length})`);
  } },
  { name: 'naboje', args: '<ile>', help: 'Tyle naboi do każdej broni palnej', run(game, [a]) {
    const count = number(a ?? 999, 0, 99999);
    if (count === null) return fail('Napisz liczbę, np. naboje 999');
    const ammo = Object.fromEntries(game.inventory.owned.filter((id) => GUNS.includes(id)).map((id) => [id, count]));
    game.inventory = { ...game.inventory, ammo: { ...game.inventory.ammo, ...ammo } };
    return ok(`${count} naboi do każdej broni`);
  } },
  // zdrowie i policja
  { name: 'ulecz', args: '', help: 'Pełne zdrowie', run(game) { game.heal(); return ok('Zdrowie: 100 ❤️'); } },
  { name: 'niesmiertelnosc', args: '', help: 'Nikt nie zrobi Ci krzywdy (wpisz drugi raz, żeby wyłączyć)', run(game) {
    game.cheats.god = !game.cheats.god;
    return ok(game.cheats.god ? 'Nieśmiertelność WŁĄCZONA 🛡️' : 'Nieśmiertelność wyłączona');
  } },
  { name: 'gwiazdki', args: '<0-4>', help: 'Ustawia gwiazdki (policja)', run(game, [a]) {
    const level = number(a, 0, WANTED.max);
    if (level === null) return fail('Napisz liczbę 0-4, np. gwiazdki 3');
    game.setWanted(level === 0 ? createWanted() : raiseAlarm(createWanted(), Math.round(level)), true);
    return ok(`Gwiazdki: ${Math.round(level)}`);
  } },
  { name: 'bezpolicji', args: '', help: 'Policja nigdy Cię nie szuka (wpisz drugi raz, żeby wyłączyć)', run(game) {
    game.cheats.noPolice = !game.cheats.noPolice;
    if (game.cheats.noPolice) game.setWanted(createWanted(), true);
    return ok(game.cheats.noPolice ? 'Policja Cię nie widzi 🙈' : 'Policja znowu działa');
  } },
  { name: 'alarm', args: '', help: 'Wielki alarm: 4 gwiazdki i SWAT', run(game) {
    game.setWanted(raiseAlarm(game.wanted, WANTED.max), true);
    return ok('ALARM! Jedzie SWAT 🚨');
  } },
  { name: 'helikoptery', args: '', help: 'Lecą helikoptery policji (dostajesz co najmniej 3 gwiazdki)', run(game) {
    game.setWanted(raiseAlarm(game.wanted, 3), true); // helikoptery latają tylko wtedy, gdy policja szuka
    game.helis.call();
    return ok('Lecą helikoptery policji! 🚁 Spójrz w górę.');
  } },
  // misje
  { name: 'misja', args: '<1-3>', help: 'Zaczyna misję o tym numerze (wcześniejsze liczą się jako ukończone)', run(game, args) {
    const count = game.missions.count;
    const n = number(args[0], 1, count);
    if (n === null || !Number.isInteger(n)) return fail(`Podaj numer misji: 1-${count}`);
    const title = game.missions.jumpTo(n, game.player);
    return ok(`Misja ${n}: ${title}! Wcześniejsze misje są zaliczone.`);
  } },
  { name: 'pominmisje', args: '', help: 'Misja, która trwa, od razu jest ukończona', run(game) {
    const title = game.missions.skip(game.player);
    return title ? ok(`Pominięto: ${title} ✔`) : fail('Teraz nie trwa żadna misja. Zacznij jakąś: misja <1-3>');
  } },
  { name: 'wiezienie', args: '', help: 'Idziesz do celi (10 s)', run(game) { game.toPrison(); return ok('Do celi!'); } },
  // ruch i miejsca
  { name: 'tp', args: '<miejsce>', help: `Teleport: ${PLACE_NAMES.join(', ')}`, run(game, args) {
    const spot = placeNamed(args.join(' '), game);
    if (!spot) return fail(`Nie znam tego miejsca. Są: ${PLACE_NAMES.join(', ')}`);
    game.moveTo(spot);
    return ok(`Teleport: ${plain(args.join(' '))}`);
  } },
  { name: 'tpxz', args: '<x> <z>', help: 'Teleport w punkt (liczby, jak w komendzie pozycja)', run(game, [a, b]) {
    const x = number(a, -200, 600);
    const z = number(b, -200, 200);
    if (x === null || z === null) return fail('Napisz dwie liczby, np. tpxz 0 20');
    game.moveTo({ x, z });
    return ok(`Teleport do ${x}, ${z}`);
  } },
  { name: 'pozycja', args: '', help: 'Pokazuje, gdzie jesteś (x i z)', run(game) {
    return ok(`x ${game.player.x.toFixed(1)}, z ${game.player.z.toFixed(1)}`);
  } },
  { name: 'motor', args: '', help: 'Motor staje obok Ciebie', run(game) {
    game.bike = { ...game.bike, ...besideMe(game, 2), speed: 0 };
    return ok('Motor czeka obok 🏍️');
  } },
  { name: 'auto', args: '', help: 'Najbliższe auto staje obok Ciebie (K = wsiądź)', run(game) {
    return game.traffic.bringCar(besideMe(game, 3.5)) ? ok('Auto czeka obok 🚗') : fail('Nie ma wolnego auta');
  } },
  { name: 'ruch', args: '', help: 'Zatrzymuje albo puszcza auta na ulicach', run(game) {
    game.traffic.frozen = !game.traffic.frozen;
    return ok(game.traffic.frozen ? 'Auta stoją' : 'Auta jadą');
  } },
  { name: 'szybkosc', args: '<1-5>', help: 'Szybsze chodzenie i bieganie', run(game, [a]) {
    const k = number(a, 0.5, 5);
    if (k === null) return fail('Napisz liczbę, np. szybkosc 3');
    SETTINGS.walkSpeed = DEFAULTS.walkSpeed * k;
    SETTINGS.runSpeed = DEFAULTS.runSpeed * k;
    return ok(`Szybkość ×${k}`);
  } },
  { name: 'skok', args: '<1-5>', help: 'Wyższe skoki', run(game, [a]) {
    const k = number(a, 0.5, 5);
    if (k === null) return fail('Napisz liczbę, np. skok 3');
    SETTINGS.jumpSpeed = DEFAULTS.jumpSpeed * k;
    return ok(`Skok ×${k}`);
  } },
  { name: 'ksiezyc', args: '', help: 'Słaba grawitacja, jak na Księżycu (wpisz drugi raz, żeby wyłączyć)', run() {
    const moon = SETTINGS.gravity === DEFAULTS.gravity;
    SETTINGS.gravity = moon ? DEFAULTS.gravity / 5 : DEFAULTS.gravity;
    return ok(moon ? 'Grawitacja jak na Księżycu 🌕' : 'Grawitacja normalna');
  } },
  { name: 'czas', args: '<0.2-3>', help: 'Szybkość gry: 0.3 = zwolnione tempo, 2 = przyspieszenie', run(game, [a]) {
    const k = number(a, 0.2, 3);
    if (k === null) return fail('Napisz liczbę, np. czas 0.3');
    game.cheats.timeScale = k;
    return ok(`Czas ×${k}`);
  } },
  { name: 'noc', args: '', help: 'Robi się noc', run: (game) => setLight(game, true) },
  { name: 'dzien', args: '', help: 'Robi się dzień', run: (game) => setLight(game, false) },
  // ludzie
  { name: 'nokaut', args: '', help: 'Wszyscy w promieniu 30 m padają', run(game) {
    const people = near(game, 30);
    for (const person of people) person.state = hitNpc(person.state, 999, game.player, game.solids);
    return ok(`Nokaut: ${people.length} osób`);
  } },
  { name: 'strach', args: '', help: 'Ludzie w promieniu 60 m uciekają', run(game) {
    const people = near(game, 60);
    for (const person of people) person.state = scareNpc(person.state);
    return ok(`Uciekają: ${people.filter((person) => person.state.mode === 'flee').length} osób`);
  } },
  // świat
  { name: 'kratka', args: '', help: 'Nowa kratka wentylacyjna w kasynie', run(game) { game.vent.repair(); return ok('Kratka naprawiona'); } },
  { name: 'intro', args: '', help: 'Włącza historię od początku (napad z bratem)', run(game) { game.prologue.start(); return ok('Intro!'); } },
  { name: 'reset', args: '', help: 'Wyłącza wszystkie sztuczki (szybkość, skok, czas, noc...)', run(game) {
    Object.assign(SETTINGS, DEFAULTS);
    Object.assign(game.cheats, { god: false, noPolice: false, timeScale: 1 });
    game.traffic.frozen = false;
    game.setNight(false);
    return ok('Wszystko jak na początku');
  } },
];

// list = lista komend (Escooter Life ma swoją: trainFlow.js).
// Wpisany tekst → wynik { ok, text }. Wielkość liter i polskie znaki nie mają znaczenia.
export function runCommand(game, line, list = COMMANDS) {
  const [name, ...args] = String(line).trim().replace(/^\//, '').split(/\s+/);
  if (!name) return fail('Wpisz komendę, np. pomoc');
  const command = list.find((c) => c.name === plain(name));
  if (!command) return fail(`Nie ma komendy "${name}". Wpisz pomoc.`);
  return command.run(game, args);
}
