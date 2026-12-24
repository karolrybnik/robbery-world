// Policja w Escooter Life: patrole jeżdżą w ruchu ulicznym, a gdy zobaczą jazdę na jednym kole albo za szybką, gonią.
// Same liczby, bez grafiki. Radiowóz na patrolu to zwykłe auto z life.cars (police: true), a w pościgu jeździ sam (units).
import { closestOnSegment, slide } from './marokoMap.js';
import { newCar, pushAway, CARS } from './marokoLife.js';
import { poseAt, startRoute } from './marokoRoutes.js';
import { readout } from './scooter.js';
import { PACE, hillPace } from './slopes.js';

export const POLICE = {
  count: 4, // ile radiowozów jeździ po okolicy
  limit: 25, // km/h na liczniku: szybciej nie wolno
  noticeDistance: 55, // tak daleko widzą przed sobą w czasie patrolu
  closeDistance: 12, // tak blisko zauważą Cię też z tyłu
  noticeTime: 0.4, // tyle sekund muszą patrzeć
  callDistance: 120, // tak daleko od gracza inne patrole dołączają do pościgu
  viewDistance: 70, // w pościgu widzą dalej, ale nie przez budynki
  guessTime: 1.5, // tyle sekund po zniknięciu jeszcze wiedzą, którędy jedziesz
  loseTime: 5, // tyle sekund bez widoku i pościg się kończy
  catchDistance: 5, catchSpeed: 2.5, catchTime: 1.8, // tak blisko i tak wolno przez tyle sekund = mandat
  holdTime: 3.5, // tyle trwa wypisywanie mandatu
  restTime: 10, // tyle po pościgu nie zaczepiają od nowa
  maxSpeed: 16, accel: 5, brake: 16, turnRate: 2.3, radius: 1.15, // m/s; Dual jest szybszy, Single wolniejszy
};

const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const between = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const toward = (from, to, step) => from + Math.max(-step, Math.min(step, to - from));
const bearing = (from, to) => Math.atan2(from.x - to.x, from.z - to.z);

export function createPolice() {
  return { units: [], trail: [], notice: 0, unseen: 0, catching: 0, hold: 0, rest: 0, tickets: 0, reason: '' };
}

// Dokłada do ruchu ulicznego radiowozy.
export function addPatrols(life, center) {
  const cars = [...life.cars];
  for (let i = 0; i < POLICE.count; i++) {
    const car = newCar(life.roads, center, CARS.spawn, cars, life.rng);
    if (car) cars.push({ ...car, id: CARS.count + i, police: true });
  }
  return { ...life, cars };
}

// Za co mogą Cię ścigać ('' = jedziesz przepisowo).
export function offenceOf(scooter) {
  if (scooter.trick === 'wheelie') return 'jazda na jednym kole';
  const { speed } = readout(scooter);
  return speed > POLICE.limit ? `${speed} km/h, a wolno ${POLICE.limit}` : '';
}

const cross = (ax, az, bx, bz, px, pz) => (bx - ax) * (pz - az) - (bz - az) * (px - ax);

// Czy z a widać b (nie zasłania żaden budynek ani mur; pnie drzew nie zasłaniają).
export function canSee(a, b, walls) {
  const steps = Math.max(1, Math.ceil(distance(a, b) / 4));
  const cells = new Set();
  for (let i = 0; i <= steps; i++) {
    cells.add(`${Math.floor((a.x + ((b.x - a.x) * i) / steps) / 10)},${Math.floor((a.z + ((b.z - a.z) * i) / steps) / 10)}`);
  }
  for (const key of cells) {
    for (const [ax, az, bx, bz] of walls.get(key) ?? []) {
      if (Math.hypot(bx - ax, bz - az) < 0.6) continue;
      if (cross(a.x, a.z, b.x, b.z, ax, az) * cross(a.x, a.z, b.x, b.z, bx, bz) < 0
        && cross(ax, az, bx, bz, a.x, a.z) * cross(ax, az, bx, bz, b.x, b.z) < 0) return false;
    }
  }
  return true;
}

