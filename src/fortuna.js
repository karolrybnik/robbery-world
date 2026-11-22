// Drugie miasto, Fortuna: daleko za granicą (murem) naszego miasta, na końcu autostrady.
// Nikt się tu nie pojawia (ani gracz po pobiciu, ani przechodnie), trzeba tu dojechać.
// Same liczby, bez grafiki.
import { CITY_HALF, ROAD_WIDTH, SIDEWALK_WIDTH } from './layout.js';

export const FORTUNA = { x: 440, z: 0, half: 100 }; // środek i "promień" miasta (mur jest na ±100 m)
export const FORTUNA_WEST = FORTUNA.x - FORTUNA.half; // zachodni mur Fortuny (tam wjeżdża autostrada)
export const FORTUNA_EAST = FORTUNA.x + FORTUNA.half;

// Brama w murze naszego miasta (wschodnia ściana, na wysokości głównej ulicy z = 0) i w murze Fortuny.
export const GATE_WIDTH = SIDEWALK_WIDTH;
export const BORDER_X = CITY_HALF + 0.5;

// Pustkowie między miastami razem z Fortuną. Dookoła stoi mur, żeby nie wyjść poza ziemię.
export const FAR_LAND = { minX: BORDER_X, maxX: FORTUNA_EAST + 10, minZ: -(FORTUNA.half + 10), maxZ: FORTUNA.half + 10 };

// Autostrada: główna ulica (z = 0) ciągnie się od bramy aż przez całą Fortunę.
export const HIGHWAY = { axis: 'x', at: 0, from: CITY_HALF, to: FORTUNA_EAST - 5, width: ROAD_WIDTH };

// Ulice w Fortunie (z chodnikami). from/to = gdzie się zaczynają i kończą.
export const FORTUNA_ROADS = [
  { axis: 'x', at: 0, from: FORTUNA_WEST, to: FORTUNA_EAST - 5 }, // dalszy ciąg autostrady
  { axis: 'z', at: FORTUNA.x - 35, from: -FORTUNA.half + 5, to: FORTUNA.half - 5 },
  { axis: 'z', at: FORTUNA.x + 35, from: -FORTUNA.half + 5, to: FORTUNA.half - 5 },
  { axis: 'x', at: -70, from: FORTUNA_WEST + 5, to: FORTUNA_EAST - 5 }, // północna dzielnica (złoty skarbiec)
  { axis: 'x', at: 70, from: FORTUNA_WEST + 5, to: FORTUNA_EAST - 5 }, // południowa dzielnica
];

// Kratka wentylacyjna w tylnej ścianie: tajne wejście prosto do skarbca. Trzeba ją wykopać (F).
export const VENT = {
  lx: 2.3, w: 1.4, h: 1.9, // gdzie jest w ścianie i jaka duża (duży szyb: gracz ma 1,7 m)
  kicks: 3, // tyle kopnięć wytrzyma
  reach: 2, // z jakiej odległości da się kopnąć
  stars: 4, // wyważenie kratki = alarm na 4 gwiazdki (SWAT)
};

// Ogromne kasyno z wnętrzem. Drzwi od strony głównej ulicy (na południe, +Z).
export const CASINO = {
  x: FORTUNA.x, z: -30, w: 54, d: 32, h: 14, facing: 1, color: 0xf3e3c3, floorColor: 0x8a1c2b,
  sign: 'KASYNO', signBg: '#5a0f1e', signFg: '#ffd700', signSize: { w: 16, h: 4 },
  backHole: { lx: VENT.lx, w: VENT.w, h: VENT.h },
};

// Skarbiec w kasynie: pokój przy tylnej ścianie (współrzędne w środku budynku, jak w insideAt).
export const VAULT = { lx: 0, w: 12, depth: 7.5 }; // od tylnej ściany 7,5 m w stronę drzwi

