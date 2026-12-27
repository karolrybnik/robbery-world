// Ruch na osiedlu w Escooter Life: auta jadą prawym pasem i hamują przed ludźmi, przechodnie spacerują chodnikami.
// Są tylko w pobliżu gracza: kto zostanie daleko, pojawia się znowu bliżej. Same liczby, bez grafiki.
// Autobus to też auto z life.cars (bus: true), czekający na przystanku to przechodzień z polem place (waiters.js), a rowerzysta z polem bike (cyclists.js).
import { BUS, driveBus, shifted } from './buses.js';
import { busNetwork, createPlaces } from './busStops.js';
import { CYCLISTS, isCyclist, relative, stepCyclist } from './cyclists.js';
import { fillPlaces, stepWaiters, WAITERS } from './waiters.js';
import { WRECK } from './carWreck.js';
import { gone, rest, whole } from './knock.js';
import { PACE, hillPace, pullOf, walkPace } from './slopes.js';
import { createSignals, redAhead } from './trafficLights.js';
import { gateAhead } from './timetable.js';
import { giveWay, inWay, pulled } from './giveWay.js';
import { advance, createNetwork, gap, leadOf, pointAt, poseAt, startRoute } from './marokoRoutes.js';

export const CARS = {
  count: 34, near: 60, spawn: [140, 270], far: 320, // metry od gracza
  accel: 3, brake: 9, look: 27, stop: 4.6, // od środka auta: zderzak staje ok. 2 m przed przeszkodą
  halfLength: 2.2, halfWidth: 0.95, axle: 1.3, corner: 4.2,
  patience: 4, // po tylu sekundach czekania na inne auto (nigdy na człowieka) jedzie dalej
};
export const BUS_ID = 60; // numery autobusów (auta i radiowozy mają mniejsze)
export const WALKERS = { count: 26, near: 8, spawn: [55, 110], far: 130, radius: 0.35 };

export const carNetwork = (map) => createNetwork(map, { type: 'road', offset: (r) => (r.o ? 0 : r.w / 4), turnBack: false });
export const walkNetwork = (map) => createNetwork(map, { type: 'path', offset: (r) => Math.min(0.5, r.w / 4), turnBack: true });

// Wymiary auta albo autobusu. longer = o ile dalej od środka jest zderzak niż w zwykłym aucie.
export const bodyOf = (car) => car.body ?? (car.bus ? BUS : CARS); // body = straż albo karetka (rescue.js)
const longer = (car) => bodyOf(car).halfLength - CARS.halfLength;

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

// Nowy autobus na trasie, która prowadzi przez przystanki.
function newBus({ busRoads, rng }, id, center, range, cars) {
  const place = findRoute(busRoads, center, range, cars, 16, BUS.axle, rng);
  if (!place || cars.some((c) => c.bus && distance(c, place) < BUS.apart)) return null;
  return { ...place, id, bus: true, speed: 5, waited: 0, pushing: 0, shift: 0, yaw: 0, doors: 0, halt: null, served: null };
}

function newWalker({ paths, rng, paceOf = () => 1 }, id, center, range, walkers) {
  const place = findRoute(paths, center, range, walkers, 2, 0.3, rng);
  return place && { ...place, id, pace: (1.1 + rng() * 0.6) * paceOf(id), shift: 0, moving: true, step: 0 };
}

function newCyclist({ paths, rng }, id, center, range, walkers) {
  const place = findRoute(paths, center, range, walkers, 6, 0.55, rng);
  return place && { ...place, id, bike: true, top: CYCLISTS.top * (0.85 + rng() * 0.35), speed: 3, shift: 0, moving: true, step: 0, pedal: 0 };
}

// Dokłada do ruchu komplet zwykłych aut w pobliżu center.
export function fillCars(life, center) {
  const cars = [...life.cars];
  for (let i = 0; i < CARS.count; i++) {
    const car = newCar(life.roads, center, [CARS.near, CARS.spawn[1]], cars, life.rng);
    if (car) cars.push({ ...car, id: i });
  }
  for (let i = 0; life.busRoads && i < BUS.count; i++) {
    const bus = newBus(life, BUS_ID + i, center, [BUS.near, BUS.spawn[1]], cars);
    if (bus) cars.push(bus);
  }
  return { ...life, cars };
}

