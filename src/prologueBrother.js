// Brat w intrze: biegnie po ścieżce (do skarbca i z powrotem do motoru) i strzela do ochrony kasyna.
import { BROTHER_SPEED, walkPath, headingTo } from './prologue.js';
import { CASINO } from './fortuna.js';
import { standingGuards, knockDown } from './crowd.js';
import { showPooled } from './tracer.js';
import { turnToward } from './prologueChase.js';

const SHOT_GAP = 0.6; // brat strzela do kolejnego ochroniarza co tyle sekund

// Początek biegu z miejsca, gdzie brat teraz stoi.
export function startRun(brother) {
  return { x: brother.x, z: brother.z, i: 0, heading: brother.heading };
}

// Krok biegu po ścieżce. Zwraca nowy walker (walker.done = dobiegł).
export function runBrother(brother, walker, path, dt) {
  const next = walkPath(walker, path, BROTHER_SPEED, dt);
  Object.assign(brother, { x: next.x, z: next.z, heading: next.heading, moving: !next.done, mode: 'chase', aiming: false });
  return next;
}

// Brat w drzwiach skarbca strzela do ochroniarzy, najpierw do najbliższego. Zwraca nowy licznik czasu.
export function brotherShoots(actors, crowd, solids, timer, dt) {
  const b = actors.brother.state;
  const far = (p) => Math.hypot(p.state.x - b.x, p.state.z - b.z);
  const guards = standingGuards(crowd).sort((p, q) => far(p) - far(q));
  b.aiming = true;
  if (guards.length === 0) {
    b.heading = turnToward(b.heading, headingTo(b, CASINO), Math.min(1, dt * 3)); // pilnuje sali
    return timer;
  }
  const target = guards[0];
  b.heading = headingTo(b, target.state);
  if (timer - dt > 0) return timer - dt;
  showPooled(actors.tracers, { x: b.x, y: 1.4, z: b.z }, { x: target.state.x, y: 1.2, z: target.state.z });
  actors.sounds?.shot(0.8);
  knockDown(target, b, solids);
  return SHOT_GAP;
}
