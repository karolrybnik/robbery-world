// Motor (i ukradzione auto): jazda, skręcanie, wsiadanie i zsiadanie. Bez grafiki, łatwo to testować.
// spec = liczby pojazdu (BIKE, CAR z traffic.js albo pojazd z salonu: specOf).
// bike.model = który to nasz pojazd (garage.js), np. 'motor' albo 'race'.
import { hitsAny, createPlayer } from './player.js';
import { CAR_BASE, vehicleOf } from './garage.js';

export const BIKE = {
  maxSpeed: 22, // m/s (ok. 80 km/h)
  maxReverse: 4, // do tyłu jedzie powoli
  accel: 9, // jak szybko przyspiesza
  brake: 18, // jak mocno hamuje
  friction: 3, // zwalnianie bez gazu
  turnRate: 1.8, // jak szybko skręca
  radius: 0.6, // "grubość" motoru przy zderzeniach
  mountDistance: 2.5, // z jakiej odległości da się wsiąść
  eyeHeight: 1.5, // wysokość oczu na motorze
  seatOffset: 0.3, // siedzimy trochę za środkiem motoru
};

// heading: w którą stronę patrzy przód motoru (tak jak yaw gracza).
export function createBike({ x, z, heading = 0, model = 'motor' }) {
  return { x, z, heading, speed: 0, model };
}

// Liczby naszego pojazdu: motor albo auto z salonu.
export function specOf(bike) {
  const v = vehicleOf(bike);
  return { ...(v.kind === 'car' ? CAR_BASE : BIKE), ...v.spec };
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function nextSpeed(speed, keys, dt, spec) {
  if (keys.forward) return speed + (speed < 0 ? spec.brake : spec.accel) * dt;
  if (keys.back) return speed - (speed > 0 ? spec.brake : spec.accel) * dt;
  const drop = spec.friction * dt;
  return Math.abs(speed) <= drop ? 0 : speed - Math.sign(speed) * drop;
}

// Jeden krok jazdy. keys: forward = gaz, back = hamulec/wsteczny, left/right = skręt.
export function stepBike(bike, keys, dt, solids, spec = specOf(bike)) {
  const speed = clamp(nextSpeed(bike.speed, keys, dt, spec), -spec.maxReverse, spec.maxSpeed);

  let steer = 0;
  if (keys.left) steer += 1;
  if (keys.right) steer -= 1;
  const grip = Math.min(1, Math.abs(speed) / 4); // stojący motor nie skręca
  const heading = bike.heading + steer * spec.turnRate * grip * Math.sign(speed) * dt;

  const next = { ...bike, heading, speed };
  const dx = -Math.sin(heading) * speed * dt;
  const dz = -Math.cos(heading) * speed * dt;
  let blocked = false;

  // Osobno X i Z, żeby przy ścianie motor się "ześlizgiwał", a nie stawał w miejscu.
  if (hitsAny({ x: next.x + dx, y: 0, z: next.z }, solids, spec.radius)) blocked = true;
  else next.x += dx;
  if (hitsAny({ x: next.x, y: 0, z: next.z + dz }, solids, spec.radius)) blocked = true;
  else next.z += dz;

  if (blocked) next.speed *= 0.5; // uderzenie wytraca prędkość
  return next;
}

export function canMount(player, bike) {
  return Math.hypot(player.x - bike.x, player.z - bike.z) <= specOf(bike).mountDistance;
}

// Gdzie postawić gracza po zsiadaniu: z prawej, z lewej albo za motorem.
// Zwraca null, jeśli wszędzie jest ściana.
// distance = jak daleko od środka (auto jest szersze niż motor).
export function dismountSpot(bike, solids, distance = 1.3) {
  const sin = Math.sin(bike.heading);
  const cos = Math.cos(bike.heading);
  const spots = [
    { x: bike.x + cos * distance, z: bike.z - sin * distance }, // prawa strona
    { x: bike.x - cos * distance, z: bike.z + sin * distance }, // lewa strona
    { x: bike.x + sin * distance, z: bike.z + cos * distance }, // z tyłu
  ];
  return spots.find((s) => !hitsAny({ x: s.x, y: 0, z: s.z }, solids)) ?? null;
}

// F: wsiadanie albo zsiadanie. Zwraca nowy { player, bike, riding } i mounted = true, gdy właśnie wsiedliśmy.
export function toggleRide({ player, bike, riding }, solids) {
  if (riding) {
    const spot = dismountSpot(bike, solids, specOf(bike).dismountDistance ?? 1.3);
    if (!spot) return { player, bike, riding, mounted: false }; // ściany dookoła, nie da się zsiąść
    return { player: { ...createPlayer({ x: spot.x, y: 0, z: spot.z }), onGround: true }, bike: { ...bike, speed: 0 }, riding: false, mounted: false };
  }
  const mounted = Boolean(player.onGround) && canMount(player, bike);
  return { player, bike, riding: mounted, mounted };
}

// Gdzie są oczy gracza siedzącego na motorze.
export function riderEye(bike) {
  const spec = specOf(bike);
  return {
    x: bike.x + Math.sin(bike.heading) * spec.seatOffset,
    y: spec.eyeHeight,
    z: bike.z + Math.cos(bike.heading) * spec.seatOffset,
  };
}
