// Skatepark na wschód od kampusu: małe, średnie i duże rampy. Same liczby, bez grafiki.
// Wysokość zależy tylko od miejsca (jak na pumptracku), więc u innych graczy działa bez serwera.
// Miejsce w parku: u = wzdłuż (od -50 do 50), v = w poprzek (od -20 do 20), w metrach od środka.
import { toPoints } from './marokoMap.js';

export const PARK = {
  x: 1575, z: 15, turn: 120*Math.PI/180, // pełny rozmiar ramp poza parkiem nad Nacyną
  halfU: 50, halfV: 20,
  side: 1.2, // jak strome są boki ramp (metry w górę na metr w bok)
  launch: 7.5, // m/s: najmocniejsze wybicie (na pumptracku 5.5)
};
const [SIN, COS] = [Math.sin(PARK.turn), Math.cos(PARK.turn)];
const ARC = 2.3; // okrągły podjazd: promień łuku = ARC * wysokość, na górze ok. 55 stopni

export const toPark = (x, z) => ({ u: (x - PARK.x) * COS + (z - PARK.z) * SIN, v: (z - PARK.z) * COS - (x - PARK.x) * SIN });
export const fromPark = (u, v) => ({ x: PARK.x + u * COS - v * SIN, z: PARK.z + u * SIN + v * COS });
const inside = ({ u, v }, margin = 0) => Math.abs(u) <= PARK.halfU + margin && Math.abs(v) <= PARK.halfV + margin;
export const onSkatepark = (x, z) => inside(toPark(x, z));

// foot = gdzie zaczyna się podjazd, v = środek w poprzek, half = pół szerokości, way = w którą stronę się wjeżdża.
// Kolory: czerwone = duże, niebieskie = średnie, zielone = małe.
const [BIG, MEDIUM, SMALL] = [0xf87171, 0x60a5fa, 0x86efac];
export const RAMPS = [
  // Duże: wieża do zjazdu, wielka skocznia i wysoki quarter.
  { type: 'table', foot: -49, v: -12.5, half: 6.5, height: 4.5, up: 7, top: 4, down: 10, color: BIG },
  { type: 'table', foot: -14, v: -12.5, half: 6.5, height: 2.6, up: 8, top: 11, down: 11, color: BIG },
  { type: 'quarter', foot: 33, way: 1, v: -12.5, half: 6.5, height: 3, deck: 3, color: BIG },
  // Średnie.
  { type: 'quarter', foot: -42, way: -1, v: 1, half: 5.5, height: 1.7, deck: 1.8, color: MEDIUM },
  { type: 'table', foot: -32, v: 1, half: 5.5, height: 1.3, up: 5, top: 5, down: 6, color: MEDIUM },
  { type: 'spine', foot: -6, v: 1, half: 5.5, height: 1.5, color: MEDIUM },
  { type: 'bowl', foot: 30, v: 7.5, half: 11.5, height: 2.2, deck: 1.5, color: MEDIUM }, // miska: foot = jej środek
  // Małe.
  { type: 'quarter', foot: -44, way: -1, v: 13.5, half: 5, height: 1, deck: 1.5, color: SMALL },
  { type: 'table', foot: -37, v: 13.5, half: 2.5, height: 0.4, up: 2.5, top: 0, down: 1.5, color: SMALL },
  { type: 'table', foot: -28, v: 13.5, half: 4, height: 0.7, up: 3.5, top: 3, down: 4, color: SMALL },
  { type: 'rollers', foot: -12, v: 13.5, half: 3, height: 0.35, count: 4, length: 3, color: SMALL },
  { type: 'pyramid', foot: 6, v: 13.5, half: 4.5, height: 0.9, color: SMALL }, // foot = środek
];

const smooth = (k) => { const t = Math.max(0, Math.min(1, k)); return t * t * (3 - 2 * t); };
export const arcLength = (height) => height * Math.sqrt(ARC ** 2 - (ARC - 1) ** 2); // ile metrów ma okrągły podjazd
function arc(d, height) {
  if (d <= 0) return 0;
  return d >= arcLength(height) ? height : ARC * height - Math.sqrt((ARC * height) ** 2 - d * d);
}

