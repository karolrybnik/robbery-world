// Ruch na osiedlu w Escooter Life: auta jadą prawym pasem i hamują przed ludźmi, przechodnie spacerują chodnikami.
// Są tylko w pobliżu gracza: kto zostanie daleko, pojawia się znowu bliżej. Same liczby, bez grafiki.
import { rest } from './knock.js';
import { advance, createNetwork, leadOf, pointAt, poseAt, startRoute } from './marokoRoutes.js';

export const CARS = {
  count: 34, near: 60, spawn: [140, 270], far: 320, // metry od gracza
  accel: 3, brake: 9, look: 27, stop: 4.6, // od środka auta: zderzak staje ok. 2 m przed przeszkodą
  halfLength: 2.2, halfWidth: 0.95, axle: 1.3, corner: 4.2,
  patience: 4, // po tylu sekundach czekania na inne auto (nigdy na człowieka) jedzie dalej
};
export const WALKERS = { count: 26, near: 8, spawn: [55, 110], far: 130, radius: 0.35 };

export const carNetwork = (map) => createNetwork(map, { type: 'road', offset: (r) => (r.o ? 0 : r.w / 4), turnBack: false });
export const walkNetwork = (map) => createNetwork(map, { type: 'path', offset: (r) => Math.min(0.5, r.w / 4), turnBack: true });

const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

// Losowe miejsce na trasie w odległości [od, do] od gracza, nie za blisko innych (apart metrów).
function findRoute(network, center, [from, to], others, apart, axle, rng) {
  const close = network.near(center, to).filter((e) => {
    const d = Math.hypot(e.from[0] - center.x, e.from[1] - center.z);
    return d >= from && d <= to;
  });
  for (let i = 0; i < 60 && close.length > 0; i++) {
    const edge = close[Math.floor(rng() * close.length)];
    const route = startRoute(network, edge, rng);
    const pose = poseAt(route, route.s, axle);
    if (others.every((o) => distance(o, pose) > apart)) return { route, ...pose };
  }
  return null; // teraz nie ma miejsca, spróbujemy w następnej klatce
}

// Nowe auto na losowej ulicy (null = nie ma miejsca).
export function newCar(network, center, range, cars, rng) {
  const place = findRoute(network, center, range, cars, 14, CARS.axle, rng);
  return place && { ...place, speed: 6, waited: 0, pushing: 0 };
}

function newWalker(network, center, range, walkers, rng) {
  const place = findRoute(network, center, range, walkers, 2, 0.3, rng);
  return place && { ...place, pace: 1.1 + rng() * 0.6, shift: 0, moving: true, step: 0 };
}

// Dokłada do ruchu komplet zwykłych aut w pobliżu center.
export function fillCars(life, center) {
  const cars = [...life.cars];
  for (let i = 0; i < CARS.count; i++) {
    const car = newCar(life.roads, center, [CARS.near, CARS.spawn[1]], cars, life.rng);
    if (car) cars.push({ ...car, id: i });
  }
  return { ...life, cars };
}

// Dokłada komplet przechodniów w pobliżu center.
export function fillWalkers(life, center) {
  const walkers = [...life.walkers];
  for (let i = 0; i < WALKERS.count; i++) {
    const walker = newWalker(life.paths, center, [WALKERS.near, WALKERS.spawn[1]], walkers, life.rng);
    if (walker) walkers.push({ ...walker, id: i });
  }
  return { ...life, walkers };
}

export function createLife(map, center, rng = Math.random) {
  const empty = { roads: carNetwork(map), paths: walkNetwork(map), cars: [], walkers: [], rng };
  return fillWalkers(fillCars(empty, center), center);
}

// Dwa punkty auta: przód i tył. Dzięki nim inne auta widzą je całe.
export function carEnds(car) {
  const [fx, fz] = [-Math.sin(car.heading) * 1.4, -Math.cos(car.heading) * 1.4];
  return [{ x: car.x + fx, z: car.z + fz }, { x: car.x - fx, z: car.z - fz }];
}

