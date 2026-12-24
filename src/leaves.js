// Liście na wietrze: spadają z drzew, leżą, a podmuch albo przejeżdżająca hulajnoga porywa je dalej. Same liczby, bez grafiki.
import { createGrid } from './grid.js';

// Liście są tylko tak blisko gracza (metry). stray = tyle przywianych leży tam, gdzie nie ma drzew. wind = kierunek wiatru.
export const LEAVES = { count: 260, stray: 45, reach: 19, far: 26, wind: [0.85, 0.53] };
const between = (rng, a, b) => a + rng() * (b - a);

export const leafTrees = (trees) => createGrid(trees, ([x, z]) => ({ minX: x, maxX: x, minZ: z, maxZ: z }), 50);

// Siła wiatru 0..1 w danym miejscu: podmuchy idą przez ulicę falami. rough = pogoda (deszcz przykleja liście, burza szarpie).
export function gustAt(x, z, time, rough = 1) {
  const along = x * LEAVES.wind[0] + z * LEAVES.wind[1];
  const wave = Math.sin(time * 0.55 - along * 0.06) * 0.6 + Math.sin(time * 0.23 + z * 0.021) * 0.4;
  return Math.max(0, wave) ** 1.5 * rough;
}

// Nowy liść przy jakimś drzewie w pobliżu: spada z korony albo już leży. Bez drzew: przywiany z daleka, ale jest ich mało.
// count = ile liści już jest. null = więcej tu nie trzeba.
export function newLeaf(trees, center, count, rng) {
  const close = trees.near(center.x, center.z, LEAVES.reach);
  if (count >= (close.length ? LEAVES.count : LEAVES.stray)) return null;
  const [tx, tz] = close.length ? close[Math.floor(rng() * close.length)] : [center.x, center.z];
  const falling = close.length > 0 && rng() < 0.5;
  const [a, r] = [rng() * 7, close.length ? between(rng, 0.6, falling ? 2.4 : 5) : LEAVES.reach * Math.sqrt(rng())];
  return { x: tx + Math.cos(a) * r, z: tz + Math.sin(a) * r, y: falling ? between(rng, 2.5, 5.5) : 0, vx: 0, vy: 0, vz: 0, turn: rng() * 7, roll: 0, spin: between(rng, -5, 5), life: between(rng, 12, 40), size: between(rng, 0.7, 1.25), tone: rng() };
}

// movers = [{ x, z, speed, heading }]: kto przejeżdża i robi podmuch za sobą.
export function stepLeaf(leaf, movers, time, dt, rng, rough = 1) {
  let { vx, vy, vz, y } = leaf;
  const gust = gustAt(leaf.x, leaf.z, time, rough);
  const lying = y <= 0.001;
  for (const m of movers) {
    if (m.speed < 3 || Math.hypot(m.x - leaf.x, m.z - leaf.z) > 1.5 || y > 1.4) continue;
    const push = Math.min(1, m.speed / 14);
    [vx, vz, vy] = [-Math.sin(m.heading) * m.speed * 0.4 + (rng() - 0.5) * 3, -Math.cos(m.heading) * m.speed * 0.4 + (rng() - 0.5) * 3, Math.max(vy, 1 + 2.4 * push * rng())];
  }
  if (lying && vy <= 0) {
    if (gust > 0.35 && rng() < gust * dt * 2.2) vy = between(rng, 0.7, 2) * gust; // podmuch go podrywa
    const drag = Math.exp(-dt * 6);
    [vx, vz] = [vx * drag, vz * drag];
  } else {
    const ease = Math.min(1, dt * 1.6);
    vx += (LEAVES.wind[0] * (0.4 + gust * 4.5) - vx) * ease;
    vz += (LEAVES.wind[1] * (0.4 + gust * 4.5) - vz) * ease;
    vy += (-0.85 - vy) * Math.min(1, dt * 1.9);
  }
  y = Math.max(0, y + vy * dt);
  const flying = y > 0;
  return {
    ...leaf, y, vx, vz, vy: flying ? vy : 0, x: leaf.x + vx * dt + (flying ? Math.sin(time * 3 + leaf.tone * 20) * 0.35 * dt : 0), z: leaf.z + vz * dt,
    turn: leaf.turn + (flying ? leaf.spin * 0.6 : 0) * dt, roll: flying ? leaf.roll + leaf.spin * dt : leaf.roll * Math.exp(-dt * 8), life: leaf.life - (flying ? 0 : dt),
  };
}

export const leafDone = (leaf, center) => leaf.life <= 0 || Math.hypot(leaf.x - center.x, leaf.z - center.z) > LEAVES.far;
