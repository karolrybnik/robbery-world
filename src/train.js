// Pociągi: jazda po prawdziwych trasach, postoje, blokada torów i chodzenie po dachu. Same liczby, bez grafiki.
import { createPlayer, stepPlayer } from './player.js';
import { pathPoint, rails } from './railway.js';
import { terrainAt } from './terrain.js';

const GAP = 0.6; // metry między wagonami
const car = (type, length, roof, width = 2.85) => ({ type, length, roof, width });
export const KINDS = {
  'pasażerski': { cars: [car('front', 19, 3.75), car('middle', 17.4, 3.75), car('middle', 17.4, 3.75), car('back', 19, 3.75)], maxSpeed: 27, accel: 0.9, brake: 0.95 },
  'towarowy': { cars: [car('loco', 19, 3.95), ...Array.from({ length: 16 }, () => car('coal', 14, 3.2, 2.9))], maxSpeed: 16, accel: 0.25, brake: 0.5 },
};
export const TRAIN = {
  bend: 0.75, // m/s² w zakręcie: im mniej, tym wolniej
  stop: 22, // tyle sekund stoi na stacji
  appear: 420, // tyle metrów przed stacją pojawia się wezwany pociąg
  reach: 3.5, // z tak bliska można wejść na dach
  clear: 60, // tyle metrów przed zajętym torem się zatrzymuje
  stuck: 150, // po tylu sekundach pod semaforem i daleko od gracza pociąg zaczyna trasę od nowa
};
const AXLE = 0.36; // wózki: część długości wagonu od środka

export const lengthOf = (kind) => KINDS[kind].cars.reduce((sum, c) => sum + c.length + GAP, -GAP);

// Najszybciej w każdym punkcie trasy: w ciasnych zakrętach wolniej. Liczone raz na trasę.
const limits = new WeakMap();
export function limitsOf(path) {
  if (limits.has(path)) return limits.get(path);
  const { points: p } = path;
  const raw = p.map((q, i) => {
    const [a, b] = [p[Math.max(0, i - 4)], p[Math.min(p.length - 1, i + 4)]];
    const [u, v] = [[q[0] - a[0], q[1] - a[1]], [b[0] - q[0], b[1] - q[1]]];
    const turn = Math.abs(Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]));
    return turn > 0.002 ? Math.max(8, Math.sqrt((TRAIN.bend * (Math.hypot(...u) + Math.hypot(...v))) / 2 / turn)) : Infinity;
  });
  limits.set(path, raw);
  return raw;
}

// Trasa jako lista miejsc do zajęcia: { id, from, to, single } (metry trasy). Są to tory i rozjazdy. Przy rozjeździe trzeba zostawić miejsce,
// bo sąsiedni tor jest tam za blisko. single = inne pociągi jeżdżą tędy pod prąd, więc taki odcinek zajmuje się w całości.
const FOUL = 38; // tyle metrów od rozjazdu pociągi na dwóch torach by się otarły
const MEET = 330; // tyle metrów potrzeba, żeby pociąg poczekał na drugi
const places = new WeakMap();
function placesOf(path) {
  if (places.has(path)) return places.get(path);
  const against = new Set(rails().routes.flatMap((r) => (r === path ? [] : r.ids.map((id) => -id))));
  const list = [];
  let start = 0;
  path.owners.forEach((owner, i) => {
    if (path.owners[i + 1] === owner) return;
    const id = path.ids.find((v) => Math.abs(v) - 1 === owner);
    list.push({ id: owner, from: path.s[start], to: path.s[i], single: against.has(id) });
    const [x, z] = path.points[i];
    if (i < path.points.length - 1) list.push({ id: `${x} ${z}`, from: path.s[i] - FOUL, to: path.s[i] + FOUL, single: against.has(id) });
    start = i;
  });
  list.sort((a, b) => a.from - b.from);
  // Między dwoma odcinkami jednotorowymi musi się zmieścić cały pociąg. Gdy się nie mieści, to jest jeden długi odcinek.
  let last = null;
  list.forEach((place, i) => {
    if (!place.single) return;
    if (last !== null && place.from - list[last].to < MEET) for (let k = last + 1; k < i; k++) list[k].single = true;
    last = i;
  });
  places.set(path, list);
  return list;
}

// s = czoło pociągu (metry od początku trasy).
export function createTrain(id, route, s = 0, speed = 12) {
  const path = rails().routes[route];
  const long = lengthOf(path.kind);
  const at = Math.max(long, s);
  const next = path.stops.findIndex((stop) => stop.s + long / 2 > at + 5);
  return { id, route, kind: path.kind, s: at, speed, wait: 0, next: next < 0 ? path.stops.length : next, held: 0 };
}