// Ile metrów trasy jest wolne przed autem (Infinity = pusto).
export function freeAhead(car, things) {
  const close = things.filter((t) => distance(car, t) < CARS.look + 2);
  if (close.length === 0) return Infinity;
  for (let d = 1.5; d < CARS.look; d += 1.2) {
    const [x, z] = pointAt(car.route, car.route.s + d);
    if (close.some((t) => Math.hypot(t.x - x, t.z - z) < 1.6)) return d;
  }
  return Infinity;
}

// Jak szybko jedziemy bez przeszkód: szybciej na głównych ulicach, wolno w zakręcie.
function cruise(car) {
  const top = car.route.width >= 7 ? 13 : 8.5;
  const sharpest = Math.max(...[4, 8, 13].map((d) => turn(poseAt(car.route, car.route.s + d, CARS.axle).heading, car.heading)));
  return sharpest > 0.35 ? Math.max(CARS.corner, top * (1 - sharpest)) : top;
}

// Ile metrów wolnej drogi zostawia nam inne auto (Infinity = nie przeszkadza).
// Na tej samej drodze i przy łączeniu dróg jedziemy "na suwak": kto ma bliżej, jest pierwszy.
// Na skrzyżowaniu, gdy oba stoją sobie na drodze, pierwsze jedzie to z mniejszym numerem,
// a po długim czekaniu (pushing) jedziemy mimo wszystko, żeby nie było korka.
function roomBehind(car, other) {
  const lead = leadOf(car.route, other.route);
  if (lead !== null) return lead > 0 || (lead === 0 && car.id > other.id) ? Math.max(0, lead - 3) : Infinity;
  if (car.pushing > 0 && turn(car.heading, other.heading) > 0.6) return Infinity;
  const free = freeAhead(car, carEnds(other));
  return free < Infinity && (car.id > other.id || freeAhead(other, carEnds(car)) === Infinity) ? free : Infinity;
}

export function stepCar(car, network, people, cars, dt, rng) {
  const toPerson = freeAhead(car, people);
  const toCar = Math.min(Infinity, ...cars.filter((c) => c !== car && distance(c, car) < CARS.look + 5).map((c) => roomBehind(car, c)));
  const room = Math.max(0, Math.min(toPerson, toCar) - CARS.stop);
  const wanted = Math.min(cruise(car), Math.sqrt(1.4 * CARS.brake * room));
  const speed = wanted > car.speed ? Math.min(wanted, car.speed + CARS.accel * dt) : Math.max(wanted, car.speed - CARS.brake * 1.5 * dt);
  let waited = speed < 0.3 && toCar < toPerson ? car.waited + dt : 0;
  let pushing = Math.max(0, car.pushing - dt);
  if (waited > CARS.patience + (car.id % 5) * 0.7) [waited, pushing] = [0, 2.5]; // każdy czeka trochę inaczej, więc nie ruszą naraz
  const route = advance(network, car.route, speed * dt, rng);
  return { ...car, ...poseAt(route, route.s, CARS.axle), route, speed, waited, pushing };
}

// Przechodzień omija gracza bokiem (shift = ile metrów zszedł w bok), a przed jadącym autem czeka.
export function stepWalkerNpc(walker, network, player, cars, dt, rng) {
  const [sin, cos] = [Math.sin(walker.heading), Math.cos(walker.heading)];
  const along = (t) => -(t.x - walker.x) * sin - (t.z - walker.z) * cos;
  const side = (t) => (t.x - walker.x) * cos - (t.z - walker.z) * sin; // + = po prawej
  const playerSide = side(player) + walker.shift; // gdzie stoi gracz, licząc od środka trasy
  const dodge = along(player) > -0.6 && along(player) < 3 && Math.abs(playerSide) < 1;
  const way = Math.abs(playerSide) > 0.3 ? -Math.sign(playerSide) : Math.sign(walker.shift) || 1; // raz wybrana strona się nie zmienia
  const wanted = dodge ? playerSide + way : 0;
  const shift = walker.shift + Math.max(-dt, Math.min(dt, wanted - walker.shift));
  const blocked = (along(player) > 0 && along(player) < 1 && Math.abs(side(player)) < 0.7)
    || cars.some((c) => c.speed > 1.5 && distance(c, walker) < 9 && along(c) > 0 && along(c) < 5 && Math.abs(side(c)) < 5);
  const route = blocked ? walker.route : advance(network, walker.route, walker.pace * dt, rng);
  const pose = poseAt(route, route.s, 0.3);
  return {
    ...walker, route, shift, heading: pose.heading,
    x: pose.x + Math.cos(pose.heading) * shift, z: pose.z - Math.sin(pose.heading) * shift,
    moving: !blocked || shift !== walker.shift, step: walker.step + walker.pace * dt,
  };
}

