// Burzenie jednego domu bazooką: ile trafień wytrzyma, w co trafia rakieta i jak spada każdy kawałek. Same liczby, bez grafiki.
import { boxOf } from './grid.js';
import { closestOnSegment, insidePolygon, toPoints } from './marokoMap.js';

export const FELL = { pull: 7.5, block: 3.1, floor: 2.9, wall: 0.2, slabs: 900, hole: 1.9, creak: 0.5 };
const NICHE = { least: 0.03, most: 2 }; // metry: płytszej wnęki beton nie zasłania, a głębiej jest już wnętrze domu
const ROOF = 1.5; // tyle metrów nad ścianami domku sięga jeszcze dach

// Te budynki mają własne wnętrza albo misje, więc zostają całe.
export const canFell = (b) => !b.closed && !b.truck && !b.church && !b.felled && b.design !== 'orzepowicka18';
export const hitsFor = (h) => (h < 9 ? 1 : h < 22 ? 2 : 3);

// Stałe "losowe" liczby 0..1 z miejsca kawałka, dzięki temu wszystko, co jest obok siebie, spada razem.
export function chance(x, y, z, salt = 0) {
  const v = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + salt * 11.13) * 43758.5453;
  return v - Math.floor(v);
}

// Kontury domów stojących tuż obok b.
export function ringsNear(map, b) {
  const { minX, maxX, minZ, maxZ } = boxOf(b.p);
  return map.find.buildings.inBox({ minX: minX - 3, maxX: maxX + 3, minZ: minZ - 3, maxZ: maxZ + 3 }).filter((other) => other !== b).map((other) => toPoints(other.p));
}

export const ringMiddle = (ring) => {
  const [x, z] = ring.reduce(([sx, sz], [px, pz]) => [sx + px, sz + pz], [0, 0]);
  return { x: x / ring.length, z: z / ring.length };
};
export function toRing(x, z, ring) { // metry do ściany, w środku ujemne
  let best = Infinity;
  ring.forEach(([ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % ring.length];
    const c = closestOnSegment(x, z, ax, az, bx, bz);
    best = Math.min(best, Math.hypot(x - c.x, z - c.z));
  });
  return insidePolygon(x, z, ring) ? -best : best;
}

// Pierwszy dom na drodze rakiety: { b, distance } albo null. sizeOf(b) = { base: na jakiej wysokości stoi, h: jaki jest wysoki }.
export function rayHouse(from, dir, range, buildings, sizeOf) {
  let best = null;
  const offer = (b, t) => { if (t > 0.3 && t < (best?.distance ?? range)) best = { b, distance: t }; };
  for (const b of buildings) {
    const ring = toPoints(b.p);
    const { base, h } = sizeOf(b);
    const top = base + h + (b.k === 'house' ? ROOF : 0);
    if (from.y < top && insidePolygon(from.x, from.z, ring)) continue; // strzelamy ze środka tego domu
    ring.forEach(([ax, az], i) => {
      const [bx, bz] = ring[(i + 1) % ring.length];
      const [ex, ez] = [bx - ax, bz - az];
      const cross = dir.x * ez - dir.z * ex;
      if (Math.abs(cross) < 1e-9) return;
      const t = ((ax - from.x) * ez - (az - from.z) * ex) / cross;
      const k = ((ax - from.x) * dir.z - (az - from.z) * dir.x) / cross;
      const y = from.y + dir.y * t;
      if (k >= 0 && k <= 1 && y > base - 2 && y < top) offer(b, t);
    });
    if (dir.y < -1e-6 && from.y > top) { // z góry w dach
      const t = (top - from.y) / dir.y;
      if (insidePolygon(from.x + dir.x * t, from.z + dir.z * t, ring)) offer(b, t);
    }
  }
  return best;
}

export const pileHeight = (h) => Math.max(0.8, Math.min(4.4, 0.5 + h * 0.105)); // jak wysoka jest sterta gruzu
export const reachOf = (h) => 3.5 + Math.min(6, h * 0.16); // tyle metrów od ściany gruz jeszcze przygniata
export const fallTime = (h) => Math.sqrt((2 * h) / FELL.pull) + 0.9; // sekundy, aż spadnie wszystko

