// Autobusy miejskie: jeżdżą jak auta, ale zatrzymują się przy przystankach, podjeżdżają do krawężnika i otwierają drzwi.
// Same liczby, bez grafiki.
import { gap } from './marokoRoutes.js';

export const BUS = {
  count: 3, near: 70, spawn: [150, 270], apart: 120,
  halfLength: 6, halfWidth: 1.28, axle: 2.95, top: [11.5, 8], brake: 1.3, // hamuje łagodnie, bo ludzie stoją
  doors: [4.65, 0.66, -4.27], // środki drzwi wzdłuż autobusu (+ = do przodu), wszystkie po prawej
  open: 1.1, // tyle sekund otwierają się drzwi
  halt: [10, 7], // stoi co najmniej 10 s i do 7 s dłużej
};
// Numery linii są wymyślone, a nazwy końcowych przystanków są z mapy Rybnika.
export const LINES = [
  { no: 24, to: 'Boguszowice Osiedle Pętla' }, { no: 11, to: 'Orzepowice Szpital' }, { no: 33, to: 'Chwałowice Pętla' },
];
const SEES = 45; // z tylu metrów kierowca widzi przystanek

// Najbliższy przystanek przed autobusem: { place, room, curb } (room = ile metrów do miejsca zatrzymania) albo null.
export function stopAhead(bus, stops) {
  const { points, s } = bus.route;
  let way = -s;
  for (let i = 0; i < points.length; i++) {
    if (i > 0) way += gap(points[i - 1], points[i]);
    if (way > SEES) return null;
    for (const { place, along, curb } of stops.get(points[i][2]) ?? []) {
      const room = way + along - (place.covered ? 2.6 : 4.4); // przednie drzwi stają przy słupku albo przy końcu wiaty
      if (place.id !== bus.served && room > -1.5 && room < SEES) return { place, room, curb };
    }
  }
  return null;
}

// Przed zwykłą jazdą (stepCar): co autobus robi przy przystanku. limit = najwyższa prędkość, shift = zjazd do krawężnika.
export function driveBus(bus, stops, dt, rng) {
  if (bus.halt) {
    const left = bus.halt.left - dt;
    const doors = Math.max(0, Math.min(1, bus.doors + (left > BUS.open ? dt : -dt) / BUS.open));
    // opened = w tej klatce drzwi właśnie się otworzyły
    if (left > 0) return { ...bus, doors, halt: { ...bus.halt, left, opened: doors > 0.95 && bus.doors <= 0.95 }, limit: 0 };
    return { ...bus, doors: 0, halt: null, served: bus.halt.place.id, limit: Infinity };
  }
  const next = stopAhead(bus, stops);
  if (!next) return { ...bus, ...pull(bus, 0, dt), limit: Infinity };
  const moved = { ...bus, ...pull(bus, next.room < 28 ? Math.max(0, next.curb - BUS.halfWidth - 0.3) : 0, dt) };
  if (next.room < 0.35 && bus.speed < 1) return { ...moved, limit: 0, halt: { place: next.place, left: BUS.halt[0] + rng() * BUS.halt[1] } };
  return { ...moved, limit: Math.max(0.5, Math.sqrt(2 * BUS.brake * Math.max(0, next.room - 0.2))) };
}

// Zjazd w bok jest tym szybszy, im szybciej jedzie. yaw = o ile autobus jest wtedy skręcony.
function pull(bus, wanted, dt) {
  const step = 0.14 * bus.speed * dt;
  const change = Math.max(-step, Math.min(step, wanted - bus.shift));
  const yaw = bus.speed > 0.1 && dt > 0 ? Math.atan(change / (bus.speed * dt)) : 0;
  return { shift: bus.shift + change, yaw: bus.yaw + (yaw - bus.yaw) * Math.min(1, dt * 3) };
}

// Miejsce autobusu po przesunięciu od osi pasa w prawo.
export function shifted(bus) {
  return { ...bus, x: bus.x + Math.cos(bus.heading) * bus.shift, z: bus.z - Math.sin(bus.heading) * bus.shift, heading: bus.heading - bus.yaw };
}

// Punkt przy drzwiach nr k. out = ile metrów od boku autobusu (minus = w środku).
export function doorAt(bus, k, out) {
  const [sin, cos] = [Math.sin(bus.heading), Math.cos(bus.heading)];
  const side = BUS.halfWidth + out;
  return [bus.x - sin * BUS.doors[k] + cos * side, bus.z - cos * BUS.doors[k] - sin * side];
}
export const doorsOpen = (bus) => Boolean(bus.halt) && bus.doors > 0.95;
