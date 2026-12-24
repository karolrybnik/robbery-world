// Prawdziwa sieć kolejowa Rybnika (assets/maps/rybnik-rails.json z tools/buildRails.js): tory, perony, stacje i trasy. Same liczby, bez grafiki.
// Wysokość y to wierzch szyny w metrach od poziomu startu, tak jak terrainAt.
import { boxOf, createGrid } from './grid.js';
import { closestOnSegment, insidePolygon, toPoints } from './marokoMap.js';
import { terrainAt } from './terrain.js';

export const RAIL = {
  gauge: 1.5, clear: 4.2, free: 2.3, // tyle metrów od środka toru nie ma drzew, a tyle latarni
  bed: 0.17, half: 1.6, slope: 1.5, // podsypka: o ile niżej niż szyna, pół szerokości na górze i jak łagodnie opada
  beside: 1.68, deck: 0.6, edge: 1, // peron: odległość od środka toru, wysokość nad szyną i szerokość pochyłego brzegu, po którym da się wjechać
  tunnel: 5.55, // wysokość wjazdu do tunelu nad szyną
};
const CELL = 20;
const keyOf = (x, z) => Math.floor(x / CELL) * 100000 + Math.floor(z / CELL);

let net = empty();
function empty() {
  return { tracks: [], routes: [], platforms: [], stations: [], crossings: [], cells: new Map(), decks: new Map() };
}

const put = (cells, x, z, thing) => {
  const key = keyOf(x, z);
  if (!cells.has(key)) cells.set(key, []);
  if (!cells.get(key).includes(thing)) cells.get(key).push(thing);
};

