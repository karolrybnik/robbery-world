// Ściany bloków z drawnFacades.js: prawdziwe wnęki loggii, balustrady, wąskie okna, pas pod dachem i okienka klatek.
import * as THREE from 'three';
import { wallPiece } from './batch.js';
import { cellUV } from './facadeCells.js';
import { painterOf, sectionsOf } from './drawnFacades.js';

const DEPTH = 1.15; // metry w głąb loggii
const SHALLOW = { deep: 0.06, proud: 0.62 }; // przy wejściu za ścianą są mieszkania, więc loggia wychodzi na zewnątrz
const SLAB = 0.17;
const RAIL = 1.12;
const PROUD = 0.05; // o tyle balustrada wystaje przed ścianę
const ATTIC = 60; // małe okienka obok siebie (facadeCells.js)
const BLIND = 99;
const shaded = new Map();

function shade(hex, dark) {
  const key = `${hex}${dark}`;
  if (!shaded.has(key)) shaded.set(key, new THREE.Color(hex).multiplyScalar(dark).getHex());
  return shaded.get(key);
}

// Jedna ściana: at(s, głębokość) daje punkt [x, z], s = metry od początku ściany.
export function wallTools(batch, a, c, w, seed) {
  const [dx, dz] = [(c[0] - a[0]) / w, (c[1] - a[1]) / w];
  const at = (s, deep = 0) => [a[0] + dx * s - dz * deep, a[1] + dz * s + dx * deep];
  const piece = (from, to, y, id, hex, column = 0, floor = 0) => wallPiece(batch, { a: from, b: to, y, ...cellUV(id, column + (seed % 61), floor + (seed % 53)) }, hex);
  // Podłoga albo sufit loggii.
  function level(from, to, y, up, hex, near, far) {
    const { u, v } = cellUV(BLIND);
    const corners = [at(from, near), at(to, near), at(to, far), at(from, far)];
    for (const i of up > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) batch.point(corners[i][0], y, corners[i][1], [0, up, 0], u[i % 2], v[i >> 1], hex);
  }
  return { at, piece, level };
}

function loggia({ at, piece, level }, { from, to }, y, step, column, floor, { wall, rail, deep = DEPTH, proud = PROUD }) {
  const panes = Math.max(1, Math.round((to - from) / 2.7));
  const wide = (to - from) / panes;
  const high = [y + SLAB, y + step];
  for (let k = 0; k < panes; k++) piece(at(from + k * wide, deep), at(from + (k + 1) * wide, deep), high, 70 + ((column + floor * 3 + k) % 10), shade(wall, 0.8), column + k, floor);
  piece(at(from), at(from, deep), high, BLIND, shade(wall, 0.72));
  piece(at(to, deep), at(to), high, BLIND, shade(wall, 0.72));
  level(from, to, y + SLAB, 1, shade(wall, 0.5), -proud, deep);
  level(from, to, proud > PROUD ? y : y + step - 0.01, -1, shade(wall, 0.62), -proud, deep);
  const edge = proud > PROUD ? proud : 0;
  piece(at(from, -edge), at(to, -edge), [y, y + SLAB], BLIND, wall);
  if (edge) { // boki balkonu, z zewnątrz i od środka
    for (const [s, back] of [[from, 0], [to, 1]]) {
      const ends = [at(s, 0), at(s, -proud)];
      piece(ends[back], ends[1 - back], [y, y + RAIL], BLIND, shade(rail, 0.86));
      piece(ends[1 - back], ends[back], [y + SLAB, y + RAIL], BLIND, shade(rail, 0.7));
    }
  }
  // Balustrada: przód, tył i wierzch, żeby z góry nie było widać na wylot.
  piece(at(from, -proud), at(to, -proud), [y + (edge ? SLAB : 0.08), y + RAIL], BLIND, rail);
  piece(at(to, 0.05 - proud), at(from, 0.05 - proud), [y + SLAB, y + RAIL], BLIND, shade(rail, 0.7));
}

// Cała długa ściana według wzoru. tools: { batch, add, pipe } z districtModel.js.
// entry = wzór ściany z wejściem: parter jest już gotowy, a loggie są płytkie.
export function drawnSide(look, b, plan, { batch, add, pipe }, a, c, w, entry) {
  const { h, floors, seed } = plan;
  const step = h / floors;
  const wall = wallTools(batch, a, c, w, seed);
  const paint = painterOf(look, b, plan, w);
  const top = look.attic ? floors - 1 : floors;
  for (const [i, section] of sectionsOf(entry ?? look.side, w).entries()) {
    const { kind, from, to, accent } = section;
    const middle = (from + to) / 2;
    if (kind === '|') {
      pipe(from, h / 2, h, 1);
      continue;
    }
    for (let j = entry ? 1 : 0; j < top; j++) {
      const y = step * j;
      const hex = accent ? paint.second : paint.at(middle, j);
      if (kind === 'L' && j > 0) {
        const rail = look.rails ? (b.a && !look.patches && (i + j) % 3 === 0 ? b.a : look.rails[(seed + i * 5 + j * 7) % look.rails.length]) : paint.second;
        loggia(wall, section, y, step, i, j, { wall: hex, rail, ...(entry && SHALLOW) });
        continue;
      }
      const id = kind === '-' ? BLIND : 20 + ((seed + i * 3 + j) % 20);
      wall.piece(wall.at(from), wall.at(to), [y, y + step], id, hex, i, j);
      if (kind === 'W' || kind === 'L') add('sill', middle, y + step * 0.29, (to - from) * 0.34);
    }
  }
  if (look.attic) {
    const cells = Math.max(1, Math.round(w / 3.05));
    for (let i = 0; i < cells; i++) wall.piece(wall.at((i * w) / cells), wall.at(((i + 1) * w) / cells), [step * top, h], ATTIC + ((seed + i) % 10), paint.at(-1, 0), i, top);
  }
}

// Jedno pole ściany z wejściem (kolumny zostają na miejscu, bo za nimi są klatki i mieszkania). Zwraca false, gdy pole jest zwykłe.
export function drawnCell(look, { wall, from, to, y, step, h, column, floor, door, hex, second, id }) {
  if (door && look.stairs) { // okienka na półpiętrach
    const third = (to - from) * 0.31;
    const half = [y + step / 2, Math.min(h, y + step * 1.5)];
    if (floor === 1) wall.piece(wall.at(from), wall.at(to), [y, half[0]], BLIND, second);
    if (half[1] - half[0] < step * 0.9) wall.piece(wall.at(from), wall.at(to), half, BLIND, second);
    else for (const [k, s0, s1] of [[0, from, from + third], [1, from + third, to - third], [2, to - third, to]]) wall.piece(wall.at(s0), wall.at(s1), half, k === 1 ? ATTIC : BLIND, second, column, floor);
    return true;
  }
  if (!look.pairs) return false;
  const middle = (from + to) / 2;
  wall.piece(wall.at(from), wall.at(middle), [y, y + step], id, hex, column * 2, floor);
  wall.piece(wall.at(middle), wall.at(to), [y, y + step], id, hex, column * 2 + 1, floor);
  return true;
}
