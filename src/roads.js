// Trasy po ulicach: jak dojechać z jednego miejsca do drugiego. Bez grafiki.
// Ulice naszego miasta kończą się przy murze, a główna ulica biegnie dalej autostradą aż przez Fortunę.
import { ROADS, CITY_HALF } from './layout.js';
import { HIGHWAY, FORTUNA_ROADS } from './fortuna.js';

const END = CITY_HALF - 5; // dalej ulica się kończy (mur)

// Wszystkie ulice, po których jeżdżą radiowozy. from/to = gdzie ulica się zaczyna i kończy.
const MAIN = { ...ROADS[0], from: -END, to: HIGHWAY.to }; // główna ulica + autostrada
export const DRIVE_ROADS = [
  MAIN,
  ...ROADS.slice(1).map((r) => ({ ...r, from: -END, to: END })),
  ...FORTUNA_ROADS.slice(1),
];

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

// Czy ulica dochodzi do miejsca "value" (liczonego wzdłuż ulicy).
function reaches(road, value) {
  return value >= road.from - 1e-6 && value <= road.to + 1e-6;
}

// Najbliższy punkt na środku tej ulicy.
function project(road, p) {
  return road.axis === 'x'
    ? { x: clamp(p.x, road.from, road.to), z: road.at }
    : { x: road.at, z: clamp(p.z, road.from, road.to) };
}

// Najbliższa ulica i punkt na jej środku: { road, point, distance }.
export function nearestRoadPoint(p) {
  let best = null;
  for (const road of DRIVE_ROADS) {
    const point = project(road, p);
    const distance = Math.hypot(point.x - p.x, point.z - p.z);
    if (!best || distance < best.distance) best = { road, point, distance };
  }
  return best;
}

// Skrzyżowanie dwóch prostopadłych ulic.
export function crossing(a, b) {
  return a.axis === 'x' ? { x: b.at, z: a.at } : { x: a.at, z: b.at };
}

// Czy dwie prostopadłe ulice naprawdę się przecinają (obie dochodzą do skrzyżowania).
function meet(a, b) {
  return a.axis !== b.axis && reaches(a, b.at) && reaches(b, a.at);
}

// Trasa bez przesiadki na główną ulicę albo null, gdy tak się nie da.
function directRoute(from, to) {
  if (from.road === to.road) return [to.point];
  if (from.road.axis !== to.road.axis) return meet(from.road, to.road) ? [crossing(from.road, to.road), to.point] : null;
  // dwie równoległe ulice: przejazd przez ulicę, która je łączy (ta, przez którą jest najkrócej)
  const along = (p) => (from.road.axis === 'x' ? p.x : p.z);
  const detour = (r) => Math.abs(along(from.point) - r.at) + Math.abs(along(to.point) - r.at);
  const links = DRIVE_ROADS.filter((r) => meet(r, from.road) && meet(r, to.road));
  if (links.length === 0) return null;
  const link = links.reduce((a, b) => (detour(b) < detour(a) ? b : a));
  return [crossing(from.road, link), crossing(to.road, link), to.point];
}

// Lista punktów do przejechania. from i to to wyniki nearestRoadPoint.
// Między miastami jedzie się zawsze główną ulicą (autostradą).
export function roadRoute(from, to) {
  const direct = directRoute(from, to);
  if (direct) return direct;
  for (const p of [project(MAIN, to.point), project(MAIN, from.point)]) {
    const hub = { road: MAIN, point: p };
    const first = directRoute(from, hub);
    const second = directRoute(hub, to);
    if (first && second) return [...first, ...second];
  }
  return [to.point];
}