// Dokłada komplet przechodniów w pobliżu center.
export function fillWalkers(life, center) {
  const walkers = [...life.walkers];
  for (let i = 0; i < WALKERS.count; i++) {
    const walker = newWalker(life, i, center, [WALKERS.near, WALKERS.spawn[1]], walkers);
    if (walker) walkers.push(walker);
  }
  for (let i = 0; life.places && i < CYCLISTS.count; i++) {
    const rider = newCyclist(life, CYCLISTS.first + i, center, [CYCLISTS.near, CYCLISTS.spawn[1]], walkers);
    if (rider) walkers.push(rider);
  }
  return { ...life, walkers: life.places ? fillPlaces(walkers, life.places, center, [WAITERS.near, WAITERS.spawn[1]]) : walkers };
}

// streets = wyposażenie ulic z rybnik-streets.json (nie ma go w oryginalnej grafice): sygnalizatory, przystanki i ławki.
// clock = sekundy gry, według nich zmieniają się światła. paceOf(id) = mnożnik tempa przechodnia (starsi ludzie chodzą wolniej).
export function createLife(map, center, rng = Math.random, streets = null, paceOf = undefined) {
  const roads = carNetwork(map);
  const places = streets && paceOf ? createPlaces(streets) : null; // autobusy i czekający są tylko z modelami z Blendera
  const empty = { paceOf, roads, paths: walkNetwork(map), places, busRoads: places && busNetwork(roads, places), cars: [], walkers: [], rng, signals: createSignals(streets?.signal ?? []), clock: 0 };
  return fillWalkers(fillCars(empty, center), center);
}

// Punkty wzdłuż auta: przód i tył (autobus i straż mają cztery). Dzięki nim inne auta widzą je całe.
export function carEnds(car) {
  const [fx, fz] = [-Math.sin(car.heading), -Math.cos(car.heading)];
  return (car.bus ? [5.2, 1.7, -1.7, -5.2] : car.body ? [3, 1, -1, -3] : [1.4, -1.4]).map((d) => ({ x: car.x + fx * d, z: car.z + fz * d }));
}

// Ile metrów trasy jest wolne przed autem (Infinity = pusto).
export function freeAhead(car, things) {
  const look = CARS.look + longer(car);
  const close = things.filter((t) => distance(car, t) < look + 2);
  if (close.length === 0) return Infinity;
  for (let d = 1.5; d < look; d += 1.2) {
    const [x, z] = pointAt(car.route, car.route.s + d);
    if (close.some((t) => Math.hypot(t.x - x, t.z - z) < 1.6)) return d;
  }
  return Infinity;
}

// Jak szybko jedziemy bez przeszkód: szybciej na głównych ulicach, wolno w zakręcie.
function cruise(car) {
  const top = (car.body?.top ?? (car.bus ? BUS.top : [13, 8.5]))[car.route.width >= 7 ? 0 : 1];
  const sharpest = Math.max(...[4, 8, 13].map((d) => turn(poseAt(car.route, car.route.s + d + longer(car), CARS.axle).heading, car.heading)));
  return sharpest > 0.35 ? Math.max(CARS.corner, top * (1 - sharpest)) : top;
}

// Ile metrów wolnej drogi zostawia nam inne auto (Infinity = nie przeszkadza).
// Na tej samej drodze i przy łączeniu dróg jedziemy "na suwak": kto ma bliżej, jest pierwszy.
// Na skrzyżowaniu, gdy oba stoją sobie na drodze, pierwsze jedzie to z mniejszym numerem,
// a po długim czekaniu (pushing) jedziemy mimo wszystko, żeby nie było korka.
// Radiowóz trafiony w czasie pościgu nie ma trasy: liczy się tylko, gdzie leży jego wrak.
function roomBehind(car, other) {
  const lead = other.route ? leadOf(car.route, other.route) : null;
  if (lead !== null) return lead > 0 || (lead === 0 && car.id > other.id) ? Math.max(0, lead - 3 - longer(other)) : Infinity;
  if (car.pushing > 0 && turn(car.heading, other.heading) > 0.6) return Infinity;
  const free = freeAhead(car, carEnds(other));
  return free < Infinity && (!other.route || car.id > other.id || freeAhead(other, carEnds(car)) === Infinity) ? free : Infinity;
}

