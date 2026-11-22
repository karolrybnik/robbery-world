// Ruch uliczny: auta jeżdżą dookoła kwartałów prawym pasem i stają, gdy ktoś stoi przed nimi.
// Ukradzione auto prowadzi gracz (jak motor, liczby w CAR). Same liczby, bez grafiki.
import { PARKED_CARS } from './layout.js';

// Ulice, które tworzą kwartały (kwartał = prostokąt między dwiema ulicami w każdą stronę).
export const STREETS_X = [-80, -40, 0, 40, 80]; // ulice północ-południe (x = ...)
export const STREETS_Z = [-70, 0, 70]; // ulice wschód-zachód (z = ...)
export const LANE = 3; // pas ruchu: tyle metrów od środka ulicy
export const CORNER = 4; // promień zakrętu na skrzyżowaniu

export const TRAFFIC = {
  speed: 9, // m/s (ok. 32 km/h), spokojna jazda po mieście
  accel: 4,
  brake: 14,
  stopDistance: 4.5, // ktoś bliżej przed autem (od środka auta): auto stoi, zderzak ok. 2 m od niego
  width: 1.6, // tak szeroko auto "patrzy" przed siebie (połowa szerokości pasa)
  patience: 4, // po tylu sekundach czekania na innego (nie na gracza) jedzie dalej
};

// Ukradzione auto: szybsze od motoru, ale wolniej skręca. Liczby dla stepBike.
export const CAR = {
  maxSpeed: 26, maxReverse: 6, accel: 8, brake: 20, friction: 4, turnRate: 1.5, radius: 1.3,
  driverSide: 0.45, exitDistance: 2.2,
};

function between(lines, value) {
  for (let i = 0; i < lines.length - 1; i++) if (value >= lines[i] && value <= lines[i + 1]) return [lines[i], lines[i + 1]];
  return value < lines[0] ? [lines[0], lines[1]] : [lines[lines.length - 2], lines[lines.length - 1]];
}

// Kwartał, wokół którego jeździ auto zaparkowane w danym miejscu (ten po jego stronie ulicy, jeśli jest).
// Zwraca prostokąt pasa ruchu { minX, maxX, minZ, maxZ }.
export function loopFor({ x, z }) {
  const [x0, x1] = between(STREETS_X, x);
  const [z0, z1] = between(STREETS_Z, z);
  return { minX: x0 + LANE, maxX: x1 - LANE, minZ: z0 + LANE, maxZ: z1 - LANE };
}

// Rogi i kierunki boków po kolei. Jedziemy tak, że kwartał jest zawsze po prawej (ruch prawostronny).
function sides(loop) {
  const corners = [
    { x: loop.minX, z: loop.minZ }, { x: loop.maxX, z: loop.minZ },
    { x: loop.maxX, z: loop.maxZ }, { x: loop.minX, z: loop.maxZ },
  ];
  const dirs = [{ x: 1, z: 0 }, { x: 0, z: 1 }, { x: -1, z: 0 }, { x: 0, z: -1 }];
  const lengths = [loop.maxX - loop.minX, loop.maxZ - loop.minZ, loop.maxX - loop.minX, loop.maxZ - loop.minZ];
  return { corners, dirs, lengths };
}

const ARC = (Math.PI / 2) * CORNER;

export function loopLength(loop) {
  return sides(loop).lengths.reduce((sum, l) => sum + l - 2 * CORNER + ARC, 0);
}

// Kierunek jazdy (dx, dz) → heading (jak yaw gracza: przód to -Z przy 0).
export function headingOf(dx, dz) {
  return Math.atan2(-dx, -dz);
}

// Punkt na pasie po przejechaniu s metrów od lewego górnego rogu: { x, z, heading }.
export function pointAt(loop, s) {
  const { corners, dirs, lengths } = sides(loop);
  let left = ((s % loopLength(loop)) + loopLength(loop)) % loopLength(loop);
  for (let i = 0; i < 4; i++) {
    const d = dirs[i];
    const next = dirs[(i + 1) % 4];
    const straight = lengths[i] - 2 * CORNER;
    const start = { x: corners[i].x + d.x * CORNER, z: corners[i].z + d.z * CORNER };
    if (left <= straight) return { x: start.x + d.x * left, z: start.z + d.z * left, heading: headingOf(d.x, d.z) };
    left -= straight;
    if (left <= ARC || i === 3) {
      const a = (Math.min(left, ARC) / ARC) * (Math.PI / 2);
      const corner = corners[(i + 1) % 4];
      const center = { x: corner.x - d.x * CORNER + next.x * CORNER, z: corner.z - d.z * CORNER + next.z * CORNER };
      const [c, sn] = [Math.cos(a), Math.sin(a)];
      return {
        x: center.x - next.x * CORNER * c + d.x * CORNER * sn,
        z: center.z - next.z * CORNER * c + d.z * CORNER * sn,
        heading: headingOf(d.x * c + next.x * sn, d.z * c + next.z * sn),
      };
    }
    left -= ARC;
  }
  return null; // tu nie dojdziemy
}