// Co pociąg musi mieć tylko dla siebie: miejsca pod nim (mine) i kawałek przed nim (ahead).
function claim(train) {
  const list = placesOf(rails().routes[train.route]);
  const { brake } = KINDS[train.kind];
  const tail = train.s - lengthOf(train.kind);
  const reach = train.s + (train.wait > 1 ? 0 : train.speed ** 2 / (2 * brake) + TRAIN.clear);
  const mine = list.filter((p) => p.to > tail && p.from < train.s);
  const ahead = [];
  let run = false;
  for (const p of list) {
    if (p.from < train.s || p.to <= tail) continue;
    if (p.from >= reach && !(run && p.single)) break;
    ahead.push(p);
    run = p.single;
  }
  return { train, list, mine, ahead };
}

// Czy pociąg stanąłby na torze zajętym przez inny (gdy ma się dopiero pojawić).
export function clashes(train, trains) {
  const taken = new Set(trains.flatMap((other) => claim(other).mine.map(({ id }) => id)));
  return claim(train).mine.some(({ id }) => taken.has(id));
}

// Kto ma pierwszeństwo na którym torze. Zwraca mapę: numer pociągu → ile metrów może jeszcze jechać.
export function dispatch(trains) {
  const owner = new Map();
  const claims = trains.map(claim);
  for (const { train, mine } of claims) for (const { id } of mine) if (!owner.has(id)) owner.set(id, train.id);
  const free = new Map();
  // Najpierw ten, kto już jedzie na swoim torze, potem ten, kto najdłużej czeka.
  for (const { train, ahead } of claims.sort((a, b) => b.train.held - a.train.held || b.train.speed - a.train.speed || a.train.id - b.train.id)) {
    let k = ahead.findIndex(({ id }) => owner.has(id) && owner.get(id) !== train.id);
    if (k >= 0) while (k > 0 && ahead[k - 1].single) k--; // na odcinek jednotorowy nie wjeżdża się po kawałku
    for (const { id } of k < 0 ? ahead : ahead.slice(0, k)) owner.set(id, train.id);
    free.set(train.id, k < 0 ? Infinity : Math.max(0, ahead[k].from - train.s - 6));
  }
  return free;
}

export function stepTrain(train, dt, free = Infinity) {
  const path = rails().routes[train.route];
  const { maxSpeed, accel, brake } = KINDS[train.kind];
  const long = lengthOf(train.kind);
  if (train.wait > 0) {
    const wait = train.wait - dt;
    return wait > 0 ? { ...train, wait } : { ...train, wait: 0, next: train.next + 1 };
  }
  const stop = path.stops[train.next];
  const goal = stop ? stop.s + long / 2 : Infinity; // środek pociągu staje przy środku peronu
  const slow = (room, end = 0) => Math.sqrt(end ** 2 + 2 * brake * Math.max(0, room));
  let speed = Math.min(maxSpeed, train.speed + accel * dt, slow(goal - train.s), slow(free));
  const max = limitsOf(path);
  const step = path.long / (path.points.length - 1);
  const [from, to] = [Math.floor((train.s - long) / step), Math.ceil((train.s + maxSpeed ** 2 / (2 * brake)) / step)];
  for (let i = Math.max(0, from); i <= Math.min(max.length - 1, to); i++) if (max[i] < maxSpeed) speed = Math.min(speed, slow(path.s[i] - train.s, max[i]));
  speed = Math.max(speed, train.speed - brake * 2.5 * dt);
  const s = train.s + speed * dt;
  const held = free < 30 && speed < 0.5 ? train.held + dt : 0;
  if (goal - s < 0.05) return { ...train, s: goal, speed: 0, wait: TRAIN.stop, held: 0 };
  return { ...train, s, speed: speed < 0.01 ? 0 : speed, held };
}

export const finished = (train) => train.s > rails().routes[train.route].long + lengthOf(train.kind);

