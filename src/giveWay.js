// Zjeżdżanie z pasa: korytarz życia (auta stają po prawej, dopóki straż albo karetka nie przejedzie) i omijanie wraków. Same liczby.
import { relative } from './cyclists.js';

export const YIELD = { ahead: 55, behind: 6, side: 8, path: 3.2, pull: 1.25, oneWay: 1.8, creep: 3 };
export const PASS = { gap: 2.7, near: 13, clear: 32, speed: 4.5 }; // omijanie: metry w bok od wraku, skąd zaczyna i ile musi być wolne z naprzeciwka

// O ile zjechać w bok (minus = w lewo), żeby minąć stojące things. shift = o ile już jesteśmy z boku.
export function around(car, things, shift, near = PASS.near, behind = 6) {
  let best = 0;
  for (const thing of things) {
    const { along, side } = relative(car, thing);
    const off = side + shift; // licząc od środka pasa
    if (along < -behind || along > near || Math.abs(off) > PASS.gap) continue;
    const wanted = off > -0.6 ? off - PASS.gap : off + PASS.gap; // najchętniej lewą stroną
    if (Math.abs(wanted) > Math.abs(best)) best = wanted;
  }
  return best;
}

// Z naprzeciwka nic nie jedzie.
const clear = (car, cars) => !cars.some((c) => {
  if (c.down || c === car || Math.cos(c.heading - car.heading) > -0.5) return false;
  const { along, side } = relative(car, c);
  return along > 0 && along < PASS.clear && Math.abs(side) < 5;
});

// Co ma zrobić auto: { limit: najwyższa prędkość, pull: ile metrów jest w prawo od swojego pasa, yaw: o ile jest skręcone, passing: właśnie omija wrak }.
export function giveWay(car, sirens, dt, cars = []) {
  let [limit, wanted] = [Infinity, 0];
  const wrecks = cars.filter((c) => c.down);
  const pass = wrecks.length && !car.bus ? around(car, wrecks, car.pull ?? 0) : 0;
  const passing = Boolean(pass) && (car.pull < -0.8 || clear(car, cars));
  if (passing) [limit, wanted] = [PASS.speed, pass];
  for (const siren of sirens) {
    const { along, side } = relative(siren, car);
    if (along < -YIELD.behind || along > YIELD.ahead || Math.abs(side) > YIELD.side) continue;
    const across = Math.abs(Math.sin(car.heading - siren.heading)) > 0.6;
    if (across) { // na skrzyżowaniu: kto już wjechał, ten ucieka, reszta czeka
      if (Math.abs(side) > YIELD.path) limit = 0;
      continue;
    }
    wanted = car.route.edge.side ? YIELD.pull : YIELD.oneWay;
  }
  const pull = car.pull ?? 0;
  const rate = 0.6 + (wanted < 0 ? 0.45 : 0.25) * car.speed;
  const next = pull + Math.max(-rate * dt, Math.min(rate * dt, wanted - pull));
  if (wanted > 0 && !passing) limit = Math.min(limit, wanted - next > 0.15 ? YIELD.creep : 0);
  return { limit, passing, pull: next, yaw: dt > 0 ? Math.atan2(next - pull, Math.max(1.5, car.speed) * dt) : 0 };
}

// Wóz na sygnale stoi, bo ktoś mu zajechał drogę: kto jest w poprzek, ten przed nim przejeżdża, zamiast też stać.
export const inWay = (car, others) => others.filter((o) => !(o.stuck > 1.5 && Math.abs(Math.sin(car.heading - o.heading)) > 0.5));

// Miejsce auta po zjechaniu ze swojego pasa.
export function pulled(car, { pull, yaw }) {
  if (!pull && !car.pull) return car;
  return { ...car, pull, x: car.x + Math.cos(car.heading) * pull, z: car.z - Math.sin(car.heading) * pull, heading: car.heading - yaw };
}
