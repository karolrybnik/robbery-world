// Chodzenie po klatce schodowej, mieszkaniach i dachu bloku. Same liczby, bez grafiki.
// Gracz ma tu własne współrzędne (blockPlan.js: toBlock), a ściany to skrzynki z assets/interiors/blok.json.
import { createPlayer, SETTINGS, stepPlayer } from './player.js';
import { createWalls, insidePolygon, slide, toPoints } from './marokoMap.js';
import { fromBlock, homeAt, toBlock } from './blockPlan.js';
import { aimedButton, BOARD, createLift, sendLift, stepLift } from './blockLift.js';

export const PARAPET = { height: 0.95, thick: 0.18 };
const ROOF = 0.3; // grubość dachu
const FAR = 400;
const DOOR = { open: 1.7, speed: 2.4 }; // z tylu metrów otwierają się drzwi mieszkania i jak szybko
const OUT = 1.45; // tak daleko od ściany stoimy po wyjściu

// shape = blok.json, e = klatka ze stairwells().
export function createVisit(e, shape) {
  const rise = shape.floor * e.tall;
  return {
    e, shape, rise,
    ring: toPoints(e.b.p),
    edge: createWalls({ wall: e.b.p, buildings: [], trees: [] }),
    cache: new Map(), // poziom → skrzynki
    me: { ...createPlayer({ x: 0, y: 0.02, z: -0.85 }), onGround: true },
    lift: createLift(0, rise),
    doors: new Map(), // poziom → jak bardzo otwarte są drzwi mieszkania (0-1)
  };
}

// Skrzynka z modułu przeniesiona na swoje miejsce: odbicie, szerokość i wysokość piętra.
export function place({ e }, [x0, x1, y0, y1, z0, z1], up = 0) {
  const [a, b] = [x0 * e.wide * e.side, x1 * e.wide * e.side];
  return { minX: Math.min(a, b), maxX: Math.max(a, b), minY: up + z0 * e.tall, maxY: up + z1 * e.tall, minZ: -y1, maxZ: -y0 };
}

const moduleAt = (e, level) => (level === 0 ? 'parter' : level === e.last ? 'dach' : 'pietro');

function levelSolids(visit, level) {
  const { e, shape, rise, cache } = visit;
  if (!cache.has(level)) {
    const names = level < 0 || level > e.last ? [] : [moduleAt(e, level), homeAt(e, level)].filter(Boolean);
    const list = names.flatMap((name) => shape.solids[name].map((s) => place(visit, s, level * rise)));
    if (level === 0) list.push(place(visit, [-FAR, FAR, -FAR, FAR, -1, -0.02])); // pod budynkiem
    if (level === e.last && e.roof) { // dach dookoła nadbudówki
      const [l, r, d] = [shape.left - 0.08, shape.right + 0.08, shape.depth + 0.08];
      for (const s of [[-FAR, l, -FAR, FAR], [r, FAR, -FAR, FAR], [l, r, d, FAR], [l, r, -FAR, 0]]) list.push(place(visit, [...s, -ROOF, 0], level * rise));
      const wall = 0.09; // z zewnątrz ściany są trochę grubsze
      for (const s of [[l - wall + 0.08, l + 0.08, 0, d], [l, r, d - 0.08, d]]) list.push(place(visit, [...s, 0, 2.7], level * rise));
      list.push(place(visit, [l, r, 0, d, 2.62, 2.8], level * rise));
    }
    cache.set(level, list);
  }
  return cache.get(level);
}

// Drzwi, które się ruszają: mieszkanie, winda i jej kabina.
function movingSolids(visit, level) {
  const { e, shape: { door, lift: way, solids }, rise, lift, doors } = visit;
  const list = [];
  for (const l of [level - 1, level, level + 1]) {
    if (l < 0 || l > e.last) continue;
    const locked = !homeAt(e, l) && !(l === e.last && e.roof);
    if (locked || (homeAt(e, l) && (doors.get(l) ?? 0) < 0.6)) list.push(place(visit, [door.x - 0.03, door.x + 0.03, door.y - door.wide / 2, door.y + door.wide / 2, 0, door.high], l * rise));
    if (!(lift.level === l && lift.goal === null && lift.open > 0.55)) list.push(place(visit, [-way.open, way.open, way.front, way.front + 0.1, 0, way.high], l * rise));
  }
  for (const s of solids.winda) list.push(place(visit, s, lift.y));
  list.push(place(visit, [-way.x, way.x, way.y[0], way.y[1], 2.25, 2.4], lift.y));
  return list;
}

export const levelOf = ({ rise, e, me }) => Math.max(0, Math.min(e.last, Math.floor((me.y + 0.5) / rise)));
const flip = (visit, x) => (x * visit.e.side) / visit.e.wide; // x jak w module

export function inLift(visit, { x, z } = visit.me) {
  const { x: half, front, y } = visit.shape.lift;
  return Math.abs(flip(visit, x)) < half && -z > front + 0.12 && -z < y[1] && Math.abs(visit.me.y - visit.lift.y) < 1.3;
}
const atLift = (visit) => {
  const { front } = visit.shape.lift;
  const { x, z } = visit.me;
  return Math.abs(flip(visit, x)) < 1.2 && -z < front && -z > front - 1.5;
};
export const onRoof = (visit) => visit.e.roof && visit.me.y > visit.e.last * visit.rise - 0.4 && !overStairs(visit);
function overStairs({ e, shape, me }) {
  const x = me.x * e.side / e.wide;
  return x > shape.left - 0.15 && x < shape.right + 0.02 && -me.z > -0.05 && -me.z < shape.depth + 0.15;
}

