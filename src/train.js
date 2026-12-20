// Pociąg: jazda od stacji do stacji i chodzenie po dachu. Same liczby, bez grafiki.
import { createPlayer, stepPlayer } from './player.js';
import { LENGTH, RAILS, STATIONS, STEP, railPoint } from './railway.js';

export const TRAIN = {
  cars: 4, length: 18, gap: 0.6, width: 2.8, roof: 3.6, // metry
  maxSpeed: 22, accel: 1.2, brake: 1.5, // ok. 80 km/h
  bend: 2.2, // im mniej, tym wolniej w zakrętach
  stop: 12, // tyle sekund stoi na stacji
  appear: 260, // tyle metrów przed stacją się pojawia
  reach: 3.5, // z tak bliska można wejść na dach
};
const PITCH = TRAIN.length + TRAIN.gap; // od środka wagonu do środka następnego
const HALF = (TRAIN.cars * PITCH) / 2;
const AXLE = 6; // wózki z kołami: metry od środka wagonu

// Najszybciej w każdym punkcie toru: w ciasnych zakrętach wolniej.
const LIMITS = RAILS.map((p, i) => {
  const [a, b] = [RAILS[Math.max(0, i - 2)], RAILS[Math.min(RAILS.length - 1, i + 2)]];
  const [u, v] = [[p[0] - a[0], p[1] - a[1]], [b[0] - p[0], b[1] - p[1]]];
  const turn = Math.abs(Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]));
  const way = (Math.hypot(...u) + Math.hypot(...v)) / 2;
  return turn > 0.001 ? Math.min(TRAIN.maxSpeed, Math.sqrt((TRAIN.bend * way) / turn)) : TRAIN.maxSpeed;
});

const within = (s) => Math.max(HALF, Math.min(LENGTH - HALF, s));
const stopAt = (index) => within(STATIONS[index].s);

// Pociąg, który zaraz przyjedzie na tę stację. s = środek pociągu, way = 1 w stronę końca toru, -1 z powrotem.
export function callTrain(index) {
  const stop = stopAt(index);
  const way = stop - TRAIN.appear >= HALF ? 1 : -1;
  return { s: within(stop - way * TRAIN.appear), way, speed: 12, next: index, wait: 0 };
}

function nextStop(train) {
  const last = STATIONS.length - 1;
  const way = train.next === last ? -1 : train.next === 0 ? 1 : train.way;
  return { ...train, way, next: train.next + way };
}

// Ile najwyżej może teraz jechać: zdąży zwolnić przed zakrętem i stanąć na stacji.
function allowed({ s, way, next }) {
  let speed = Math.sqrt(2 * TRAIN.brake * Math.max(0, (stopAt(next) - s) * way));
  const first = Math.ceil((way > 0 ? s - HALF : s - HALF - 180) / STEP);
  const last = Math.floor((way > 0 ? s + HALF + 180 : s + HALF) / STEP);
  for (let i = Math.max(0, first); i <= Math.min(LIMITS.length - 1, last); i++) {
    const ahead = Math.max(0, (i * STEP - s) * way - HALF); // ile metrów przed czołem pociągu
    speed = Math.min(speed, Math.sqrt(LIMITS[i] ** 2 + 2 * TRAIN.brake * ahead));
  }
  return speed;
}

export function stepTrain(train, dt) {
  if (train.wait > 0) {
    const wait = train.wait - dt;
    return wait > 0 ? { ...train, wait } : nextStop({ ...train, wait: 0 });
  }
  const speed = Math.min(allowed(train), train.speed + TRAIN.accel * dt);
  const s = train.s + train.way * speed * dt;
  if ((stopAt(train.next) - s) * train.way < 0.05) return { ...train, s: stopAt(train.next), speed: 0, wait: TRAIN.stop };
  return { ...train, s, speed };
}

