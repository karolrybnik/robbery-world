// Które ściany w centrum mają na parterze sklepy i gdzie stoją ogródki kawiarniane. Same liczby, bez zapisu do plików.
// Szyldy są ogólne albo wymyślone: prawdziwych sklepów nie ma w danych mapy.
import { boxOf, createGrid } from '../src/grid.js';
import { closestOnSegment, insidePolygon, signedArea, toPoints } from '../src/marokoMap.js';
import { placeKind } from '../src/mallPlan.js';
import { groundLevel, isCafe, shopCount } from '../src/shopPlan.js';

const CENTER = { x: 1455, z: 440, far: 330 }; // Rynek i ulice dookoła
const BUSY = ['Bolesława Chrobrego', 'Miejska', 'Generała Józefa Hallera', 'Raciborska', '3 Maja', 'Plac Wolności', 'Gliwicka', 'Łony', 'Pocztowa', 'Rudzka', 'Tadeusza Kościuszki', 'Powstańców Śląskich'];
const SHORTEST = 5.5; // krótsza ściana nie mieści sklepu z drzwiami
const UNEVEN = 1; // na bardziej pochyłej ziemi (metry) próg wisiałby w powietrzu

const inCenter = (x, z) => Math.hypot(x - CENTER.x, z - CENTER.z) < CENTER.far;

// Ulice, przy których są sklepy: główne ulice centrum i szerokie deptaki. Chrobrego ma sklepy na całej długości.
function shoppingStreets(roads) {
  return roads.flatMap((r) => {
    const walk = r.t === 'path' && r.w >= 4;
    const main = r.t === 'road' && BUSY.includes(r.n);
    if (!walk && !main) return [];
    const p = toPoints(r.p);
    return p.slice(1).map((b, i) => ({ a: p[i], b, w: r.w, walk, all: r.n === BUSY[0] })).filter(({ a, all }) => all || inCenter(...a));
  });
}

// Zwraca [{ b, edge, a, c, out, start, square }]. out = kierunek od ściany, start = numer pierwszego sklepu (od niego zależy szyld).
export function shopWalls(city, terrainAt) {
  const streets = createGrid(shoppingStreets(city.roads), ({ a, b }) => boxOf([...a, ...b]), 40);
  const squares = city.squares.map(toPoints).filter((ring) => Math.abs(signedArea(ring)) > 250 && inCenter(...ring[0]));
  const walls = [];
  for (const b of city.buildings) {
    if (!['house', 'block', 'shop'].includes(b.k) || b.sign || b.photo || b.design || b.t || b.h < 5.5) continue;
    let ring = toPoints(b.p);
    if (placeKind(b, ring)) continue;
    const found = [];
    ring.forEach((a, edge) => {
      const c = ring[(edge + 1) % ring.length];
      const length = Math.hypot(c[0] - a[0], c[1] - a[1]);
      if (length < SHORTEST) return;
      const out = [(c[1] - a[1]) / length, -(c[0] - a[0]) / length];
      const [x, z] = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
      const square = squares.some((s) => [2.5, 6].some((d) => insidePolygon(x + out[0] * d, z + out[1] * d, s)));
      const street = square || streets.near(x, z, 16).some((s) => {
        const p = closestOnSegment(x, z, ...s.a, ...s.b);
        const [dx, dz] = [p.x - x, p.z - z];
        const far = Math.hypot(dx, dz);
        return far < s.w / 2 + (s.walk ? 5 : 8.5) && far > 0.5 && (dx * out[0] + dz * out[1]) / far > 0.9;
      });
      if (!street) return;
      const blocked = city.find.buildings.near(x + out[0] * 2, z + out[1] * 2, 1).some((o) => o !== b && insidePolygon(x + out[0] * 1.6, z + out[1] * 1.6, toPoints(o.p)));
      if (!blocked) found.push({ b, edge, a, c, out, square, length });
    });
    // Najdłuższa ściana wyznacza poziom progu. Druga dostaje sklepy, tylko gdy ziemia przed nią jest na podobnej wysokości.
    const fits = (list) => {
      const base = groundLevel(ring, list.map(({ edge }) => [edge]), terrainAt);
      return list.every(({ a, c }) => [a, c].every(([x, z]) => base - terrainAt(x, z) < UNEVEN));
    };
    const kept = [];
    for (const wall of found.sort((p, q) => q.length - p.length)) if (fits([...kept, wall])) kept.push(wall);
    walls.push(...kept);
  }
  // Kolejność według miejsca, żeby sąsiednie sklepy miały kolejne numery, czyli różne szyldy.
  walls.sort((p, q) => Math.round(p.a[0] / 40) - Math.round(q.a[0] / 40) || p.a[1] - q.a[1]);
  let start = 0;
  return walls.map((wall) => {
    const row = { ...wall, start };
    start += shopCount(Math.hypot(wall.c[0] - wall.a[0], wall.c[1] - wall.a[1]));
    return row;
  });
}

