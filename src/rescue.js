// Straż pożarna i karetka: jadą na sygnale do płonących wraków, zawalonych domów i postrzelonych ludzi, robią swoje i odjeżdżają.
// Same liczby, bez grafiki (rysuje rescueFlow.js).
import { carEnds, stepCar } from './marokoLife.js';
import { relative } from './cyclists.js';
import { WRECK } from './carWreck.js';
import { around } from './giveWay.js';
import { gateAhead } from './timetable.js';
import { planTrip } from './rescueRoute.js';
import { CREW, carried, carryPath, getOut, goBack, goTo, walkOn } from './rescueCrew.js';

export const UNITS = { // body jak BUS w buses.js: wymiary i prędkości [główna ulica, boczna]; cab = gdzie są drzwi kabiny
  fire: { body: { halfLength: 3.8, halfWidth: 1.235, axle: 2.15, cab: 1.75, top: [16, 10.5] }, stop: 10.5, max: 2 },
  ambulance: { body: { halfLength: 2.95, halfWidth: 0.99, axle: 1.82, cab: 1.45, top: [19, 12] }, stop: 7.5, max: 2 },
};
export const RESCUE = {
  hear: 170, // tylko zdarzenia tak blisko gracza
  call: 4, // tyle sekund mija, zanim ktoś zadzwoni i ruszą
  retry: 6, // nie ma jak dojechać: następna próba po tylu sekundach
  next: 24, // kolejny pożar albo ranny tak blisko: załoga idzie prosto do niego
  spray: { fire: 9, ruin: 16 }, kneel: 8, // tyle sekund pracują
  gone: 190, // odjechali tak daleko od gracza: znikają
};
const TYPE = { fire: 'fire', ruin: 'fire', hurt: 'ambulance' };
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export const createRescue = () => ({ units: [], calls: new Map(), taken: new WeakSet(), clock: 0, count: 0 });

// Co się stało w okolicy. key = coś, co jest inne przy każdym zdarzeniu. spots = skąd można gasić (dom ma wiele ścian).
export function listIncidents(life, ruins = []) {
  return [
    ...life.cars.filter((c) => c.wreck).map((c) => ({ kind: 'fire', key: c.wreck, id: c.id, old: c.whole - c.down > WRECK.burn * 1.3, spots: [{ x: c.x, z: c.z }], reach: CREW.hose })),
    ...ruins.map(({ key, ring, reach }) => ({ kind: 'ruin', key, spots: ring.map(([x, z]) => ({ x, z })), reach: reach + 1.5 })),
    ...life.walkers.filter((w) => w.down && w.fall).map((w) => ({ kind: 'hurt', key: w.fall, id: w.id, spots: [w.fall.at ? { x: w.fall.at.x, z: w.fall.at.z } : { x: w.x, z: w.z }], reach: 0 })),
  ];
}

function drive(unit, { life, player, others }, limit, dt) {
  const standing = (t) => t.down || (unit.phase === 'leave' && t.speed < 0.5 && Math.cos(t.heading - unit.heading) > 0.8 && life.cars.includes(t)); // korek za wrakiem
  const lying = [...life.cars, ...life.walkers].filter((t) => distance(t, unit) < 25 && standing(t));
  const push = unit.stuck > 5 ? 3 : Math.max(0, unit.push - dt); // nikt go nie puszcza: w końcu przeciska się między autami
  const cars = push ? [] : life.cars.filter((c) => !lying.includes(c) && !(c.pull > 0.6) && distance(c, unit) < 45); // kto zjechał, ten już nie przeszkadza
  const ahead = cars.flatMap(carEnds).filter((p) => relative(unit, p).along > unit.body.halfLength - 0.5);
  const people = [player, ...life.walkers.filter((w) => !w.down), ...others.flatMap(carEnds), ...ahead];
  const wanted = around(unit, lying, unit.shift, 17, 7);
  const slow = push ? 3.5 : wanted ? 5.5 : Infinity;
  const { shift: was } = unit;
  const next = stepCar(unit, life.roads, people, [], dt, life.rng, gateAhead(unit, life.gates), Math.min(limit, slow));
  const step = Math.min(1.6, 0.25 * next.speed + 0.1) * dt;
  const shift = was + Math.max(-step, Math.min(step, wanted - was));
  return {
    ...next, shift, push,
    x: next.x + Math.cos(next.heading) * shift, z: next.z - Math.sin(next.heading) * shift,
    stuck: next.speed < 0.4 && !push ? unit.stuck + dt : 0,
  };
}

const workOf = ({ kind, reach }) => (kind === 'hurt' ? { reach: 0, wide: CREW.kneel, pose: 'kneel' } : { reach, wide: CREW.side, pose: 'hose' });
const begin = (unit, crew, target) => ({ ...unit, target, crew: goTo(unit, crew, target.spot, workOf(target)), phase: 'walk', time: 0 });
const nearSpot = (incident, unit) => incident.spots.reduce((a, b) => (distance(b, unit) < distance(a, unit) ? b : a));

