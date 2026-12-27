// Kominy i chłodnie elektrowni trafione z bazooki: jaki mają kształt, w co trafia rakieta, na jakie kawałki pękają i dokąd padają.
// Same liczby, bez grafiki. Komin przewraca się cały jak drzewo, a chłodnia siada w miejscu jak dom (fallOf w fellPlan.js).
// Wieża (tower) = { shape: { kind, wide, h }, spot: { x, y, z } } z powerPlant.js.
import { chance } from './fellPlan.js';
import { insidePolygon, toPoints } from './marokoMap.js';

export const TOWER = {
  block: 5, thick: 0.5, // metry: wysokość kawałka i grubość betonu
  hole: 2.2, // tyle razy większa dziura niż w domu
  skin: 8, // chłodnia zwęża się ku górze, więc ściana z mapy jest o tyle bliżej niż beton
  stump: 7, // z komina zostaje poszarpany kikut
  crush: 1.5, // tyle sekund rozsypuje się leżący komin
  reach: 13, // tyle metrów od jego brzegu przygniata
};
const STAYS = 1e6; // kikut nigdy nie zaczyna spadać
const STEP = 0.5;

// Promień na wysokości y. Chłodnia to hiperboloida: szeroka na dole, najwęższa na trzech czwartych wysokości.
export function radiusAt({ kind, wide, h }, y) {
  const t = Math.max(0, Math.min(1, y / h));
  if (kind === 'chimney') return wide * (0.5 - 0.23 * t);
  return (wide / 2) * (0.6 + (t < 0.76 ? 0.4 * ((0.76 - t) / 0.76) ** 2 : 1.1 * (t - 0.76) ** 2));
}

// Po ilu metrach rakieta uderza w wieżę (Infinity = przelatuje obok).
export function rayTower(from, dir, range, { shape, spot }) {
  const inside = (t) => {
    const y = from.y + dir.y * t - spot.y;
    return y > -1 && y < shape.h && Math.hypot(from.x + dir.x * t - spot.x, from.z + dir.z * t - spot.z) < radiusAt(shape, y);
  };
  if (inside(0)) return Infinity;
  for (let t = STEP; t <= range; t += STEP) {
    if (!inside(t)) continue;
    let [out, hit] = [t - STEP, t];
    for (let i = 0; i < 10; i++) {
      const half = (out + hit) / 2;
      if (inside(half)) hit = half;
      else out = half;
    }
    return hit;
  }
  return Infinity;
}

export const toppleTime = (h) => 0.52 * Math.sqrt(h); // tyle sekund komin leci na ziemię

// Gdzie położy się komin przewrócony w stronę way = { x, z }: cztery rogi pasa gruzu.
export function trailOf({ shape, spot }, way) {
  const corner = (along, side) => [spot.x + way.x * along - way.z * side, spot.z + way.z * along + way.x * side];
  const [low, high] = [radiusAt(shape, 0), radiusAt(shape, shape.h)];
  return [corner(0, -low), corner(shape.h, -high), corner(shape.h, high), corner(0, low)];
}

// W którą stronę ma się przewrócić: tam, gdzie stoi najmniej budynków, najlepiej bokiem do gracza i nigdy na niego.
export function wayOf(tower, player, buildings) {
  const [px, pz] = [player.x - tower.spot.x, player.z - tower.spot.z];
  const far = Math.hypot(px, pz) || 1;
  let best = null;
  for (let i = 0; i < 24; i++) {
    const way = { x: Math.sin((i / 12) * Math.PI), z: Math.cos((i / 12) * Math.PI) };
    const trail = trailOf(tower, way);
    const hits = buildings.filter((b) => toPoints(b.p).some(([x, z]) => insidePolygon(x, z, trail))).length;
    const toward = (way.x * px + way.z * pz) / far;
    const cost = hits + 3 * Math.abs(toward) + (toward > 0.5 ? 100 : 0);
    if (cost < (best?.cost ?? Infinity)) best = { way, cost };
  }
  return best.way;
}

// Betonowe kawałki wieży, ułożone jak cegły. Kawałek jak w innards (fellPlan.js), środek wieży = 0, 0. blockAt = z którym kawałkiem spada to miejsce.
export function towerBlocks(shape) {
  const rows = Math.max(1, Math.round(shape.h / TOWER.block));
  const step = shape.h / rows;
  const columns = Math.max(6, Math.round((2 * Math.PI * radiusAt(shape, shape.h / 2)) / TOWER.block));
  const slice = (2 * Math.PI) / columns;
  const blocks = Array.from({ length: rows }, (_, row) => Array.from({ length: columns }, (__, column) => {
    const turn = (column + 0.5 + (row % 2) / 2) * slice;
    const wall = [Math.sin(turn), Math.cos(turn)];
    const deep = Math.min(radiusAt(shape, row * step), radiusAt(shape, (row + 1) * step)) * Math.cos(slice / 2) - 0.15; // schowany tuż pod powłoką
    const middle = deep - TOWER.thick / 2;
    return { at: [wall[0] * middle, (row + 0.5) * step, wall[1] * middle], size: [2 * deep * Math.tan(slice / 2), step, TOWER.thick], turn, wall, tone: 'wall' };
  }));
  return {
    list: blocks.flat(),
    blockAt(x, y, z) {
      const row = Math.max(0, Math.min(rows - 1, Math.floor(y / step)));
      const column = Math.floor(Math.atan2(x, z) / slice - (row % 2) / 2);
      return blocks[row][((column % columns) + columns) % columns];
    },
  };
}

// Dokąd leci kawałek przewracającego się komina. floorUnder(x, z) = na jakiej wysokości nad stopą komina jest tam ziemia albo dach.
// Cały komin obraca karta graficzna (fellShader.js), a stąd ma: shift [rozrzut x, na jakiej wysokości leży, rozrzut z, opóźnienie] i spin, który kładzie kawałek na płask.
export function toppleOf([x, y, z], wall, { shape, way, floorUnder }) {
  const r = (salt) => chance(Math.round(x * 2), Math.round(y * 2), Math.round(z * 2), salt);
  if (y < TOWER.stump * (0.5 + r(9))) return { shift: [0, 0, 0, STAYS], spin: [0, 0, 0] };
  const side = z * way.x - x * way.z; // ile metrów w bok od osi komina
  const [aside, along] = [side * 0.5 * r(1) + (r(4) - 0.5) * 2, (r(2) - 0.5) * 6];
  const [dx, dz] = [way.x * along - way.z * aside, way.z * along + way.x * aside];
  const heap = 0.25 + 2 * r(3) * Math.max(0, 1 - (side / radiusAt(shape, y)) ** 2); // sterta jest najwyższa pośrodku
  const rest = floorUnder(way.x * y - way.z * side + dx, way.z * y + way.x * side + dz) + heap;
  const [ahead, beside] = [wall[0] * way.x + wall[1] * way.z, wall[1] * way.x - wall[0] * way.z]; // jak kawałek patrzył, gdy komin stał
  const flat = Math.acos(Math.min(1, Math.abs(ahead))) * Math.sign(beside * ahead || 1);
  const tilt = (salt) => (r(salt) - 0.5) * 0.45;
  return {
    shift: [dx, rest, dz, 0.02 * toppleTime(shape.h) * (y / shape.h) ** 2], // czubek trochę się spóźnia
    spin: [way.x * flat + tilt(5), tilt(6), way.z * flat + tilt(7)],
  };
}
