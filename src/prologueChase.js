// Ucieczka w intrze: brat prowadzi czarny motor, radiowozy jadą za nami, a my strzelamy do nich z tyłu motoru.
import { START, ESCAPE_ROUTE, RIDE, CHASE, pointAt, shotHitsCar } from './prologue.js';
import { addCar, placeBike } from './prologueActors.js';
import { aimDirection } from './combat.js';
import { showPooled } from './tracer.js';
import { startShot, muzzlePosition } from './fist.js';

const SHOT_GAP = 0.2; // sekundy między naszymi strzałami
const RANGE = 120;
const POLICE_SHOT_GAP = 0.8; // co tyle sekund strzela któryś radiowóz (zawsze trochę obok)

// Najkrótszy obrót z angle w stronę target (k = jaka część drogi).
export function turnToward(angle, target, k) {
  const d = Math.atan2(Math.sin(target - angle), Math.cos(target - angle));
  return angle + d * k;
}

export const forwardOf = (h) => ({ x: -Math.sin(h), z: -Math.cos(h) });
export const rightOf = (h) => ({ x: Math.cos(h), z: -Math.sin(h) });

// s = ile metrów trasy już przejechaliśmy.
export function createRide() {
  return { s: 0, speed: 0, heading: START.bike.heading, x: START.bike.x, z: START.bike.z, cooldown: 0, respawn: 0, policeShot: 1 };
}

// Motor i brat stoją tam, gdzie mówi ride.
export function placeRiders(ride, actors) {
  placeBike(actors, ride.x, ride.z, ride.heading);
  const f = forwardOf(ride.heading);
  const brother = actors.brother;
  brother.pose = null;
  brother.state = { ...brother.state, x: ride.x + f.x * 0.1, z: ride.z + f.z * 0.1, heading: ride.heading, moving: false, aiming: false };
}

// Jedna klatka jazdy. speed = stała prędkość (w zwolnionej scenie) albo null (przyspieszamy).
// look = czy głowa gracza skręca razem z motorem.
export function stepRide(ride, actors, input, dt, speed = null, look = true) {
  ride.speed = speed ?? Math.min(RIDE.speed, ride.speed + RIDE.accel * dt);
  ride.s += ride.speed * dt;
  const p = pointAt(ESCAPE_ROUTE, ride.s);
  const before = ride.heading;
  ride.heading = turnToward(ride.heading, p.heading, Math.min(1, dt * 5));
  if (look) input.yaw += ride.heading - before;
  ride.x = p.x;
  ride.z = p.z;
  placeRiders(ride, actors);
}

// Oczy pasażera: za bratem, trochę wyżej.
export function passengerEye(ride) {
  const f = forwardOf(ride.heading);
  return { x: ride.x - f.x * 0.65, y: 1.75, z: ride.z - f.z * 0.65 };
}

function wreck(car, rng) {
  Object.assign(car, { wrecked: true, speed: RIDE.speed, dir: car.heading, spin: rng() < 0.5 ? -3 : 3 });
}

// Radiowozy za nami. spawn = czy dojeżdżają nowe (w czasie wypadku już nie).
export function stepChase(ride, actors, dt, time, spawn = true) {
  if (spawn && ride.s > CHASE.startAt) {
    ride.respawn -= dt;
    const alive = actors.cars.filter((c) => !c.state.wrecked);
    if (alive.length < CHASE.maxCars && ride.respawn <= 0) {
      const used = alive.map((c) => c.state.target);
      const target = CHASE.gaps.find((g) => !used.includes(g)) ?? CHASE.gaps.at(-1);
      const lane = actors.cars.length % 2 ? 1.6 : -1.6;
      addCar(actors, { x: ride.x, z: ride.z, heading: ride.heading, gap: target + 40, target, hits: 0, wrecked: false, lane });
      ride.respawn = CHASE.respawn;
    }
  }
  for (const car of actors.cars) {
    const c = car.state;
    if (c.wrecked) {
      // wypada z drogi: zwalnia, kręci się i przechyla
      c.speed = Math.max(0, c.speed - 14 * dt);
      c.x += -Math.sin(c.dir) * c.speed * dt;
      c.z += -Math.cos(c.dir) * c.speed * dt;
      c.heading += c.spin * dt * (c.speed / RIDE.speed);
      c.roll = Math.min(0.35, c.roll + dt * 0.8);
      continue;
    }
    c.gap += (c.target - c.gap) * Math.min(1, dt * 0.6); // dogania nas
    const cs = ride.s - c.gap;
    c.visible = cs > 0; // jeszcze nie wyjechał zza rogu
    const p = pointAt(ESCAPE_ROUTE, Math.max(0, cs));
    const side = rightOf(p.heading);
    const wobble = c.lane + Math.sin(time * 0.8 + c.target) * 1.2;
    Object.assign(c, { x: p.x + side.x * wobble, z: p.z + side.z * wobble, heading: p.heading });
  }
}

// Nasz strzał (lewy klik, trzymany strzela dalej). onWreck = radiowóz wypadł z drogi.
export function playerShoots(ride, actors, input, fist, eye, dt, onWreck) {
  ride.cooldown = Math.max(0, ride.cooldown - dt);
  if (!(input.attackPressed || input.attackHeld) || ride.cooldown > 0) return;
  ride.cooldown = SHOT_GAP;
  startShot(fist);
  actors.sounds?.shot();
  const dir = aimDirection(input.yaw, input.pitch);
  const targets = actors.cars.map((c) => (c.state.visible === false ? { ...c.state, wrecked: true } : c.state));
  const hit = shotHitsCar(targets, eye, dir, RANGE);
  const to = { x: eye.x + dir.x * hit.distance, y: eye.y + dir.y * hit.distance, z: eye.z + dir.z * hit.distance };
  showPooled(actors.tracers, muzzlePosition(fist), to);
  if (hit.index === -1) return;
  const car = actors.cars[hit.index].state;
  car.hits++;
  if (car.hits >= CHASE.hits) {
    wreck(car, actors.rng);
    onWreck();
  }
}

// Policja strzela do nas z radiowozów, ale zawsze trochę obok (to film, nie da się tu zginąć).
export function policeShoot(ride, actors, eye, dt) {
  ride.policeShot -= dt;
  if (ride.policeShot > 0) return;
  ride.policeShot = POLICE_SHOT_GAP;
  const alive = actors.cars.filter((c) => !c.state.wrecked && c.state.visible !== false);
  if (alive.length === 0) return;
  const car = alive[Math.floor(actors.rng() * alive.length)].state;
  const miss = () => (actors.rng() < 0.5 ? -1 : 1) * (0.7 + actors.rng() * 1.2);
  showPooled(actors.tracers, { x: car.x, y: 1.4, z: car.z }, { x: eye.x + miss(), y: eye.y + miss() * 0.4, z: eye.z + miss() });
  actors.sounds?.shotAt(car, eye);
}