// Gdzie są wagony. heading tak jak w hulajnogach: przód = (-sin, -cos).
export function carPoses({ s }) {
  return Array.from({ length: TRAIN.cars }, (_, i) => {
    const middle = s + (i - (TRAIN.cars - 1) / 2) * PITCH;
    const [back, front] = [railPoint(middle - AXLE), railPoint(middle + AXLE)];
    return { x: (back.x + front.x) / 2, z: (back.z + front.z) / 2, heading: Math.atan2(back.x - front.x, back.z - front.z) };
  });
}

// Wagony pocięte na kawałki wielkości auta: inni przed nimi stają, a hulajnoga się od nich odbija (marokoLife.js).
export function trainBodies(train) {
  return carPoses(train).flatMap((car) => [-7, -3.5, 0, 3.5, 7].map((along) => ({
    ...fromCar(car, { side: 0, back: -along }), heading: car.heading, speed: train.speed,
  })));
}

// Miejsce na wagonie: side = w prawo, back = do tyłu od środka.
export function toCar(car, { x, z }) {
  const [sin, cos, dx, dz] = [Math.sin(car.heading), Math.cos(car.heading), x - car.x, z - car.z];
  return { side: dx * cos - dz * sin, back: dx * sin + dz * cos };
}
export function fromCar(car, { side, back }) {
  const [sin, cos] = [Math.sin(car.heading), Math.cos(car.heading)];
  return { x: car.x + side * cos + back * sin, z: car.z - side * sin + back * cos };
}

// Najbliższy wagon i nasze miejsce na nim.
function nearestCar(cars, spot) {
  const far = (car) => Math.hypot(car.x - spot.x, car.z - spot.z);
  const index = cars.reduce((best, car, i) => (far(car) < far(cars[best]) ? i : best), 0);
  return { index, ...toCar(cars[index], spot) };
}
export function besideTrain(cars, spot) {
  const { side, back } = nearestCar(cars, spot);
  return Math.abs(side) < TRAIN.width / 2 + TRAIN.reach && Math.abs(back) < TRAIN.length / 2 + 1;
}

// player.train = { index, side, back, heading }: na którym wagonie i gdzie stoimy. Dzięki temu pociąg nas wiezie.
function hold(player, cars) {
  const place = nearestCar(cars, player);
  return { ...player, train: { ...place, heading: cars[place.index].heading } };
}

export function climbOn(player, cars) {
  const { index, back } = nearestCar(cars, player);
  const half = TRAIN.length / 2 - 0.5;
  const spot = fromCar(cars[index], { side: 0, back: Math.max(-half, Math.min(half, back)) });
  return hold({ ...createPlayer({ ...spot, y: TRAIN.roof }), onGround: true }, cars);
}

export function climbDown(player, cars) {
  const { index, side, back } = nearestCar(cars, player);
  const spot = fromCar(cars[index], { side: (side < 0 ? -1 : 1) * (TRAIN.width / 2 + 1.2), back });
  return { ...createPlayer({ ...spot, y: 0 }), onGround: true };
}

const GROUND = { minX: -500, maxX: 500, minY: -1, maxY: 0, minZ: -500, maxZ: 500 };
const ROOF = { minX: -TRAIN.width / 2, maxX: TRAIN.width / 2, minY: TRAIN.roof - 0.3, maxY: TRAIN.roof, minZ: -PITCH / 2, maxZ: PITCH / 2 };

// Jeden krok na dachu (albo w czasie skoku z dachu). Zwraca { player, turn }: turn = o ile skręcił wagon.
export function stepOnTrain(player, input, dt, cars) {
  const { train: { index, side, back, heading }, ...free } = player;
  const car = cars[index];
  const turn = Math.atan2(Math.sin(car.heading - heading), Math.cos(car.heading - heading));
  const local = { ...free, x: side, z: back };
  const moved = stepPlayer(local, { keys: input.keys, yaw: input.yaw + turn - car.heading }, dt, [GROUND, ROOF], local);
  const next = { ...moved, ...fromCar(car, { side: moved.x, back: moved.z }) };
  return { player: next.onGround && next.y < 1 ? next : hold(next, cars), turn }; // na ziemi pociąg już nas nie wiezie
}
