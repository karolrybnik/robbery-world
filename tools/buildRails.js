// Prawdziwa sieć kolejowa Rybnika z OpenStreetMap: tory, perony, przejazdy i trasy pociągów → assets/maps/rybnik-rails.json.
// Uruchom w katalogu gry: node tools/buildRails.js plik-z-Overpass.json   (zapytanie jest w tools/rails/zapytanie.txt)
// Nie rusza innych plików mapy. Wysokości bierze z assets/maps/rybnik-terrain.bin.
import { readFileSync, writeFileSync } from 'node:fs';
import { decodeTerrain } from '../src/terrain.js';
import { insidePolygon, toPoints } from '../src/marokoMap.js';
import { toMeters } from './mapShapes.js';
import { planRoutes } from './rails/routes.js';
import { levelTracks } from './rails/heights.js';

const STEP = 10; // co tyle metrów jest punkt toru
const LIFT = 0.42; // główka szyny nad ziemią (podsypka i podkład)

const osm = JSON.parse(readFileSync(process.argv[2], 'utf8')).elements;
const terrain = await decodeTerrain(new Blob([readFileSync('assets/maps/rybnik-terrain.bin')]).stream().pipeThrough(new DecompressionStream('gzip')));
const land = (x, z) => terrain.height(x, z);
const wall = toPoints(JSON.parse(readFileSync('assets/maps/rybnik.json', 'utf8')).wall);
const known = (x, z) => land(x, z) !== 0; // poza modelem terenu jest równe zero

// --- tory pocięte w rozjazdach, a między nimi połączone w jedno ---
const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const under = (e) => e.tags.layer < 0 && Boolean(e.tags.tunnel);
const lengthOf = (e) => e.geometry.map(toMeters).reduce((sum, p, i, all) => sum + (i ? gap(p, all[i - 1]) : 0), 0);
const ways = osm.filter((e) => e.type === 'way' && /^(rail|disused)$/.test(e.tags.railway) && e.tags.gauge !== 'narrow' && !(under(e) && lengthOf(e) > 150));
const looks = (e) => ({ tunnel: under(e), ...looksOf(e.tags) });
const looksOf = (t) => ({
  old: t.railway === 'disused',
  main: /main|branch/.test(t.usage ?? '') && t.service === undefined,
  yard: t.service === 'yard' || t.service === 'spur',
  wire: t.electrified === 'contact_line',
  bridge: Boolean(t.bridge) && t.bridge !== 'no',
  ref: t['railway:track_ref'] ?? '',
});
const same = (a, b) => JSON.stringify(looks(a)) === JSON.stringify(looks(b));
const uses = new Map(); // węzeł → odcinki, które w nim się stykają
for (const way of ways) way.nodes.forEach((id, i) => uses.set(id, [...(uses.get(id) ?? []), { way, i }]));
const joint = (id) => {
  const all = uses.get(id);
  if (all.some(({ way, i }) => i > 0 && i < way.nodes.length - 1)) return all.length > 1;
  return all.length !== 2 || !same(all[0].way, all[1].way);
};

const pieces = []; // { nodes: [id], at: [[x, z]], look }
const done = new Set();
function walk(way, i, side) {
  const [nodes, at] = [[way.nodes[i]], [toMeters(way.geometry[i])]];
  let [now, k] = [way, i];
  for (;;) {
    if (now.nodes[k + side] === undefined) {
      const next = uses.get(now.nodes[k]).find(({ way: other }) => other !== now);
      if (!next) break;
      now = next.way;
      k = next.i;
      side = k === 0 ? 1 : -1;
      continue;
    }
    done.add(`${now.id} ${Math.min(k, k + side)}`);
    k += side;
    nodes.push(now.nodes[k]);
    at.push(toMeters(now.geometry[k]));
    if (joint(now.nodes[k]) || now.nodes[k] === nodes[0]) break;
  }
  pieces.push({ nodes: [nodes[0], nodes.at(-1)], at, look: looks(way) });
}
for (const way of ways) for (let i = 0; i < way.nodes.length; i++) {
  if (!joint(way.nodes[i])) continue;
  for (const side of [-1, 1]) if (way.nodes[i + side] !== undefined && !done.has(`${way.id} ${Math.min(i, i + side)}`)) walk(way, i, side);
}

// --- gładka linia co STEP metrów, tylko tam, gdzie jest teren gry ---
const curve = (p, q, r, s, t) => [0, 1].map((k) => 0.5 * (2 * q[k] + (r[k] - p[k]) * t + (2 * p[k] - 5 * q[k] + 4 * r[k] - s[k]) * t * t + (3 * q[k] - p[k] - 3 * r[k] + s[k]) * t ** 3));
function resample(at) {
  const fine = [at[0]];
  for (let i = 1; i < at.length; i++) {
    const [q, r] = [at[i - 1], at[i]];
    const far = gap(q, r);
    // Sąsiad bardzo daleko albo bardzo blisko wykrzywiłby łuk, więc bierzemy tylko jego kierunek.
    const near = (p, from, way) => { const d = p ? gap(p, from) : 0; return d ? [0, 1].map((k) => from[k] + ((p[k] - from[k]) / d) * far) : [0, 1].map((k) => from[k] + way * (r[k] - q[k])); };
    const [p, s] = [near(at[i - 2], q, -1), near(at[i + 1], r, 1)];
    const n = Math.max(1, Math.ceil(far / 2.5));
    for (let j = 1; j <= n; j++) fine.push(curve(p, q, r, s, j / n));
  }
  const total = fine.reduce((sum, p, i) => sum + (i ? gap(p, fine[i - 1]) : 0), 0);
  const step = total / Math.max(1, Math.round(total / STEP));
  const out = [at[0]];
  let [way, want] = [0, step];
  for (let i = 1; i < fine.length; i++) {
    const d = gap(fine[i], fine[i - 1]);
    for (; want <= way + d - 1e-6 && want < total - step / 2; want += step) {
      const t = (want - way) / d;
      out.push([0, 1].map((k) => fine[i - 1][k] + (fine[i][k] - fine[i - 1][k]) * t));
    }
    way += d;
  }
  return [...out, at.at(-1)];
}
const inCity = ([x, z]) => insidePolygon(x, z, wall) || [[120, 0], [-120, 0], [0, 120], [0, -120]].some(([a, b]) => insidePolygon(x + a, z + b, wall));
const tracks = pieces.flatMap(({ nodes, at, look }) => {
  const points = resample(at);
  const parts = [];
  let part = null;
  points.forEach((p, i) => {
    if (!known(...p) || !inCity(p)) { part = null; return; }
    if (!part) parts.push(part = { ...look, points: [], from: i === 0 ? nodes[0] : null, to: null });
    part.points.push(p);
    if (i === points.length - 1) part.to = nodes[1];
  });
  return parts.filter((t) => t.points.length > 1);
});

