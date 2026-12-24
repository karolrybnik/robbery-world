// Bazylika św. Antoniego: gdzie są drzwi, filary i ławki, i o co można się obić w środku. Same liczby, bez grafiki.
// Układ kościoła: u = metry od frontu w głąb nawy, w = metry w bok od osi. Wymiary z obrysu na mapie, wysokości przybliżone.
import { toPoints } from './marokoMap.js';
import { edgesOf, lengthOf } from './marokoFacades.js';

export const CHURCH = { x: 1995.85, z: 172.2, turn: -0.246, door: { w: 0.5, width: 3.4, height: 5.2 }, aisle: 10.5, nave: 6.6 };
export const PILLARS = [7, 13.5, 20, 26.5, 33, 44.5].flatMap((u) => [-CHURCH.nave, CHURCH.nave].map((w) => ({ u, w, size: 1.1 })));
export const PEWS = Array.from({ length: 12 }, (_, i) => 10 + i * 1.75).flatMap((u) => [-3.5, 3.5].map((w) => ({ u, w, long: 4 })));
export const ALTAR = { u: 53, w: 0, long: 3.2, deep: 1.1 };

const [COS, SIN] = [Math.cos(CHURCH.turn), Math.sin(CHURCH.turn)];
export const toMap = (u, w) => [CHURCH.x + u * COS - w * SIN, CHURCH.z + u * SIN + w * COS];
export const toChurch = ([x, z]) => [(x - CHURCH.x) * COS + (z - CHURCH.z) * SIN, (z - CHURCH.z) * COS - (x - CHURCH.x) * SIN];

// Ściany obrysu bez miejsca na drzwi: każdy bok [a, b], a boki przy drzwiach są skrócone.
export function openEdges(ring, [x, z], width) {
  const near = (p) => Math.hypot(p[0] - x, p[1] - z) < width / 2;
  return edgesOf(ring).flatMap(([a, b]) => {
    const length = lengthOf([a, b]);
    if (length < 0.01) return [];
    const at = (s) => [a[0] + ((b[0] - a[0]) * s) / length, a[1] + ((b[1] - a[1]) * s) / length];
    const steps = Math.max(1, Math.ceil(length / 0.05));
    const parts = [];
    let from = null;
    for (let i = 0; i <= steps; i++) {
      const free = near(at((i / steps) * length));
      if (!free && from === null) from = i;
      if ((free || i === steps) && from !== null) {
        if (i > from) parts.push([at((from / steps) * length), at((i / steps) * length)]);
        from = null;
      }
    }
    return parts;
  });
}

export const churchEdges = (building) => openEdges(toPoints(building.p), toMap(0, CHURCH.door.w), CHURCH.door.width);

// Zamiast pełnego budynku: ściany z przerwą na drzwi, filary, ławki i ołtarz, każda rzecz jak budynek na mapie.
export function churchWalls(building) {
  const box = (u, w, du, dw) => ({ p: [[u - du, w - dw], [u + du, w - dw], [u + du, w + dw], [u - du, w + dw]].flatMap(([a, b]) => toMap(a, b)) });
  return [
    ...churchEdges(building).map((edge) => ({ p: edge.flat() })),
    ...PILLARS.map(({ u, w, size }) => box(u, w, size / 2, size / 2)),
    ...PEWS.map(({ u, w, long }) => box(u, w, 0.4, long / 2)),
    box(ALTAR.u, ALTAR.w, ALTAR.deep / 2, ALTAR.long / 2),
  ];
}

// Kawałek obrysu, który mieści się w kwadracie posadzki o rogu (u, w). Pusta lista = kwadrat jest cały na zewnątrz.
export function floorCell(ring, u, w, size) {
  const sides = [[0, 1, u], [0, -1, u + size], [1, 1, w], [1, -1, w + size]]; // oś, kierunek, granica
  return sides.reduce((points, [axis, sign, edge]) => points.flatMap((p, i) => {
    const q = points[(i + 1) % points.length];
    const [dp, dq] = [(p[axis] - edge) * sign, (q[axis] - edge) * sign];
    const cut = dp >= 0 === dq >= 0 ? [] : [[0, 1].map((k) => p[k] + ((q[k] - p[k]) * dp) / (dp - dq))];
    return dp >= 0 ? [p, ...cut] : cut;
  }), ring);
}

// O ile przesunąć koniec ściany, żeby tynk po odsunięciu o deep do środka schodził się w rogu (a → b → c to kolejne punkty obrysu).
export function miter(a, b, c, deep) {
  const turn = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]);
  const angle = Math.atan2(Math.sin(turn), Math.cos(turn));
  return -deep * Math.tan(Math.max(-2.2, Math.min(2.2, angle)) / 2);
}

export const isChurch = (b) => b.sign === 'BAZYLIKA';

// Dachy, pod które może wlecieć kropla deszczu widoczna z tego miejsca (krople lecą do 20 m od kamery).
export const roofsNear = (rings, { x, z }, reach = 20) => rings.filter((ring) => {
  const [xs, zs] = [0, 1].map((k) => ring.map((p) => p[k]));
  return x > Math.min(...xs) - reach && x < Math.max(...xs) + reach && z > Math.min(...zs) - reach && z < Math.max(...zs) + reach;
});
