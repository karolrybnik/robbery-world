// Plan miasta: gdzie stoją ulice i budynki. Same liczby, bez grafiki.

export const CITY_HALF = 110; // miasto ma 220 x 220 metrów
export const ROAD_WIDTH = 8;
export const SIDEWALK_WIDTH = 14; // ulica + chodniki po obu stronach

// axis 'x' = ulica biegnie wschód-zachód (na wysokości z = at),
// axis 'z' = ulica biegnie północ-południe (na wysokości x = at).
export const ROADS = [
  { axis: 'x', at: 0 }, // główna ulica
  { axis: 'z', at: 0 }, // aleja
  { axis: 'z', at: -40 },
  { axis: 'z', at: 40 },
  // nowe dzielnice dookoła centrum
  { axis: 'x', at: -70 },
  { axis: 'x', at: 70 },
  { axis: 'z', at: -80 },
  { axis: 'z', at: 80 },
];

// Budynki, do których da się wejść. facing: 1 = drzwi na południe (+Z), -1 = na północ.
export const BANK = {
  x: 20, z: -14, w: 16, d: 14, h: 8, facing: 1, color: 0xd9d4c7, floorColor: 0xe8e2d0,
  sign: 'BANK', signBg: '#1d3557', signFg: '#f1c40f',
};
export const JEWELER = {
  x: -20, z: -12, w: 12, d: 10, h: 5, facing: 1, color: 0xe8c9a0, floorColor: 0x3b2f4a,
  sign: 'JUBILER', signBg: '#2b1b3d', signFg: '#ffd700',
};
export const SHOP = {
  x: -20, z: 12, w: 12, d: 10, h: 5, facing: -1, color: 0x9fd3a8, floorColor: 0xdddddd,
  sign: 'SKLEP', signBg: '#2d6a4f', signFg: '#ffffff',
};
export const GUN_SHOP = {
  x: 57, z: 12, w: 12, d: 10, h: 5, facing: -1, color: 0x7d7461, floorColor: 0x4a4a4a,
  sign: 'BROŃ', signBg: '#2b2b2b', signFg: '#ff8c00',
};

// Muzeum: w gablocie przy tylnej ścianie leży złota maska (napad).
export const MUSEUM = {
  x: -20, z: -55, w: 16, d: 14, h: 8, facing: -1, color: 0xe7e0cf, floorColor: 0xcfc6b0,
  sign: 'MUZEUM', signBg: '#3f2a14', signFg: '#f5deb3',
};

export const ROOMS = [BANK, JEWELER, SHOP, GUN_SHOP, MUSEUM];

// Furgonetka z pieniędzmi na parkingu między blokami (napad: otwieramy jej tył). Stoi przodem na zachód.
export const ARMORED_VAN = { x: -60, z: -31, alongX: true, color: 0x4b5563 };

// Komisariat: stąd wybiegają policjanci.
export const POLICE_STATION = {
  x: 20, z: 13, w: 14, d: 12, h: 7, facing: -1, color: 0x6c8ebf, sign: 'POLICJA', signBg: '#1a3d7c', signFg: '#ffffff',
};

// Wymiary samochodu (zaparkowanego i radiowozu). Przód auta jest w stronę -Z.
export const CAR_SIZE = {
  length: 4.2,
  width: 1.9,
  bodyBottom: 0.3,
  bodyHeight: 0.9,
  cabinLength: 2.2,
  cabinWidth: 1.7,
  cabinHeight: 0.7,
};

// Tu na starcie gry stoją auta, potem jeżdżą dookoła kwartałów (traffic.js).
// Zaparkowane auta stoją pod krawężnikiem (3 m od środka ulicy),
// żeby środkiem ulicy mógł przejechać radiowóz.
// alongX: true = auto stoi wzdłuż ulicy wschód-zachód.
export const PARKED_CARS = [
  { x: -30, z: -3, alongX: true, color: 0xd62828 },
  { x: 15, z: 3, alongX: true, color: 0x1d4ed8 },
  { x: 58, z: -3, alongX: true, color: 0xf8f8f8 },
  { x: -3, z: -28, alongX: false, color: 0xfacc15 },
  { x: 3, z: 52, alongX: false, color: 0x22c55e },
  { x: 43, z: -25, alongX: false, color: 0x7c3aed },
  { x: -60, z: -73, alongX: true, color: 0x0ea5e9 },
  { x: 30, z: 73, alongX: true, color: 0xf97316 },
  { x: 83, z: -55, alongX: false, color: 0x64748b },
  { x: -77, z: 40, alongX: false, color: 0xbe123c },
];

