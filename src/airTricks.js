// Tricki w powietrzu (strzałki, Q i R). Na wielkiej rampie salta i obroty, a w zwykłym świecie strzałki tylko lekko przechylają.
// Same liczby, bez grafiki. flip = salto w radianach (+ do tyłu, - do przodu), spin = obrót w bok (+ w lewo).
import { fallDown } from './scooterTricks.js';
import { onRamp } from './ramp.js';

const FULL = Math.PI * 2;
export const AIR = {
  turn: 8.5, // tak szybko się kręcimy (radiany na sekundę): salto trwa ok. 0,8 s
  accel: 45,
  level: 7, // po puszczeniu strzałki sam wraca kołami w dół z taką prędkością
  land: 1, // gorzej ustawiony przy lądowaniu (radiany) = upadek
  lean: 0.5, // poza rampą: najmocniejsze przechylenie (radiany, ok. 30 stopni)
  leanSpeed: 1.8, // ...i jak szybko się przechyla (radiany na sekundę)
  pivot: 0.9, // na tej wysokości jest środek obrotu (metry)
  cheer: 1.8, // tyle sekund widać napis po udanym lądowaniu
};

export const noAir = () => ({ flip: 0, flipSpeed: 0, spin: 0, spinSpeed: 0, cheer: '', cheerTime: 0 });

// Klawisze w powietrzu. keys = input.keys.
export const airKeys = (keys) => ({
  flip: (keys.flipBack ? 1 : 0) - (keys.flipFront ? 1 : 0),
  spin: (keys.spinLeft ? 1 : 0) - (keys.spinRight ? 1 : 0),
  airStand: keys.stand, airNoHands: keys.noHands,
});

const toward = (from, to, step) => from + Math.max(-step, Math.min(step, to - from));
const upright = (angle) => Math.round(angle / FULL) * FULL; // najbliższe ustawienie kołami w dół
const turns = (angle) => Math.round(Math.abs(angle) / FULL);

function rotate(angle, speed, way, dt, ramp) {
  if (!ramp) return [toward(angle, upright(angle) + way * AIR.lean, AIR.leanSpeed * dt), 0];
  if (!way) return [toward(angle, upright(angle), AIR.level * dt), 0];
  const next = toward(speed, way * AIR.turn, AIR.accel * dt);
  return [angle + next * dt, next];
}

const times = (count) => (count > 1 ? ` x${count}` : '');
function names(flip, spin) {
  return [
    flip && (flip > 0 ? 'BACKFLIP' : 'SALTO W PRZÓD') + times(turns(flip)),
    spin && `OBRÓT ${Math.max(1, turns(spin)) * 360}`,
  ].filter(Boolean);
}

// Nazwy do napisu na ekranie.
export function airNames(s) {
  if (s.hop <= 0) return s.cheerTime > 0 ? [`✅ ${s.cheer}`] : [];
  return names(Math.abs(s.flip) > 0.9 && s.flip, Math.abs(s.spin) > 0.9 && s.spin);
}

// Jedna klatka, po jeździe i górkach (hillJump.js). controls = airKeys(...).
export function stepAir(s, controls, dt) {
  if (s.trick === 'fall') return s;
  if (s.hop > 0) {
    let next = s;
    if (s.trick !== 'none' && s.hop > 0.5) { // koło w górze zamienia się w salto, z którego można wrócić
      next = { ...s, trick: 'none', flip: s.flip + s.tilt, tilt: 0, tiltSpeed: 0, time: 0 };
    }
    const ramp = onRamp(s.x, s.z);
    const [flip, flipSpeed] = rotate(next.flip, next.flipSpeed, controls.flip, dt, ramp);
    const [spin, spinSpeed] = rotate(next.spin, next.spinSpeed, controls.spin, dt, ramp);
    return { ...next, flip, flipSpeed, spin, spinSpeed, cheerTime: 0 };
  }
  if (!s.flip && !s.spin) return s.cheerTime > 0 ? { ...s, cheerTime: Math.max(0, s.cheerTime - dt) } : s;
  const off = Math.max(...[s.flip, s.spin].map((angle) => Math.abs(angle - upright(angle))));
  if (off > AIR.land) return fallDown(s);
  const done = names(turns(s.flip) && s.flip, turns(s.spin) && s.spin);
  if (done.length) return { ...s, ...noAir(), cheer: done.join(' + '), cheerTime: AIR.cheer };
  const settle = (angle) => toward(angle, 0, AIR.level * dt); // przechylenie znika płynnie, bez szarpnięcia
  return { ...s, flip: settle(s.flip), flipSpeed: 0, spin: settle(s.spin), spinSpeed: 0 };
}

// Przesuwa punkt (oczy) razem z obracającą się hulajnogą. center = środek obrotu.
export function turnPoint(point, center, { flip, spin, heading }) {
  const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
  const [dx, up, dz] = [point.x - center.x, point.y - center.y, point.z - center.z];
  const [back, side] = [dx * sin + dz * cos, dx * cos - dz * sin];
  const turned = back * Math.cos(flip) + up * Math.sin(flip);
  const [sin2, cos2] = [Math.sin(heading + spin), Math.cos(heading + spin)];
  return {
    x: center.x + sin2 * turned + cos2 * side,
    y: center.y + up * Math.cos(flip) - back * Math.sin(flip),
    z: center.z + cos2 * turned - sin2 * side,
  };
}
