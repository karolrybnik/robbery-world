// Strzały kolegi z ekipy (Lucia, Franklin) na napadzie: smuga, huk i trafiony policjant się przewraca.
// Kogo i kiedy trafia, liczy luciaCompanion.js.
import { knockDown } from './crowd.js';
import { showPooled } from './tracer.js';
import { pickTarget, luciaShot, LUCIA_GUN } from './luciaCompanion.js';

// Zwraca kolegę po (ewentualnym) strzale. world = { solids, wantedLevel }.
export function companionShoot(c, world, { crowd, sounds, tracers }) {
  const target = pickTarget(c, crowd.people, world.wantedLevel ?? 0, world.solids);
  if (!target) return c;
  const next = luciaShot(c, target);
  const from = { x: next.x, y: next.y + LUCIA_GUN.eye, z: next.z };
  showPooled(tracers, from, { x: target.state.x, y: LUCIA_GUN.chest, z: target.state.z });
  sounds.shot(0.8);
  knockDown(target, next, world.solids);
  return next;
}
