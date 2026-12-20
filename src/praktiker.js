// Opuszczony Praktiker przy Żorskiej 16: gdzie są drzwi, okna i regały, i o co można się obić. Same liczby, bez grafiki.
// Miejsca w środku liczymy od ściany z wejściem: u = metry wzdłuż niej, d = metry w głąb sklepu.
import { toPoints } from './marokoMap.js';
import { edgesOf, frontEdge, lengthOf } from './marokoFacades.js';

export const DOOR = { width: 6, height: 3.4 };
export const WINDOW = { bay: 8, side: 0.9, low: 0.9, high: 3.7 }; // okno co bay metrów, side = tyle ściany z każdej jego strony
export const SHELF = { width: 1.2, height: 3 };

// Regały stoją w rzędach od wejścia w głąb, z przejściem w środku. l = długość w głąb.
const ROWS = [6, 13, 20, 27, 53, 60, 67, 74];
export const SHELVES = ROWS.flatMap((u) => [{ u, d: 15, l: 15 }, { u, d: 35, l: 15 }]);
export const COUNTERS = [27, 31, 49, 53].map((u) => ({ u, d: 6, l: 3.2, width: 0.9 })); // kasy

// Ściana z wejściem i przeliczanie (u, d) na miejsce na mapie.
export function shopFrame(building) {
  const ring = toPoints(building.p);
  const front = frontEdge(building, ring);
  const length = lengthOf(front);
  const [a, b] = front;
  const [dx, dz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
  return { ring, front, length, door: [(length - DOOR.width) / 2, (length + DOOR.width) / 2], at: (u, d) => [a[0] + dx * u - dz * d, a[1] + dz * u + dx * d] };
}

// Dzieli ścianę na kawałki { from, to, kind } (metry od jej początku): 'wall', 'window' albo 'door'.
export function wallParts(length, door = null) {
  const count = length < 10 ? 0 : Math.floor(length / WINDOW.bay);
  const bay = length / Math.max(1, count);
  const holes = Array.from({ length: count }, (_, i) => ({ from: i * bay + WINDOW.side, to: (i + 1) * bay - WINDOW.side, kind: 'window' }))
    .filter((w) => !door || w.to < door[0] - 1 || w.from > door[1] + 1);
  if (door) holes.push({ from: door[0], to: door[1], kind: 'door' });
  holes.sort((p, q) => p.from - q.from);
  const parts = [];
  let end = 0;
  for (const hole of holes) {
    parts.push({ from: end, to: hole.from, kind: 'wall' }, hole);
    end = hole.to;
  }
  return [...parts, { from: end, to: length, kind: 'wall' }];
}

// Zamiast pełnego budynku: ściany z przerwą na drzwi, regały i kasy. Każda rzecz to { p: [x, z, ...] } jak budynek na mapie.
export function shopWalls(building) {
  const { ring, front, length, door, at } = shopFrame(building);
  const walls = edgesOf(ring).filter(([a]) => a !== front[0]).map((edge) => ({ p: edge.flat() }));
  const box = ({ u, d, l, width = SHELF.width }) => ({ p: [at(u - width / 2, d), at(u + width / 2, d), at(u + width / 2, d + l), at(u - width / 2, d + l)].flat() });
  return [...walls, { p: [...at(0, 0), ...at(door[0], 0)] }, { p: [...at(door[1], 0), ...at(length, 0)] }, ...[...SHELVES, ...COUNTERS].map(box)];
}
