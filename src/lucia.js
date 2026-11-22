// Lucia w misjach: siada za nami na motorze, schodzi obok motoru i chodzi za nami pieszo
// (także windą na inne piętro). Same liczby, bez grafiki.
import { GARDEN } from './villa.js';
import { hitsAny } from './player.js';

export const SEAT_BEHIND = 0.95; // Lucia siedzi tyle metrów za środkiem motoru (na końcu siedzenia, za naszą głową)
export const BOARD_DISTANCE = 3.5; // tak blisko trzeba podjechać motorem, żeby Lucia wsiadła
const STEP_ASIDE = 1.3; // po zejściu z motoru Lucia staje obok
export const FOLLOW = {
  speed: 4.5, // m/s (nadąża za nami, nawet gdy biegniemy)
  keep: 1.6, // tak blisko podchodzi
  catchUp: 14, // dalej (albo na innym piętrze) już nie idzie, tylko od razu staje obok nas
  radius: 0.3,
};

export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// Kierunek "heading" (jak yaw gracza), żeby patrzeć z punktu a na punkt b.
export const headingTo = (a, b) => Math.atan2(-(b.x - a.x), -(b.z - a.z));

export function inGarden(p) {
  return p.x > GARDEN.minX && p.x < GARDEN.maxX && p.z > GARDEN.minZ && p.z < GARDEN.maxZ;
}

// Miejsce Lucii na motorze: za nami (motor jedzie w stronę -sin, -cos).
export function seatSpot(bike) {
  return { x: bike.x + Math.sin(bike.heading) * SEAT_BEHIND, z: bike.z + Math.cos(bike.heading) * SEAT_BEHIND, y: 0, heading: bike.heading };
}

// Gdzie Lucia staje po zejściu z motoru: po lewej stronie.
export function besideBike(bike) {
  return { x: bike.x - Math.cos(bike.heading) * STEP_ASIDE, z: bike.z + Math.sin(bike.heading) * STEP_ASIDE, y: 0 };
}

// Czy Lucia może wsiąść: jedziemy motorem i podjechaliśmy blisko niej.
export function canBoard(lucia, bike, riding) {
  return riding && Math.abs(lucia.y ?? 0) < 1 && dist(bike, lucia) <= BOARD_DISTANCE;
}

// Krok chodzenia za graczem (z obijaniem się o ściany). Zwraca nową Lucię.
export function followStep(lucia, player, dt, solids) {
  const py = player.y ?? 0;
  const d = dist(lucia, player);
  if (d > FOLLOW.catchUp || Math.abs(py - (lucia.y ?? 0)) > 2.5) {
    // Za daleko albo inne piętro (winda): staje obok nas, od strony, z której szła.
    const k = d > 0.01 ? FOLLOW.keep / d : 0;
    const spot = { x: player.x + (lucia.x - player.x) * k, z: player.z + (lucia.z - player.z) * k + (k ? 0 : FOLLOW.keep), y: py };
    return { ...lucia, ...spot, heading: headingTo(spot, player), moving: false };
  }
  const heading = headingTo(lucia, player);
  if (d <= FOLLOW.keep) return { ...lucia, heading, moving: false };
  const step = Math.min(FOLLOW.speed * dt, d - FOLLOW.keep);
  const sx = ((player.x - lucia.x) / d) * step;
  const sz = ((player.z - lucia.z) / d) * step;
  const at = (x, z) => ({ x, y: lucia.y ?? 0, z });
  let { x, z } = lucia;
  if (!hitsAny(at(x + sx, z), solids, FOLLOW.radius)) x += sx; // ślizga się wzdłuż ściany
  if (!hitsAny(at(x, z + sz), solids, FOLLOW.radius)) z += sz;
  return { ...lucia, x, z, heading, moving: x !== lucia.x || z !== lucia.z };
}

// Etap misji z Lucią na motorze (rideStage) albo pieszo (onFootStage). Gdy zsiądziemy, Lucia schodzi obok motoru,
// a gdy podjedziemy do niej motorem, wsiada (onBike = true). Zwraca nowy stan misji.
export function rideOrWalk(next, { bike, riding }, onFootStage, rideStage) {
  if (next.stage === rideStage && !riding) {
    Object.assign(next.lucia, besideBike(bike), { onBike: false });
    return { ...next, stage: onFootStage, talk: null, event: 'leftBike' };
  }
  if (next.stage === onFootStage && canBoard(next.lucia, bike, riding)) next.lucia.onBike = true;
  return next;
}