export function notices(car, player, walls) {
  const d = distance(car, player);
  const inFront = Math.abs(between(car.heading, bearing(car, player))) < Math.PI / 2;
  return (d < POLICE.closeDistance || (d < POLICE.noticeDistance && inFront)) && canSee(car, player, walls);
}

// Radiowóz jedzie prosto do punktu (też po trawie), a gdy utknie na ścianie, cofa.
function drive(unit, target, speedLimit, dt, walls, life) {
  const p = POLICE;
  const reversing = unit.reverse > 0;
  const off = between(unit.heading, bearing(unit, target));
  const wanted = reversing ? -5 : Math.min(speedLimit, Math.max(5, p.maxSpeed * hillPace(unit, PACE.car) * Math.cos(Math.min(Math.abs(off), 1.4))));
  const speed = toward(unit.speed, wanted, (wanted > unit.speed ? p.accel : p.brake) * dt);
  const turn = p.turnRate * Math.min(1, Math.abs(speed) / 4) * dt;
  const heading = unit.heading + Math.max(-turn, Math.min(turn, reversing ? -off : off));
  const [dx, dz] = [-Math.sin(heading) * speed * dt, -Math.cos(heading) * speed * dt];
  let spot = slide(unit, dx, dz, walls, p.radius);
  const bump = pushAway(life, spot, p.radius); // nie przejeżdża przez inne auta ani ludzi
  if (bump.dx || bump.dz) spot = slide(spot, bump.dx, bump.dz, walls, p.radius);
  const moved = -(spot.x - unit.x) * Math.sin(heading) - (spot.z - unit.z) * Math.cos(heading);
  const blocked = !reversing && speed > 2 && moved < speed * dt * 0.4;
  const stuck = blocked ? unit.stuck + dt : 0;
  return {
    ...unit, ...spot, heading, speed: blocked ? Math.min(speed, 4) : speed,
    stuck: stuck > 0.7 ? 0 : stuck, reverse: stuck > 0.7 ? 1.1 : Math.max(0, unit.reverse - dt),
  };
}

// Pościg: widzi gracza = jedzie na niego, nie widzi = jedzie jego śladem (trail).
function chase(unit, police, player, speed, dt, walls, life) {
  const sees = distance(unit, player) < POLICE.viewDistance && canSee(unit, player, walls);
  if (sees) {
    const limit = Math.max(0, speed + (distance(unit, player) - 4) * 1.5);
    return { ...drive(unit, player, limit, dt, walls, life), sees, next: police.trail.length };
  }
  let { next } = unit;
  while (next < police.trail.length && distance(unit, police.trail[next]) < 5) next++;
  const point = police.trail[next];
  return { ...(point ? drive(unit, point, POLICE.maxSpeed, dt, walls, life) : { ...unit, speed: toward(unit.speed, 0, POLICE.brake * dt) }), sees, next };
}

// Po pościgu radiowóz wraca na najbliższą ulicę, a stamtąd na patrol.
function nearestRoute(life, unit) {
  let best = null;
  const close = life.roads.near(unit, 400);
  for (const e of close.length ? close : life.roads.edges) {
    const c = closestOnSegment(unit.x, unit.z, ...e.from, ...e.to);
    const d = distance(unit, c) + Math.abs(between(unit.heading, Math.atan2(-e.dir[0], -e.dir[1]))) * 4;
    if (!best || d < best.d) best = { d, e };
  }
  const route = startRoute(life.roads, best.e, life.rng);
  return { route, goal: poseAt(route, route.s, CARS.axle) };
}

function goHome(police, life) {
  return { ...police, trail: [], catching: 0, unseen: 0, notice: 0, rest: POLICE.restTime, units: police.units.map((u) => ({ ...u, ...nearestRoute(life, u), away: 0 })) };
}

