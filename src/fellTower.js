// Komin albo chłodnia elektrowni po trafieniu z bazooki: prawdziwy model (powerPlant.js) złożony z kawałków, które potem padają. Liczby: towerPlan.js.
import { concreteOf, fallsOf, loosen } from './fellCut.js';
import { insidePolygon, toPoints } from './marokoMap.js';
import { terrainAt } from './terrain.js';
import { TOWER, toppleOf, toppleTime, towerBlocks, trailOf, wayOf } from './towerPlan.js';

const SOOT = 0x6b655d; // beton od środka, okopcony

// Jak padnie wieża tower stojąca na mapie jako budynek b. hit = gdzie trafiła rakieta, dir = skąd leciała.
// local = to samo licząc od środka wieży, bo jej kawałki stoją w grupie modelu i razem z nim widać je z daleka.
export function towerPlan(b, tower, hit, dir, game) {
  const { shape, spot } = tower;
  const ring = toPoints(b.p);
  const groundUnder = (x, z) => terrainAt(x + spot.x, z + spot.z) - spot.y;
  const local = { shape, base: 0, h: shape.h, middle: { x: 0, z: 0 }, ring: ring.map(([x, z]) => [x - spot.x, z - spot.z]), hit: { x: hit.x - spot.x, z: hit.z - spot.z }, dir, groundUnder };
  const plan = { tower, local, ring, base: spot.y, h: shape.h, top: shape.h, middle: { x: spot.x, z: spot.z } };
  if (shape.kind !== 'chimney') return plan;
  const near = game.map.find.buildings.near(spot.x, spot.z, shape.h + 20).filter((other) => other !== b);
  const way = wayOf(tower, game.player, near);
  const trail = trailOf(tower, way);
  const under = near.map((other) => ({ ring: toPoints(other.p), h: other.h })).filter((other) => other.ring.some(([x, z]) => insidePolygon(x, z, trail)));
  const floorUnder = (x, z) => groundUnder(x, z) + (under.find((other) => insidePolygon(x + spot.x, z + spot.z, other.ring))?.h ?? 0); // gruz zostaje na dachach
  Object.assign(local, { way, floorUnder, fall: toppleOf });
  return { ...plan, way, trail, time: toppleTime(shape.h) };
}

// Wieża z kawałków, po jednym materiale, jak houseBody: beton pod spodem, a na nim pomalowana powłoka.
export function* towerBody({ tower: { shape, shell, lining }, local }) {
  const { list, blockAt } = towerBlocks(shape);
  const fallFor = fallsOf(local);
  yield { mesh: { material: lining }, soup: concreteOf(list, 0, SOOT, fallFor) };
  const { position, normal, uv } = shell.geometry.toNonIndexed().attributes;
  const soup = { sizes: { position: 3, normal: 3, uv: 2 }, data: { position: Array.from(position.array), normal: Array.from(normal.array), uv: Array.from(uv.array) } };
  const isSide = (corners) => Math.abs(corners[0].normal[1]) < 0.9; // bez denka: komin jest w środku pusty
  yield { mesh: shell, soup: loosen(soup, () => TOWER.block * 1.2, (x, y, z) => fallFor(blockAt(x, y, z)), isSide) };
}