// Dwa tory głównej linii bywają w OSM narysowane bliżej niż naprawdę (4 m), a wtedy pociągi by się otarły. Rozsuwamy je po równo.
// Przy rozjazdach tory mają się schodzić, więc tam nic nie ruszamy.
const APART = 3.9;
const ends = tracks.flatMap((t) => [t.from !== null && t.points[0], t.to !== null && t.points.at(-1)].filter(Boolean));
for (let round = 0; round < 8; round++) {
  const moves = tracks.map((t) => t.points.map(([x, z]) => {
    if (!t.main || ends.some((p) => gap(p, [x, z]) < 70)) return [0, 0];
    for (const other of tracks) {
      if (other === t || !other.main) continue;
      for (let i = 1; i < other.points.length; i++) {
        const [a, b] = [other.points[i - 1], other.points[i]];
        if (Math.abs(a[0] - x) > 30 || Math.abs(a[1] - z) > 30) continue;
        const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
        const k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
        const [u, v] = [x - a[0] - dx * k, z - a[1] - dz * k];
        const d = Math.hypot(u, v);
        if (d > 1.5 && d < APART) return [(u / d) * (APART - d) * 0.5, (v / d) * (APART - d) * 0.5];
      }
    }
    return [0, 0];
  }));
  tracks.forEach((t, k) => t.points.forEach((p, i) => { // średnia z sąsiadów, żeby tor nie falował
    if (i === 0 || i === t.points.length - 1) return;
    const near = moves[k].slice(Math.max(0, i - 3), i + 4);
    for (const c of [0, 1]) p[c] += near.reduce((sum, m) => sum + m[c], 0) / near.length;
  }));
}

const nodesOf = (kind) => osm.filter((e) => e.type === 'node' && kind.test(e.tags.railway)).map((e) => ({ id: e.id, tags: e.tags, at: toMeters(e) }));
const crossings = nodesOf(/^level_crossing$/).filter(({ at }) => known(...at) && inCity(at));
levelTracks(tracks, { land, crossings: crossings.map((c) => c.at), lift: LIFT });

const stations = nodesOf(/^(station|halt)$/).filter(({ at }) => inCity(at)).map(({ tags, at }) => ({ name: tags.name, at }));
const shape = (e) => (e.geometry ?? e.members.find((m) => m.role === 'outer')?.geometry ?? e.members[0].geometry).map(toMeters);
const platforms = osm.filter((e) => e.type !== 'node' && (e.tags.railway === 'platform' || e.tags.public_transport === 'platform'))
  .map((e) => ({ ref: e.tags.ref ?? '', at: shape(e) })).filter((p) => p.at.every((q) => inCity(q)));
const routes = planRoutes(tracks, stations, platforms);

const r1 = (v) => Math.round(v * 10) / 10;
const r2 = (v) => Math.round(v * 100) / 100;
const out = {
  source: '© autorzy OpenStreetMap, licencja ODbL',
  // p = x, z, wysokość główki szyny na zmianę. m = główny, y = bocznica, o = nieużywany, e = sieć trakcyjna, b = most, t = tunel pod inną linią
  tracks: tracks.map((t) => ({ p: t.points.flatMap(([x, z], i) => [r1(x), r1(z), r2(t.y[i])]), ...(t.main && { m: 1 }), ...(t.yard && { y: 1 }), ...(t.old && { o: 1 }), ...(t.wire && { e: 1 }), ...(t.bridge && { b: 1 }), ...(t.tunnel && { t: 1 }) })),
  crossings: crossings.map(({ at, tags }) => [r1(at[0]), r1(at[1]), /half|full|yes|double/.test(tags['crossing:barrier'] ?? '') ? 1 : 0]),
  platforms: platforms.map(({ ref, at }) => ({ ref, p: at.flatMap((q) => q.map(r1)) })),
  stations: stations.map(({ name, at }) => ({ name, x: r1(at[0]), z: r1(at[1]) })),
  routes,
};
writeFileSync('assets/maps/rybnik-rails.json', JSON.stringify(out));
const long = tracks.reduce((sum, t) => sum + (t.points.length - 1) * STEP, 0);
console.log(`tory: ${tracks.length} odcinków, ${(long / 1000).toFixed(1)} km; perony: ${platforms.length}; przejazdy: ${crossings.length}; plik: ${(JSON.stringify(out).length / 1024).toFixed(0)} KB`);
for (const r of routes) console.log(r.name, r.kind, `${r.tracks.length} odcinków, ${r.long} m`, r.stops.map((s) => `${s.name}@${s.s}`).join(', '));