// Wysokość każdego rodzaju rampy: s = metry od początku podjazdu, w = metry w bok od jej środka.
const SHAPES = {
  quarter: (r, s) => {
    const d = s * r.way;
    return Math.min(arc(d, r.height), r.height - (d - arcLength(r.height) - r.deck)); // z tyłu zwykły zjazd na ziemię
  },
  table: (r, s) => {
    if (s < r.up) return s < 0 ? 0 : r.height * (s / r.up) ** 2;
    return r.height * (1 - smooth((s - r.up - r.top) / r.down));
  },
  spine: (r, s) => arc(Math.min(s, 2 * arcLength(r.height) + 0.4 - s), r.height),
  rollers: (r, s) => (s < 0 || s > r.count * r.length ? 0 : (r.height * (1 - Math.cos((2 * Math.PI * s) / r.length))) / 2),
  pyramid: (r, s) => Math.min(r.height, (r.half - Math.abs(s)) * 0.45),
  bowl: (r, s, w) => {
    const far = Math.hypot(s, w);
    return Math.min(r.half - far, arc(far - (r.half - r.height - r.deck - arcLength(r.height)), r.height));
  },
};

function rampAt(r, u, v) {
  const w = v - r.v;
  if (Math.abs(w) >= r.half) return 0;
  const steep = r.type === 'pyramid' ? 0.45 : PARK.side; // piramida ma takie same boki dookoła
  const side = r.type === 'bowl' ? Infinity : (r.half - Math.abs(w)) * steep;
  return Math.max(0, Math.min(SHAPES[r.type](r, u - r.foot, w), side));
}

// Która rampa tu stoi i jak jest wysoka. ramp = null: płaski beton.
export function parkSpot(u, v) {
  let best = { height: 0, ramp: null };
  for (const ramp of RAMPS) {
    const height = rampAt(ramp, u, v);
    if (height > best.height) best = { height, ramp };
  }
  return best;
}

export function parkHeight(x, z) {
  const at = toPark(x, z);
  return inside(at) ? parkSpot(at.u, at.v).height : 0;
}

// Kawałki odcinka a-b, które leżą poza parkiem (z metrem zapasu).
function outside(a, b) {
  const [p, q] = [toPark(...a), toPark(...b)];
  let [from, to] = [0, 1];
  for (const [start, move, half] of [[p.u, q.u - p.u, PARK.halfU + 1], [p.v, q.v - p.v, PARK.halfV + 1]]) {
    if (move === 0) {
      if (Math.abs(start) > half) return [[a, b]];
      continue;
    }
    const cuts = [(-half - start) / move, (half - start) / move].sort((c, d) => c - d);
    [from, to] = [Math.max(from, cuts[0]), Math.min(to, cuts[1])];
  }
  if (from >= to) return [[a, b]];
  const at = (k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  return [...(from > 0 ? [[a, at(from)]] : []), ...(to < 1 ? [[at(to), b]] : [])];
}

// Chodnik, który przechodziłby przez park, kończy się przy jego brzegu.
function cutPath(road) {
  const points = toPoints(road.p);
  if (road.t !== 'path') return [road];
  const pieces = [];
  for (let i = 1; i < points.length; i++) {
    for (const [a, b] of outside(points[i - 1], points[i])) {
      const last = pieces.at(-1);
      if (last && last.at(-1)[0] === a[0] && last.at(-1)[1] === a[1]) last.push(b);
      else pieces.push([a, b]);
    }
  }
  const whole = pieces.length === 1 && pieces[0].length === points.length && pieces[0].every((p, i) => p === points[i]);
  return whole ? [road] : pieces.map((p) => ({ ...road, p: p.flat() }));
}

// Wstawia skatepark do danych mapy: skraca chodniki i usuwa drzewa, które by na nim stały.
export function withSkatepark(map) {
  const { halfU, halfV } = PARK;
  const ring = [[-halfU, -halfV], [halfU, -halfV], [halfU, halfV], [-halfU, halfV]].map(([u, v]) => fromPark(u, v));
  return {
    ...map,
    skatepark: ring.flatMap(({ x, z }) => [x, z]),
    roads: map.roads.flatMap(cutPath),
    trees: toPoints(map.trees).filter(([x, z]) => !inside(toPark(x, z), 2)).flat(),
  };
}
