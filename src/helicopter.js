// Helikoptery policji: po napadzie na kantor startują z komisariatu i krążą nad graczem.
// Dopóki helikopter jest blisko, policja nas widzi (gwiazdki nie znikają). Same liczby, bez grafiki.
import { POLICE_STATION } from './layout.js';

export const HELI = {
  count: 2, // tyle helikopterów leci
  speed: 24, // m/s (motor jedzie najwyżej 22, auto 26, więc uciec da się tylko szybkim autem)
  height: 24, // tyle metrów nad graczem krążą
  circle: 16, // promień koła, po którym krążą nad graczem
  circleSpeed: 0.35, // jak szybko okrążają (radiany na sekundę)
  leaveSpeed: 14, // po zgubieniu policji odlatują w górę...
  leaveTime: 6, // ...i po tylu sekundach znikają
};

// Start z dachu komisariatu.
export const HELI_BASE = { x: POLICE_STATION.x, y: POLICE_STATION.h + 2, z: POLICE_STATION.z };

export function createHelis() {
  return { list: [], leaving: 0 };
}

// Alarm: startują helikoptery (jeśli już latają, nic się nie zmienia).
export function callHelis(state) {
  if (state.list.length > 0 && state.leaving === 0) return state;
  const list = Array.from({ length: HELI.count }, (_, i) => ({ x: HELI_BASE.x + i * 8, y: HELI_BASE.y, z: HELI_BASE.z, heading: 0 }));
  return { list, leaving: 0 };
}

// Punkt nad graczem, do którego leci helikopter numer i (krążą naprzeciwko siebie).
export function heliTarget(i, count, player, time) {
  const angle = time * HELI.circleSpeed + (i * Math.PI * 2) / count;
  return {
    x: player.x + Math.cos(angle) * HELI.circle,
    y: Math.max(0, player.y ?? 0) + HELI.height,
    z: player.z + Math.sin(angle) * HELI.circle,
  };
}

function flyToward(heli, target, dt) {
  const dx = target.x - heli.x;
  const dy = target.y - heli.y;
  const dz = target.z - heli.z;
  const dist = Math.hypot(dx, dy, dz);
  const step = Math.min(dist, HELI.speed * dt);
  if (dist < 1e-6) return heli;
  const flat = Math.hypot(dx, dz);
  const heading = flat > 0.5 ? Math.atan2(-dx, -dz) : heli.heading; // przodem tam, dokąd leci
  return { x: heli.x + (dx / dist) * step, y: heli.y + (dy / dist) * step, z: heli.z + (dz / dist) * step, heading };
}

// Jedna klatka. wantedLevel = 0: policja nas zgubiła, helikoptery odlatują.
export function stepHelis(state, player, wantedLevel, dt, time) {
  if (state.list.length === 0) return state;
  if (wantedLevel === 0) {
    const leaving = state.leaving + dt;
    if (leaving >= HELI.leaveTime) return createHelis();
    return { leaving, list: state.list.map((h) => ({ ...h, y: h.y + HELI.leaveSpeed * dt })) };
  }
  const count = state.list.length;
  return { leaving: 0, list: state.list.map((h, i) => flyToward(h, heliTarget(i, count, player, time), dt)) };
}

// Jak daleko (po ziemi) jest najbliższy helikopter, który nas szuka. Infinity = żaden.
export function nearestHeli(state, player) {
  if (state.leaving > 0) return Infinity;
  return state.list.reduce((best, h) => Math.min(best, Math.hypot(h.x - player.x, h.z - player.z)), Infinity);
}
