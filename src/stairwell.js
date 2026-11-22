// Klatka schodowa w bloku: schody zygzakiem aż na dach. Same liczby, bez grafiki.
// Klatka stoi w lewym przednim rogu bloku, drzwi są od frontu. Reszta bloku to pełne klocki.
import { roomParts, insideAt, WALL } from './rooms.js';

export const STAIRS = {
  stepHeight: 0.25, // gracz wchodzi na to sam (patrz SETTINGS.stepHeight)
  stepDepth: 0.3,
  stepsPerFlight: 6, // jeden bieg schodów
  landing: 1.2, // głębokość półpiętra
  innerWidth: 5, // dwa biegi obok siebie: w górę do tyłu i w górę do przodu
};

export const FLIGHT_RISE = STAIRS.stepHeight * STAIRS.stepsPerFlight; // 1,5 m w górę na jeden bieg
const RUN = STAIRS.stepDepth * STAIRS.stepsPerFlight; // 1,8 m długości biegu
const LANE = STAIRS.innerWidth / 2;

export const STAIRWELL_SIZE = {
  w: STAIRS.innerWidth + 2 * WALL,
  d: RUN + 2 * STAIRS.landing + 2 * WALL,
};

// Ile biegów schodów prowadzi na dach.
export function flightCount(b) {
  return Math.round(b.h / FLIGHT_RISE);
}

// Gdzie stoi klatka: { x, z, w, d, h, facing } jak budynek z drzwiami.
export function stairwellOf(b) {
  const { w, d } = STAIRWELL_SIZE;
  const center = insideAt(b, -b.w / 2 + w / 2, b.d / 2 - d / 2);
  return { x: center.x, z: center.z, w, d, h: b.h, facing: b.facing };
}

// Pełne klocki bloku dookoła klatki: część z prawej i część za klatką.
export function blockParts(b) {
  const s = STAIRWELL_SIZE;
  const right = insideAt(b, s.w / 2, 0);
  const behind = insideAt(b, -b.w / 2 + s.w / 2, -s.d / 2);
  return [
    { x: right.x, y: 0, z: right.z, w: b.w - s.w, h: b.h, d: b.d },
    { x: behind.x, y: 0, z: behind.z, w: s.w, h: b.h, d: b.d - s.d },
  ];
}

// Ściany klatki z drzwiami. Bez sufitu: na samej górze wychodzi się na dach.
export function stairwellWalls(b) {
  return roomParts(stairwellOf(b)).filter((part) => part.y < b.h);
}

// Stopnie i półpiętra. Biegi nieparzyste idą lewą stroną do tyłu, parzyste prawą do przodu.
// Po każdym biegu jest półpiętro (z tyłu albo z przodu), na którym zawraca się na drugi bieg.
export function stairParts(b) {
  const room = stairwellOf(b);
  const { stepHeight, stepDepth, landing, innerWidth } = STAIRS;
  const parts = [];
  for (let i = 1; i <= flightCount(b); i++) {
    const base = (i - 1) * FLIGHT_RISE;
    const toBack = i % 2 === 1;
    const lx = toBack ? -LANE / 2 : LANE / 2;
    for (let j = 1; j <= STAIRS.stepsPerFlight; j++) {
      const offset = (j - 0.5) * stepDepth;
      const p = insideAt(room, lx, toBack ? RUN / 2 - offset : -RUN / 2 + offset);
      parts.push({ x: p.x, y: base + (j - 1) * stepHeight, z: p.z, w: LANE, h: stepHeight, d: stepDepth });
    }
    const p = insideAt(room, 0, (toBack ? -1 : 1) * (RUN / 2 + landing / 2));
    parts.push({ x: p.x, y: i * FLIGHT_RISE - stepHeight, z: p.z, w: innerWidth, h: stepHeight, d: landing });
  }
  return parts;
}

// Punkty, przez które idzie się z ulicy na dach (do testów i do pokazania drogi).
export function routeToRoof(b) {
  const room = stairwellOf(b);
  const front = RUN / 2 + STAIRS.landing / 2;
  const route = [insideAt(room, 0, room.d / 2 + 1.5), insideAt(room, -LANE / 2, front)];
  for (let i = 1; i <= flightCount(b); i++) {
    const lz = i % 2 === 1 ? -front : front;
    const [first, second] = i % 2 === 1 ? [-LANE / 2, LANE / 2] : [LANE / 2, -LANE / 2];
    route.push(insideAt(room, first, lz), insideAt(room, second, lz));
  }
  return route;
}
