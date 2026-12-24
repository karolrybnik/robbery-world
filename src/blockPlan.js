// Które budynki mają wnętrze i gdzie są ich klatki schodowe. Same liczby, bez grafiki.
// Układ klatki (schody, winda, mieszkanie) pochodzi z tools/interiors, tu tylko sprawdzamy, czy mieści się w obrysie.
import { insidePolygon } from './marokoMap.js';
import { frontEdge, edgesOf, lengthOf } from './marokoFacades.js';
import { doorColumns, facadePlan } from './districtPilot.js';
import { placeKind } from './mallPlan.js';

export const FIT = { column: 3.05, floor: 3, left: -4.575, right: 1.675, depth: 5.05, flat: 7.625 }; // jak w blok.json
const LOWEST = 8.5; // niższe budynki zostają bez wnętrza
const FLAT_ROOF = 0.7; // o tyle metrów mogą się różnić wysokości dachu, na który da się wyjść
const SLOPE = 1.1; // na większej stromiźnie parter nie miałby sensu
const NARROW = [0.92, 1.18]; // o ile wolno zwęzić i poszerzyć klatkę, żeby okna trafiły w okna
const LOFT = [0.82, 1.24]; // ...i o ile zmienić wysokość piętra

const clamp = (v, [low, high]) => Math.max(low, Math.min(high, v));
export const isOpenBlock = (b, ring, h = b.h) => h >= LOWEST && !b.closed && !b.truck && !b.church && !b.design && !b.photo && !b.stadium
  && ['block', 'highrise', 'house', 'plain', 'shop'].includes(b.k) && !placeKind(b, ring);

// Ściana z drzwiami, szerokość kolumny okien i numery kolumn z drzwiami. model = dokładny model domu albo null.
export function wayIn(b, ring, model) {
  if (model) {
    const plan = facadePlan(b, model);
    const edge = model.front === undefined ? frontEdge(b, ring) : edgesOf(ring)[model.front];
    const count = Math.max(1, Math.round(lengthOf(edge) / (plan.block ? 3.05 : 3.55)));
    const tops = model.roof?.v.map(([, , y]) => y) ?? [0];
    const [low, high] = [Math.min(...tops), Math.max(...tops)];
    return { edge, count, doors: doorColumns(model, count), floors: plan.floors, h: plan.h + high, flat: !plan.pitched && high - low < FLAT_ROOF, spread: high - low };
  }
  // Prosty model z mapy: drzwi na dłuższej ścianie bez balkonów (te są od południa i zachodu, patrz blockWall).
  const edges = edgesOf(ring);
  const longest = Math.max(...edges.map(lengthOf));
  const shady = b.k === 'block' ? edges.filter(([a, c]) => lengthOf([a, c]) > longest * 0.8 && -(c[0] - a[0]) - (c[1] - a[1]) * 0.5 <= 0) : [];
  const edge = shady[0] ?? frontEdge(b, ring);
  const count = Math.max(1, Math.round(lengthOf(edge) / FIT.column));
  return { edge, count, doors: (count >= 12 ? [0.25, 0.75] : [0.5]).map((f) => Math.floor(count * f)), floors: Math.max(1, Math.round(b.h / 3)), h: b.h, flat: b.k !== 'house', spread: 0 };
}

const seedOf = (b, i) => Math.abs(Math.round(b.p[0] * 7) * 31 + Math.round(b.p[1] * 7) * 17 + i * 101);

// Wszystkie klatki budynku. base = na jakiej wysokości stoi dom, heightAt = teren.
// Klatka: { x, z, out, turn, side, wide, tall, y, floors, last, roof, top, home, seed, b }. side = -1, gdy układ jest odbity w lustrze,
// y = wysokość parteru, last = najwyższy poziom, roof = czy to wyjście na dach, home = czy obok mieści się mieszkanie.
export function stairwells(b, ring, model, base, heightAt) {
  if (!isOpenBlock(b, ring, model?.h)) return [];
  const { edge: [a, c], count, doors, floors, h, flat } = wayIn(b, ring, model);
  if (floors < 3) return [];
  const w = lengthOf([a, c]);
  const [dx, dz] = [(c[0] - a[0]) / w, (c[1] - a[1]) / w];
  const pitch = w / count;
  const wide = clamp(pitch / FIT.column, NARROW);
  const found = [];
  for (const [i, column] of doors.entries()) {
    const s = (column + 0.5) * pitch;
    const door = { x: a[0] + dx * s, z: a[1] + dz * s, out: [dz, -dx] };
    // miejsce: ile metrów w prawo (dla patrzącego na dom) i w głąb
    const at = (right, deep) => [door.x - dx * right - dz * deep, door.z - dz * right + dx * deep];
    const fits = (side, to) => {
      for (let k = 0; k <= 8; k++) {
        const right = (FIT.left + (to - FIT.left) * (k / 8)) * wide * side;
        for (const deep of [0.12, 1.4, 2.7, 4, FIT.depth + 0.1]) if (!insidePolygon(...at(right, deep), ring)) return false;
      }
      return true;
    };
    const home = [1, -1].find((side) => fits(side, FIT.flat));
    const side = home ?? [1, -1].find((way) => fits(way, FIT.right));
    if (!side) continue;
    let ground = base;
    for (const right of [-4.5, -2, 0, 3, 7]) for (const deep of [-0.3, 2.5, 5]) ground = Math.max(ground, heightAt(...at(right * side, deep)));
    if (ground - base > SLOPE) continue;
    const y = ground + 0.04;
    const tall = (base + h - y) / (floors * FIT.floor);
    if (tall !== clamp(tall, LOFT)) continue;
    found.push({ ...door, turn: Math.atan2(dz, -dx), side, wide, tall, y, floors, roof: flat, last: flat ? floors : floors - 1, top: base + h, home: home !== undefined, seed: seedOf(b, i), b });
  }
  return found;
}

// Punkt świata w układzie klatki: x w prawo dla patrzącego na dom, z na zewnątrz (w budynku ujemne), y od parteru.
export function toBlock(e, { x, z }) {
  const [c, s] = [Math.cos(e.turn), Math.sin(e.turn)];
  const [dx, dz] = [x - e.x, z - e.z];
  return { x: dx * c - dz * s, z: dx * s + dz * c };
}
export function fromBlock(e, { x, z }) {
  const [c, s] = [Math.cos(e.turn), Math.sin(e.turn)];
  return { x: e.x + x * c + z * s, z: e.z - x * s + z * c };
}

// Co jest na piętrze: które mieszkanie i czy da się do niego wejść. null = zamknięte.
const HOMES = ['prl', 'nowe', 'prl', 'remont', 'nowe', 'prl', 'biuro'];
const OFFICES = ['biuro', 'biuro', 'remont'];
export function homeAt(e, level) {
  if (!e.home || level < 0 || level >= (e.roof ? e.floors : e.last)) return null;
  const roll = (e.seed + level * 7 + ((e.seed >> 3) % 5) * level) % 97;
  if (roll % 4 === 3 && level > 0) return null; // nikogo nie ma w domu
  const list = ['plain', 'shop'].includes(e.b.k) || e.b.sign ? OFFICES : HOMES;
  return list[roll % list.length];
}
export const levelName = (e, level) => (level === 0 ? 'P' : level === e.last && e.roof ? 'D' : String(level));
export const levelTitle = (e, level) => (level === 0 ? 'PARTER' : level === e.last && e.roof ? 'DACH' : `PIĘTRO ${level}`);
