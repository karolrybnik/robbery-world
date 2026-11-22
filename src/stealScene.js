// Kradzież auta (scenka po przytrzymaniu K): podchodzimy do drzwi kierowcy, otwieramy je,
// wyciągamy kierowcę (przewraca się, wstaje i ucieka), wsiadamy, drzwi się zamykają,
// a kamera odjeżdża za auto (widok z jazdy). Same liczby.
import { smooth } from './prologue.js';
import { driverSeat, chaseEye, CHASE } from './traffic.js';
import { SETTINGS } from './player.js';

export const STEAL_TIME = 3; // tyle sekund trwa scenka
const DOOR = { open: [0.5, 0.9], close: [2.6, 3] };
const PULL = [1, 1.5]; // kierowca wylatuje z auta i pada
const GET_UP = [2, 2.3]; // wstaje
const EYE = { come: [0, 0.7], sit: [2, 2.7] };

const part = (t, [a, b]) => smooth(Math.min(1, Math.max(0, (t - a) / (b - a))));
const lerp = (a, b, k) => a + (b - a) * k;
const mix = (p, q, k) => ({ x: lerp(p.x, q.x, k), y: lerp(p.y, q.y, k), z: lerp(p.z, q.z, k) });

function angleLerp(a, b, k) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * k;
}

// Kierunki auta: f = do przodu, l = w lewo (tam są drzwi kierowcy).
function axes(car) {
  return { f: { x: -Math.sin(car.heading), z: -Math.cos(car.heading) }, l: { x: -Math.cos(car.heading), z: Math.sin(car.heading) } };
}
const at = (car, l, f, along, out, y = 0) => ({ x: car.x + l.x * out + f.x * along, y, z: car.z + l.z * out + f.z * along });

// Gdzie stoimy przy drzwiach (lekko z przodu, żeby kierowca nie wpadł na nas).
export function doorSpot(car) {
  const { f, l } = axes(car);
  return at(car, l, f, 1.3, 1.7, SETTINGS.eyeHeight);
}

// Gdzie ląduje wyciągnięty kierowca.
export function driverFall(car) {
  const { f, l } = axes(car);
  return at(car, l, f, -0.8, 2.9);
}

// Stan scenki w chwili t. from = oczy gracza na starcie, fromYaw = gdzie wtedy patrzył.
// Zwraca { eye, yaw, pitch, door (0 zamknięte..1 otwarte), driver: { x, z, heading, tilt, running } | null, done }.
export function stealScene(car, t, from, fromYaw, withDriver = true) {
  const { l } = axes(car);
  const seat = driverSeat(car);
  const behind = chaseEye(car, car.heading); // kamera za autem, jak w czasie jazdy
  const stand = doorSpot(car);
  const lookDoor = Math.atan2(-(seat.x - stand.x), -(seat.z - stand.z));

  const come = part(t, EYE.come);
  const sit = part(t, EYE.sit);
  const eye = mix(mix(from, stand, come), behind, sit);
  const yaw = angleLerp(angleLerp(fromYaw, lookDoor, come), car.heading, sit);
  const door = part(t, DOOR.open) * (1 - part(t, DOOR.close));

  let driver = null;
  if (withDriver) {
    const pull = part(t, PULL);
    const fall = driverFall(car);
    const away = Math.atan2(-l.x, -l.z); // ucieka w bok, od auta
    driver = {
      x: lerp(seat.x, fall.x, pull), z: lerp(seat.z, fall.z, pull),
      heading: away + Math.PI, // twarzą do auta: wyciągamy go tyłem
      tilt: -(Math.PI / 2) * pull * (1 - part(t, GET_UP)), // pada na plecy, potem wstaje
      running: t >= GET_UP[1],
    };
    if (driver.running) {
      const run = (t - GET_UP[1]) * 5; // biegnie ok. 5 m/s
      driver = { ...driver, heading: away, x: fall.x + l.x * run, z: fall.z + l.z * run };
    }
  }
  return { eye, yaw, pitch: lerp(-0.1, CHASE.pitch, sit), door, driver, done: t >= STEAL_TIME };
}
