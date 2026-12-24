// W co trafia strzał w Escooter Life: boty, ludzie, auta, radiowozy i inni gracze. Same liczby, bez grafiki.
import { carEnds } from './marokoLife.js';
import { groundAt, groundDistance } from './pumptrack.js';

const CELL = 10; // tak duże są kwadraty ze ścianami (marokoMap.js)
const ROOFS = 12; // wyżej niż tyle metrów nad ziemią pocisk przelatuje nad domami
const START = 0.3; // ściany bliżej oczu nie zatrzymują pocisku

export const TARGETS = { // half = pół szerokości, height = wysokość, life = ile obrażeń wytrzyma
  walker: { half: 0.4, height: 1.9, life: 40 },
  bot: { half: 0.6, height: 2.1, life: 50 },
  car: { half: 1.5, height: 1.7, life: 90 },
  police: { half: 1.5, height: 1.8, life: 140 },
  player: { half: 0.6, height: 2.1, life: Infinity }, // swoje zdrowie liczy sam (powersFlow.js)
};

// y celu = wysokość ziemi pod nim i ile jest nad nią (kamera też jest na wysokości terenu).
export function listTargets({ life, bots, units, players }) {
  const pick = (kind) => ({ id, x, z, y = 0 }) => ({ kind, id, x, z, y: groundAt(x, z) + y });
  return [
    ...life.walkers.filter((w) => !w.down).map(pick('walker')),
    ...life.cars.filter((c) => !c.down && !c.bus).map(pick('car')),
    // Autobus jest długi, więc trafić można w kilka jego punktów.
    ...life.cars.filter((c) => !c.down && c.bus).flatMap((c) => carEnds(c).map((p) => ({ ...pick('car')({ ...p, id: c.id }), tall: 3.1 }))),
    ...bots.filter((b) => b.where && !b.down).map((b) => pick('bot')({ ...b.scooter, id: b.id })),
    ...units.map(pick('police')),
    ...players.map(pick('player')),
  ];
}

// Po ilu metrach pocisk uderza w ścianę albo w ziemię (najwyżej range).
export function wallDistance(from, dir, range, walls) {
  const flat = Math.hypot(dir.x, dir.z);
  const height = (t) => from.y + dir.y * t - groundAt(from.x + dir.x * t, from.z + dir.z * t);
  let best = groundDistance(from, dir, range);
  const seen = new Set();
  for (let d = 0; d <= best + CELL; d += CELL / 3) {
    const key = `${Math.floor((from.x + dir.x * d) / CELL)},${Math.floor((from.z + dir.z * d) / CELL)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    for (const [ax, az, bx, bz, top] of walls.get(key) ?? []) {
      const [ex, ez] = [bx - ax, bz - az];
      const cross = dir.x * ez - dir.z * ex;
      if (Math.abs(cross) < 1e-9) continue;
      const t = ((ax - from.x) * ez - (az - from.z) * ex) / cross;
      const k = ((ax - from.x) * dir.z - (az - from.z) * dir.x) / cross;
      if (k < 0 || k > 1 || t * flat < START || t >= best || height(t) > (top || ROOFS)) continue;
      best = t;
    }
  }
  return best;
}

// Najbliższy trafiony cel: { target (albo null), distance }. skip = tyle metrów przed kamerą nic nie trafiamy (widok z tyłu).
export function findHit(targets, from, dir, range, walls, skip = 0) {
  let distance = wallDistance(from, dir, range, walls);
  let target = null;
  const flat2 = dir.x * dir.x + dir.z * dir.z;
  if (flat2 < 1e-6) return { target, distance };
  for (const t of targets) {
    const { half, height } = TARGETS[t.kind];
    const along = ((t.x - from.x) * dir.x + (t.z - from.z) * dir.z) / flat2;
    if (along < skip || along >= distance) continue;
    const aside = Math.hypot(from.x + dir.x * along - t.x, from.z + dir.z * along - t.z);
    const y = from.y + dir.y * along;
    if (aside > half || y < t.y - 0.2 || y > t.y + (t.tall ?? height)) continue;
    distance = along;
    target = t;
  }
  return { target, distance };
}

// Liczy obrażenia. Zwraca true, gdy cel właśnie się przewrócił. part(cel) = jaka część wytrzymałości już przepadła (0..1).
export function createDamage() {
  const taken = new Map();
  const keyOf = ({ kind, id }) => `${kind} ${id}`;
  const hit = (target, damage) => {
    const [key, { kind }] = [keyOf(target), target];
    const sum = (taken.get(key) ?? 0) + damage;
    const done = sum >= TARGETS[kind].life;
    taken.set(key, done ? 0 : sum);
    return done;
  };
  hit.part = (target) => (taken.get(keyOf(target)) ?? 0) / TARGETS[target.kind].life;
  return hit;
}
