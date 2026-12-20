// Tajna ciężarówka przy pumptracku: gdzie stoi, drzwi na kod i pokoje w środku. Same liczby, bez grafiki.
import { createWalls, insidePolygon, toPoints } from './marokoMap.js';

// Środek, długość i szerokość. along = w stronę kabiny, out = w stronę drzwi (na chodnik).
const ALONG = [0.559, 0.8292];
const OUT = [-0.8292, 0.559];
export const TRUCK = { x: 1171.2, z: -20.1, length: 10, width: 2.9, height: 3.9, along: ALONG, out: OUT };

// u = metry w stronę kabiny, v = metry w stronę drzwi. Oddaje miejsce na mapie.
const at = (u, v) => [TRUCK.x + ALONG[0] * u + OUT[0] * v, TRUCK.z + ALONG[1] * u + OUT[1] * v];

// Drzwi w boku ciężarówki, działają jak drzwi studia (atDoor w studio.js).
export const TRUCK_DOOR = { x: at(0, TRUCK.width / 2)[0], z: at(0, TRUCK.width / 2)[1], out: OUT, width: 1.9, height: 2.2 };

// Zamienia szary klocek na ciężarówkę.
export function withTruck(map) {
  const [l, w] = [TRUCK.length / 2, TRUCK.width / 2];
  const ring = [at(-l, -w), at(l, -w), at(l, w), at(-l, w)];
  return {
    ...map,
    buildings: map.buildings.map((b) => (insidePolygon(TRUCK.x, TRUCK.z, toPoints(b.p)) ? { k: 'plain', h: TRUCK.height, p: ring.flat(), truck: true } : b)),
  };
}

export const CODE_LENGTH = 4;
const LOCK = 0xe333f2c9; // odcisk kodu. Samego kodu nie ma nigdzie w grze

function print(text) {
  let hash = 0x811c9dc5;
  for (let round = 0; round < 5000; round++) {
    for (const letter of `${text}|ciezarowka|${round}`) hash = Math.imul(hash ^ letter.charCodeAt(0), 0x01000193) >>> 0;
  }
  return hash;
}
export const codeFits = (text) => text.length === CODE_LENGTH && print(text) === LOCK;

// Środek jest osobnym miejscem. Parter ma środek w (0, 0), a piętro w (0, UPSTAIRS).
export const UPSTAIRS = 40;
export const ROOM = { x: 6, z: 2.4, height: 2.9 }; // pół długości, pół szerokości i wysokość
const inner = ROOM.z - 0.1;

// Miejsca, w których działa F.
export const SPOTS = [
  { id: 'exit', x: 0, z: inner, floor: 0, hint: 'F  wyjdź z ciężarówki' },
  { id: 'world', x: 4.9, z: 0, floor: 0, hint: 'F  panel zarządzania światem' },
  { id: 'up', x: 1.9, z: -inner, floor: 0, hint: 'F  wejdź na piętro' },
  { id: 'bike', x: -4.8, z: -0.1, floor: 0, reach: 2.8, hint: 'F  odpal latający motocykl' },
  { id: 'down', x: 1.9, z: UPSTAIRS - inner, floor: 1, hint: 'F  zejdź na parter' },
  { id: 'guns', x: -3.2, z: UPSTAIRS - inner, floor: 1, hint: 'F  weź broń ze ściany' },
];
const REACH = 1.7;

export function spotNear({ x, z }) {
  const far = (s) => Math.hypot(s.x - x, s.z - z);
  const best = SPOTS.reduce((a, b) => (far(b) < far(a) ? b : a));
  return far(best) < (best.reach ?? REACH) ? best : null;
}

const rect = (x1, z1, x2, z2) => [x1, z1, x2, z1, x2, z2, x1, z2];

// Ściany i meble, przez które nie da się przejść.
export const FURNITURE = [
  rect(5.2, -2, ROOM.x, 2), // biurko z ekranami
  rect(-5.6, -0.9, -4.2, 0.7), // motocykl na platformie
  rect(3.6, UPSTAIRS + 1.2, ROOM.x, UPSTAIRS + ROOM.z), // kanapa
  rect(-0.9, UPSTAIRS + 1.5, 1.1, UPSTAIRS + ROOM.z), // stół z mapą
];
export const roomWalls = () => createWalls({
  wall: rect(-ROOM.x, -ROOM.z, ROOM.x, ROOM.z), trees: [],
  buildings: [rect(-ROOM.x, UPSTAIRS - ROOM.z, ROOM.x, UPSTAIRS + ROOM.z), ...FURNITURE].map((p) => ({ p })),
});
export const ENTRY = { x: 0, z: 1.6, yaw: -1.15 }; // tu stajemy po wejściu, twarzą do panelu
export const ladderEnd = (id) => ({ x: 1.9, z: (id === 'up' ? UPSTAIRS : 0) - 1.5 });