// Gdzie są wagony, od czoła. heading tak jak w hulajnogach: przód = (-sin, -cos). pitch = pod górę.
export function carPoses(train) {
  const path = rails().routes[train.route];
  let front = train.s;
  return KINDS[train.kind].cars.map((car) => {
    const middle = front - car.length / 2;
    front -= car.length + GAP;
    const half = car.length * AXLE;
    const [back, ahead] = [pathPoint(path, middle - half), pathPoint(path, middle + half)];
    return {
      ...car, x: (back.x + ahead.x) / 2, z: (back.z + ahead.z) / 2, y: (back.y + ahead.y) / 2,
      heading: Math.atan2(back.x - ahead.x, back.z - ahead.z), pitch: Math.atan2(ahead.y - back.y, 2 * half), hidden: middle < 0 || middle > path.long,
    };
  });
}

// Wagony pocięte na kawałki wielkości auta: inni przed nimi stają, a hulajnoga się od nich odbija (marokoLife.js). Na mostach nikomu nie przeszkadzają.
export function trainBodies(train, cars = carPoses(train)) {
  return cars.filter((car) => !car.hidden && Math.abs(car.y - terrainAt(car.x, car.z)) < 2.2).flatMap((car) => {
    const n = Math.ceil(car.length / 3.8);
    return Array.from({ length: n }, (_, i) => ({ ...fromCar(car, { side: 0, back: ((i + 0.5) / n - 0.5) * car.length }), heading: car.heading, speed: train.speed }));
  });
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
  const far = (car) => Math.hypot(car.x - spot.x, car.z - spot.z) - car.length / 2; // wagony mają różne długości
  const index = cars.reduce((best, car, i) => (far(car) < far(cars[best]) ? i : best), 0);
  return { index, ...toCar(cars[index], spot) };
}
export function besideTrain(cars, spot) {
  if (!cars.length) return false;
  const { index, side, back } = nearestCar(cars, spot);
  return Math.abs(side) < cars[index].width / 2 + TRAIN.reach && Math.abs(back) < cars[index].length / 2 + 1;
}

// player.train = { index, side, back, heading }: na którym wagonie i gdzie stoimy. Dzięki temu pociąg nas wiezie.
// Wysokość gracza liczy się od ziemi pod nim, więc ground(x, z) mówi, ile brakuje do dachu.
const roofOver = (car, spot, ground) => car.y + car.roof - ground(spot.x, spot.z);
function hold(player, cars) {
  const place = nearestCar(cars, player);
  return { ...player, train: { ...place, heading: cars[place.index].heading } };
}

export function climbOn(player, cars, ground = () => 0) {
  const { index, back } = nearestCar(cars, player);
  const half = cars[index].length / 2 - 0.5;
  const spot = fromCar(cars[index], { side: 0, back: Math.max(-half, Math.min(half, back)) });
  return hold({ ...createPlayer({ ...spot, y: roofOver(cars[index], spot, ground) }), onGround: true, lift: cars[index].roof }, cars);
}

export function climbDown(player, cars) {
  const { index, side, back } = nearestCar(cars, player);
  const spot = fromCar(cars[index], { side: (side < 0 ? -1 : 1) * (cars[index].width / 2 + 1.2), back });
  return { ...createPlayer({ ...spot, y: 0 }), onGround: true };
}

const GROUND = { minX: -500, maxX: 500, minY: -1, maxY: 0, minZ: -500, maxZ: 500 };
const roofBox = ({ width, roof, length }) => ({ minX: -width / 2, maxX: width / 2, minY: roof - 0.3, maxY: roof, minZ: -(length + GAP) / 2, maxZ: (length + GAP) / 2 });

// Jeden krok na dachu (albo w czasie skoku z dachu). Zwraca { player, turn }: turn = o ile skręcił wagon.
// lift = wysokość nad szynami, y = nad ziemią (tak jak wszędzie indziej w grze).
export function stepOnTrain(player, input, dt, cars, ground = () => 0) {
  const { train: { index, side, back, heading }, ...free } = player;
  const car = cars[index];
  const turn = Math.atan2(Math.sin(car.heading - heading), Math.cos(car.heading - heading));
  const local = { ...free, x: side, z: back, y: free.lift };
  const moved = stepPlayer(local, { keys: input.keys, yaw: input.yaw + turn - car.heading }, dt, [GROUND, roofBox(car)], local);
  const spot = fromCar(car, { side: moved.x, back: moved.z });
  const y = moved.y + car.y - ground(spot.x, spot.z);
  const next = { ...moved, ...spot, y, lift: moved.y };
  if (y <= 0.05 || (next.onGround && moved.y < 1)) { // na ziemi pociąg już nas nie wiezie
    const { lift, ...down } = next;
    return { player: { ...down, y: 0, onGround: true }, turn };
  }
  return { player: hold(next, cars), turn };
}