// Dokąd spada kawałek. p = jego środek [x, y nad ziemią, z], wall = [nx, nz] dla ściany albo null dla stropu.
// Zwraca { shift: [dx, ile w dół, dz, opóźnienie], spin: [oś razy kąt] }.
export function fallOf([x, y, z], wall, { ring, middle, h, hit, dir, groundUnder }) {
  const r = (salt) => chance(Math.round(x * 2), Math.round(y * 2), Math.round(z * 2), salt);
  const up = Math.max(0, Math.min(1, y / h));
  const [ox, oz] = [x - middle.x, z - middle.z];
  const out = Math.hypot(ox, oz) || 1;
  const big = Math.min(1.7, 0.45 + h / 22);
  const spread = (wall ? 0.4 + 4.2 * r(1) ** 2 : 2.2 * r(1) ** 2 - 0.4) * (0.35 + 0.65 * up) * big;
  const lean = -up * h * 0.07; // przechyla się w stronę dziury, czyli tam, skąd strzelano
  const dx = (ox / out) * spread + dir.x * lean + (r(2) - 0.5) * 1.2;
  const dz = (oz / out) * spread + dir.z * lean + (r(3) - 0.5) * 1.2;
  const inside = Math.max(0, Math.min(1, (3 - toRing(x + dx, z + dz, ring)) / 6)); // sterta jest najwyższa w środku, a na brzegach znika
  const rest = groundUnder(x + dx, z + dz) + pileHeight(h) * inside * (0.12 + 0.88 * up * (0.55 + 0.45 * r(4))) + (wall ? 0.1 : 0.14);
  const late = 0.16 * r(5) + 0.3 * Math.min(1, Math.hypot(x - hit.x, z - hit.z) / 45);
  const drop = Math.max(0, y - rest);
  if (wall) { // ściana kładzie się na płask, przeważnie na zewnątrz
    const angle = (r(6) < 0.72 ? 1 : -1) * (1.15 + 0.6 * r(7)) * Math.min(1, drop / 1.5 + 0.25);
    return { shift: [dx, y - rest, dz, late], spin: [wall[1] * angle, (r(8) - 0.5) * 0.9, -wall[0] * angle] };
  }
  const turn = r(6) * Math.PI * 2;
  const tilt = 0.12 + 0.5 * r(7) ** 2;
  return { shift: [dx, y - rest, dz, late], spin: [Math.cos(turn) * tilt, (r(8) - 0.5) * 0.7, Math.sin(turn) * tilt] };
}

// Podział domu na pola ścian: każda ściana ma count pól wzdłuż i floors pięter.
function gridOf(ring, h) {
  const floors = Math.max(1, Math.round(h / FELL.floor));
  const step = h / floors;
  const sides = ring.map(([ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % ring.length];
    const length = Math.hypot(bx - ax, bz - az) || 1e-6;
    return { ax, az, length, dx: (bx - ax) / length, dz: (bz - az) / length, count: Math.max(1, Math.round(length / FELL.block)) };
  });
  return { sides, floors, step, floorOf: (y) => Math.max(0, Math.min(floors - 1, Math.floor(y / step))) };
}

// Wnęki elewacji (loggie, witryny): deep = Map "ściana,pole,piętro" → ile metrów w głąb domu sięga tam elewacja.
// face ogląda jeden jej trójkąt: position[t...t+8] = jego rogi, base = poziom domu, nx i nz = w którą stronę patrzy.
export function createNiches(ring, h) {
  const { sides, floorOf } = gridOf(ring, h);
  const deep = new Map();
  function face(position, t, base, nx, nz) {
    sides.forEach(({ ax, az, length, dx, dz, count }, i) => {
      if (nx * dz - nz * dx < 0.9) return; // patrzy w inną stronę niż ta ściana
      let [s0, s1, y0, y1, far] = [Infinity, -Infinity, Infinity, -Infinity, 0];
      for (let n = t; n < t + 9; n += 3) {
        const [x, y, z] = [position[n] - ax, position[n + 1] - base, position[n + 2] - az];
        const s = x * dx + z * dz;
        [s0, s1, y0, y1] = [Math.min(s0, s), Math.max(s1, s), Math.min(y0, y), Math.max(y1, y)];
        far = Math.max(far, z * dx - x * dz);
      }
      if (far < NICHE.least || far > NICHE.most || s1 < 0.05 || s0 > length - 0.05 || y1 < 0 || y0 > h - 0.05) return;
      const cell = (s) => Math.max(0, Math.min(count - 1, Math.floor((s / length) * count)));
      for (let k = cell(s0 + 0.02); k <= cell(s1 - 0.02); k++) for (let floor = floorOf(y0 + 0.02); floor <= floorOf(y1 - 0.02); floor++) {
        const key = `${i},${k},${floor}`;
        deep.set(key, Math.max(deep.get(key) ?? 0, far));
      }
    });
  }
  return { deep, face };
}

