// Panel zarządzania światem z tajnej ciężarówki: lista mocy i jak zmieniają chodzenie i jazdę. Same liczby, bez grafiki.
import { insidePolygon, slide, stepWalker, toPoints } from './marokoMap.js';
import { getMoveDirection } from './player.js';
import { walkPace } from './slopes.js';
import { terrainAt } from './terrain.js';
import { TRUCK } from './truck.js';

// kind: button = robi coś raz, switch = włącz / wyłącz, choice = kolejne ustawienia z options (pierwsze = zwykłe).
// out = true: po kliknięciu od razu wychodzimy z ciężarówki, żeby to zobaczyć.
const button = (id, icon, name, more = {}) => ({ id, icon, name, kind: 'button', ...more });
const toggle = (id, icon, name) => ({ id, icon, name, kind: 'switch' });
const choice = (id, icon, name, options) => ({ id, icon, name, kind: 'choice', options });

export const GROUPS = [
  { name: 'Bóg', powers: [
    button('god', '☁️', 'BÓG: leć w chmury (450 opcji)', { out: true, danger: true }),
    button('reset', '🔧', 'NAPRAWA ŚWIATA: wszystko normalnie'),
  ] },
  { name: 'Zniszczenie', powers: [
    button('nuke', '☢️', 'NUKE ALL', { out: true, danger: true }),
    toggle('meteors', '☄️', 'Deszcz meteorytów'),
    toggle('quake', '🌋', 'Trzęsienie ziemi'),
    toggle('rockets', '💥', 'Wybuchowe naboje'),
    button('launch', '🚗', 'Auta w kosmos', { out: true }),
  ] },
  { name: 'Pogoda i niebo', powers: [
    choice('sky', '🌙', 'Pora dnia', ['dzień', 'zachód słońca', 'noc']),
    choice('weather', '🌧️', 'Pogoda', ['słońce', 'deszcz', 'śnieg', 'burza']),
    toggle('fog', '🌫️', 'Gęsta mgła'),
    toggle('disco', '🪩', 'Dyskotekowe niebo'),
    toggle('flood', '🌊', 'Powódź'),
  ] },
  { name: 'Twoje moce', powers: [
    toggle('run', '🏃', 'Superbieg'),
    toggle('jump', '🦘', 'Superskok'),
    toggle('moon', '🌕', 'Grawitacja z Księżyca'),
    toggle('shield', '🛡️', 'Tarcza: nic Cię nie przewróci'),
    toggle('ghost', '👻', 'Przechodzenie przez ściany'),
    toggle('turbo', '🔥', 'Turbo: hulajnoga 2x szybsza'),
    toggle('fly', '🚀', 'Latająca hulajnoga (Spacja w górę)'),
  ] },
  { name: 'Czas, ludzie i auta', powers: [
    choice('tempo', '⏱️', 'Tempo świata', ['normalne', 'zwolnione', 'szybkie']),
    toggle('freeze', '🧊', 'Zatrzymaj ludzi i auta'),
    toggle('dance', '🕺', 'Wszyscy tańczą'),
    choice('size', '🔎', 'Rozmiar ludzi', ['normalni', 'malutcy', 'olbrzymy']),
    toggle('bounce', '🏀', 'Skaczące auta'),
    button('bots', '🤖', 'Boty: włącz / wyłącz'),
    button('calm', '🚓', 'Policja odpuszcza'),
  ] },
  { name: 'Pojazdy i miejsca', powers: [
    button('bring', '🛴', 'Podstaw hulajnogę', { out: true }),
    button('train', '🚆', 'Wezwij pociąg'),
    button('ramp', '🛹', 'Na MEGA RAMPĘ', { out: true }),
    button('track', '🏁', 'Na tor', { out: true }),
    button('home', '🏠', 'Na start, Orzepowicka 18', { out: true }),
    button('shop', '🏚️', 'Do Praktikera', { out: true }),
    button('campus', '🌳', 'Kampus nad Nacyną', { out: true }),
    button('skate', '🛹', 'Skatepark', { out: true }),
  ] },
  { name: 'Zabawa', powers: [
    button('confetti', '🎉', 'Konfetti', { out: true }),
    toggle('fireworks', '🎆', 'Fajerwerki'),
    choice('film', '🎬', 'Filtr obrazu', ['zwykły', 'czarno-biały', 'noktowizor', 'stary film']),
    toggle('siren', '📢', 'Alarm w całym mieście'),
  ] },
];
export const POWERS = GROUPS.flatMap(({ powers }) => powers);

// Ustawienia na start: przełączniki wyłączone, wybory na pierwszej opcji (0).
export const noPowers = () => Object.fromEntries(POWERS.filter((p) => p.kind !== 'button').map((p) => [p.id, p.kind === 'choice' ? 0 : false]));

