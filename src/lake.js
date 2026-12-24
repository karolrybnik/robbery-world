// Zalew, stawy i rzeki: jak głęboko jest w danym miejscu i jak woda hamuje. Same liczby, bez grafiki.
// Powierzchnia wody leży na wysokości terenu, a dno jest o depthAt niżej. Mosty i kładki (ulice z mapy) zostają na górze.
import { boxOf, createGrid } from './grid.js';
import { closestOnSegment } from './marokoMap.js';

export const LAKE = {
  slope: 0.42, // o tyle metrów głębiej jest metr dalej od brzegu
  deepest: 4.5, // tyle metrów ma środek dużego stawu
  bridge: 1.2, // ...a od brzegu mostu dno opada tak stromo
};
const REACH = LAKE.deepest / LAKE.slope; // dalej od brzegu jest już wszędzie tak samo głęboko
const BAND = 12; // brzegi pamiętamy w pasach tej szerokości, żeby nie sprawdzać całego zalewu

let lakes = null;
let bridges = null;

// Brzeg jednego stawu pocięty na poziome pasy: numer pasa → odcinki [x1, z1, x2, z2].
function shoreOf(ring) {
  const bands = new Map();
  for (let i = 0; i < ring.length; i += 2) {
    const j = (i + 2) % ring.length;
    const edge = [ring[i], ring[i + 1], ring[j], ring[j + 1]];
    const [from, to] = [Math.min(edge[1], edge[3]), Math.max(edge[1], edge[3])];
    for (let band = Math.floor(from / BAND); band <= Math.floor(to / BAND); band++) {
      if (!bands.has(band)) bands.set(band, []);
      bands.get(band).push(edge);
    }
  }
  return { box: boxOf(ring), bands };
}

// Zapamiętuje wodę z mapy. Bez tego (np. w testach) wszędzie jest sucho.
export function setWater(map) {
  lakes = map?.water?.length ? createGrid(map.water.map(shoreOf), (lake) => lake.box, 40) : null;
  bridges = map?.find?.roads ?? null;
}

function insideShore({ bands }, x, z) {
  let inside = false;
  for (const [x1, z1, x2, z2] of bands.get(Math.floor(z / BAND)) ?? []) {
    if (z1 > z !== z2 > z && x < x1 + ((x2 - x1) * (z - z1)) / (z2 - z1)) inside = !inside;
  }
  return inside;
}

function toShore({ bands }, x, z) {
  let best = REACH;
  for (let band = Math.floor((z - REACH) / BAND); band <= Math.floor((z + REACH) / BAND); band++) {
    for (const [x1, z1, x2, z2] of bands.get(band) ?? []) {
      if (Math.min(x1, x2) - x > best || x - Math.max(x1, x2) > best) continue;
      const c = closestOnSegment(x, z, x1, z1, x2, z2);
      best = Math.min(best, Math.hypot(c.x - x, c.z - z));
    }
  }
  return best;
}

function toBridge(x, z) {
  let best = LAKE.deepest / LAKE.bridge;
  for (const { p, w } of bridges?.near(x, z, best + 8) ?? []) {
    for (let i = 2; i < p.length; i += 2) {
      const c = closestOnSegment(x, z, p[i - 2], p[i - 1], p[i], p[i + 1]);
      best = Math.min(best, Math.hypot(c.x - x, c.z - z) - w / 2 - 1.6); // 1,6 m: chodnik i jedno oczko siatki terenu
      if (best <= 0) return 0;
    }
  }
  return best;
}

// Ile metrów pod powierzchnią jest dno. 0 = suchy ląd albo most.
export function depthAt(x, z) {
  const lake = lakes?.near(x, z).find((one) => insideShore(one, x, z));
  if (!lake) return 0;
  return Math.min(LAKE.deepest, toShore(lake, x, z) * LAKE.slope, toBridge(x, z) * LAKE.bridge);
}

export const DRAG = {
  full: 1.1, // od takiego zanurzenia (metry) woda trzyma całą siłą
  steady: 1.7, forward: 0.32, // opór rośnie z prędkością, a przy dużej prędkości najbardziej (1/s i 1/m)
  turn: 0.55, // tyle zostaje ze skrętu pod wodą
};
export const SWIM = { eyes: 1.25, walk: 0.42, up: 1.9, down: -1.4, force: 7 }; // eyes = tak głęboko pod powierzchnią są stopy, gdy głowa wystaje

const soaked = (deep) => Math.max(0, Math.min(1, deep / DRAG.full));

// Hulajnoga po kroku jazdy. deep = ile metrów wody jest nad jej kołami. Zwraca ją wolniejszą i mniej skrętną.
export function wade(before, after, deep, dt) {
  const wet = soaked(deep);
  if (!wet || dt <= 0) return after;
  const speed = Math.abs(after.speed);
  const left = Math.exp(-(DRAG.steady + DRAG.forward * speed) * wet * dt);
  const turned = after.heading - before.heading;
  const next = { ...after, speed: after.speed * left, heading: before.heading + turned * (1 - (1 - DRAG.turn) * wet) };
  if (after.hop > 0) next.hopSpeed = Math.max(-2, after.hopSpeed * Math.exp(-4 * wet * dt)); // w wodzie opada powoli
  return next;
}

// Pieszy po kroku: idzie po dnie wolniej, a ze Spacją płynie w górę. deep = woda nad ziemią, na której stoi albo nad którą płynie.
// drop = o ile niżej jest dno niż krok wcześniej: płynący nie opada razem z nim.
export function swim(was, after, deep, rising, dt, drop = 0) {
  const before = was.onGround ? was : { ...was, y: Math.max(0, was.y + drop) };
  const wet = soaked(deep - before.y);
  if (!wet || dt <= 0) return after;
  const pace = 1 - (1 - SWIM.walk) * wet;
  const next = { ...after, x: before.x + (after.x - before.x) * pace, z: before.z + (after.z - before.z) * pace };
  if (deep < SWIM.eyes) return next; // płytko: zwykłe brodzenie
  const wanted = rising ? SWIM.up : SWIM.down;
  const change = Math.max(-SWIM.force * dt, Math.min(SWIM.force * dt, wanted - Math.max(-4, before.vy)));
  next.vy = Math.max(-4, before.vy) + change;
  const top = deep - SWIM.eyes; // wyżej niż powierzchnia nie wypłynie
  next.y = before.y > top ? Math.max(top, before.y + next.vy * dt) : Math.min(top, before.y + next.vy * dt);
  next.onGround = next.y <= 0;
  if (next.onGround) [next.y, next.vy] = [0, 0];
  return next;
}