// Usłyszał strzał albo wybuch: przez chwilę ucieka, a gdy szedł w tamtą stronę, najpierw zawraca.
export const FEAR = { time: 7, pace: 2.5 };
export function scare(walker, spot, network, rng) {
  if (walker.down || walker.place || walker.bike || walker.pace === undefined) return walker;
  const fear = FEAR.time * (0.7 + rng() * 0.6);
  if (walker.fear > 0 || relative(walker, spot).along < 0) return { ...walker, fear };
  const { points, s } = walker.route;
  let [i, left] = [1, s];
  while (i < points.length - 1 && left > gap(points[i - 1], points[i])) left -= gap(points[i - 1], points[i++]);
  const edge = network.edges.find((e) => e.id === points[i - 1][2]);
  const back = edge && network.edges.find((e) => gap(e.from, edge.to) < 0.01 && gap(e.to, edge.from) < 0.01);
  if (!back) return { ...walker, fear };
  const route = advance(network, { points: [[walker.x, walker.z, back.id]], edge: back, s: 0, width: back.width }, 0, rng);
  return { ...walker, fear, route, shift: 0 };
}

// toLight = ile metrów do linii przed czerwonym światłem (Infinity = wolna droga). limit = najwyższa prędkość (autobus przy przystanku).
export function stepCar(car, network, people, cars, dt, rng, toLight = Infinity, limit = Infinity) {
  const toPerson = freeAhead(car, people);
  const toCar = Math.min(Infinity, ...cars.filter((c) => c !== car && distance(c, car) < CARS.look + 5 + longer(c) + longer(car)).map((c) => roomBehind(car, c)));
  const room = Math.max(0, Math.min(Math.min(toPerson, toCar) - CARS.stop - longer(car), toLight - bodyOf(car).halfLength - 0.8));
  const wanted = car.hurt > WRECK.flames ? 0 : Math.min(limit, cruise(car) * hillPace(car, PACE.car), Math.sqrt(1.4 * CARS.brake * room));
  const accel = Math.max(1.5, CARS.accel - pullOf(car)); // pod górę rusza ociężale
  const speed = wanted > car.speed ? Math.min(wanted, car.speed + accel * dt) : Math.max(wanted, car.speed - CARS.brake * 1.5 * dt);
  let waited = speed < 0.3 && toCar < toPerson ? car.waited + dt : 0;
  let pushing = Math.max(0, car.pushing - dt);
  if (waited > CARS.patience + (car.id % 5) * 0.7) [waited, pushing] = [0, 2.5]; // każdy czeka trochę inaczej, więc nie ruszą naraz
  const route = advance(network, car.route, speed * dt, rng);
  return { ...car, ...poseAt(route, route.s, bodyOf(car).axle), route, speed, waited, pushing };
}

// Autobus jedzie jak auto, tylko patrzy na przystanki i umie zjechać do krawężnika.
function stepBus(bus, life, people, dt, toLight, most) {
  const { limit, ...ready } = driveBus(bus, life.busRoads.stops, dt, life.rng);
  return shifted(stepCar(ready, life.busRoads, people, life.cars, dt, life.rng, toLight, Math.min(limit, most)));
}

// Przechodzień omija gracza bokiem (shift = ile metrów zszedł w bok), a przed jadącym autem czeka.
export function stepWalkerNpc(walker, network, player, cars, dt, rng) {
  const along = (t) => relative(walker, t).along;
  const side = (t) => relative(walker, t).side; // + = po prawej
  const playerSide = side(player) + walker.shift; // gdzie stoi gracz, licząc od środka trasy
  const dodge = along(player) > -0.6 && along(player) < 3 && Math.abs(playerSide) < 1;
  const way = Math.abs(playerSide) > 0.3 ? -Math.sign(playerSide) : Math.sign(walker.shift) || 1; // raz wybrana strona się nie zmienia
  const wanted = dodge ? playerSide + way : 0;
  const shift = walker.shift + Math.max(-dt, Math.min(dt, wanted - walker.shift));
  const blocked = (along(player) > 0 && along(player) < 1 && Math.abs(side(player)) < 0.7)
    || cars.some((c) => c.speed > 1.5 && distance(c, walker) < 9 && along(c) > 0 && along(c) < 5 && Math.abs(side(c)) < 5);
  const fear = Math.max(0, (walker.fear ?? 0) - dt);
  const pace = walker.pace * walkPace(walker) * (fear ? FEAR.pace : 1);
  const route = blocked ? walker.route : advance(network, walker.route, pace * dt, rng);
  const pose = poseAt(route, route.s, 0.3);
  return {
    ...walker, route, shift, fear, heading: pose.heading,
    x: pose.x + Math.cos(pose.heading) * shift, z: pose.z - Math.sin(pose.heading) * shift,
    moving: !blocked || shift !== walker.shift, step: walker.step + pace * dt,
  };
}

