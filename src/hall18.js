// Klatka Orzepowicka 18A: gdzie są drzwi i gdzie stanie hulajnoga po teleporcie. Same liczby, bez grafiki.
import { closeTo, insidePolygon, slide, toPoints } from './marokoMap.js';

// Te same drzwi rysuje orzepowicka18Model.js. Zasady wchodzenia: atDoor w studio.js.
export const HALL_DOOR = { x: -178.71, z: -95.28, out: [-0.9758, -0.2186], width: 1.7, height: 2.35 };

const ROOM = 1; // tyle metrów wolnego miejsca musi być dookoła
const SEARCH = 60; // tak daleko od kliknięcia szukamy wolnego miejsca (np. po kliknięciu w dach)
const VIEW = 40; // tyle metrów sprawdzamy, żeby nie stanąć przodem do ściany
const WAYS = 16;

const directions = Array.from({ length: WAYS }, (_, i) => (i / WAYS) * Math.PI * 2);

// Najbliższe wolne miejsce do stania albo null (np. za murem miasta).
export function freeSpot({ x, z }, map, walls) {
  const district = toPoints(map.wall);
  if (!insidePolygon(x, z, district)) return null;
  const free = (px, pz) => !closeTo(px, pz, walls, ROOM) && insidePolygon(px, pz, district)
    && !(map.find?.buildings.near(px, pz) ?? map.buildings).some((b) => insidePolygon(px, pz, toPoints(b.p)))
    && !map.parked?.some(car => insidePolygon(px,pz,toPoints(car.p)));
  if (free(x, z)) return { x, z };
  for (let far = 1; far <= SEARCH; far++) {
    for (const angle of directions) {
      const spot = { x: x + Math.cos(angle) * far, z: z + Math.sin(angle) * far };
      if (free(spot.x, spot.z)) return spot;
    }
  }
  return null;
}

// W którą stronę ustawić hulajnogę: tam, gdzie jest najwięcej wolnej drogi.
export function openHeading(spot, walls) {
  const road = (heading) => {
    const [dx, dz] = [-Math.sin(heading), -Math.cos(heading)];
    const end = slide(spot, dx * VIEW, dz * VIEW, walls);
    return (end.x - spot.x) * dx + (end.z - spot.z) * dz;
  };
  return directions.reduce((best, heading) => (road(heading) > road(best) + 0.5 ? heading : best));
}

export function landing(point, map, walls) {
  const spot = freeSpot(point, map, walls);
  return spot && { ...spot, heading: openHeading(spot, walls) };
}
