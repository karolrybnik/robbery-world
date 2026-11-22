// Hotel w Fortunie: hol z windą na parterze, a na dachu apartament milionera z sejfem (tu jest napad).
// Same liczby (bez grafiki). Winda działa tak samo jak w wieżowcu (tower.js).
import { FORTUNA_BUILDINGS } from './fortuna.js';
import { roomParts, insideAt, WALL } from './rooms.js';
import { ELEVATOR, FLOOR_HEIGHT, LOBBY_H } from './tower.js';

export const HOTEL = FORTUNA_BUILDINGS.find((b) => b.hotel);
export const ROOF_Y = HOTEL.h; // na tej wysokości jest dach
export const ROOF_FLOOR = Math.round(HOTEL.h / FLOOR_HEIGHT); // tyle pięter jedzie winda
export const PARAPET_H = 1.1; // murek dookoła dachu (żeby nie spaść)

const back = -(HOTEL.d / 2 - WALL); // tylna ściana od środka (lz)
const stopLz = back + 1.4; // tu stoimy przed drzwiami windy
const frontYaw = HOTEL.facing === 1 ? Math.PI : 0;

// Apartament na dachu: mały budynek z drzwiami w tę samą stronę co hotel. Sejf stoi przy jego tylnej ścianie.
export const PENTHOUSE = { ...insideAt(HOTEL, 10, 1), w: 14, d: 10, h: 3.5, facing: HOTEL.facing };
const penthouseBack = -(PENTHOUSE.d / 2 - WALL);
export const PENTHOUSE_SAFE = { lx: 0, lz: penthouseBack + 0.6, w: 2, h: 2, d: 1 };
export const HOTEL_SPOT = { ...insideAt(PENTHOUSE, 0, PENTHOUSE_SAFE.lz + 1.6), y: ROOF_Y };

// Przystanki windy. hint = podpowiedź przy drzwiach, arrive = napis po przyjeździe.
export const HOTEL_STOPS = {
  hotelLobby: {
    ...insideAt(HOTEL, ELEVATOR.lx, stopLz), y: 0, yaw: frontYaw, floor: 0, hint: 'F wjedź windą na dach hotelu (apartament)',
  },
  hotelRoof: {
    ...insideAt(HOTEL, ELEVATOR.lx, stopLz), y: ROOF_Y, yaw: frontYaw, floor: ROOF_FLOOR,
    hint: 'F zjedź windą na parter', arrive: 'Dach hotelu: apartament milionera! Sejf jest w środku.',
  },
};

// Wszystkie klocki hotelu { x, y, z, w, h, d }: hol z drzwiami, pełny środek, murek na dachu,
// budka windy na dachu i apartament.
export function hotelParts() {
  const { x, z, w, d } = HOTEL;
  const lobbyTop = LOBBY_H + WALL;
  const t = 0.3;
  const shaft = insideAt(HOTEL, ELEVATOR.lx, back + 0.5);
  return {
    lobby: roomParts({ ...HOTEL, h: LOBBY_H }),
    middle: { x, y: lobbyTop, z, w, h: ROOF_Y - lobbyTop, d },
    parapet: [
      { x, y: ROOF_Y, z: z - d / 2 + t / 2, w, h: PARAPET_H, d: t },
      { x, y: ROOF_Y, z: z + d / 2 - t / 2, w, h: PARAPET_H, d: t },
      { x: x - w / 2 + t / 2, y: ROOF_Y, z, w: t, h: PARAPET_H, d },
      { x: x + w / 2 - t / 2, y: ROOF_Y, z, w: t, h: PARAPET_H, d },
    ],
    shaft: { x: shaft.x, y: ROOF_Y, z: shaft.z, w: 2.6, h: 3, d: 0.8 },
    penthouse: roomParts(PENTHOUSE).map((part) => ({ ...part, y: part.y + ROOF_Y })),
  };
}