// Kliknięcie przełącznika albo wyboru. Zwraca nowe ustawienia.
export function pressPower(state, { id, kind, options }) {
  if (kind === 'switch') return { ...state, [id]: !state[id] };
  if (kind === 'choice') return { ...state, [id]: (state[id] + 1) % options.length };
  return state;
}

export const powerLabel = (state, { id, kind, name, options }) => {
  if (kind === 'switch') return `${name}: ${state[id] ? 'WŁ.' : 'WYŁ.'}`;
  return kind === 'choice' ? `${name}: ${options[state[id]]}` : name;
};

export const tempoOf = (state) => [1, 0.35, 2][state.tempo];
export const sizeOf = (state) => [1, 0.4, 3][state.size];

// Powódź ma w całym mieście jeden poziom, jak jezioro: zalewa doliny, a wzniesienia są suche.
// depth = ile metrów wody jest przy ciężarówce (w dolinie Nacyny). Niżej jest głębiej.
export const floodLevel = (depth) => terrainAt(TRUCK.x, TRUCK.z) + depth;
const FLOOD = 0.7; // zwykła powódź: metry wody przy ciężarówce
export const floodDepth = (state, god = {}) => god.water || (state.flood || god.liquid ? FLOOD : 0); // 0 = sucho

const NO_WALLS = { get() {} };
const RUN = 14; // tyle m/s dokłada superbieg
const MOON = 16; // o tyle słabsza grawitacja (zwykła w player.js to 20)
const JUMP = 17; // superskok: m/s w górę

export function walkWith(state, player, input, dt, walls) {
  const solid = state.ghost ? NO_WALLS : walls;
  const dir = getMoveDirection(input.keys, input.yaw);
  const pace = player.onGround && (dir.x || dir.z) ? walkPace({ ...player, heading: Math.atan2(-dir.x, -dir.z) }) : 1;
  let next = stepWalker(player, input, dt, solid, pace);
  if (state.run) {
    next = { ...next, ...slide(next, dir.x * RUN * dt, dir.z * RUN * dt, solid) };
  }
  if (state.jump && player.onGround && next.vy > 0) next.vy = JUMP;
  if (state.moon && !next.onGround) next.vy += MOON * dt;
  return next;
}

export const FLY = { up: 9, down: -5, force: 16, top: 120 }; // m/s, m/s² i najwyżej tyle metrów

const buildingsBy = ({ x, z }, map) => map.find.buildings.near(x, z, 4);

// Ściany dla hulajnogi: w locie nad dachami nie ma o co uderzyć.
export function rideWalls(state, scooter, walls, map) {
  if (state.ghost) return NO_WALLS;
  if (!state.fly || scooter.hop < 4) return walls;
  return buildingsBy(scooter, map).some((b) => b.h > scooter.hop) ? walls : NO_WALLS;
}

// Po kroku jazdy: turbo i latanie. before = hulajnoga sprzed kroku.
export function rideWith(state, before, after, keys, dt, walls, map) {
  if (dt <= 0 || after.trick === 'fall') return after;
  let next = after;
  if (state.turbo) next = { ...next, ...slide(next, next.x - before.x, next.z - before.z, rideWalls(state, next, walls, map), 0.4) };
  if (!state.fly || (before.hop === 0 && !keys.jump)) return next;
  const wanted = keys.jump && before.hop < FLY.top ? FLY.up : FLY.down;
  const change = Math.max(-FLY.force * dt, Math.min(FLY.force * dt, wanted - before.hopSpeed));
  const hopSpeed = before.hopSpeed + change;
  const roof = Math.max(0, ...buildingsBy(next, map).filter((b) => b.h <= before.hop + 0.5 && insidePolygon(next.x, next.z, toPoints(b.p))).map((b) => b.h));
  const hop = before.hop + hopSpeed * dt;
  if (hop > roof) return { ...next, hop, hopSpeed, jump: true, climb: hopSpeed };
  return { ...next, hop: roof, hopSpeed: 0, jump: roof > 0, climb: 0 }; // na dachu stoimy, na ziemi koniec lotu
}

// Zdrowie gracza, gdy trafiają go inni. Zwraca { health, safe, down }: down = właśnie się przewrócił.
export const HEALTH = { full: 100, heal: 12, safe: 5 }; // safe = tyle sekund po przewróceniu nic nas nie rusza
export const fresh = () => ({ health: HEALTH.full, safe: 0 });
export function hurt(body, damage) {
  if (body.safe > 0) return { ...body, down: false };
  const health = body.health - damage;
  return health > 0 ? { ...body, health, down: false } : { health: HEALTH.full, safe: HEALTH.safe, down: true };
}
export const heal = ({ health, safe }, dt) => ({ health: Math.min(HEALTH.full, health + HEALTH.heal * dt), safe: Math.max(0, safe - dt) });
