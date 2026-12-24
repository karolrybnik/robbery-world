// Dane do Blendera. Wymiary z obrysu OSM, okna i oba interaktywne wejścia z gry.
import { readFileSync } from 'node:fs';
import { frontWall, sideWall } from '../src/orzepowicka18.js';
import { frontEdge, lengthOf } from '../src/marokoFacades.js';
import { toPoints } from '../src/marokoMap.js';
import { DOOR } from '../src/studio.js';
import { HALL_DOOR } from '../src/hall18.js';

const map = JSON.parse(readFileSync(new URL('../assets/maps/maroko-nowiny.json', import.meta.url)));
const block = map.buildings.find(b => b.design === 'orzepowicka18');
const ring = toPoints(block.p);
const [right, left] = frontEdge(block, ring);
const width = lengthOf([right, left]);
const depth = lengthOf([left, ring[(ring.indexOf(left) + 1) % ring.length]]);
const at = ({ x, z }) => ((x - left[0]) * (right[0] - left[0]) + (z - left[1]) * (right[1] - left[1])) / width;
console.log(JSON.stringify({
  width, depth, height: block.h, color: block.c, front: frontWall(), sides: sideWall(),
  studio: at(DOOR), hall: at(HALL_DOOR),
}));