// Jedna klatka całego osiedla. player = { x, z }. others = auta poza ruchem (radiowozy w pościgu): wszyscy przed nimi stają.
export function stepLife(life, player, dt, others = []) {
  const { rng, signals } = life;
  const clock = life.clock + dt;
  const peopleFor = (car) => [player, ...life.walkers, ...inWay(car, others).flatMap(carEnds)];
  const sirens = others.filter((o) => o.siren); // przed nimi robi się korytarz życia
  const lost = (one, far) => distance(one, player) > far || gone(one, distance(one, player)); // za daleko albo wrak już sprzątnięty
  const cars = life.cars.filter((car) => !car.extra || !lost(car, CARS.far)).map((car) => {
    if (lost(car, CARS.far) && !car.extra) {
      if (car.bus) return newBus(life, car.id, player, BUS.spawn, life.cars) ?? car;
      const place = newCar(life.roads, player, CARS.spawn, life.cars, rng);
      return place ? { ...whole(car), ...place } : car;
    }
    if (car.down) return rest(car, dt); // trafione auto stoi
    const toLight = Math.min(redAhead(car, signals, clock, CARS.brake), gateAhead(car, life.gates)); // światła albo zamknięty przejazd
    const [way, people] = [giveWay(car, sirens, dt, life.cars), peopleFor(car)];
    const traffic = way.passing ? life.cars.filter((c) => !c.down) : life.cars;
    return pulled(car.bus ? stepBus(car, life, people, dt, toLight, way.limit) : stepCar(car, life.roads, people, traffic, dt, rng, toLight, way.limit), way);
  });
  const walkers = life.walkers.filter((w) => !w.place).map((w) => {
    if (isCyclist(w)) {
      if (lost(w, CYCLISTS.far)) return newCyclist(life, w.id, player, CYCLISTS.spawn, life.walkers) ?? w;
      return w.down ? rest(w, dt) : stepCyclist(w, life.paths, [player, ...life.walkers], [...cars, ...others], dt, rng);
    }
    if (lost(w, WALKERS.far)) return newWalker(life, w.id, player, WALKERS.spawn, life.walkers) ?? w;
    if (w.down) return rest(w, dt);
    return stepWalkerNpc(w, life.paths, player, [...cars, ...others], dt, rng);
  });
  if (life.places && life.walkers.length) { // wyłączeni przechodnie nie czekają też na przystankach
    const waiting = life.walkers.filter((w) => w.place);
    walkers.push(...waiting.filter((w) => w.down && !lost(w, WAITERS.far)).map((w) => rest(w, dt)));
    walkers.push(...stepWaiters(waiting.filter((w) => !w.down), life.places, cars.filter((c) => c.bus && !c.down), player, dt, rng));
  }
  return { ...life, cars, walkers, clock };
}

// Odsuwa gracza, który wszedł w auto albo w człowieka. Zwraca { dx, dz, car } (car = auto, w które uderzył, albo null).
export function pushAway(life, spot, radius) {
  let [x, z, hitCar] = [spot.x, spot.z, null];
  for (const c of life.cars) {
    const [sin, cos] = [Math.sin(c.heading), Math.cos(c.heading)];
    const side = (x - c.x) * cos - (z - c.z) * sin; // + = w prawo od auta
    const along = -(x - c.x) * sin - (z - c.z) * cos; // + = przed autem
    const body = bodyOf(c);
    const [outSide, outAlong] = [body.halfWidth + radius - Math.abs(side), body.halfLength + radius - Math.abs(along)];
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