// Jedna klatka całego osiedla. player = { x, z }. others = auta poza ruchem (radiowozy w pościgu): wszyscy przed nimi stają.
export function stepLife(life, player, dt, others = []) {
  const { rng } = life;
  const people = [player, ...life.walkers, ...others.flatMap(carEnds)];
  const cars = life.cars.map((car) => {
    if (distance(car, player) > CARS.far) return { ...car, ...newCar(life.roads, player, CARS.spawn, life.cars, rng) };
    if (car.down) return rest(car, dt); // trafione auto stoi
    return stepCar(car, life.roads, people, life.cars, dt, rng);
  });
  const walkers = life.walkers.map((w) => {
    if (distance(w, player) > WALKERS.far) return { ...(newWalker(life.paths, player, WALKERS.spawn, life.walkers, rng) ?? w), id: w.id };
    if (w.down) return rest(w, dt);
    return stepWalkerNpc(w, life.paths, player, [...cars, ...others], dt, rng);
  });
  return { ...life, cars, walkers };
}

// Odsuwa gracza, który wszedł w auto albo w człowieka. Zwraca { dx, dz, car } (car = auto, w które uderzył, albo null).
export function pushAway(life, spot, radius) {
  let [x, z, hitCar] = [spot.x, spot.z, null];
  for (const c of life.cars) {
    const [sin, cos] = [Math.sin(c.heading), Math.cos(c.heading)];
    const side = (x - c.x) * cos - (z - c.z) * sin; // + = w prawo od auta
    const along = -(x - c.x) * sin - (z - c.z) * cos; // + = przed autem
    const [outSide, outAlong] = [CARS.halfWidth + radius - Math.abs(side), CARS.halfLength + radius - Math.abs(along)];
    if (outSide <= 0 || outAlong <= 0) continue;
    hitCar = c;
    if (outSide < outAlong) {
      const k = outSide * (side < 0 ? -1 : 1);
      [x, z] = [x + cos * k, z - sin * k];
    } else {
      const k = outAlong * (along < 0 ? -1 : 1);
      [x, z] = [x - sin * k, z - cos * k];
    }
  }
  for (const w of life.walkers) {
    const d = Math.hypot(x - w.x, z - w.z);
    const reach = WALKERS.radius + radius;
    if (d >= reach || d === 0) continue;
    [x, z] = [w.x + ((x - w.x) / d) * reach, w.z + ((z - w.z) / d) * reach];
  }
  return { dx: x - spot.x, dz: z - spot.z, car: hitCar };
}

// Jak pushAway, ale sprawdza całą drogę z from do to (co metr), żeby szybka hulajnoga nie przeskoczyła przez auto.
export function pushAlong(life, from, to, radius) {
  const parts = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z));
  for (let i = 1; i < parts; i++) {
    const spot = { x: from.x + ((to.x - from.x) * i) / parts, z: from.z + ((to.z - from.z) * i) / parts };
    const bump = pushAway(life, spot, radius);
    if (bump.car) return { dx: spot.x + bump.dx - to.x, dz: spot.z + bump.dz - to.z, car: bump.car };
  }
  return pushAway(life, to, radius);
}
