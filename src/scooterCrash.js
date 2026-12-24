// Zderzenia hulajnogi: kiedy uderzenie w ścianę albo auto kończy się wywrotką i jak długo ekran jest biały.
// Same liczby, bez grafiki.
import { bodyOf } from './marokoLife.js';
import { fallDown } from './scooterTricks.js';

export const CRASH = {
  minSpeed: 15 / 3.6, // wolniej niż 15 km/h tylko się zatrzymujemy
  stopped: 0.3, // ściana zabrała tyle prędkości (0.3 = 30%) = uderzenie, mniej = tylko otarcie
  white: 0.35, // tyle sekund ekran jest całkiem biały...
  fade: 0.9, // ...a potem przez tyle wraca obraz
};

// Czy ściana nas zatrzymała. before/after = hulajnoga przed i po jednej klatce jazdy.
export function hitWall(before, after) {
  return before.trick !== 'fall' && before.speed > CRASH.minSpeed && after.speed < before.speed * (1 - CRASH.stopped);
}

// Czy wjechaliśmy w auto z dużą prędkością. from = gdzie hulajnoga była klatkę wcześniej.
// Liczy się różnica prędkości: auto, które jedzie tak samo szybko jak my, nie robi krzywdy.
export function hitCar(scooter, car, from) {
  if (scooter.trick === 'fall' || scooter.speed <= CRASH.minSpeed) return false;
  const [sin, cos] = [Math.sin(car.heading), Math.cos(car.heading)];
  const along = -(from.x - car.x) * sin - (from.z - car.z) * cos; // + = przed autem
  const side = (from.x - car.x) * cos - (from.z - car.z) * sin; // + = po prawej
  const speed = scooter.speed * scooter.boost;
  const turn = scooter.heading - car.heading;
  const frontal = Math.abs(along) - bodyOf(car).halfLength > Math.abs(side) - bodyOf(car).halfWidth; // przód albo tył auta, a nie bok
  const closing = frontal
    ? -Math.sign(along) * (speed * Math.cos(turn) - car.speed)
    : Math.sign(side) * speed * Math.sin(turn);
  return closing > CRASH.minSpeed;
}

export function crashed(scooter) {
  return { ...fallDown(scooter), speed: 0 };
}

// Jak biały jest ekran (1 = cały), time = ile sekund minęło od uderzenia.
export function whiteness(time) {
  return Math.max(0, Math.min(1, 1 - (time - CRASH.white) / CRASH.fade));
}
