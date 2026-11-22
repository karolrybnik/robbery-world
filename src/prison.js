// Więzienie: za granicą miasta, przy autostradzie. Kto się podda policji (trzymane G), siedzi tu w celi,
// a po karze krata się otwiera i można wyjść. Same liczby (bez grafiki), łatwo to testować.
import { BORDER_X } from './fortuna.js';
import { roomParts, insideAt, toSolid, WALL } from './rooms.js';

// Ogrodzenie (mur dookoła). Brama jest od strony autostrady (+Z).
export const PRISON = { x: BORDER_X + 55, z: -45, w: 40, d: 32, wallHeight: 5, gate: 6 };

// Budynek z celą w środku ogrodzenia. Drzwi od strony bramy.
export const CELL_HOUSE = {
  x: PRISON.x, z: PRISON.z - 4, w: 14, d: 10, h: 5, facing: 1, color: 0x9ca3af, floorColor: 0x6b7280,
  sign: 'WIĘZIENIE', signBg: '#111827', signFg: '#f87171',
};

// Cela: przy tylnej ścianie, oddzielona kratą w poprzek budynku. W środku kraty są drzwi z krat.
export const CELL = { depth: 3.5, door: 1.4, barsThick: 0.1 };
const back = -(CELL_HOUSE.d / 2 - WALL); // tylna ściana od środka (lz, jak w insideAt)
export const BARS_LZ = back + CELL.depth; // tu stoi krata
const inner = CELL_HOUSE.w / 2 - WALL; // od środka do bocznej ściany (w środku)

// Gdzie budzimy się po poddaniu: na środku celi, twarzą do kraty.
export const CELL_SPOT = { ...insideAt(CELL_HOUSE, 0, back + CELL.depth / 2), y: 0 };
export const CELL_YAW = CELL_HOUSE.facing === 1 ? Math.PI : 0;

// Mur dookoła: tył, boki i dwa kawałki z przodu (między nimi brama).
export function yardParts() {
  const { x, z, w, d, wallHeight: h, gate } = PRISON;
  const t = 0.6;
  const front = z + d / 2;
  const piece = (w - gate) / 2;
  return [
    { x, y: 0, z: z - d / 2, w, h, d: t },
    { x: x - w / 2, y: 0, z, w: t, h, d },
    { x: x + w / 2, y: 0, z, w: t, h, d },
    { x: x - (gate + piece) / 2, y: 0, z: front, w: piece, h, d: t },
    { x: x + (gate + piece) / 2, y: 0, z: front, w: piece, h, d: t },
  ];
}

// Krata celi bez drzwi: lewy i prawy kawałek.
export function barsParts() {
  const z = insideAt(CELL_HOUSE, 0, BARS_LZ).z;
  const piece = inner - CELL.door / 2;
  const h = CELL_HOUSE.h;
  return [-1, 1].map((side) => ({
    x: CELL_HOUSE.x + side * (CELL.door / 2 + piece / 2), y: 0, z, w: piece, h, d: CELL.barsThick,
  }));
}

// Drzwi z krat (zamknięte).
export function cellDoorBox() {
  const z = insideAt(CELL_HOUSE, 0, BARS_LZ).z;
  return { x: CELL_HOUSE.x, y: 0, z, w: CELL.door, h: CELL_HOUSE.h, d: CELL.barsThick };
}

// Drzwi celi w liście przeszkód (zmieniane "w miejscu", jak kratka w kasynie).
const NOTHING = { minX: 0, maxX: 0, minY: -1000, maxY: -1000, minZ: 0, maxZ: 0 };
export function createCellDoor() {
  return { open: true, solid: { ...NOTHING } }; // na start cela jest pusta i otwarta
}
export function setCellDoor(door, open) {
  door.open = open;
  Object.assign(door.solid, open ? NOTHING : toSolid(cellDoorBox()));
}

// Wszystko, o co obija się gracz (bez drzwi celi, które się otwierają).
export function prisonParts() {
  return [...yardParts(), ...roomParts(CELL_HOUSE), ...barsParts()];
}

// Czy punkt jest w celi (za kratą).
export function inCell(p) {
  const lz = (p.z - CELL_HOUSE.z) * CELL_HOUSE.facing;
  return Math.abs(p.x - CELL_HOUSE.x) < inner && lz > back && lz < BARS_LZ;
}

// --- poddanie się ---
export const SURRENDER = {
  hold: 1.5, // tyle sekund trzeba trzymać G
  perStar: 10, // tyle sekund kary za każdą gwiazdkę
};

export function sentence(stars) {
  return stars * SURRENDER.perStar;
}

export function createSurrender() {
  return { held: 0 };
}

// Jedna klatka. holding = trzymane G. Poddać się można tylko, gdy szuka nas policja.
// Zwraca { state, surrendered }.
export function updateSurrender(state, holding, wantedLevel, dt) {
  if (!holding || wantedLevel === 0) return { state: { held: 0 }, surrendered: false };
  const held = state.held + dt;
  if (held >= SURRENDER.hold) return { state: { held: 0 }, surrendered: true };
  return { state: { held }, surrendered: false };
}

// --- kara w celi ---
// left = ile sekund kary zostało (0 = drzwi otwarte).
export function lockUp(stars) {
  return { left: sentence(stars) };
}

// Jedna klatka kary. Zwraca { jail, released } (released = właśnie skończyła się kara).
export function updateJail(jail, dt) {
  if (jail.left <= 0) return { jail, released: false };
  const left = Math.max(0, jail.left - dt);
  return { jail: { left }, released: left === 0 };
}
