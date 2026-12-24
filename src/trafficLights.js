// Sygnalizacja świetlna: kiedy pali się które światło i czy auto musi stanąć. Same liczby, bez grafiki.
// Na skrzyżowaniu są dwie grupy: ulica i jej poprzeczna. Gdy jedna ma zielone, druga ma czerwone.
import { createGrid } from './grid.js';

const GREEN = 12.5;
const YELLOW = 3;
const HALF = 18; // co tyle sekund zmienia się grupa, która jedzie. Między żółtym a zielonym chwilę stoją wszyscy.
const READY = 1; // czerwone z żółtym tuż przed zielonym

// 'green', 'yellow', 'red' albo 'ready' (czerwone z żółtym). clock = sekundy gry.
export function lightOf(group, clock) {
  const t = (((clock - group * HALF) % (2 * HALF)) + 2 * HALF) % (2 * HALF);
  if (t < GREEN) return 'green';
  if (t < GREEN + YELLOW) return 'yellow';
  return t < 2 * HALF - READY ? 'red' : 'ready';
}

// Które soczewki świecą: [czerwona, żółta, zielona].
export const lensesOf = (light) => [light === 'red' || light === 'ready', light === 'yellow' || light === 'ready', light === 'green'];

const LOOK = 27; // z tylu metrów auto widzi światła

// rows = wiersze "signal" z rybnik-streets.json: [słupek x, z, kierunek jazdy, grupa, linia x, linia z, szerokość ulicy].
export function createSignals(rows = []) {
  const signals = rows.map(([, , a, group, x, z, w]) => ({ x, z, group, wide: w / 2 + 1, dir: [Math.cos(a), Math.sin(a)] }));
  return createGrid(signals, ({ x, z }) => ({ minX: x, maxX: x, minZ: z, maxZ: z }), 60);
}

// Ile metrów od środka auta do linii, przed którą trzeba stanąć (Infinity = można jechać).
// brake = hamowanie auta: na żółtym staje tylko ten, kto jeszcze zdąży.
export function redAhead(car, signals, clock, brake) {
  const [dx, dz] = [-Math.sin(car.heading), -Math.cos(car.heading)];
  let room = Infinity;
  for (const { x, z, group, wide, dir: [c, s] } of signals.near(car.x, car.z, LOOK)) {
    const light = lightOf(group, clock);
    if (light === 'green' || dx * c + dz * s < 0.7) continue; // zielone albo światła dla innego kierunku
    const [u, v] = [x - car.x, z - car.z];
    const along = u * c + v * s;
    if (along < 0 || along > LOOK || Math.abs(u * s - v * c) > wide) continue; // linia już za nami albo inna ulica
    if (light === 'yellow' && along < car.speed ** 2 / (2 * brake) + 3) continue;
    room = Math.min(room, along);
  }
  return room;
}