// Jedna klatka pracy na miejscu. nextCall(unit) = kolejne zdarzenie obok albo null.
function work(unit, dt, nextCall) {
  const crew = unit.phase === 'carry' ? unit.crew : unit.crew.map((m) => walkOn(m, dt));
  const ready = crew.every((m) => !m.moving);
  if (unit.phase === 'walk') return { ...unit, crew, phase: ready ? 'work' : 'walk' };
  if (unit.phase === 'work') {
    const time = unit.time + dt;
    const hurt = unit.target.kind === 'hurt';
    if (time < (hurt ? RESCUE.kneel : RESCUE.spray[unit.target.kind])) return { ...unit, crew, time };
    if (hurt) return { ...unit, crew, phase: 'carry', path: carryPath(unit, unit.target.spot), took: unit.target.key };
    const more = nextCall(unit);
    return more ? begin(unit, crew, more) : { ...unit, crew: goBack(unit, crew), phase: 'back' };
  }
  if (unit.phase === 'carry') {
    const { done, ...now } = carried(unit.path, crew, dt);
    if (!done) return { ...unit, ...now, took: null };
    const more = nextCall(unit);
    return more ? begin({ ...unit, stretcher: null, took: null }, getOut(unit), more) : { ...unit, crew: [], stretcher: null, took: null, phase: 'leave', patient: true };
  }
  return ready ? { ...unit, crew: [], phase: 'leave' } : { ...unit, crew };
}

// Kogo zabrali, ten znika z ulicy: za chwilę ktoś nowy pojawi się dalej (stepLife).
const without = (life, taken) => (taken.length ? { ...life, walkers: life.walkers.map((w) => (taken.includes(w.fall) ? { ...w, x: 1e6, z: 1e6 } : w)) } : life);

// Jedna klatka. world = { life, player, others, ruins, walls, skip(spot) }. Zwraca { state, life }.
export function stepRescue(state, world, dt) {
  const { life, player, walls, skip = () => false } = world;
  const clock = state.clock + dt;
  const { taken } = state;
  let { count } = state;
  const all = listIncidents(life, world.ruins);
  const open = all.filter((i) => !taken.has(i.key) && !i.old); // old = już samo zgasło
  const alive = new Set(all.map((i) => i.key));
  const nextCall = (unit) => {
    const more = open.filter((i) => TYPE[i.kind] === unit.type && !taken.has(i.key))
      .map((i) => ({ ...i, spot: nearSpot(i, unit) })).filter((i) => distance(i.spot, unit) < RESCUE.next)
      .sort((a, b) => distance(a.spot, unit) - distance(b.spot, unit))[0];
    if (more) taken.add(more.key);
    return more ?? null;
  };

  const units = state.units.map((unit) => {
    if (unit.phase === 'drive') {
      if (!alive.has(unit.target.key)) return { ...unit, phase: 'leave' }; // nie ma już do kogo jechać
      const moved = drive(unit, world, Math.sqrt(2 * 3.2 * Math.max(0, unit.left)) + 0.3, dt);
      const left = unit.left - moved.speed * dt;
      if (left > 0.3 && !(moved.stuck > 3 && left < 35)) return { ...moved, left };
      const still = { ...moved, left: 0, speed: 0 };
      return begin(still, getOut(still), unit.target);
    }
    if (unit.phase === 'leave') return drive(unit, world, unit.patient ? Infinity : 9, dt);
    return work(unit, dt, nextCall);
  }).filter((unit) => unit.phase !== 'leave' || distance(unit, player) < RESCUE.gone);

  // Nowe wezwania: najpierw te najbliżej gracza, po jednym na klatkę.
  const calls = new Map();
  let called = false;
  const byFar = open.map((i) => ({ ...i, far: Math.min(...i.spots.map((s) => distance(s, player))) })).filter((i) => i.far < RESCUE.hear && !taken.has(i.key)).sort((a, b) => a.far - b.far);
  for (const incident of byFar) {
    const type = TYPE[incident.kind];
    const at = state.calls.get(incident.key) ?? clock + RESCUE.call;
    calls.set(incident.key, at);
    if (called || at > clock || skip(incident.spots[0]) || units.filter((u) => u.type === type).length >= UNITS[type].max) continue;
    called = true;
    const { body, stop } = UNITS[type];
    const trip = planTrip(life.roads, incident.spots, player, stop + (incident.kind === 'ruin' ? incident.reach - CREW.hose : 0), incident.kind === 'ruin' ? null : walls, life.rng);
    if (!trip || units.some((u) => gap2(u, trip.route.points[0]) < 16)) {
      calls.set(incident.key, clock + RESCUE.retry);
      continue;
    }
    taken.add(incident.key);
    count++;
    const [[x, z], [nx, nz]] = trip.route.points;
    units.push({
      id: -count, type, body, route: trip.route, left: trip.left, target: { ...incident, spot: trip.spot }, phase: 'drive', crew: [], stretcher: null, time: 0,
      x, z, heading: Math.atan2(x - nx, z - nz), speed: 9, shift: 0, stuck: 0, push: 0, waited: 0, pushing: 0,
    });
  }
  const took = units.map((u) => u.took).filter(Boolean);
  return { state: { units: units.map((u) => ({ ...u, siren: u.phase === 'drive' || Boolean(u.phase === 'leave' && u.patient) })), calls, taken, clock, count }, life: without(life, took) };
}
const gap2 = (unit, [x, z]) => Math.hypot(unit.x - x, unit.z - z);

// Czy ktoś z załogi leje teraz wodę na ten wrak albo gruz.
export const spraying = (unit) => unit.type === 'fire' && unit.phase === 'work';
