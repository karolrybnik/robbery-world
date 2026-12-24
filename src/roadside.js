// Co leży przy jezdni w jednym kwadracie miasta: krawężniki, kratki ściekowe, studzienki, łaty na asfalcie i chwasty.
// Same liczby, bez grafiki. Nic nie jest losowe: ta sama ulica wygląda tak samo po każdym powrocie.
import { closestOnSegment, insidePolygon, toPoints } from './marokoMap.js';
import { TILE_SIZE } from './rybnikCity.js';

export const KERB = { step: 2, from: 0.065, drainEvery: 24, coverEvery: 46, patchEvery: 31, weedEvery: 9 };
// Na tym kawałku Orzepowickiej krawężniki stawia już estateRoads.js.
const ESTATE = { minX: -300, maxX: -110, minZ: -170, maxZ: 192 };
const inEstate = (road, x, z) => road.n === 'Orzepowicka' && x > ESTATE.minX && x < ESTATE.maxX && z > ESTATE.minZ && z < ESTATE.maxZ;

const chance = (x, z, salt) => {
  const v = Math.sin(x * 12.9898 + z * 78.233 + salt * 37.719) * 43758.5453;
  return v - Math.floor(v);
};
const sameStreet = (a, b) => a === b || Boolean(a.n && a.n === b.n && a.w === b.w);

// roads = wszystkie drogi, które mogą tu przecinać (całe, przed podziałem na kwadraty), tile = { x, z } środek kwadratu,
// holes = miejsca bez krawężnika (parkingi), drives = podjazdy, przy których krawężnik jest obniżony.
export function roadside(roads, tile, { holes = [], drives = [] } = {}) {
  const found = { kerbs: [], drains: [], covers: [], patches: [], weeds: [] };
  const segments = roads.flatMap((road) => {
    const points = toPoints(road.p);
    return points.slice(1).map((b, i) => ({ a: points[i], b, road }));
  });
  const inTile = ({ a, b }) => Math.abs((a[0] + b[0]) / 2 - tile.x) <= TILE_SIZE / 2 && Math.abs((a[1] + b[1]) / 2 - tile.z) <= TILE_SIZE / 2;

  for (const segment of segments) {
    const { a, b, road } = segment;
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (road.t !== 'road' || length < 1 || !inTile(segment)) continue;
    const [c, s] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    const at = (d, offset) => [a[0] + c * d - s * offset, a[1] + s * d + c * offset];
    const close = segments.filter((other) => other !== segment
      && Math.max(other.a[0], other.b[0]) > Math.min(a[0], b[0]) - 12 && Math.min(other.a[0], other.b[0]) < Math.max(a[0], b[0]) + 12
      && Math.max(other.a[1], other.b[1]) > Math.min(a[1], b[1]) - 12 && Math.min(other.a[1], other.b[1]) < Math.max(a[1], b[1]) + 12
      && !(other.road.t === 'path' && Math.abs(c * (other.b[0] - other.a[0]) + s * (other.b[1] - other.a[1])) > 0.9 * Math.hypot(other.b[0] - other.a[0], other.b[1] - other.a[1])));
    const onOther = (x, z, margin) => close.some((other) => {
      const p = closestOnSegment(x, z, ...other.a, ...other.b);
      return Math.hypot(p.x - x, p.z - z) < other.road.w / 2 + (sameStreet(other.road, road) ? 0.04 : margin);
    });
    const angle = Math.atan2(s, c);
    const count = Math.max(1, Math.round(length / KERB.step));
    const step = length / count;
    for (const side of [-1, 1]) {
      const offset = side * (road.w / 2 + KERB.from);
      for (let i = 0; i < count; i++) {
        const d = step * (i + 0.5);
        const [x, z] = at(d, offset);
        const [ox, oz] = at(d, offset + side * 0.9);
        if (inEstate(road, x, z) || onOther(x, z, 0.65) || holes.some((ring) => insidePolygon(ox, oz, ring))) continue;
        const low = drives.some((ring) => insidePolygon(ox, oz, ring));
        found.kerbs.push({ a: at(step * i, offset), b: at(step * (i + 1), offset), side, low, tone: Math.floor(chance(x, z, 1) * 4) });
        if (!low && chance(x, z, 2) < step / KERB.drainEvery) {
          const [dx, dz] = at(d, offset - side * 0.36);
          found.drains.push({ x: dx, z: dz, angle });
        }
        if (!low && chance(x, z, 3) < step / KERB.weedEvery) {
          const [wx, wz] = at(d, offset + side * (0.12 + chance(x, z, 4) * 0.1));
          found.weeds.push({ x: wx, z: wz, size: 0.16 + chance(x, z, 5) * 0.2, angle: chance(x, z, 6) * 6.28 });
        }
      }
    }
    // Studzienki i łaty leżą na jezdni, więc tylko tam, gdzie nie wchodzą na skrzyżowanie.
    const lay = (list, every, salt, make) => {
      for (let i = 0; i < Math.ceil(length / 8); i++) {
        const d = Math.min(length - 0.5, i * 8 + chance(a[0] + i, a[1], salt) * 8);
        if (d < 0.5 || chance(a[0] - i, b[1], salt + 1) > Math.min(8, length) / every) continue;
        const [x, z] = at(d, (chance(a[1], b[0] + i, salt + 2) - 0.5) * (road.w - 2.2));
        if (!inEstate(road, x, z) && !onOther(x, z, 1)) list.push({ x, z, angle, ...make(x, z) });
      }
    };
    lay(found.covers, KERB.coverEvery, 10, () => ({}));
    lay(found.patches, KERB.patchEvery, 20, (x, z) => ({ length: 0.9 + chance(x, z, 23) * 3.4, width: 0.6 + chance(x, z, 24) * 1.1, tone: chance(x, z, 25) }));
  }
  return found;
}