// Trasa jednego pociągu: punkty [x, z, y] po kolei, metry od początku i numery torów pod nią.
function pathOf({ name, kind, tracks: ids, stops }, tracks) {
  const [points, owners] = [[], []];
  for (const id of ids) {
    const track = tracks[Math.abs(id) - 1];
    const line = id > 0 ? track.points : [...track.points].reverse();
    for (const p of points.length ? line.slice(1) : line) {
      points.push(p);
      owners.push(Math.abs(id) - 1);
    }
  }
  const s = new Float64Array(points.length);
  for (let i = 1; i < s.length; i++) s[i] = s[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
  return { name, kind, ids, stops, points, owners, s, long: s[s.length - 1] };
}

// data = zawartość pliku albo null (wtedy kolei nie ma).
export function setRails(data) {
  net = empty();
  if (!data) return;
  net.tracks = data.tracks.map(({ p, m, y, o, e, b, t }) => {
    const points = [];
    for (let i = 0; i < p.length; i += 3) points.push([p[i], p[i + 1], p[i + 2]]);
    return { points, flat: points.flatMap(([x, z]) => [x, z]), main: Boolean(m), yard: Boolean(y), old: Boolean(o), wire: Boolean(e), bridge: Boolean(b), tunnel: Boolean(t) };
  });
  for (const track of net.tracks) {
    if (track.bridge || track.tunnel) continue; // pod mostem jest zwykła ziemia
    track.points.slice(1).forEach(([x, z, y], i) => {
      const [ax, az, ay] = track.points[i];
      const piece = { ax, az, ay, bx: x, bz: z, by: y, track };
      for (let k = 0; k <= 4; k++) for (const [dx, dz] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) put(net.cells, ax + ((x - ax) * k) / 4 + dx, az + ((z - az) * k) / 4 + dz, piece);
    });
  }
  net.routes = data.routes.map((route) => pathOf(route, net.tracks));
  net.stations = data.stations;
  net.crossings = joinCrossings(data.crossings);
  net.platforms = data.platforms.map(({ ref, p }) => platformOf(ref, toPoints(p))).filter(Boolean);
  for (const deck of net.platforms) {
    const [xs, zs] = [deck.ring.map((q) => q[0]), deck.ring.map((q) => q[1])];
    for (let x = Math.min(...xs) - RAIL.edge; x < Math.max(...xs) + CELL; x += CELL) for (let z = Math.min(...zs) - RAIL.edge; z < Math.max(...zs) + CELL; z += CELL) put(net.decks, x, z, deck);
  }
}

// Na mapie każdy tor ma osobny przejazd. Sąsiednie łączymy w jeden: środek i reach = ile od niego do ostatniego toru.
function joinCrossings(list) {
  const groups = [];
  for (const [x, z, gates] of list) {
    const group = groups.find((g) => g.spots.some((s) => Math.hypot(s.x - x, s.z - z) < 12));
    if (group) group.spots.push({ x, z, gates });
    else groups.push({ spots: [{ x, z, gates }] });
  }
  return groups.map(({ spots }) => {
    const [x, z] = ['x', 'z'].map((k) => spots.reduce((sum, s) => sum + s[k], 0) / spots.length);
    return { x, z, gates: spots.some((s) => s.gates), reach: Math.max(...spots.map((s) => Math.hypot(s.x - x, s.z - z))) };
  });
}

// Peron z mapy: zamknięty kształt albo sama linia, której dajemy szerokość.
function platformOf(ref, line) {
  const closed = Math.hypot(line[0][0] - line.at(-1)[0], line[0][1] - line.at(-1)[1]) < 0.5;
  // Krawędź peronu nie może wystawać na tor.
  const ring = (closed ? line.slice(0, -1) : widen(line, 1.6)).map(([x, z]) => {
    const near = railNear(x, z);
    if (!near || near.distance >= RAIL.beside) return [x, z];
    const [u, v] = [Math.cos(near.heading), -Math.sin(near.heading)]; // w bok od toru
    const way = Math.sign((x - near.x) * u + (z - near.z) * v) || 1;
    return [near.x + u * way * RAIL.beside, near.z + v * way * RAIL.beside];
  });
  const middle = [0, 1].map((k) => ring.reduce((sum, p) => sum + p[k], 0) / ring.length);
  const near = railNear(...middle, 14);
  if (!near || ring.length < 3) return null;
  const station = net.stations.reduce((best, s) => (Math.hypot(s.x - middle[0], s.z - middle[1]) < Math.hypot(best.x - middle[0], best.z - middle[1]) ? s : best), net.stations[0]);
  return { ref, ring, x: middle[0], z: middle[1], name: station?.name ?? '' };
}
function widen(line, half) {
  const side = (way) => line.map(([x, z], i) => {
    const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
    const far = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [x - ((b[1] - a[1]) / far) * half * way, z + ((b[0] - a[0]) / far) * half * way];
  });
  return [...side(1), ...side(-1).reverse()];
}

export const rails = () => net;

// Najbliższy tor na ziemi: { distance, y, track } albo null, gdy dalej niż reach (najwyżej 6 m, dla peronów 14).
export function railNear(x, z, reach = 6) {
  let best = null;
  const look = (list) => {
    for (const piece of list ?? []) {
      const { ax, az, bx, bz } = piece;
      const spot = closestOnSegment(x, z, ax, az, bx, bz);
      const distance = Math.hypot(spot.x - x, spot.z - z);
      if (distance >= reach || (best && distance >= best.distance)) continue;
      const k = Math.hypot(spot.x - ax, spot.z - az) / (Math.hypot(bx - ax, bz - az) || 1);
      best = { ...spot, distance, y: piece.ay + (piece.by - piece.ay) * k, track: piece.track, heading: Math.atan2(ax - bx, az - bz) };
    }
  };
  if (reach <= 6) look(net.cells.get(keyOf(x, z)));
  else for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) look(net.cells.get(keyOf(x + a * CELL, z + b * CELL)));
  return best;
}

function edgeGap(x, z, ring) {
  let best = Infinity;
  ring.forEach(([ax, az], i) => {
    const spot = closestOnSegment(x, z, ax, az, ...ring[(i + 1) % ring.length]);
    best = Math.min(best, Math.hypot(spot.x - x, spot.z - z));
  });
  return best;
}

