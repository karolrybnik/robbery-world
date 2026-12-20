// Kolej w Escooter Life: tory wzdłuż muru (od północnego zachodu, przez południe, na wschód) i stacje. Same liczby, bez grafiki.
// Tor leży na ziemi, tam i z powrotem. s = ile metrów od początku toru.
import { toPoints } from './marokoMap.js';
import { centerLine } from './track.js';

// Zakręty po kolei [x, z, promień], tak dobrane, żeby tor omijał każdy budynek i mur. Pierwszy i ostatni wpis to końce toru.
const CORNERS = [
  [161, -598, 0], [-354, -557, 220], [-426, 5, 100], [-581, 32, 30], [-598, 59, 26], [-550, 147, 28], [-674, 152, 74], [-702, 287, 250],
  [-613, 570, 290], [-543, 662, 290], [-465, 805, 290], [702, 1735, 290], [1344, 1847, 290], [1583, 1334, 290], [2140, 1153, 290],
  [2411, 964, 165], [2426, 757, 105], [2543, 701, 0],
].map(([x, z, radius]) => ({ at: [x, z], radius }));

export const STEP = 5; // co tyle metrów jest punkt toru
export const RAIL = { clear: 5, gauge: 1.5 }; // clear = tyle metrów od środka toru nie ma drzew
export const PLATFORM = { near: 1.8, far: 4.8, length: 70 }; // peron po prawej stronie toru (metry od środka toru)

function evenly(line) {
  const points = [];
  let s = 0; // gdzie zaczyna się ten kawałek
  let next = 0;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (; next < s + length; next += STEP) {
      const k = (next - s) / length;
      points.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]);
    }
    s += length;
  }
  return points;
}
export const RAILS = evenly(centerLine(CORNERS, [0, 0])); // [[x, z], ...] co STEP metrów
export const LENGTH = (RAILS.length - 1) * STEP;

// Miejsce na torze. side = metry w prawo, patrząc w stronę końca toru.
export function railPoint(s, side = 0) {
  const at = Math.max(0, Math.min(LENGTH - 0.001, s)) / STEP;
  const i = Math.floor(at);
  const [a, b] = [RAILS[i], RAILS[i + 1]];
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const length = Math.hypot(dx, dz);
  return { x: a[0] + dx * (at - i) - (dz / length) * side, z: a[1] + dz * (at - i) + (dx / length) * side };
}

const nearestS = ([x, z]) => RAILS.reduce((best, p, i) => {
  const far = Math.hypot(p[0] - x, p[1] - z);
  return far < best.far ? { far, s: i * STEP } : best;
}, { far: Infinity, s: 0 }).s;

// Stacje po kolei. at = mniej więcej gdzie, s = dokładne miejsce na torze.
export const STATIONS = [
  { name: 'PKP WAWELSKA', at: [110, -594] },
  { name: 'PKP ORZEPOWICKA', at: [-414, -90] },
  { name: 'PKP SMOLNA', at: [500, 1573] },
  { name: 'PKP RYBNIK', at: [1860, 1244] }, // za budynkiem dworca
  { name: 'PKP KOLEJOWA', at: [2500, 722] },
].map(({ name, at }) => ({ name, s: nearestS(at) }));

export function nearestStation({ x, z }) {
  const far = STATIONS.map(({ s }) => {
    const p = railPoint(s);
    return Math.hypot(p.x - x, p.z - z);
  });
  const distance = Math.min(...far);
  return { index: far.indexOf(distance), distance };
}

// Wstawia tor do danych mapy i usuwa drzewa, które by na nim stały.
export function withRailway(map) {
  const clear = ([x, z]) => RAILS.every((p) => Math.hypot(p[0] - x, p[1] - z) > RAIL.clear + STEP / 2);
  return { ...map, rails: RAILS.flat(), trees: toPoints(map.trees).filter(clear).flat() };
}