// Stoliki pod parasolami: na placach w grupach po sześć, a przy deptaku rząd przed każdą kawiarnią. look = kolor parasola.
export function gardenTables(city, walls) {
  const tables = [];
  const put = (x, z, a, look) => tables.push({ x, z, a, look });
  for (const ring of city.squares.map(toPoints).filter((s) => Math.abs(signedArea(s)) > 2500 && inCenter(...s[0]))) {
    const side = Math.sign(signedArea(ring));
    let next = 9;
    let group = 0;
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length];
      const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const [c, s] = [(q[0] - p[0]) / length, (q[1] - p[1]) / length];
      for (; next < length - 6; next += 19, group++) {
        for (const along of [-2.8, 0, 2.8]) {
          for (const away of [2.6, 5.4]) put(p[0] + c * (next + along) - s * side * away, p[1] + s * (next + along) + c * side * away, Math.atan2(s, c), group % 3);
        }
      }
      next = Math.max(9, next - length);
    });
  }
  for (const { a, c, out, start } of walls) {
    const length = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const count = shopCount(length);
    for (let i = 0; i < count; i++) {
      if (!isCafe(start + i)) continue;
      for (const t of [0.22, 0.78]) {
        const s = (i + t) / count;
        put(a[0] + (c[0] - a[0]) * s + out[0] * 2.1, a[1] + (c[1] - a[1]) * s + out[1] * 2.1, Math.atan2(c[1] - a[1], c[0] - a[0]), (start + i) % 3);
      }
    }
  }
  return tables;
}

// Słupy ogłoszeniowe przy deptakach i billboardy przy głównych drogach. look = numer pierwszego plakatu.
export function boards(city) {
  const list = [];
  const spaced = (x, z, kind, gap) => !list.some((o) => o.kind === kind && Math.hypot(o.x - x, o.z - z) < gap);
  for (const road of city.roads) {
    const walk = road.t === 'path' && road.w >= 4;
    const main = road.t === 'road' && road.w >= 7;
    const p = toPoints(road.p);
    if (!(walk && inCenter(...p[0])) && !(main && Math.hypot(p[0][0] - CENTER.x, p[0][1] - CENTER.z) < 2600)) continue;
    const [kind, gap, away, r] = walk ? ['pillar', 75, road.w / 2 + 1, 0.75] : ['billboard', 560, road.w / 2 + 6, 2.8];
    for (let i = 1; i < p.length; i++) {
      const [x, z] = [(p[i][0] + p[i - 1][0]) / 2, (p[i][1] + p[i - 1][1]) / 2];
      const length = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
      if (length < 9) continue;
      const a = Math.atan2(p[i][1] - p[i - 1][1], p[i][0] - p[i - 1][0]);
      const spot = { x: x - Math.sin(a) * away, z: z + Math.cos(a) * away };
      if (spaced(spot.x, spot.z, kind, gap)) list.push({ kind, ...spot, a, r, look: list.length % 3 });
    }
  }
  return list;
}
