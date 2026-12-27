// Duży pumptrack na kampusie: trasa w kółko, górki, hopki i wysokie zakręty (bandy). Same liczby, bez grafiki.
// Do wysokości gruntu dodajemy lokalną wysokość toru, tak samo u każdego gracza.
import { closestOnSegment, toPoints } from './marokoMap.js';
import { centerLine } from './track.js';
import { onRamp, rampHeight } from './ramp.js';
import { parkHeight } from './skatepark.js';
import { entryHeight } from './orzepowickaPassage.js';
import { railHeight } from './railway.js';
import { stadiumHeight } from './stadium.js';
import { depthAt } from './lake.js';
import { terrainAt,roadSlope } from './terrain.js';

export const PUMP = {
  half: 2.5, // pół szerokości asfaltu (metry)
  slope: 2.5, // szerokość trawiastego zbocza po każdej stronie
  base: 0.25, // najniższe miejsce trasy nad trawą
  roller: { height: 0.9, length: 8 }, // zwykła górka
  jump: { height: 1.7, up: 6, top: 6, down: 8 }, // hopka ze stołem, na każdej długiej prostej
  longStraight: 60, // na prostej dłuższej niż tyle jest hopka
  berm: 1.6, // o tyle wyższy jest zewnętrzny brzeg zakrętu
  bermGrip: 1.2, // na bandzie hulajnoga trzyma się o tyle lepiej (1.2 = o 120%)
  step: 0.5, // co tyle metrów liczymy punkt trasy
};
export const REACH = PUMP.half + PUMP.slope;

// Zakręty po kolei, jak CORNERS w track.js. Dwa obok siebie robią nawrót.
export const PUMP_CORNERS = [
  [1159, -76], [1159, -183], [1173, -183], [1173, -90], [1187, -90], [1187, -165], [1201, -165], [1201, -48],
  [1241, -48], [1241, -34], [1201, -34], [1201, -20], [1240, -20], [1240, -6], [1188, -6], [1188, -76],
].map((at) => ({ at, radius: 6.5 }));

const smooth = (k) => { const t = Math.max(0, Math.min(1, k)); return t * t * (3 - 2 * t); };

// Wysokość prostej o długości length w miejscu s (metry od jej początku).
export function straightHeight(s, length) {
  const { roller, jump, longStraight } = PUMP;
  const bumps = (at, size) => {
    const count = Math.floor(size / roller.length);
    if (count < 1 || at <= 0 || at >= size) return 0;
    return (roller.height * (1 - Math.cos((2 * Math.PI * count * at) / size))) / 2;
  };
  if (length < longStraight) return bumps(s - 2, length - 4);
  const size = jump.up + jump.top + jump.down;
  const start = (length - size) / 2;
  if (s < start) return bumps(s - 2, start - 8); // przed hopką 6 m rozbiegu
  if (s > start + size) return bumps(s - start - size - 6, start - 8);
  return jump.height * Math.min(smooth((s - start) / jump.up), smooth((start + size - s) / jump.down));
}

// Punkty trasy co pół metra: miejsce, kierunek jazdy (dx, dz), wysokość i bank (1 = zakręt w prawo, -1 = w lewo).
function createPath() {
  const corners = centerLine(PUMP_CORNERS, [0, 0]);
  const path = [];
  corners.forEach(([ax, az, corner], i) => {
    const [bx, bz, next] = corners[(i + 1) % corners.length];
    const length = Math.hypot(bx - ax, bz - az);
    const parts = Math.max(1, Math.round(length / PUMP.step));
    for (let k = 0; k < parts; k++) {
      const s = (length * k) / parts;
      path.push({ x: ax + ((bx - ax) * k) / parts, z: az + ((bz - az) * k) / parts, height: corner === next ? 0 : straightHeight(s, length) });
    }
  });
  const at = (i) => path[(i + path.length) % path.length];
  path.forEach((p, i) => {
    const [a, b] = [at(i - 1), at(i + 1)];
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    [p.dx, p.dz] = [(b.x - a.x) / length, (b.z - a.z) / length];
  });
  const turns = path.map((p, i) => Math.sign(Math.round((p.dx * at(i + 1).dz - p.dz * at(i + 1).dx) * 100)));
  const around = 8; // banda rośnie i opada płynnie, przez 8 punktów
  path.forEach((p, i) => {
    let sum = 0;
    for (let k = -around; k <= around; k++) sum += turns[(i + k + path.length) % path.length];
    p.bank = sum / (around * 2 + 1);
  });
  return path;
}
export const PATH = createPath();

