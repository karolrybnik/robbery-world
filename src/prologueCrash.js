// Wypadek z intra (w zwolnionym tempie) i to, co po nim: policja dookoła, czołganie do brata, kopnięcie SWAT-a.
import {
  ESCAPE_ROUTE, CRASH_S, IMPACT, RAM_SPEED, RIDE, pointAt, brotherFlight, playerFall, headingTo, smooth,
} from './prologue.js';
import { addCar, addPerson, removeCars, placeBike } from './prologueActors.js';
import { stepRide, stepChase, passengerEye, forwardOf, rightOf, turnToward } from './prologueChase.js';

const along = (p, dir, d) => ({ x: p.x + dir.x * d, z: p.z + dir.z * d });
const LOOK_RIGHT = 1; // o tyle obracamy głowę w prawo, kiedy widać nadjeżdżający radiowóz
const CAR_HALF = 2.3; // od środka radiowozu do jego przodu

// Początek sceny: radiowóz wyjeżdża z prawej strony drogi.
export function startCrash(ride, actors) {
  const impact = pointAt(ESCAPE_ROUTE, CRASH_S);
  const h = impact.heading;
  const crash = { impact, h, fwd: forwardOf(h), right: rightOf(h), yaw: 0 };
  crash.ram = addCar(actors, { x: impact.x, z: impact.z, heading: h + Math.PI / 2 }).state; // jedzie w lewo, prosto w nas
  crash.brotherLands = along(impact, crash.fwd, brotherFlight(99).ahead);
  return crash;
}

// Jedna klatka wypadku. st = czas filmu od początku sceny (już spowolniony), dt = krok czasu filmu.
// Zwraca { eye, roll, done }.
export function stepCrash(crash, ride, actors, input, st, dt, time) {
  const { impact, h, fwd, right, ram } = crash;
  stepChase(ride, actors, dt, time, false);
  if (st < IMPACT) {
    // jeszcze jedziemy, a z prawej nadjeżdża radiowóz
    ride.s = CRASH_S - RIDE.speed * (IMPACT - st);
    stepRide(ride, actors, input, 0, RIDE.speed, false);
    Object.assign(ram, along(impact, right, CAR_HALF + RAM_SPEED * (IMPACT - st)));
    input.yaw = h - LOOK_RIGHT * smooth(st / 0.5);
    input.pitch *= 0.9;
    crash.yaw = input.yaw;
    return { eye: passengerEye(ride), roll: 0, done: false };
  }

  const a = st - IMPACT; // ile po uderzeniu
  // radiowóz hamuje, motor przewraca się i sunie po asfalcie
  Object.assign(ram, along(impact, right, CAR_HALF - 3.5 * smooth(a / 0.6)));
  ram.heading = h + Math.PI / 2 + 0.4 * smooth(a / 0.6);
  const bikeAt = along(along(impact, fwd, 4 * smooth(a / 0.9)), right, -1.5 * smooth(a / 0.9));
  placeBike(actors, bikeAt.x, bikeAt.z, h + 0.6 * smooth(a / 0.9), smooth(a / 0.4));

  // brat leci przez kierownicę głową do przodu
  const flight = brotherFlight(a);
  const center = along(impact, fwd, flight.ahead);
  actors.brother.pose = { center: { x: center.x, y: flight.y, z: center.z }, tilt: flight.tilt };
  actors.brother.state.heading = h;

  // a my spadamy kawałek obok niego
  const fall = playerFall(a);
  const at = along(along(impact, fwd, fall.ahead - 0.65), right, fall.side);
  const eye = { x: at.x, y: fall.eye, z: at.z };
  input.yaw = crash.yaw + (turnToward(crash.yaw, headingTo(at, crash.brotherLands), 1) - crash.yaw) * smooth(a / 0.9);
  input.pitch = -0.2 * smooth(a / 0.9);
  crash.lying = at;
  return { eye, roll: fall.roll, done: a >= 2 };
}

// Czarny ekran: dookoła stają radiowozy, policja i SWAT. Zwraca, kto nas kopnie.
export function surround(crash, actors) {
  removeCars(actors);
  const { fwd, right, lying: P, brotherLands: B } = crash;
  const spot = (base, f, r) => along(along(base, fwd, f), right, r);
  for (const [f, r, swat] of [[-7, 5, false], [-5, -6, false], [13, -5, false], [6, 9, true]]) {
    const at = spot(P, f, r);
    addCar(actors, { x: at.x, z: at.z, heading: crash.h + (r > 0 ? 0.9 : -0.7) }, swat);
  }
  const aimAt = (kind, at) => addPerson(actors, kind, at.x, at.z, headingTo(at, P));
  aimAt('police', spot(B, 3, 2));
  aimAt('police', spot(B, 2.5, -2.5));
  aimAt('police', spot(P, -3, -2.5));
  aimAt('swat', spot(P, 2.5, 3.5));
  aimAt('swat', spot(B, -1, 3.5));
  aimAt('swat', spot(P, -2.5, 2.5));
  const kicker = aimAt('swat', spot(P, 0.3, 1.8)); // stoi tuż po prawej
  return kicker;
}
