// Woda w grze: brodzenie, płynięcie, rozbryzgi, bąbelki i plusk. Liczby: lake.js. Powódź z panelu świata działa tak samo jak Zalew.
import { depthAt, swim, wade } from './lake.js';
import { floodDepth, floodLevel } from './powers.js';
import { groundAt } from './pumptrack.js';

const FOAM = [0xffffff, 0xdff1f7, 0xa9cfdd];
const SPRAY = 0xe9f3f7;
const HEAD = 1.6; // głębiej niż tyle nad stopami głowa jest już pod wodą

// setting() = { state, god } z panelu świata, bo od nich zależy powódź.
export function createWaterFlow({ blasts, audio, setting }) {
  const splash = audio.noise('bandpass', 950);
  const below = audio.noise('lowpass', 190); // głuchy szum pod wodą
  let loud = 0;
  let under = false;
  let wet = false;
  let untilFoam = 0;

  // Ile metrów wody jest nad ziemią w tym miejscu.
  function deepAt({ x, z }) {
    const { state, god } = setting();
    const flood = floodDepth(state, god);
    return Math.max(depthAt(x, z), flood ? floodLevel(flood) - groundAt(x, z) : 0);
  }

  // speed = m/s, over = wysokość nad dnem. Pluska przy wejściu i dopóki coś się w wodzie rusza.
  function show(spot, speed, over, dt) {
    const deep = deepAt(spot);
    const inside = deep - over > 0.12;
    const surface = { x: spot.x, y: groundAt(spot.x, spot.z) + deep + 0.05, z: spot.z };
    under = deep - over > HEAD;
    if (inside && !wet && speed > 2.5) {
      blasts.burst(surface, { count: Math.min(420, 60 + speed * 22), speed: 2 + speed * 0.3, up: 2.5 + speed * 0.22, fall: 12, life: 1.3, palette: FOAM, size: 0.3 });
      blasts.fire.dust(surface, 0.7, { speed: 1.5 + speed * 0.2, count: Math.min(16, 4 + speed), color: SPRAY }); // mgiełka
      loud = Math.min(1, 0.25 + speed / 18);
    }
    wet = inside;
    untilFoam -= dt;
    if (!inside || speed < 0.6 || untilFoam > 0) return;
    untilFoam = 0.09;
    loud = Math.max(loud, Math.min(0.35, speed * 0.06));
    if (under) blasts.burst({ ...surface, y: surface.y - deep + over + 0.6 }, { count: 4, speed: 0.5, up: 1.1, fall: -0.4, life: 0.8, palette: FOAM, free: true, size: 0.14 });
    else blasts.burst(surface, { count: 10, speed: 0.8 + speed * 0.3, up: 1 + speed * 0.12, fall: 9, life: 0.6, palette: FOAM, size: 0.2 });
  }

  return {
    ride(before, after, dt) {
      const next = wade(before, after, deepAt(after) - after.hop, dt);
      show(next, Math.abs(next.speed), next.hop, dt);
      return next;
    },
    walk(before, after, rising, dt) {
      const deep = deepAt(after);
      const next = deep > 0 ? swim(before, after, deep, rising, dt, deep - deepAt(before)) : after;
      show(next, dt > 0 ? Math.hypot(next.x - before.x, next.z - before.z) / dt : 0, next.y, dt);
      return next;
    },
    // here = false na torze, na rampie i w pauzie: wtedy cisza.
    frame(dt, here) {
      loud = Math.max(0, loud - dt * 0.9);
      splash.setVolume(here ? loud * 0.5 : 0);
      below.setVolume(here && under && wet ? 0.35 : 0);
    },
  };
}
