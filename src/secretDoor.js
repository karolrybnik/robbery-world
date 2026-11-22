// Tajne przejście: regał, który po wciśnięciu F odjeżdża w bok i odsłania drzwi. Bez grafiki.
import { toSolid } from './rooms.js';
import { hitsAny } from './player.js';

export const SECRET_DOOR = {
  reach: 2.2, // z jakiej odległości od regału działa F
  openTime: 1, // ile sekund jedzie regał
};

// closed / open = klocki { x, y, z, w, h, d } regału zamkniętego i otwartego.
// solid = granice, o które obija się gracz. Ten sam obiekt leży w liście przeszkód świata,
// więc przesuwamy go "w miejscu".
export function createSecretDoor(closed, open) {
  return { closed, open, progress: 0, opening: false, solid: toSolid(closed) };
}

export function canUseSecretDoor(door, player) {
  const at = door.opening ? door.open : door.closed;
  return Math.hypot(player.x - at.x, player.z - at.z) <= SECRET_DOOR.reach && Math.abs(player.y) < 1;
}

// Otwiera albo zamyka. Nie zamyka, gdy gracz stoi w miejscu, gdzie wjedzie regał.
export function toggleSecretDoor(door, player) {
  if (door.opening && hitsAny(player, [toSolid(door.closed)])) return door;
  door.opening = !door.opening;
  return door;
}

// Gdzie teraz stoi regał (klocek pomiędzy zamkniętym i otwartym).
export function secretDoorBox(door) {
  const t = door.progress;
  const mix = (a, b) => a + (b - a) * t;
  return { ...door.closed, x: mix(door.closed.x, door.open.x), z: mix(door.closed.z, door.open.z) };
}

// Ruch regału. Jeśli zamykany regał wjechałby w gracza, czeka.
export function updateSecretDoor(door, dt, player) {
  const step = dt / SECRET_DOOR.openTime;
  const before = door.progress;
  door.progress = door.opening ? Math.min(1, before + step) : Math.max(0, before - step);
  if (!door.opening && player && hitsAny(player, [toSolid(secretDoorBox(door))])) door.progress = before;
  Object.assign(door.solid, toSolid(secretDoorBox(door)));
  return door;
}
