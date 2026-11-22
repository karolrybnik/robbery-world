// Kratka wentylacyjna z tyłu kasyna: kopiemy ją (F), aż wyleci. Bez grafiki.
import { CASINO, VENT } from './fortuna.js';
import { toSolid, WALL } from './rooms.js';

// Środek kratki w świecie (w tylnej ścianie kasyna).
export const VENT_AT = {
  x: CASINO.x + VENT.lx,
  z: CASINO.z - CASINO.facing * (CASINO.d / 2 - WALL / 2),
};

// Klocek kratki: zatyka otwór w ścianie, dopóki jej nie wykopiemy.
export function ventBox() {
  return { x: VENT_AT.x, y: 0, z: VENT_AT.z, w: VENT.w, h: VENT.h, d: WALL };
}

// kicks = ile razy już kopnięta. solid = granice w liście przeszkód świata (zmieniane "w miejscu").
export function createVent() {
  return { kicks: 0, broken: false, solid: toSolid(ventBox()) };
}

// Czy gracz stoi dość blisko (z którejkolwiek strony) i kratka jeszcze trzyma.
export function canKickVent(vent, player) {
  return !vent.broken && Math.abs(player.y ?? 0) < 1 && Math.hypot(player.x - VENT_AT.x, player.z - VENT_AT.z) <= VENT.reach;
}

// Nowa kratka na miejscu wykopanej (np. po intro). Ten sam klocek zostaje na liście przeszkód.
export function repairVent(vent) {
  vent.kicks = 0;
  vent.broken = false;
  Object.assign(vent.solid, toSolid(ventBox()));
}

// Jedno kopnięcie. Zwraca true, gdy kratka właśnie wyleciała (wtedy otwór jest wolny).
export function kickVent(vent) {
  if (vent.broken) return false;
  vent.kicks++;
  if (vent.kicks < VENT.kicks) return false;
  vent.broken = true;
  Object.assign(vent.solid, { minX: 0, maxX: 0, minY: -1000, maxY: -1000, minZ: 0, maxZ: 0 }); // nic już nie blokuje
  return true;
}
