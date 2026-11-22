// Wieżowiec: hol na parterze, winda i kantor na przedostatnim piętrze. Same liczby (bez grafiki).
import { BUILDINGS } from './layout.js';
import { roomParts, insideAt, WALL } from './rooms.js';

export const TOWER = BUILDINGS.find((b) => b.tower);
export const FLOOR_HEIGHT = 3; // jedno piętro
export const TOP_FLOOR = Math.floor(TOWER.h / FLOOR_HEIGHT) - 1; // ostatnie piętro (19.)
export const KANTOR_FLOOR = TOP_FLOOR - 1; // przedostatnie piętro (18.)
export const KANTOR_Y = KANTOR_FLOOR * FLOOR_HEIGHT; // wysokość podłogi kantoru (54 m)
export const LOBBY_H = 4; // wysokość holu na parterze
export const KANTOR_H = 3.5; // wysokość kantoru (od podłogi do sufitu)

export const ELEVATOR = {
  lx: -3, // drzwi windy w tylnej ścianie, trochę w lewo
  reach: 2.2, // tak blisko drzwi trzeba stać, żeby F wezwało windę
  secondsPerFloor: 0.25, // tyle trwa przejazd jednego piętra
  fade: 0.4, // ściemnianie ekranu przed jazdą i rozjaśnianie po niej
};
const back = -(TOWER.d / 2 - WALL); // tylna ściana od środka (lz)
const callLz = back + 1.1; // tu stoimy przed drzwiami windy

// Przed drzwiami windy na dole i na górze. yaw = patrzymy w stronę wyjścia (przodu budynku).
// hint = podpowiedź przy drzwiach, arrive = napis po przyjeździe.
const frontYaw = TOWER.facing === 1 ? Math.PI : 0;
export const ELEVATOR_STOPS = {
  lobby: {
    ...insideAt(TOWER, ELEVATOR.lx, callLz), y: 0, yaw: frontYaw, floor: 0, hint: `F wjedź windą na ${KANTOR_FLOOR}. piętro (kantor)`,
  },
  kantor: {
    ...insideAt(TOWER, ELEVATOR.lx, callLz), y: KANTOR_Y, yaw: frontYaw, floor: KANTOR_FLOOR,
    hint: 'F zjedź windą na parter', arrive: `${KANTOR_FLOOR}. piętro: KANTOR`,
  },
};

// Kantor: lada w poprzek sali, za nią sejf z pieniędzmi (tu jest napad).
export const KANTOR_COUNTER = { lx: -1, lz: 0.5, w: 8, h: 1.1, d: 0.8 };
export const KANTOR_SAFE = { lx: 3.5, lz: back + 0.7, w: 2.2, h: 2.2, d: 1 };
export const KANTOR_SPOT = { ...insideAt(TOWER, KANTOR_SAFE.lx, KANTOR_SAFE.lz + 1.6), y: KANTOR_Y };

// Ściany zamknięte z każdej strony (kantor jest wysoko, nie ma tu drzwi na zewnątrz).
function closedWalls(y, h) {
  const { x, z, w, d } = TOWER;
  const t = WALL;
  return [
    { x, y, z: z - d / 2 + t / 2, w, h, d: t },
    { x, y, z: z + d / 2 - t / 2, w, h, d: t },
    { x: x - w / 2 + t / 2, y, z, w: t, h, d },
    { x: x + w / 2 - t / 2, y, z, w: t, h, d },
  ];
}

// Wszystkie klocki wieżowca { x, y, z, w, h, d }: hol z drzwiami, pełny środek, kantor, dach.
export function towerParts() {
  const { x, z, w, d, h } = TOWER;
  const lobbyTop = LOBBY_H + WALL; // hol ma dach o grubości ściany
  const kantorTop = KANTOR_Y + KANTOR_H;
  return {
    lobby: roomParts({ ...TOWER, h: LOBBY_H }),
    middle: { x, y: lobbyTop, z, w, h: KANTOR_Y - lobbyTop, d }, // pełne piętra między holem a kantorem
    kantor: closedWalls(KANTOR_Y, KANTOR_H),
    top: { x, y: kantorTop, z, w, h: h - kantorTop, d }, // ostatnie piętro i dach
  };
}

// Na którym przystanku windy stoi gracz (albo null). stops = przystanki jednej windy (wieżowiec albo hotel).
export function elevatorStopNear(player, stops = ELEVATOR_STOPS) {
  for (const [name, stop] of Object.entries(stops)) {
    const level = Math.abs((player.y ?? 0) - stop.y) < 1;
    if (level && Math.hypot(player.x - stop.x, player.z - stop.z) <= ELEVATOR.reach) return name;
  }
  return null;
}

// --- jazda windą ---
// Zwraca jazdę { from, to, t, length } albo null (gracz nie stoi przy windzie).
export function startElevator(player, stops = ELEVATOR_STOPS) {
  const from = elevatorStopNear(player, stops);
  if (!from) return null;
  const to = Object.keys(stops).find((name) => name !== from); // winda ma dwa przystanki
  const length = 2 * ELEVATOR.fade + Math.abs(stops[to].floor - stops[from].floor) * ELEVATOR.secondsPerFloor;
  return { from, to, t: 0, length, stops };
}

// Jedna klatka jazdy. Zwraca { ride (null = koniec jazdy), floor: które piętro pokazać, dark: 0..1 ściemnienie,
// arrived: przystanek, na który właśnie trzeba przenieść gracza (gdy ekran jest jeszcze ciemny), albo null }.
export function stepElevator(ride, dt) {
  const t = ride.t + dt;
  const stops = ride.stops ?? ELEVATOR_STOPS;
  const a = stops[ride.from].floor;
  const b = stops[ride.to].floor;
  const moving = ride.length - 2 * ELEVATOR.fade;
  const k = Math.min(1, Math.max(0, (t - ELEVATOR.fade) / moving));
  const floor = Math.round(a + (b - a) * k);
  const dark = Math.max(0, Math.min(1, t / ELEVATOR.fade, (ride.length - t) / ELEVATOR.fade));
  const swap = ride.length - ELEVATOR.fade; // ekran jeszcze ciemny: przenosimy gracza
  const arrived = ride.t < swap && t >= swap ? stops[ride.to] : null;
  return { ride: t >= ride.length ? null : { ...ride, t }, floor, dark, arrived };
}