const CELL = 10;
const cells = new Map(); // kwadrat mapy → numery odcinków trasy w pobliżu
PATH.forEach((a, i) => {
  const b = PATH[(i + 1) % PATH.length];
  for (let cx = Math.floor((Math.min(a.x, b.x) - REACH) / CELL); cx <= Math.floor((Math.max(a.x, b.x) + REACH) / CELL); cx++) {
    for (let cz = Math.floor((Math.min(a.z, b.z) - REACH) / CELL); cz <= Math.floor((Math.max(a.z, b.z) + REACH) / CELL); cz++) {
      const key = `${cx},${cz}`;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(i);
    }
  }
});

// Najbliższe miejsce trasy: height, bank i side (metry w prawo od środka). null = jesteśmy poza pumptrackiem.
function nearest(x, z) {
  let best = null;
  for (const i of cells.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? []) {
    const [a, b] = [PATH[i], PATH[(i + 1) % PATH.length]];
    const c = closestOnSegment(x, z, a.x, a.z, b.x, b.z);
    const distance = Math.hypot(x - c.x, z - c.z);
    if (distance < REACH && (!best || distance < best.distance)) best = { distance, a, b, c };
  }
  if (!best) return null;
  const { distance, a, b, c } = best;
  const k = Math.hypot(c.x - a.x, c.z - a.z) / Math.hypot(b.x - a.x, b.z - a.z);
  const mix = (name) => a[name] + (b[name] - a[name]) * k;
  const right = a.dx * (z - c.z) - a.dz * (x - c.x);
  return { height: mix('height'), bank: mix('bank'), side: Math.sign(right) * distance };
}

// Lokalne przeszkody są nałożone na wysokości NMT.
export function groundAt(x, z) {
  const spot = nearest(x, z);
  if (!spot) return onRamp(x, z) ? rampHeight(x, z) : terrainAt(x,z)+parkHeight(x, z)+stadiumHeight(x, z)+railHeight(x, z)+entryHeight(x, z)-depthAt(x, z); // pod wodą stoi się na dnie
  const { half, slope, base, berm } = PUMP;
  const side = Math.max(-half, Math.min(half, spot.side));
  const outside = -Math.sign(spot.bank) * side; // zakręt w prawo: wyżej jest lewa strona
  const top = base + spot.height + Math.abs(spot.bank) * berm * smooth((outside + half) / (2 * half));
  return terrainAt(x,z) + top * (1 - smooth((Math.abs(spot.side) - half) / slope));
}

// To samo miejsce, height metrów nad ziemią. y liczymy jak w całej scenie: od poziomu startu.
export const aboveGround = ({ x, z }, height = 0) => ({ x, y: groundAt(x, z) + height, z });

const RAY_STEP = 2; // co tyle metrów sprawdzamy, czy jesteśmy już pod ziemią (tak gęsta jest siatka terenu)

// Po ilu metrach prosta z from w kierunku dir wbija się w ziemię (najwyżej range).
export function groundDistance(from, dir, range) {
  const over = (t) => from.y + dir.y * t - groundAt(from.x + dir.x * t, from.z + dir.z * t);
  let [t, high] = [0, over(0)];
  if (high <= 0) return 0;
  while (t < range) {
    const next = Math.min(range, t + RAY_STEP);
    const low = over(next);
    if (low <= 0) return t + ((next - t) * high) / (high - low);
    [t, high] = [next, low];
  }
  return range;
}

// Jak stoi hulajnoga na górce: y = wysokość, pitch = przód w górę, roll = przechył w lewo (radiany).
export function slopeAt({ x, z, heading }) {
  const y=groundAt(x,z);
  if(y===terrainAt(x,z) && !nearest(x,z))return {y,...roadSlope({x,z,heading},1)};
  const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
  const reach = 0.5;
  const [front, back] = [groundAt(x - sin * reach, z - cos * reach), groundAt(x + sin * reach, z + cos * reach)];
  const [right, left] = [groundAt(x + cos * reach, z - sin * reach), groundAt(x - cos * reach, z + sin * reach)];
  return { y, pitch: Math.atan(front - back), roll: Math.atan(right - left) };
}

// O ile lepiej trzymają się koła (1 = jak na zwykłej ulicy).
export const gripAt = ({ x, z }) => 1 + PUMP.bermGrip * Math.abs(nearest(x, z)?.bank ?? 0);

// Wstawia duży pumptrack do danych mapy zamiast małego i usuwa drzewa, które stałyby na trasie.
export function withPumptrack(map) {
  const clear = ([x, z]) => PATH.every((p) => Math.hypot(p.x - x, p.z - z) > REACH + 1);
  return { ...map, tracks: [[...PATH, PATH[0]].flatMap(({ x, z }) => [x, z])], trees: toPoints(map.trees).filter(clear).flat() };
}
