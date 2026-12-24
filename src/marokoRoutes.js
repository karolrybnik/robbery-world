// Trasy po mapie Maroko-Nowiny: po nich jeżdżą auta i chodzą przechodnie. Same liczby, bez grafiki.
// Sieć = odcinki ulic (edges). Każdy ma kierunek, więc ulica dwukierunkowa to dwa odcinki.
import { insidePolygon, toPoints } from './marokoMap.js';
import { boxOf, createGrid } from './grid.js';

const keyOf = ([x, z]) => `${x},${z}`;

// Czy środek odcinka jest w budynku (np. przejście przez blok)? Tamtędy nikt nie chodzi ani nie jeździ.
function buildingTest(map) {
  const buildings = map.find?.buildings ?? createGrid(map.buildings, (b) => boxOf(b.p), 50);
  return (x, z) => buildings.near(x, z).some((b) => insidePolygon(x, z, toPoints(b.p)));
}

// type = 'road' (auta) albo 'path' (chodniki). offset(road) = ile metrów w prawo od środka się poruszamy.
// turnBack = czy na końcu drogi można zawrócić (pieszy tak, auto nie, więc ślepe ulice odpadają).
export function createNetwork(map, { type, offset, turnBack }) {
  const inBuilding = buildingTest(map);
  let edges = [];
  for (const road of map.roads.filter((r) => r.t === type)) {
    const points = toPoints(road.p);
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1], points[i]];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (length < 0.01 || inBuilding((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) continue;
      const add = (from, to) => edges.push({
        id: edges.length, from, to, start: keyOf(from), end: keyOf(to), length, width: road.w, side: offset(road),
        dir: [(to[0] - from[0]) / length, (to[1] - from[1]) / length],
      });
      add(a, b);
      if (!road.o) add(b, a);
    }
  }
  const index = () => {
    const out = new Map();
    for (const e of edges) out.set(e.start, [...(out.get(e.start) ?? []), e]);
    return out;
  };
  let out = index();
  const onward = (e) => (out.get(e.end) ?? []).filter((next) => next.end !== e.start);
  if (!turnBack) { // wyrzucamy po kolei odcinki, z których nie da się jechać dalej
    const into = new Map(); // skrzyżowanie → odcinki, które się na nim kończą
    for (const e of edges) into.set(e.end, [...(into.get(e.end) ?? []), e]);
    const gone = new Set();
    let check = edges;
    while (check.length > 0) {
      const dead = [...new Set(check)].filter((e) => !gone.has(e) && onward(e).length === 0);
      for (const e of dead) {
        gone.add(e);
        out.set(e.start, out.get(e.start).filter((other) => other !== e));
      }
      check = dead.flatMap((e) => into.get(e.start) ?? []);
    }
    edges = edges.filter((e) => !gone.has(e));
    out = index();
  }
  const starts = createGrid(edges, ({ from: [x, z] }) => ({ minX: x, maxX: x, minZ: z, maxZ: z }), 100);
  return { edges, near: ({ x, z }, far) => starts.near(x, z, far), next: (e) => (onward(e).length > 0 ? onward(e) : out.get(e.end) ?? []) };
}

// Punkt na pasie przy skrzyżowaniu dwóch odcinków (w prawo od kierunku ruchu). sideOf = ile metrów od środka ulicy się jedzie.
export function corner(e, next, sideOf = (edge) => edge.side) {
  const right = (edge) => [-edge.dir[1] * sideOf(edge), edge.dir[0] * sideOf(edge)];
  const [m, n] = [right(e), right(next)];
  const stretch = 1 / Math.max(0.6, 1 + e.dir[0] * next.dir[0] + e.dir[1] * next.dir[1]);
  return [e.to[0] + (m[0] + n[0]) * stretch, e.to[1] + (m[1] + n[1]) * stretch];
}

// Wybiera dalszą drogę. Najczęściej prosto, czasem skręca.
function choose(options, e, rng) {
  const weights = options.map((o) => 0.35 + Math.max(0, o.dir[0] * e.dir[0] + o.dir[1] * e.dir[1]) ** 2);
  let left = rng() * weights.reduce((a, b) => a + b, 0);
  return options[weights.findIndex((w) => (left -= w) <= 0)] ?? options[0];
}

const AHEAD = 45; // tyle metrów trasy zawsze znamy z góry
const BEHIND = 6; // tyle zostawiamy za sobą

// Trasa zaczynająca się na podanym odcinku. points = kolejne punkty pasa, s = ile metrów od pierwszego.
export function startRoute(network, edge, rng) {
  const right = [-edge.dir[1] * edge.side, edge.dir[0] * edge.side];
  const route = { points: [[edge.from[0] + right[0], edge.from[1] + right[1], edge.id]], edge, s: 0, width: edge.width };
  return advance(network, route, Math.min(edge.length / 2, 4), rng);
}

export const gap = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

// Posuwa się o metry do przodu i dokłada dalszą drogę.
export function advance(network, route, meters, rng) {
  let { edge, s } = route;
  const points = [...route.points];
  s += meters;
  let total = 0;
  for (let i = 1; i < points.length; i++) total += gap(points[i - 1], points[i]);
  while (total < s + AHEAD) {
    const options = network.next(edge);
    if (options.length === 0) break;
    const next = choose(options, edge, rng);
    const point = corner(edge, next);
    total += gap(points[points.length - 1], point);
    points.push([...point, next.id]); // numer odcinka, który się tu zaczyna
    edge = next;
  }
  while (points.length > 2 && s - gap(points[0], points[1]) > BEHIND) {
    s -= gap(points[0], points[1]);
    points.shift();
  }
  return { points, edge, s, width: edge.width };
}

// O ile metrów other jest przed nami, jeśli jedziemy na ten sam odcinek (- = za nami). null = różne drogi.
export function leadOf(route, other) {
  const starts = new Map();
  let way = -other.s;
  other.points.forEach((p, i) => {
    if (i > 0) way += gap(other.points[i - 1], p);
    starts.set(p[2], way);
  });
  way = -route.s;
  for (let i = 0; i < route.points.length; i++) {
    if (i > 0) way += gap(route.points[i - 1], route.points[i]);
    if (starts.has(route.points[i][2])) return way - starts.get(route.points[i][2]);
  }
  return null;
}

// Punkt na trasie, s metrów od jej początku.
export function pointAt(route, s) {
  const { points } = route;
  let left = Math.max(0, s);
  for (let i = 1; i < points.length; i++) {
    const length = gap(points[i - 1], points[i]);
    if (left <= length && length > 0) {
      const t = left / length;
      return [points[i - 1][0] + (points[i][0] - points[i - 1][0]) * t, points[i - 1][1] + (points[i][1] - points[i - 1][1]) * t];
    }
    left -= length;
  }
  return points[points.length - 1];
}

// Gdzie coś stoi i w którą stronę patrzy. half = odległość od środka do osi (auto zakręca dzięki temu łagodnie).
export function poseAt(route, s, half) {
  const [front, back] = [pointAt(route, s + half), pointAt(route, s - half)];
  return { x: (front[0] + back[0]) / 2, z: (front[1] + back[1]) / 2, heading: Math.atan2(back[0] - front[0], back[1] - front[1]) };
}
