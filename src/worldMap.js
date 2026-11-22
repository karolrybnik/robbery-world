// Mapa świata (klawisz M): co narysować i gdzie. Same liczby, bez rysowania, łatwo to testować.
// Na mapie północ (-Z) jest u góry, a wschód (+X) po prawej.
import { CITY_HALF, ROADS, ROAD_WIDTH, ROOMS, BUILDINGS } from './layout.js';
import { FAR_LAND, HIGHWAY, FORTUNA, FORTUNA_ROADS, FORTUNA_BUILDINGS, CASINO, GOLD_VAULT } from './fortuna.js';
import { HOTEL } from './hotel.js';
import { VILLA } from './villa.js';
import { PRISON, CELL_HOUSE } from './prison.js';

// Cały świat: miasto, pustkowie i Fortuna.
export const WORLD = { minX: -CITY_HALF - 5, maxX: FAR_LAND.maxX, minZ: FAR_LAND.minZ, maxZ: FAR_LAND.maxZ };

// Prostokąt { x, z, w, d } (środek i wymiary), tak jak budynki w layout.js.
const rect = ({ x, z, w, d }) => ({ x, z, w, d });

function road(r, from = -CITY_HALF, to = CITY_HALF) {
  const a = r.from ?? from;
  const b = r.to ?? to;
  const mid = (a + b) / 2;
  const len = b - a;
  return r.axis === 'x' ? { x: mid, z: r.at, w: len, d: ROAD_WIDTH } : { x: r.at, z: mid, w: ROAD_WIDTH, d: len };
}

// Ważne miejsca z podpisem. kind = kolor kropki na mapie, front = miejsce przed wejściem (do teleportu).
const place = (name, b, kind) => ({ name, x: b.x, z: b.z, kind, front: { x: b.x, z: b.z + (b.facing ?? 1) * (b.d / 2 + 4) } });
export const PLACES = [
  ...ROOMS.map((b) => place(b.sign, b, b.sign === 'BROŃ' ? 'shop' : 'heist')),
  ...BUILDINGS.filter((b) => b.sign).map((b) => place(b.sign, b, b.sign === 'POLICJA' ? 'police' : 'place')),
  place('BAZA', VILLA, 'base'),
  place('KASYNO', CASINO, 'heist'),
  place('HOTEL', HOTEL, 'heist'),
  place('SKARBIEC', GOLD_VAULT, 'heist'),
  place('WIĘZIENIE', PRISON, 'police'),
];

// Wszystko do narysowania: tereny, ulice, budynki i miejsca z podpisami.
export function mapItems() {
  return {
    city: { x: 0, z: 0, w: CITY_HALF * 2, d: CITY_HALF * 2 },
    desert: { x: (FAR_LAND.minX + FAR_LAND.maxX) / 2, z: 0, w: FAR_LAND.maxX - FAR_LAND.minX, d: FAR_LAND.maxZ - FAR_LAND.minZ },
    fortuna: { x: FORTUNA.x, z: FORTUNA.z, w: FORTUNA.half * 2, d: FORTUNA.half * 2 },
    roads: [...ROADS.map((r) => road(r)), road(HIGHWAY), ...FORTUNA_ROADS.map((r) => road(r))],
    buildings: [...ROOMS, ...BUILDINGS, VILLA, ...FORTUNA_BUILDINGS, CASINO, CELL_HOUSE].map(rect),
    walls: [rect(PRISON)],
    places: PLACES,
  };
}

// Jak przeliczyć metry na piksele, żeby cały świat zmieścił się w obrazku width x height (z marginesem).
export function mapView(width, height, margin = 16) {
  const scale = Math.min((width - 2 * margin) / (WORLD.maxX - WORLD.minX), (height - 2 * margin) / (WORLD.maxZ - WORLD.minZ));
  const left = (width - (WORLD.maxX - WORLD.minX) * scale) / 2;
  const top = (height - (WORLD.maxZ - WORLD.minZ) * scale) / 2;
  return { scale, left, top };
}

// Punkt ze świata na obrazek mapy.
export function toMap(view, x, z) {
  return { x: view.left + (x - WORLD.minX) * view.scale, y: view.top + (z - WORLD.minZ) * view.scale };
}
