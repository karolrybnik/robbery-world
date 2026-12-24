// Droga straży i karetki: najkrótszą trasą po ulicach do miejsca zdarzenia. Same liczby, bez grafiki.
import { closestOnSegment } from './marokoMap.js';
import { canSee } from './marokoPolice.js';
import { advance, corner, gap } from './marokoRoutes.js';

export const TRIP = {
  min: 150, max: 480, // tyle metrów drogi mają do przejechania
  unseen: 130, // nie bliżej gracza pojawiają się na ulicy
  walk: 45, // najdalej tyle metrów od ulicy dojdzie załoga
  tries: 8, // tyle najbliższych ulic sprawdzamy
};
const CENTER = 0.15, ONE_WAY = -1.1; // na sygnale jadą środkiem, na jednokierunkowej lewą stroną, bo auta zjeżdżają w prawo
const middle = (edge) => (edge.side ? CENTER : ONE_WAY);

// Ulice przy zdarzeniu, od najbliższej. spots = miejsca, do których można podejść (dom ma ich wiele).
function doorsteps(network, spots, walls) {
  const found = [];
  for (const edge of new Set(spots.flatMap((spot) => network.near(spot, 120)))) {
    let best = null;
    for (const spot of spots) {
      const at = closestOnSegment(spot.x, spot.z, ...edge.from, ...edge.to);
      const far = Math.hypot(at.x - spot.x, at.z - spot.z);
      if (far < TRIP.walk && far < (best?.far ?? Infinity)) best = { edge, spot, far, at, along: gap(edge.from, [at.x, at.z]) };
    }
    if (best) found.push(best);
  }
  found.sort((a, b) => a.far - b.far);
  const open = walls ? found.slice(0, 40).filter(({ at, spot }) => canSee(at, spot, walls)) : found; // załoga nie przejdzie przez dom
  return open.slice(0, TRIP.tries);
}

// Odcinki od miejsca startu do ulicy goal albo null. Szukamy od końca, więc pierwszy pasujący start jest najbliższy.
function pathTo(network, { edge: goal, along, at }, player) {
  const into = new Map(); // skrzyżowanie → odcinki, które się na nim kończą
  for (const e of network.near({ x: at.x, z: at.z }, TRIP.max + 100)) into.set(e.end, [...(into.get(e.end) ?? []), e]);
  const best = new Map([[goal, { far: along, next: null }]]);
  const open = [goal];
  const done = new Set();
  while (open.length) {
    let i = 0;
    for (let k = 1; k < open.length; k++) if (best.get(open[k]).far < best.get(open[i]).far) i = k;
    const [edge] = open.splice(i, 1);
    if (done.has(edge)) continue;
    done.add(edge);
    const { far } = best.get(edge);
    if (far > TRIP.max) return null;
    if (far >= TRIP.min && Math.hypot(edge.from[0] - player.x, edge.from[1] - player.z) > TRIP.unseen) {
      const path = [];
      for (let e = edge; e; e = best.get(e).next) path.push(e);
      return path;
    }
    for (const before of into.get(edge.start) ?? []) {
      if (before.start === edge.end || done.has(before)) continue; // bez zawracania w miejscu
      const total = far + before.length;
      if (total >= (best.get(before)?.far ?? Infinity)) continue;
      best.set(before, { far: total, next: edge });
      open.push(before);
    }
  }
  return null;
}

// Trasa do zdarzenia: { route, left, spot } albo null. left = ile metrów do zatrzymania, stop(spot) = ile metrów przed nim stają.
export function planTrip(network, spots, player, stop, walls, rng = Math.random) {
  for (const door of doorsteps(network, spots, walls)) {
    const path = pathTo(network, door, player);
    if (!path) continue;
    const [first] = path;
    const side = middle(first);
    const points = [[first.from[0] - first.dir[1] * side, first.from[1] + first.dir[0] * side, first.id]];
    for (let i = 1; i < path.length; i++) points.push([...corner(path[i - 1], path[i], middle), path[i].id]);
    const goal = path[path.length - 1];
    let way = 0;
    for (let i = 1; i < points.length; i++) way += gap(points[i - 1], points[i]);
    const back = Math.sqrt(Math.max(0, stop * stop - door.far * door.far)); // z boku ulicy można podjechać bliżej
    const route = advance(network, { points, edge: goal, s: 0, width: goal.width }, 5, rng);
    return { route, left: Math.max(1, way + door.along - back - 5), spot: door.spot };
  }
  return null;
}