// Co klatkę. input = klawisze i patrzenie (yaw w świecie). Zwraca { visit, event, out }: out = { x, z, y, vy, yaw? }, gdy gracz jest już na zewnątrz.
export function stepVisit(visit, input, dt) {
  const { e, shape, rise } = visit;
  const next = { ...visit };
  const riding = inLift(visit);
  const moved = stepLift(visit.lift, dt, riding ? false : -visit.me.z > shape.lift.front - 0.5 && Math.abs(visit.me.y - visit.lift.y) < 1 && Math.abs(flip(visit, visit.me.x)) < 0.6 && -visit.me.z > shape.lift.front - 0.1);
  next.lift = moved.lift;
  const me = { ...visit.me };
  if (riding) me.y += next.lift.y - visit.lift.y; // kabina niesie gracza
  const level = levelOf({ ...visit, me });

  next.doors = new Map(visit.doors);
  for (const l of [level - 1, level, level + 1]) {
    if (!homeAt(e, l)) continue;
    const close = Math.hypot(flip(visit, me.x) - shape.door.x, -me.z - shape.door.y) < DOOR.open && Math.abs(me.y - l * rise) < 1.2;
    const now = next.doors.get(l) ?? 0;
    next.doors.set(l, Math.max(0, Math.min(1, now + (close ? dt : -dt) * DOOR.speed)));
  }

  const solids = [...levelSolids(visit, level - 1), ...levelSolids(visit, level), ...levelSolids(visit, level + 1), ...movingSolids(next, level)];
  const look = { ...input, yaw: input.yaw - e.turn };
  next.me = stepPlayer(me, look, dt, solids, { x: 0, y: 0.02, z: -0.85 });

  let out = null;
  if (level === 0 && next.me.z > -0.42 && next.me.y < 0.5 && Math.abs(next.me.x) < 0.75 && !onRoof(next)) { // drzwi wejściowe
    out = { ...fromBlock(e, { x: next.me.x, z: OUT }), y: 0, vy: 0, onGround: true };
  } else if (onRoof(next)) {
    const [from, to] = [fromBlock(e, me), fromBlock(e, next.me)];
    const top = e.last * rise;
    if (next.me.y < top + PARAPET.height && next.me.y > top - 0.2 && insidePolygon(from.x, from.z, visit.ring)) {
      const kept = slide(from, to.x - from.x, to.z - from.z, visit.edge, SETTINGS.radius + PARAPET.thick);
      Object.assign(next.me, toBlock(e, kept));
    } else if (!insidePolygon(to.x, to.z, visit.ring)) { // przeskoczył murek: dalej już tylko ulica
      const [dx, dz] = [to.x - from.x, to.z - from.z];
      const far = Math.hypot(dx, dz) || 1;
      out = { x: to.x + (dx / far) * 0.45, z: to.z + (dz / far) * 0.45, worldY: e.y + next.me.y, vy: next.me.vy, onGround: false, fell: true };
    }
  }
  return { visit: next, event: moved.event, out };
}

// Dokąd pojedziemy po F w kabinie: z dołu na samą górę, z góry na parter.
const farEnd = ({ e, lift }) => (lift.level > e.last / 2 ? 0 : e.last);

// F albo kliknięcie. click = lewy przycisk. Zwraca wizytę (tę samą, gdy nic się nie stało).
export function press(visit, look, click) {
  if (inLift(visit)) {
    const goal = click ? aimed(visit, look) : farEnd(visit);
    return goal === null ? visit : { ...visit, lift: sendLift(visit.lift, goal, true) };
  }
  if (click || !atLift(visit)) return visit;
  return { ...visit, lift: sendLift(visit.lift, levelOf(visit), false) };
}

export function aimed(visit, look) {
  const { e, me, lift, shape } = visit;
  if (!inLift(visit)) return null;
  const eye = { x: me.x, y: me.y - lift.y + SETTINGS.eyeHeight, z: me.z };
  return aimedButton(eye, { yaw: look.yaw - e.turn, pitch: look.pitch }, -(shape.lift.y[1] - 0.03), BOARD.x * e.side * e.wide, e.last);
}

export function hintFor(visit, look) {
  const { lift, e } = visit;
  if (inLift(visit)) {
    if (lift.goal !== null) return lift.open > 0 ? 'Drzwi się zamykają…' : '';
    const goal = aimed(visit, look);
    if (goal !== null) return `Kliknij: ${goal === 0 ? 'parter' : goal === e.last && e.roof ? 'dach' : `piętro ${goal}`}`;
    return `Wyceluj w guzik i kliknij albo F: ${farEnd(visit) === 0 ? 'parter' : e.roof ? 'dach' : 'ostatnie piętro'}`;
  }
  if (atLift(visit) && !(lift.level === levelOf(visit) && lift.open > 0.5)) return lift.goal === null ? 'F  przywołaj windę' : 'Winda jedzie…';
  if (onRoof(visit)) return 'Dach. Drzwi do windy są w nadbudówce, a murek da się przeskoczyć';
  return '';
}

// Gdzie gracz jest w świecie: x, z i wysokość.
export const worldOf = ({ e, me }) => ({ ...fromBlock(e, me), y: e.y + me.y });