// Radiowozy wracające na patrol: kto dojechał do ulicy, znowu jeździ w ruchu. Kto się zgubił, pojawia się gdzie indziej.
function returnUnits(police, life, player, dt, walls) {
  const units = [];
  const cars = [...life.cars];
  for (const u of police.units) {
    const unit = { ...drive(u, u.goal, 8, dt, walls, life), away: u.away + dt };
    const { id } = unit;
    const back = { id, police: true, route: unit.route, speed: Math.max(0, unit.speed), waited: 0, pushing: 0 };
    const elsewhere = unit.away > 10 && distance(unit, player) > 60 && newCar(life.roads, player, CARS.spawn, cars, life.rng);
    if (distance(unit, unit.goal) < 1.5) cars.push({ ...back, ...unit.goal });
    else if (elsewhere) cars.push({ ...back, ...elsewhere });
    else units.push(unit);
  }
  return { police: { ...police, units }, life: { ...life, cars } };
}

export const isChasing = (police) => police.units.length > 0 && police.units[0].goal === undefined;

// Jedna klatka. speed = prawdziwa prędkość gracza w m/s (pieszo 0), offence = offenceOf albo ''.
// Zwraca { police, life, event }: event = '', 'start' (zaczynają gonić), 'lost' (zgubieni) albo 'caught' (mandat).
export function stepPolice(police, life, { player, speed, offence }, dt, walls) {
  if (police.hold > 0) {
    const hold = police.hold - dt;
    return { police: hold > 0 ? { ...police, hold } : goHome({ ...police, hold: 0 }, life), life, event: '' };
  }
  if (!isChasing(police)) {
    const home = returnUnits({ ...police, rest: Math.max(0, police.rest - dt) }, life, player, dt, walls);
    const spotted = offence && home.police.rest === 0 && home.life.cars.some((c) => c.police && !c.down && notices(c, player, walls));
    const notice = spotted ? police.notice + dt : 0;
    if (notice < POLICE.noticeTime) return { ...home, police: { ...home.police, notice }, event: '' };
    const joins = (c) => c.police && !c.down && distance(c, player) < POLICE.callDistance;
    const units = home.life.cars.filter(joins).map(({ id, x, z, heading, speed: v }) => ({ id, x, z, heading, speed: v, stuck: 0, reverse: 0, next: 0, sees: true }));
    return {
      police: { ...home.police, units, notice: 0, unseen: 0, catching: 0, reason: offence, trail: [{ x: player.x, z: player.z }] },
      life: { ...home.life, cars: home.life.cars.filter((c) => !joins(c)) },
      event: 'start',
    };
  }

  const units = police.units.map((u) => chase(u, police, player, speed, dt, walls, life));
  const unseen = units.some((u) => u.sees) ? 0 : police.unseen + dt;
  const last = police.trail[police.trail.length - 1];
  const trail = unseen < POLICE.guessTime && distance(last, player) > 3 ? [...police.trail, { x: player.x, z: player.z }] : police.trail;
  const near = speed < POLICE.catchSpeed && units.some((u) => u.sees && distance(u, player) < POLICE.catchDistance);
  const next = { ...police, units, unseen, trail, catching: near ? police.catching + dt : 0 };
  if (next.catching > POLICE.catchTime) {
    const stopped = units.map((u) => ({ ...u, speed: 0 }));
    return { police: { ...next, units: stopped, hold: POLICE.holdTime, tickets: police.tickets + 1 }, life, event: 'caught' };
  }
  if (unseen > POLICE.loseTime) return { police: goHome(next, life), life, event: 'lost' };
  return { police: next, life, event: '' };
}

// Napis w rogu ekranu.
export function policeText(police) {
  if (police.hold > 0) return `🚓 MANDAT nr ${police.tickets}`;
  if (!isChasing(police)) return '';
  if (police.unseen > 0) return `👀 Szukają Cię... ${Math.ceil(POLICE.loseTime - police.unseen)}`;
  return '🚨 POLICJA CIĘ GONI!';
}
