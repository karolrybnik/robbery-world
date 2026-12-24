// Hulajnogi w Escooter Life: jazda, hamowanie, skręcanie, wsiadanie. Bez grafiki, łatwo to testować.
// Jedzie tak jak motor (stepBike), tylko ma swoje liczby i prawdziwe ściany dzielnicy.
import { pullOf } from './slopes.js';
import { stepBike } from './bike.js';
import { slide } from './marokoMap.js';
import { SCOOTERS } from './scooterTypes.js';
import { STAND, seatGap } from './ecrossTricks.js';
import { lying, noTrick, tiltPoint, wheelsOf } from './scooterTricks.js';

const KMH = 3.6; // 1 m/s = 3,6 km/h

export const SCOOTER = {
  maxSpeed: 84 / KMH, // 84 km/h: Joyor T10 w trybie Dual. Inne modele: top w scooterTypes.js
  slowDown: 6, // po zmianie Dual na Single zwalnia płynnie do 50 km/h
  maxReverse: 1, // do tyłu tylko powoli odpychamy się nogą
  friction: 1.2, // zwalnianie bez gazu
  freeRoll: 0.3, // ...a tyle zostaje na stromym zjeździe, gdzie silnik już nie hamuje
  rollFrom: 0.3, // od takiego nachylenia (m/s², ok. 3%) hulajnoga puszczona bez hamulca sama się stacza
  rollBack: 2, // tyłem najwyżej tyle m/s
  turnRate: 1.8, // najszybszy skręt
  radius: 0.4, // "grubość" przy zderzeniach
  mountDistance: 2.5,
  eyeHeight: 1.72, // stoimy na podeście
  eyeBack: 0.2, // oczy trochę za środkiem hulajnogi
  maxLean: 0.3, // pochylenie w zakręcie (radiany)
  fov: 75, // szerokość widoku na postoju
};

// Tryby silników (M na hulajnodze). maxSpeed = najwyższa prędkość na liczniku.
// boost = świat ucieka tyle razy szybciej, niż pokazuje licznik (celowo w grze: ma być czuć prędkość)
// startAccel/endAccel = jak mocno rusza i jak przyspiesza przy dużej prędkości, sideGrip = im mniej, tym szersze zakręty
// fastFov = szerokość widoku przy pełnej prędkości, shake = drżenie obrazu (metry)
export const MODES = {
  single: { label: 'SINGLE', maxSpeed: 50 / KMH, boost: 1, startAccel: 5, endAccel: 0.5, brake: 8, sideGrip: 7, fastFov: 75, shake: 0 },
  dual: { label: 'DUAL', maxSpeed: SCOOTER.maxSpeed, boost: 1.7, startAccel: 8, endAccel: 1, brake: 12, sideGrip: 11, fastFov: 102, shake: 0.008 },
};

// VESC ze studia (scooter.vesc = true): mocny sterownik silnika. Hulajnoga jest parę razy szybsza i umie jechać tyłem.
// limit = szybciej nie pojedzie żadna, reverse = najszybciej do tyłu (oba w km/h), maxAccel = najmocniejszy start (m/s²)
export const VESC = { power: 3, limit: 300, reverse: 30, maxAccel: 30, brake: 2 };

// Najwyższa prędkość na liczniku w km/h.
export function topSpeed({ model, vesc = false }) {
  const { top } = SCOOTERS[model];
  return vesc ? Math.min(VESC.limit, top * VESC.power) : top;
}

// Joyor T10 stoi na chodniku przed Orzepowicką 18A, obok miejsca startu. model = nazwa z scooterTypes.js.
export function createScooter({ x = -184.8, z = -100, heading = -0.22, model = 't10' } = {}) {
  const mode = SCOOTERS[model].dual ? 'dual' : 'single';
  return { x, z, heading, model, speed: 0, steer: 0, lean: 0, trip: 0, vesc: false, mode, boost: MODES[mode].boost, ...noTrick() };
}

// Liczby trybu dla tej hulajnogi. Dwa silniki: Dual = cała moc, Single = najwyżej 50. Jeden silnik: zawsze Single z jej prędkością.
export function modeOf(scooter) {
  const mode = stockMode(scooter);
  if (!scooter.vesc) return mode;
  return {
    ...mode,
    maxSpeed: Math.min(VESC.limit / KMH, mode.maxSpeed * VESC.power),
    startAccel: Math.min(VESC.maxAccel, mode.startAccel * VESC.power),
    endAccel: mode.endAccel * VESC.power,
    brake: mode.brake * VESC.brake, // z dużej prędkości trzeba się jakoś zatrzymać
  };
}

function stockMode(scooter) {
  const { top, dual } = SCOOTERS[scooter.model];
  const mode = MODES[scooter.mode];
  if (dual && scooter.mode === 'single') return { ...mode, maxSpeed: (top > 50 ? 50 : top * 0.7) / KMH }; // na jednym silniku zawsze wolniej
  const power = dual ? top / 84 : top / 50; // szybsza hulajnoga mocniej rusza
  return { ...mode, maxSpeed: top / KMH, startAccel: mode.startAccel * Math.max(0.6, Math.min(2.4, power)) };
}

// M: zmienia Single na Dual i z powrotem (tylko gdy hulajnoga ma dwa silniki).
export function switchMode(scooter) {
  if (!SCOOTERS[scooter.model].dual) return scooter;
  return { ...scooter, mode: scooter.mode === 'dual' ? 'single' : 'dual' };
}