// Klocki zaparkowanego auta {x, y, z, w, h, d}, o które obija się gracz (karoseria i dach).
export function carParts(car) {
  const s = CAR_SIZE;
  const size = (along, across) => (car.alongX ? { w: along, d: across } : { w: across, d: along });
  return [
    { x: car.x, y: s.bodyBottom, z: car.z, h: s.bodyHeight, ...size(s.length, s.width) },
    { x: car.x, y: s.bodyBottom + s.bodyHeight, z: car.z, h: s.cabinHeight, ...size(s.cabinLength, s.cabinWidth) },
  ];
}

// Bloki w nowych dzielnicach: rząd na północy, rząd na południu i kolumny na wschodzie i zachodzie.
const OUTER_COLORS = [0xbfb5a8, 0xa8b5bf, 0xc9b79c, 0xd6c6b0, 0xb8c4a8, 0xc4a8a8, 0xa8a8c4, 0xa5b8d1];
const OUTER_HEIGHTS = [10, 14, 8, 18, 12, 9, 16, 11];
const OUTER_SPOTS = [
  ...[-98, -55, -20, 20, 55, 98].flatMap((x) => [{ x, z: -90, facing: 1 }, { x, z: 90, facing: -1 }]),
  ...[-98, 98].flatMap((x) => [-45, -14, 14, 45].map((z) => ({ x, z, facing: z < 0 ? 1 : -1 }))),
];
const OUTER_BLOCKS = OUTER_SPOTS.map((spot, i) => ({
  ...spot,
  w: 14,
  d: 12,
  h: OUTER_HEIGHTS[i % OUTER_HEIGHTS.length],
  color: OUTER_COLORS[(i * 3) % OUTER_COLORS.length],
}));

// Zwykłe budynki (pełne klocki). stairs: true = blok z klatką schodową, którą da się wejść na dach
// (wysokość musi być wielokrotnością 1,5 m, bo tyle ma jeden bieg schodów).
export const BUILDINGS = [
  POLICE_STATION,
  { x: -55, z: 12, w: 10, d: 10, h: 4, facing: -1, color: 0xc69c72, sign: 'KAWIARNIA', signBg: '#5c3d2e', signFg: '#ffe8c2' },
  { x: 55, z: -12, w: 12, d: 10, h: 5, facing: 1, color: 0xf4a261, sign: 'PIZZA', signBg: '#c0392b', signFg: '#ffffff' },
  // szpital (na razie tylko budynek, do środka się nie wchodzi)
  { x: -24, z: 56, w: 18, d: 12, h: 12, facing: 1, color: 0xf2f2f2, sign: 'SZPITAL', signBg: '#ffffff', signFg: '#d62828' },
  // wieżowiec: najwyższy budynek w mieście. Hol z windą na parterze, kantor na przedostatnim piętrze (tower.js)
  {
    x: -55, z: 30, w: 12, d: 12, h: 60, facing: -1, color: 0x6f8fb3, floorColor: 0xd9dde3,
    sign: 'WIEŻOWIEC', signBg: '#0f172a', signFg: '#7dd3fc', tower: true,
  },
  // bloki mieszkalne
  { x: -55, z: -16, w: 12, d: 12, h: 12, facing: 1, color: 0xbfb5a8, stairs: true },
  { x: -20, z: -36, w: 14, d: 14, h: 15, facing: 1, color: 0xa8b5bf, stairs: true },
  { x: 20, z: -42, w: 16, d: 16, h: 21, facing: 1, color: 0x8fa3b0, stairs: true }, // najwyższy
  { x: 55, z: -45, w: 12, d: 12, h: 14, facing: 1, color: 0xc9b79c },
  { x: -55, z: -46, w: 12, d: 12, h: 9, facing: 1, color: 0xd6c6b0 },
  { x: 55, z: 27, w: 12, d: 8, h: 9, facing: -1, color: 0xb8c4a8 },
  { x: -20, z: 40, w: 14, d: 14, h: 12, facing: -1, color: 0xc4a8a8, stairs: true },
  // na (20, 42) stoi willa milionera (villa.js)
  { x: -55, z: 45, w: 12, d: 12, h: 8, facing: -1, color: 0xd1c2a5 },
  { x: 55, z: 45, w: 12, d: 12, h: 13, facing: -1, color: 0xa5b8d1 },
  ...OUTER_BLOCKS,
];
