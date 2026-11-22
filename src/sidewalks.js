// Chodniki, po których chodzą przechodnie: w naszym mieście i w Fortunie. Bez grafiki.
// Linia chodnika: { axis, at, from, to, area }. from/to = gdzie się zaczyna i kończy, area = 'city' albo 'fortuna'.
import { ROADS, CITY_HALF } from './layout.js';
import { FORTUNA_ROADS } from './fortuna.js';

// Środek chodnika: między krawędzią ulicy (4 m) a budynkami (7 m), z dala od latarni (5,6 m).
const LINE_OFFSET = 6.4;
const EDGE = CITY_HALF - 3;

function linesAlong(road, from, to, area) {
  return [-LINE_OFFSET, LINE_OFFSET].map((offset) => ({ axis: road.axis, at: road.at + offset, from, to, area }));
}

// Linie w naszym mieście (po dwie wzdłuż każdej ulicy).
export const SIDEWALK_LINES = ROADS.flatMap((road) => linesAlong(road, -EDGE, EDGE, 'city'));
// Linie w Fortunie (tylko w środku jej muru).
export const FORTUNA_LINES = FORTUNA_ROADS.flatMap((road) => linesAlong(road, road.from + 3, road.to - 3, 'fortuna'));
const ALL_LINES = [...SIDEWALK_LINES, ...FORTUNA_LINES];

// Linie z tej samej części świata co linia "line".
export function linesOf(line) {
  return line?.area === 'fortuna' ? FORTUNA_LINES : SIDEWALK_LINES;
}

export function pointOnLine(line, rng) {
  const s = line.from + rng() * (line.to - line.from);
  return line.axis === 'x' ? { x: s, z: line.at } : { x: line.at, z: s };
}

// Odległość od linii (z jej końcami, więc chodnik w Fortunie jest daleko od naszego miasta).
function distanceToLine(line, x, z) {
  const [across, along] = line.axis === 'x' ? [z, x] : [x, z];
  const beyond = Math.max(0, line.from - along, along - line.to);
  return Math.hypot(across - line.at, beyond);
}

export function nearestLine(x, z) {
  return ALL_LINES.reduce((best, line) => (distanceToLine(line, x, z) < distanceToLine(best, x, z) ? line : best));
}