// Najbliższe miejsce na pasie (s) do punktu p.
export function nearestS(loop, p) {
  let best = 0;
  let bestDist = Infinity;
  for (let s = 0; s < loopLength(loop); s += 0.5) {
    const q = pointAt(loop, s);
    const dist = Math.hypot(q.x - p.x, q.z - p.z);
    if (dist < bestDist) [best, bestDist] = [s, dist];
  }
  return best;
}

// mode: 'drive' = jedzie sam, 'parked' = stoi (gracz z niego wysiadł), 'player' = prowadzi gracz.
// Rodzaje aut na ulicach (wygląd w carModel.js), po kolei dla kolejnych aut.
export const CAR_TYPES = ['sedan', 'hatchback', 'sport', 'pickup', 'van'];

export function createTrafficCar(spot, type = 'sedan') {
  const loop = loopFor(spot);
  const s = nearestS(loop, spot);
  return { ...pointAt(loop, s), loop, s, speed: 0, waited: 0, pushing: 0, mode: 'drive', driver: true, color: spot.color, type };
}

export function createTraffic() {
  return PARKED_CARS.map((spot, i) => createTrafficCar(spot, CAR_TYPES[i % CAR_TYPES.length]));
}

// Jak daleko przed autem stoi coś w jego pasie (Infinity = droga wolna).
export function gapAhead(car, p) {
  const fx = -Math.sin(car.heading);
  const fz = -Math.cos(car.heading);
  const dx = p.x - car.x;
  const dz = p.z - car.z;
  const along = dx * fx + dz * fz;
  const side = Math.abs(dx * fz - dz * fx);
  return along > 0 && side < TRAFFIC.width ? along : Infinity;
}

// Jedna klatka jednego auta. player = gracz (na niego auto czeka zawsze), others = inne auta i ludzie.
export function stepTrafficCar(car, player, others, dt) {
  if (car.mode !== 'drive') return car;
  const t = TRAFFIC;
  const playerGap = gapAhead(car, player);
  const otherGap = car.pushing > 0 ? Infinity : Math.min(Infinity, ...others.map((o) => gapAhead(car, o)));
  const gap = Math.min(playerGap, otherGap);
  // Tak szybko, żeby zdążyć łagodnie stanąć przed przeszkodą (bliżej = wolniej, aż do zera).
  const room = Math.max(0, gap - t.stopDistance);
  let wanted = Math.min(t.speed, Math.sqrt(t.brake * room));
  if (wanted < 0.2) wanted = 0;
  const speed = wanted > car.speed ? Math.min(wanted, car.speed + t.accel * dt) : Math.max(wanted, car.speed - t.brake * dt);
  // Stoi przez kogoś innego niż gracz (np. auto na skrzyżowaniu): po chwili jedzie mimo to.
  let waited = speed < 0.5 && otherGap < playerGap ? car.waited + dt : 0;
  let pushing = Math.max(0, car.pushing - dt);
  if (waited > t.patience) [waited, pushing] = [0, 2];
  const s = car.s + speed * dt;
  return { ...car, ...pointAt(car.loop, s), s, speed, waited, pushing };
}

// Wszystkie auta naraz. people = przechodnie ({ x, z }).
export function stepTraffic(cars, player, people, dt) {
  return cars.map((car) => stepTrafficCar(car, player, [...people, ...cars.filter((c) => c !== car)], dt));
}

// --- kradzież ---
export const STEAL = { reach: 5, hold: 0.8 }; // z tak daleka (od środka auta) da się je ukraść

// Czy da się ukraść to auto: stoi (albo prawie) i jesteśmy blisko.
export function canSteal(car, player) {
  return car.mode !== 'player' && Math.abs(car.speed) < 1 && Math.hypot(player.x - car.x, player.z - car.z) < STEAL.reach;
}

export function stealableCar(cars, player) {
  return cars.find((c) => canSteal(c, player)) ?? null;
}

// Kamera w czasie jazdy autem: za autem i nad nim (widok trzecioosobowy).
// yaw/pitch = gdzie patrzy gracz (myszką można się rozejrzeć dookoła auta).
export const CHASE = { distance: 7, height: 2.2, pitch: -0.2 };
export function chaseEye(car, yaw, pitch = CHASE.pitch) {
  return {
    x: car.x + Math.sin(yaw) * CHASE.distance,
    y: Math.max(1, CHASE.height - Math.sin(pitch) * CHASE.distance),
    z: car.z + Math.cos(yaw) * CHASE.distance,
  };
}

// Gdzie siedzi kierowca (lewa strona auta): punkt w świecie.
export function driverSeat(car) {
  return {
    x: car.x - Math.cos(car.heading) * CAR.driverSide,
    z: car.z + Math.sin(car.heading) * CAR.driverSide,
  };
}