// Co pokazuje licznik: prędkość w km/h (zawsze na plusie) i przejechane kilometry.
export function readout(scooter) {
  return { speed: Math.round(Math.abs(scooter.speed) * KMH), trip: (scooter.trip / 1000).toFixed(1) };
}

const smooth = (from, to, dt) => from + (to - from) * Math.min(1, dt * 8);

// Jeden krok jazdy. keys: forward = gaz, back = hamulec, left/right = skręt. grip = przyczepność (na bandzie pumptracku większa niż 1).
export function stepScooter(scooter, keys, dt, walls, grip = 1) {
  const speed = Math.abs(scooter.speed);
  const pull = scooter.hop ? 0 : pullOf(scooter); // + = pod górę
  const coasting = !keys.forward && !keys.back;
  // Zatrzymana hamulcem stoi. Puszczona bez hamulca rusza z góry sama, przodem albo tyłem.
  const rolls = !keys.back && (scooter.rolls || speed > 0.5);
  const sliding = rolls && coasting && Math.abs(pull) > SCOOTER.rollFrom;
  const helped = scooter.speed < 0 ? pull : -pull; // ile ciężar pomaga jechać w tę samą stronę
  const mode = modeOf(scooter);
  const boost = smooth(scooter.boost, mode.boost, dt / 4); // po zmianie trybu w czasie jazdy nie szarpie
  const spec = {
    ...SCOOTER,
    maxSpeed: Math.max(mode.maxSpeed, speed - SCOOTER.slowDown * dt),
    maxReverse: scooter.vesc ? VESC.reverse / KMH : sliding ? SCOOTER.rollBack : SCOOTER.maxReverse,
    friction: Math.max(SCOOTER.freeRoll, SCOOTER.friction - 2.5 * Math.max(0, helped)),
    brake: mode.brake,
    accel: mode.endAccel + (mode.startAccel - mode.endAccel) * Math.max(0, 1 - speed / mode.maxSpeed),
    turnRate: Math.min(SCOOTER.turnRate, (mode.sideGrip * grip) / Math.max(speed, 0.1)),
  };
  const next = stepBike(scooter, keys, dt, [], spec);
  // Ciężar ciągnie w dół ulicy. Hamowanie do zera nie włącza wstecznego.
  if (pull && (next.speed > 0 || sliding)) {
    const slowest = sliding && next.speed <= 0 ? -spec.maxReverse : 0;
    next.speed = Math.max(slowest, Math.min(spec.maxSpeed, next.speed - pull * dt));
    next.x = scooter.x - Math.sin(next.heading) * next.speed * dt;
    next.z = scooter.z - Math.cos(next.heading) * next.speed * dt;
  }
  const spot = slide(scooter, (next.x - scooter.x) * boost, (next.z - scooter.z) * boost, walls, SCOOTER.radius);

  // Przy ścianie zostaje tylko tyle prędkości, ile naprawdę przejechaliśmy do przodu.
  const ahead = (-(spot.x - scooter.x) * Math.sin(next.heading) - (spot.z - scooter.z) * Math.cos(next.heading)) / boost;
  if (dt > 0 && Math.abs(ahead / dt) < Math.abs(next.speed) - 0.01) next.speed = ahead / dt;

  const steer = (keys.left ? 1 : 0) - (keys.right ? 1 : 0);
  const lean = steer * SCOOTER.maxLean * Math.min(1, Math.abs(next.speed) / 10);
  return {
    ...next,
    ...spot,
    rolls,
    steer: smooth(scooter.steer, steer, dt),
    lean: smooth(scooter.lean, lean, dt),
    trip: scooter.trip + Math.hypot(spot.x - scooter.x, spot.z - scooter.z) / boost, // zgodnie z licznikiem
    boost,
  };
}

export function canMountScooter(player, scooter) {
  return Boolean(player.onGround) && Math.hypot(player.x - scooter.x, player.z - scooter.z) <= SCOOTER.mountDistance;
}

// Gdzie stajemy po zejściu: krok w lewo od hulajnogi (przy ścianie bliżej niej).
export function stepOff(scooter, walls) {
  return slide(scooter, -Math.cos(scooter.heading) * 0.8, Math.sin(scooter.heading) * 0.8, walls);
}

// Uczucie prędkości: jak szeroki ma być widok i jak mocno drży obraz. speed = m/s, time = sekundy.
export function speedFeel(speed, time, mode = 'dual') {
  const k = Math.min(1, Math.abs(speed) / SCOOTER.maxSpeed);
  const { fastFov, shake } = MODES[mode];
  return { fov: SCOOTER.fov + (fastFov - SCOOTER.fov) * k ** 1.5, shake: Math.sin(time * 71) * Math.sin(time * 43) * shake * k * k };
}

// Oczy: pochylają się razem z hulajnogą, a po upadku są tuż nad ziemią.
export function scooterEye(scooter) {
  const type = SCOOTERS[scooter.model];
  const lift = seatGap(scooter) + scooter.stand * STAND.height;
  const height = (type.eye ?? SCOOTER.eyeHeight) + lift; // na e-crossie siedzimy, więc oczy są niżej
  const side = -Math.sin(scooter.lean) * height;
  const { heading } = scooter;
  const eye = tiltPoint(height * Math.cos(scooter.lean), SCOOTER.eyeBack - scooter.stand * STAND.forward, scooter.tilt, wheelsOf(type));
  return {
    x: scooter.x + Math.sin(heading) * eye.z + Math.cos(heading) * side,
    y: eye.y + (0.35 - eye.y) * lying(scooter) + scooter.hop,
    z: scooter.z + Math.cos(heading) * eye.z - Math.sin(heading) * side,
  };
}