// Betonowe kawałki, z których "zbudowany" jest dom: grubość ścian, stropy na każdym piętrze i drobny gruz w środku.
// Kawałek: { at: [x, y, z], size: [długość, wysokość, grubość], turn (obrót), wall: [nx, nz] | null, tone: 'wall' | 'slab' | 'bit' | 'rod' }.
// blockAt(x, y, z, top) = kawałek, z którym spada to miejsce elewacji albo (top) dachu.
// niches = wynik createNiches: beton stoi za wnękami, a nie przed nimi.
export function innards(ring, h, niches = new Map()) {
  const [walls, slabs, bits] = [new Map(), new Map(), []];
  const { sides, floors, step, floorOf } = gridOf(ring, h);
  const deepest = Math.max(0, ...niches.values());
  sides.forEach(({ ax, az, length, dx, dz, count }, i) => {
    if (length < 0.4) return;
    const wall = [dz, -dx]; // na zewnątrz
    for (let k = 0; k < count; k++) for (let floor = 0; floor < floors; floor++) {
      const key = `${i},${k},${floor}`;
      const [from, to] = [Math.max(0.05, (k * length) / count), Math.min(length - 0.05, ((k + 1) * length) / count)]; // na rogu nie wychodzi przez sąsiednią ścianę
      const s = (from + to) / 2;
      const deep = FELL.wall / 2 + 0.05 + (niches.get(key) ?? 0);
      walls.set(key, { at: [ax + dx * s - wall[0] * deep, (floor + 0.5) * step, az + dz * s - wall[1] * deep], size: [to - from, step, FELL.wall], turn: Math.atan2(-dz, dx), wall, tone: 'wall' });
    }
  });

  // Stropy leżą równo z najdłuższą ścianą: u = wzdłuż niej, v = w poprzek.
  const { dx: ux, dz: uz } = sides.reduce((best, side) => (side.length > best.length ? side : best));
  const local = (x, z) => [x * ux + z * uz, z * ux - x * uz];
  const world = (u, v) => [u * ux - v * uz, u * uz + v * ux];
  const box = boxOf(ring.flatMap(([x, z]) => local(x, z)));
  for (const [min, max] of [['minX', 'maxX'], ['minZ', 'maxZ']]) {
    const inset = Math.min(deepest, (box[max] - box[min]) / 4);
    box[min] += inset;
    box[max] -= inset;
  }
  const [wide, long] = [box.maxX - box.minX, box.maxZ - box.minZ];
  const cell = Math.max(FELL.block, Math.sqrt((wide * long * floors) / FELL.slabs));
  const [nx, nz] = [Math.max(1, Math.round(wide / cell)), Math.max(1, Math.round(long / cell))];
  const [sx, sz] = [wide / nx, long / nz];
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const [u, v] = [box.minX + (i + 0.5) * sx, box.minZ + (j + 0.5) * sz];
    const [x, z] = world(u, v);
    if (toRing(x, z, ring) > -Math.min(sx, sz) * 0.42) continue;
    for (let floor = 1; floor <= floors; floor++) slabs.set(`${i},${j},${floor}`, { at: [x, floor * step - 0.16, z], size: [sx, 0.2, sz], turn: Math.atan2(-uz, ux), wall: null, tone: 'slab' });
    for (let n = 0; n < Math.min(6, floors + 3); n++) {
      const r = (salt) => chance(i, n, j, salt);
      const size = 0.25 + 0.75 * r(1) ** 2;
      const [bx, bz] = world(u + (r(2) - 0.5) * sx, v + (r(4) - 0.5) * sz);
      const at = [bx, (0.15 + 0.8 * r(3)) * h, bz];
      if (toRing(bx, bz, ring) > -0.6 - deepest) continue;
      bits.push(r(5) < 0.24
        ? { at, size: [0.035, 0.9 + 1.6 * r(6), 0.035], turn: r(7) * 6.28, wall: null, tone: 'rod' }
        : { at, size: [size, size * (0.4 + 0.5 * r(6)), size * (0.6 + 0.5 * r(8))], turn: r(7) * 6.28, wall: null, tone: 'bit' });
    }
  }

  const eaves = new Map(); // brzeg dachu nad ścianą kładzie się płasko, a nie razem z nią
  const above = new Map(); // wieża, komin i wszystko, co wystaje wysoko nad dach
  function blockAt(x, y, z, top = false) {
    if (y > h + 2.5) {
      const cell = [x / 2.6, y / 2.6, z / 2.6].map(Math.floor);
      if (!above.has(cell.join())) above.set(cell.join(), { at: cell.map((n) => (n + 0.5) * 2.6), wall: null });
      return above.get(cell.join());
    }
    let best = null;
    sides.forEach(({ ax, az, length, dx, dz, count }, i) => {
      if (length < 0.4) return;
      const along = Math.max(0, Math.min(length, (x - ax) * dx + (z - az) * dz));
      const far = Math.hypot(x - ax - dx * along, z - az - dz * along);
      if (far < (best?.far ?? Infinity)) best = { far, key: `${i},${Math.min(count - 1, Math.floor((along / length) * count))},${floorOf(y)}` };
    });
    const [u, v] = local(x, z);
    const [i, j] = [Math.floor((u - box.minX) / sx), Math.floor((v - box.minZ) / sz)];
    const slab = (top || best.far > 0.45) && insidePolygon(x, z, ring) && slabs.get(`${i},${j},${Math.min(floors, floorOf(y) + 1)}`);
    if (slab || !top) return slab || walls.get(best.key);
    if (!eaves.has(best.key)) eaves.set(best.key, { ...walls.get(best.key), wall: null });
    return eaves.get(best.key);
  }
  return { list: [...walls.values(), ...slabs.values(), ...bits], blockAt };
}
