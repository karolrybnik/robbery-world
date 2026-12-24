// Przystanki, ławki i ogródki kawiarniane Rybnika: gdzie leżą przy trasie autobusu i gdzie przy nich można stać albo siedzieć.
// Wiersz z mapy = [x, z, kąt, nazwa]. Oś x przystanku biegnie w stronę jazdy, oś z od jezdni. Same liczby, bez grafiki.
import { createGrid } from './grid.js';

export const SLAB = 0.108; // na tyle wystaje z ziemi podłoga wiaty (metry)
const NEAR = 200; // z tylu metrów szukamy początku ulicy przy przystanku
const FROM_ROAD = 9; // przystanek leży najwyżej tyle metrów od środka swojej ulicy

// Miejsca pod wiatą. pose = co się tam robi, turn = obrót względem patrzenia na ulicę.
const SHELTER = [
  { at: [-0.15, 0.44], pose: 'sit' }, { at: [1.15, 0.44], pose: 'sit' }, { at: [0.5, 0.44], pose: 'sitPhone' },
  { at: [-1.45, -0.35], pose: 'phone', turn: -0.4 }, { at: [2.75, -0.45], pose: 'talk', turn: 1.35 }, { at: [3.7, -0.3], pose: 'talk', turn: -1.75 },
  { at: [-3.1, 0.1], pose: 'idle', turn: -0.5 }, { at: [-0.2, -0.75], pose: 'idle', turn: 0.3 },
];
const POST = [
  { at: [-1.1, 0.35], pose: 'phone', turn: -0.3 }, { at: [1, 0.2], pose: 'talk', turn: 1.35 }, { at: [1.95, 0.35], pose: 'talk', turn: -1.75 },
  { at: [-2.4, 0.1], pose: 'idle', turn: 0.4 }, { at: [3.2, 0.5], pose: 'phone', turn: 0.5 },
];
const BENCH = [{ at: [-0.45, -0.03], pose: 'sit' }, { at: [0.45, -0.03], pose: 'sitPhone' }];
export const CHAIRS = [[-0.9, 0], [0.9, 0], [0, -0.9], [0, 0.9]]; // środki krzeseł przy stoliku; każdy siedzi twarzą do stolika
const CAFE = CHAIRS.map(([x, z], k) => ({ at: [x * 0.96, z * 0.96], pose: k === 2 ? 'sitPhone' : 'sit', turn: Math.atan2(x, z) }));
const SPOTS = { shelter: SHELTER, stopPost: POST, bench: BENCH, cafe: CAFE };
const STOPS = ['shelter', 'stopPost'];
// Ilu ludzi zwykle tu jest: na przystanku zawsze ktoś, na ławce co trzecia pusta, przy stolikach najczęściej para.
const CROWD = { shelter: (v) => 2 + Math.floor(v * 5), stopPost: (v) => 2 + Math.floor(v * 3), bench: (v) => Math.max(0, Math.floor(v * 2.6 - 0.3)), cafe: (v) => Math.floor(v * 3.6) };

// Z układu przystanku na mapę.
export const placeAt = ({ x, z, a }, [along, away]) => [x + Math.cos(a) * along - Math.sin(a) * away, z + Math.sin(a) * along + Math.cos(a) * away];

// Stała liczba z numeru miejsca: ten sam przystanek ma zawsze tak samo dużo ludzi.
export const chance = (id, k = 0) => {
  const v = Math.sin(id * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

function createPlace([x, z, a, name], id, kind) {
  const spots = SPOTS[kind];
  const order = spots.map((_, k) => k).sort((p, q) => chance(id, p + 1) - chance(id, q + 1));
  const lift = kind === 'shelter' ? SLAB : 0;
  return {
    id, x, z, a, name: STOPS.includes(kind) ? name?.replace(/^Rybnik /, '') : undefined, bus: STOPS.includes(kind), covered: kind === 'shelter',
    crowd: CROWD[kind](chance(id)), order,
    spots: spots.map(({ at, pose, turn = 0 }) => {
      const [px, pz] = placeAt({ x, z, a }, at);
      return { x: px, z: pz, heading: -a + turn, pose, lift: Math.abs(at[0]) < 2.3 ? lift : 0 };
    }),
  };
}

// streets = wyposażenie ulic (rybnik-streets.json). Zwraca miejsca i szukanie najbliższych.
export function createPlaces(streets) {
  const all = Object.keys(SPOTS).flatMap((kind) => (streets?.[kind] ?? []).map((row) => [row, kind]))
    .map(([row, kind], id) => createPlace(row, id, kind));
  const grid = createGrid(all, ({ x, z }) => ({ minX: x, maxX: x, minZ: z, maxZ: z }), 100);
  return { all, near: ({ x, z }, far) => grid.near(x, z, far).filter((p) => Math.hypot(p.x - x, p.z - z) < far) };
}

// Który odcinek ulicy obsługuje przystanek: numer odcinka → [{ place, along, curb }]
// (along = metry od jego początku, curb = metry od osi pasa do krawężnika).
export function stopsByEdge(network, places) {
  const found = new Map();
  for (const place of places.all) {
    if (!place.bus) continue;
    let best = null;
    for (const e of network.near(place, NEAR)) {
      const [dx, dz] = [place.x - e.from[0], place.z - e.from[1]];
      const along = dx * e.dir[0] + dz * e.dir[1];
      const right = -dx * e.dir[1] + dz * e.dir[0]; // + = przystanek po prawej stronie jazdy
      const same = Math.cos(place.a) * e.dir[0] + Math.sin(place.a) * e.dir[1]; // 1 = ulica biegnie tak jak przystanek
      if (along < 0 || along > e.length || right < 0 || right > FROM_ROAD || same < 0.8) continue;
      if (!best || right < best.right) best = { e, along, right };
    }
    if (best) found.set(best.e.id, [...(found.get(best.e.id) ?? []), { place, along: best.along, curb: best.e.width / 2 - best.e.side }].sort((p, q) => p.along - q.along));
  }
  return found;
}

// Ile metrów z każdego odcinka do najbliższego przystanku (liczone od jego początku).
export function wayToStops(network, stops) {
  const into = new Map();
  for (const e of network.edges) into.set(e.end, [...(into.get(e.end) ?? []), e]);
  const way = new Map([...stops].map(([id, list]) => [id, list[0].along]));
  let wave = network.edges.filter((e) => way.has(e.id));
  while (wave.length) {
    const next = [];
    for (const e of wave) {
      for (const before of into.get(e.start) ?? []) {
        const total = before.length + way.get(e.id);
        if (before.start === e.end || total >= (way.get(before.id) ?? Infinity)) continue;
        way.set(before.id, total);
        next.push(before);
      }
    }
    wave = next;
  }
  return way;
}

// Autobusy wybierają ulice, którymi dojadą do przystanku, ale nie zawsze tę najkrótszą.
export function busNetwork(network, places) {
  const stops = stopsByEdge(network, places);
  const way = wayToStops(network, stops);
  const far = (e) => way.get(e.id) ?? Infinity;
  return {
    ...network, stops,
    near: (center, reach) => network.near(center, reach).filter((e) => far(e) < 400),
    next(e) {
      const options = network.next(e);
      const best = Math.min(...options.map(far));
      return best === Infinity ? options : options.filter((o) => far(o) <= best + 350);
    },
  };
}