const COLORS = [0xe8d5b0, 0xd9b99b, 0xc9d6df, 0xf0c9a8];
// hotel: hol z windą i apartament milionera na dachu (hotel.js), vault: złoty skarbiec, do którego się wchodzi.
export const FORTUNA_BUILDINGS = [
  {
    x: FORTUNA.x, z: 30, w: 40, d: 18, h: 30, facing: -1, color: 0xefe6d2, floorColor: 0xd9c9a8,
    sign: 'HOTEL', signBg: '#1b1b3a', signFg: '#ffd700', hotel: true,
  },
  ...[-45, 45].flatMap((dx, i) => [-30, 30].map((z, j) => ({
    x: FORTUNA.x + (dx < 0 ? -58 : 52), z, w: 14, d: 14, h: 10 + 4 * (i + j), facing: z < 0 ? 1 : -1, color: COLORS[i * 2 + j],
  }))),
  { x: FORTUNA.x, z: 50, w: 30, d: 12, h: 8, facing: -1, color: 0xd6c6b0 },
  {
    x: FORTUNA.x, z: -85, w: 20, d: 12, h: 7, facing: 1, color: 0x8a8178, floorColor: 0xb8b8c0,
    sign: 'SKARBIEC', signBg: '#1c1917', signFg: '#facc15', vault: true,
  },
  // nowe dzielnice na północy i południu
  ...[-1, 1].flatMap((side) => [-50, 50].map((dx, i) => ({
    x: FORTUNA.x + dx * 1.1, z: side * 85, w: 16, d: 12, h: 9 + 5 * i + (side > 0 ? 4 : 0), facing: -side, color: COLORS[(i + (side > 0 ? 2 : 0)) % 4],
  }))),
];

export const GOLD_VAULT = FORTUNA_BUILDINGS.find((b) => b.vault);

// Czy punkt jest w Fortunie (za jej murem).
export function inFortuna(p) {
  return Math.abs(p.x - FORTUNA.x) < FORTUNA.half && Math.abs(p.z - FORTUNA.z) < FORTUNA.half;
}

// --- ludzie w kasynie ---
// Miejsca w środku kasyna (jak w insideAt: lx w bok, lz > 0 bliżej drzwi) i punkt, na który patrzą.
const spot = (lx, lz, lookLx, lookLz) => {
  const x = CASINO.x + lx;
  const z = CASINO.z + CASINO.facing * lz;
  const lookX = CASINO.x + lookLx;
  const lookZ = CASINO.z + CASINO.facing * lookLz;
  return { x, z, heading: Math.atan2(-(lookX - x), -(lookZ - z)) };
};

// Gracze: przy automatach, ruletkach, stołach do kart, przy barze; do tego barman i kasjerka.
export const CASINO_GUESTS = [
  ...[[-23, 11], [-19, 11], [-13, 11], [-21, 5], [-15, 5], [-25, -1], [-17, -1], [-11, -1]].map(([lx, lz]) => spot(lx, lz, lx, lz - 1)),
  spot(-5, 7.6, -5, 6), spot(-4, 4.4, -4, 6), spot(5, 7.6, 5, 6), spot(-5, 0.6, -5, -1), spot(5, -2.6, 5, -1),
  spot(16.6, 8, 14, 8), spot(14, 10.6, 14, 8), spot(18.4, 1, 21, 1), spot(21, -1.6, 21, 1),
  spot(-21, -10, -21, -11), spot(-16, -10, -16, -11),
  spot(-18, -12.4, -18, -11), // barman
  spot(18, -13, 18, -11), // kasjerka
];

// Ochrona z pistoletami: przy wejściu, przy skarbcu i przy kasie.
export const CASINO_GUARDS = [
  spot(-3, 12.5, -3, 0), spot(3, 12.5, 3, 0),
  spot(-2.2, -7.4, -2.2, 0), spot(2.2, -7.4, 2.2, 0),
  spot(11, -9, 11, 0),
];
export const FORTUNA_WALKERS = 12; // tylu przechodniów chodzi po chodnikach Fortuny