// O ile wyżej niż teren jest tu podsypka albo peron.
export function railHeight(x, z) {
  const key = keyOf(x, z);
  let top = 0;
  for (const deck of net.decks.get(key) ?? []) {
    const inside = insidePolygon(x, z, deck.ring);
    const gap = edgeGap(x, z, deck.ring);
    if (inside || gap < RAIL.edge) top = Math.max(top, (deckHeight(deck, x, z) - terrainAt(x, z)) * (inside ? 1 : 1 - gap / RAIL.edge));
  }
  if (!net.cells.has(key)) return top;
  const near = railNear(x, z);
  if (!near) return top;
  const over = near.y - RAIL.bed - terrainAt(x, z);
  return Math.max(top, over - Math.max(0, near.distance - RAIL.half) / RAIL.slope, 0);
}

// Wierzch peronu: RAIL.deck nad najbliższą szyną.
export const deckHeight = (deck, x, z) => (railNear(x, z, 14)?.y ?? terrainAt(x, z)) + RAIL.deck;

// Miejsce na trasie: { x, z, y } s metrów od jej początku.
export function pathPoint({ points, s: ways, long }, s) {
  const at = Math.max(0, Math.min(long, s));
  let [low, high] = [0, ways.length - 1];
  while (high - low > 1) {
    const mid = (low + high) >> 1;
    if (ways[mid] <= at) low = mid;
    else high = mid;
  }
  const [a, b] = [points[low], points[high]];
  const k = (at - ways[low]) / (ways[high] - ways[low] || 1);
  return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, y: a[2] + (b[2] - a[2]) * k, i: low };
}

// Wjazdy do tunelu: miejsce, kierunek na zewnątrz i długość betonu, zanim schowa się w zboczu.
export function tunnelMouths({ points }) {
  const long = points.reduce((sum, p, i) => sum + (i ? Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]) : 0), 0);
  return [[points[0], points[1]], [points.at(-1), points.at(-2)]].map(([[x, z, y], [ix, iz]]) => {
    const far = Math.hypot(x - ix, z - iz);
    const out = [(x - ix) / far, (z - iz) / far];
    const ground = (s) => terrainAt(x + out[0] * s, z + out[1] * s) - y;
    let front = 0;
    while (front < 12 && ground(front) > 0.05) front++; // tu tory wychodzą spod trawy
    let back = 0;
    while (back < long / 2 && ground(-back) < RAIL.tunnel + 0.6) back++;
    return { x: x + out[0] * front, y, z: z + out[1] * front, out, deep: front + back };
  });
}

// Najbliższa stacja, na której staje jakiś pociąg: { name, x, z, distance } albo null.
export function nearestStation({ x, z }) {
  const served = new Set(net.routes.flatMap(({ stops }) => stops.map((stop) => stop.name)));
  return net.stations.filter(({ name }) => served.has(name)).map((s) => ({ ...s, distance: Math.hypot(s.x - x, s.z - z) }))
    .sort((a, b) => a.distance - b.distance)[0] ?? null;
}

// Latarnie i tablice z mapy, które stałyby na szynach, znikają. items = wyposażenie ulic (rybnik-streets.json).
export function clearTracks(items) {
  for (const [name, list] of Object.entries(items ?? {})) items[name] = list.filter(([x, z]) => (railNear(x, z)?.distance ?? Infinity) > RAIL.free);
  return items;
}

// Wstawia tory do mapy miasta i usuwa drzewa, które by na nich stały.
export function withRailway(map, data) {
  setRails(data);
  if (!data) return map;
  const clear = ([x, z]) => (railNear(x, z)?.distance ?? Infinity) > RAIL.clear && !(net.decks.get(keyOf(x, z)) ?? []).some(({ ring }) => insidePolygon(x, z, ring));
  const lines = net.tracks.map(({ flat }) => flat);
  // Szopa albo wiata narysowana na samym torze przeszkadzałaby pociągom.
  const onTrack = (b) => toPoints(b.p).some(([x, z]) => { const near = railNear(x, z); return near?.track.main && near.distance < 1.7; });
  const buildings = map.buildings.filter((b) => !onTrack(b));
  return {
    ...map, buildings, trees: toPoints(map.trees).filter(clear).flat(),
    find: { ...map.find, buildings: createGrid(buildings, (b) => boxOf(b.p), 50), rails: createGrid(lines, boxOf, 50) },
  };
}
