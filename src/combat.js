// Walka gracza: kogo trafia cios (pięść, nóż) i strzał. Bez grafiki, łatwo to testować.
import { WEAPONS } from './weapons.js';

// Zwykły cios pięścią (damage, reach, angle, cooldown).
export const PUNCH = WEAPONS.fists;

const NPC_HALF_WIDTH = 0.35; // "grubość" przechodnia przy trafieniu z pistoletu
const NPC_HEIGHT = 1.85;

// Zwraca numer najbliższego przechodnia, którego da się trafić wręcz, albo -1.
// yaw = w którą stronę patrzy gracz, weapon = pięść albo nóż (reach, angle).
export function findPunchTarget(npcs, player, yaw, weapon = PUNCH) {
  const forwardX = -Math.sin(yaw);
  const forwardZ = -Math.cos(yaw);
  let best = -1;
  let bestDist = Infinity;

  npcs.forEach((npc, i) => {
    if (npc.mode === 'down') return; // leżącego nie bijemy
    const dx = npc.x - player.x;
    const dz = npc.z - player.z;
    const dist = Math.hypot(dx, dz);
    if (dist > weapon.reach || dist >= bestDist) return;
    const cos = dist < 1e-6 ? 1 : (dx * forwardX + dz * forwardZ) / dist;
    if (Math.acos(Math.min(1, cos)) > weapon.angle) return;
    best = i;
    bestDist = dist;
  });

  return best;
}

// Kierunek patrzenia (yaw = w bok, pitch = w górę/dół) jako wektor długości 1.
export function aimDirection(yaw, pitch) {
  return {
    x: -Math.sin(yaw) * Math.cos(pitch),
    y: Math.sin(pitch),
    z: -Math.cos(yaw) * Math.cos(pitch),
  };
}

// Kierunek kulki śrutu: trochę obok celu (spread = jak szeroko, rng = losowanie 0..1).
export function spreadDirection(dir, spread, rng = Math.random) {
  if (!spread) return dir;
  const d = {
    x: dir.x + (rng() * 2 - 1) * spread,
    y: dir.y + (rng() * 2 - 1) * spread,
    z: dir.z + (rng() * 2 - 1) * spread,
  };
  const length = Math.hypot(d.x, d.y, d.z);
  return { x: d.x / length, y: d.y / length, z: d.z / length };
}

// Po jakim dystansie promień z punktu o w kierunku d trafia w pudełko b (albo null).
export function rayHitsBox(o, d, b) {
  let near = 0;
  let far = Infinity;
  for (const [axis, min, max] of [['x', b.minX, b.maxX], ['y', b.minY, b.maxY], ['z', b.minZ, b.maxZ]]) {
    if (Math.abs(d[axis]) < 1e-9) {
      if (o[axis] < min || o[axis] > max) return null;
      continue;
    }
    let t1 = (min - o[axis]) / d[axis];
    let t2 = (max - o[axis]) / d[axis];
    if (t1 > t2) [t1, t2] = [t2, t1];
    near = Math.max(near, t1);
    far = Math.min(far, t2);
    if (near > far) return null;
  }
  return near;
}

// Czy z punktu a widać punkt b (nie ma między nimi ściany).
export function hasLineOfSight(a, b, solids) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dz = b.z - a.z;
  const length = Math.hypot(dx, dy, dz);
  if (length < 1e-6) return true;
  const dir = { x: dx / length, y: dy / length, z: dz / length };
  return solids.every((s) => {
    const t = rayHitsBox(a, dir, s);
    return t === null || t >= length;
  });
}

function npcBox(npc) {
  const r = NPC_HALF_WIDTH;
  return { minX: npc.x - r, maxX: npc.x + r, minY: 0, maxY: NPC_HEIGHT, minZ: npc.z - r, maxZ: npc.z + r };
}

// Strzał z punktu origin (oczy) w kierunku dir. Ściany zatrzymują pocisk.
// Zwraca { index: numer trafionego przechodnia albo -1, distance: gdzie pocisk się zatrzymał }.
export function findShotTarget(npcs, origin, dir, range, solids) {
  let distance = range;
  for (const s of solids) {
    const t = rayHitsBox(origin, dir, s);
    if (t !== null && t < distance) distance = t;
  }

  let index = -1;
  npcs.forEach((npc, i) => {
    if (npc.mode === 'down') return;
    const t = rayHitsBox(origin, dir, npcBox(npc));
    if (t !== null && t < distance) {
      distance = t;
      index = i;
    }
  });
  return { index, distance };
}
